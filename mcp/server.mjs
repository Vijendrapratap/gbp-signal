#!/usr/bin/env node
/**
 * GBP Signal MCP server.
 * Speaks to the desk already running at GBP_SIGNAL_URL (default http://127.0.0.1:3000).
 * Start the app with `npm run dev`, then point Claude, Cursor, or Grok at this file.
 */

const BASE = (process.env.GBP_SIGNAL_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

const tools = [
  {
    name: "list_businesses",
    description: "List client businesses on the GBP Signal desk.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "connection_status",
    description:
      "Which agency keys are saved: writing model, Places, and the Google Business Profile token. Secret values are not returned.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "keyword_brief",
    description:
      "Local phrase coverage for one business, and the research connections still required. Does not invent search volume.",
    inputSchema: {
      type: "object",
      properties: { businessId: { type: "string", description: "Business id from list_businesses." } },
      required: ["businessId"],
      additionalProperties: false,
    },
  },
  {
    name: "run_audit",
    description: "Score a business and refresh its fix queue.",
    inputSchema: {
      type: "object",
      properties: { businessId: { type: "string" } },
      required: ["businessId"],
      additionalProperties: false,
    },
  },
  {
    name: "get_desk",
    description: "Read one business: score, open gaps, pending fixes, and unanswered reviews.",
    inputSchema: {
      type: "object",
      properties: { businessId: { type: "string" } },
      required: ["businessId"],
      additionalProperties: false,
    },
  },
  {
    name: "apply_fix",
    description:
      "Apply a specific pending fix or all pending fixes ('apply_all') for a business. Uses GBP_API_SECRET if configured.",
    inputSchema: {
      type: "object",
      properties: {
        businessId: { type: "string" },
        fixId: {
          type: "string",
          description: "Optional fix ID. Omit to batch-apply all pending fixes.",
        },
      },
      required: ["businessId"],
      additionalProperties: false,
    },
  },
  {
    name: "draft_review_reply",
    description: "Draft replies for all pending customer reviews for a business.",
    inputSchema: {
      type: "object",
      properties: { businessId: { type: "string" } },
      required: ["businessId"],
      additionalProperties: false,
    },
  },
  {
    name: "run_daily_ops",
    description: "Run the fleet-wide Daily Ops SLA scan and return open tasks.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
];

function send(message) {
  const body = JSON.stringify(message);
  process.stdout.write(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`);
}

async function api(path, options = {}) {
  const apiSecret = process.env.GBP_API_SECRET?.trim();
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(apiSecret ? { authorization: `Bearer ${apiSecret}` } : {}),
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text.slice(0, 180) };
    }
  }
  if (!response.ok) {
    throw new Error(data.error || `The desk returned HTTP ${response.status}. Is npm run dev running?`);
  }
  return data;
}

async function callTool(name, args) {
  const businessId = encodeURIComponent(args.businessId || "");
  if (name === "list_businesses") {
    const data = await api("/api/businesses");
    return (data.businesses || []).map((business) => ({
      id: business.id,
      name: business.name,
      city: business.city,
      category: business.primaryCategory,
      slug: business.slug,
    }));
  }
  if (name === "connection_status") {
    const data = await api("/api/integrations");
    return data.status;
  }
  if (name === "keyword_brief") {
    return api(`/api/businesses/${businessId}/research`);
  }
  if (name === "run_audit") {
    const data = await api(`/api/businesses/${businessId}/audit`, { method: "POST" });
    const audit = data.workspace?.latestAudit;
    return {
      score: audit?.overallScore ?? null,
      grade: audit?.grade ?? null,
      summary: audit?.executiveSummary ?? "",
      openGaps: audit?.missingPointsCount ?? 0,
    };
  }
  if (name === "get_desk") {
    const data = await api(`/api/businesses/${businessId}`);
    const workspace = data.workspace;
    return {
      business: {
        id: workspace.business.id,
        name: workspace.business.name,
        city: workspace.business.city,
        reportPath: `/report/${workspace.business.slug}`,
      },
      score: workspace.latestAudit?.overallScore ?? null,
      grade: workspace.latestAudit?.grade ?? null,
      pendingFixes: workspace.fixes
        .filter((fix) => fix.status === "pending" || fix.status === "approved")
        .map((fix) => fix.title),
      unansweredReviews: workspace.reviews.filter((review) => review.replyStatus !== "published")
        .length,
    };
  }
  if (name === "apply_fix") {
    const payload = args.fixId
      ? { action: "apply", fixId: args.fixId }
      : { action: "apply_all" };
    const data = await api(`/api/businesses/${businessId}/fixes`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return {
      syncNote: data.syncNote,
      newScore: data.workspace?.latestAudit?.overallScore ?? null,
    };
  }
  if (name === "draft_review_reply") {
    const data = await api(`/api/businesses/${businessId}/reviews`, {
      method: "PATCH",
      body: JSON.stringify({ action: "draft_all" }),
    });
    return {
      draftedCount: (data.workspace?.reviews || []).filter(
        (r) => r.replyStatus === "drafted"
      ).length,
    };
  }
  if (name === "run_daily_ops") {
    return api("/api/ops", { method: "POST", body: JSON.stringify({}) });
  }
  throw new Error(`Unknown tool ${name}`);
}

function handle(message) {
  if (!message || message.jsonrpc !== "2.0" || message.id === undefined) return;
  const { id, method } = message;

  if (method === "initialize") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "gbp-signal", version: "0.1.0" },
      },
    });
    return;
  }
  if (method === "ping") {
    send({ jsonrpc: "2.0", id, result: {} });
    return;
  }
  if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools } });
    return;
  }
  if (method === "tools/call") {
    const name = message.params?.name;
    const args = message.params?.arguments ?? {};
    callTool(name, args)
      .then((result) => {
        send({
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] },
        });
      })
      .catch((error) => {
        send({
          jsonrpc: "2.0",
          id,
          result: {
            isError: true,
            content: [{ type: "text", text: error instanceof Error ? error.message : "Tool failed" }],
          },
        });
      });
    return;
  }
  send({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  });
}

let buffer = Buffer.alloc(0);

function takeMessages() {
  while (buffer.length > 0) {
    if (buffer[0] === 0x7b) {
      const newline = buffer.indexOf(0x0a);
      if (newline === -1) return;
      const line = buffer.subarray(0, newline).toString("utf8").trim();
      buffer = buffer.subarray(newline + 1);
      if (!line) continue;
      try {
        handle(JSON.parse(line));
      } catch {
        /* ignore a bad line */
      }
      continue;
    }

    const headerEnd = buffer.indexOf("\r\n\r\n");
    if (headerEnd === -1) return;
    const header = buffer.subarray(0, headerEnd).toString("utf8");
    const match = /Content-Length:\s*(\d+)/i.exec(header);
    if (!match) {
      buffer = buffer.subarray(headerEnd + 4);
      continue;
    }
    const length = Number(match[1]);
    const start = headerEnd + 4;
    if (buffer.length < start + length) return;
    const body = buffer.subarray(start, start + length).toString("utf8");
    buffer = buffer.subarray(start + length);
    try {
      handle(JSON.parse(body));
    } catch {
      /* ignore a bad body */
    }
  }
}

process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  takeMessages();
});
