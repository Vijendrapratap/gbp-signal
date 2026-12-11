import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import { listDailyTasks, updateDailyTaskStatus } from "@/lib/db";
import { executeOpsTask, runDailyOpsScan } from "@/lib/ops-engine";
import { ensureSeeded } from "@/lib/seed";

const PatchTaskSchema = z.object({
  taskId: z.string().min(1),
  action: z.enum(["execute", "complete", "dismiss"]),
});

export async function GET(request: Request) {
  await ensureSeeded();
  const url = new URL(request.url);
  const businessId = url.searchParams.get("businessId") || undefined;
  return NextResponse.json({ tasks: listDailyTasks(businessId) });
}

export async function POST(request: Request) {
  const denied = requireApiSecret(request);
  if (denied) return denied;
  await ensureSeeded();

  const body = (await request.json().catch(() => ({}))) as {
    businessId?: string;
  };
  const tasks = runDailyOpsScan(body.businessId);
  return NextResponse.json({ tasks });
}

export async function PATCH(request: Request) {
  const denied = requireApiSecret(request);
  if (denied) return denied;

  const parsed = PatchTaskSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ops task action" }, { status: 400 });
  }

  const { taskId, action } = parsed.data;
  if (action === "execute") {
    const result = await executeOpsTask(taskId);
    if (!result.ok) {
      return NextResponse.json({ error: result.message }, { status: 404 });
    }
    return NextResponse.json({
      message: result.message,
      businessId: result.businessId,
      tasks: listDailyTasks(),
    });
  }

  const nextStatus = action === "complete" ? "completed" : "dismissed";
  updateDailyTaskStatus(taskId, nextStatus);
  return NextResponse.json({ tasks: listDailyTasks() });
}
