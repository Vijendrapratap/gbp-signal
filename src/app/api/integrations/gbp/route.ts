import { NextResponse } from "next/server";
import { z } from "zod";
import { getRawSecrets } from "@/lib/db";
import { listGbpLocations } from "@/lib/agents/gbp-connector";

const RequestSchema = z.object({
  action: z.literal("locations"),
});

export async function POST(request: Request) {
  const parsed = RequestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const { gbpAccessToken } = getRawSecrets();
  if (!gbpAccessToken) {
    return NextResponse.json(
      {
        error:
          "No Google token is saved. Create an OAuth token with the business.manage scope, then save it here.",
      },
      { status: 400 }
    );
  }

  const result = await listGbpLocations(gbpAccessToken);
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: 502 });
  }
  return NextResponse.json({ locations: result.locations });
}
