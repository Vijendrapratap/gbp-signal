# GBP Signal

**GBP Signal** is a multi-client **Google Business Profile (GBP) optimization and Local SEO operations platform** built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4, and Node's built-in `node:sqlite`.

It turns Google Business Profile management from a manual one-off checklist into a repeatable agent-driven workflow: **onboard a business → audit missing visibility signals → apply diff-ready optimizations → get client approval → manage daily review & post SLAs → prove ROI in client reports.**

---

## What We Are Building

Local businesses lose Google Maps and Local 3-Pack visibility to silent profile gaps—missing secondary categories, thin descriptions, empty service catalogs, unconfigured attributes, untracked URLs, unanswered reviews, and stale posts.

GBP Signal solves this for both **agencies managing multiple client locations** and **business owners** through one workspace:

1. **Zero-Key Baseline Out of the Box:** Runs locally with a deterministic 6-pillar GBP completeness & AI-answer readiness rubric—no API keys required to start auditing and optimizing.
2. **Human-in-the-Loop Fix Execution:** Every change is proposed side-by-side (`Current` vs. `Agent Proposal`), editable, and logged to an immutable **Proof-of-Work Activity Ledger**.
3. **Production-Ready Google Integrations:** Supports per-client Google OAuth 2.0 with AES-256-GCM encrypted token storage and auto-refresh, live GBP Business Information API patches, Performance API KPI syncing, and location-biased Google Places geo-grid rank scans.
4. **Agent-Native Control:** Includes a built-in **MCP Server** (`mcp/server.mjs`) so external AI agents can inspect client desks, run audits, apply fixes, draft review replies, and trigger Daily Ops scans.

---

## Quick Start

> **Prerequisite:** Node.js **24+** (uses built-in `node:sqlite`).

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On first load, two realistic demo clients are seeded automatically:
- **Apex Dental & Implant Studio** (Austin, TX) — low initial score with multiple actionable gaps
- **Harbor Roasters & Sourdough** (Seattle, WA) — partially optimized profile

---

## How the Platform Works

```mermaid
flowchart LR
    A["1. Intake\nJSON / CSV / Text / Form / Places"] --> B["2. 6-Pillar Audit\nScore + Missing Signals"]
    B --> C["3. Fix Workbench\nDiffs, Schema, Categories"]
    B --> D["4. Reputation & Content\nReview Replies, Posts, Website FAQs"]
    C --> E["5. Client Approval Portal\n/approve/[token]"]
    D --> E
    E --> F["6. Live GBP Sync & Daily Ops\nOAuth PATCH, Performance KPIs, SLA Queue"]
    F --> G["7. Proof-of-Work Report\n/report/[slug]"]
```

### 1. Business Intake & Onboarding
- Upload **GBP Takeout JSON**, generic **JSON**, **CSV**, or pasted **Key: Value** text, or enter details in the guided intake form.
- Optionally search public listings via **Google Places API v1** (`addressComponents` parsed automatically).

### 2. 6-Pillar Completeness & AI-Readiness Audit (`0–100`)
Scores every listing across 6 pillars and flags exact points lost:
- **Identity & Categories (20 pts):** Verification status, secondary categories, 7-day hours.
- **Keywords & Relevance (20 pts):** 450–750 char description depth, city/geo relevance, structured service descriptions.
- **NAP & Local Schema (15 pts):** Street/service-area + phone completeness, UTM-tracked website link, Maps/Place ID binding.
- **Reputation & Reviews (20 pts):** Star rating & review volume benchmark, owner review response SLA.
- **Media, Posts & AI FAQs (15 pts):** Photo coverage (15+ target), 30-day Google Post freshness, and **Website FAQs + `FAQPage` JSON-LD** for Google's AI "Ask" answers (replacing the retired GBP Q&A API).
- **3-Pack & Attributes (10 pts):** Vertical attributes coverage and tracked local keywords.

### 3. Fix Workbench & Live Maps Preview
- Toggle the **Live Maps SERP Preview** between **Current** and **After Fixes** before touching anything.
- Review visual diffs (pill diffs for categories/attributes, structured service cards, 750-char description meter, `LocalBusiness` JSON-LD).
- Apply fixes individually or click **Apply All** to batch-apply in one pass and immediately re-score.

### 4. Review Replies, Google Posts & Website FAQs
- **Review Studio:** Draft tone-matched replies (`Warm & Local`, `Professional`, `Service Recovery`) individually or concurrently in batches, weaving local keywords naturally.
- **Posts & FAQs:** Generate weekly GBP Updates, Offers, or Events (with live GBP v4 `localPosts` push when OAuth is bound) plus Website FAQs with copyable `FAQPage` JSON-LD.

### 5. Fleet Ops, Client Approval Portal & Growth Tools
- **All Clients Fleet View (`FleetOverviewTab`):** Cross-client queue of scores, verification status, pending fixes, open reviews, and 30-day posts.
- **Daily Ops Loop (`DailyOpsTab` / `POST /api/ops`):** Scans the fleet for SLA breaches (unanswered reviews, 7-day post gaps, pending fixes, low photo counts) and executes 1-click agent actions.
- **Client Approval Portal (`/approve/[token]`):** Generate scoped 14-day approval links so business owners can approve fixes, replies, and posts from any browser.
- **KPIs & Geo-Grid (`GrowthToolsTab`):** Sync 30-day calls, clicks, directions, and impressions from the Google Performance API; run 3×3 location-biased Google Places rank scans; copy policy-safe `writereview?placeid=` links and SMS/WhatsApp templates.
- **Client Audit Report (`/report/[slug]`):** Printable/PDF-ready executive audit summary with 30-day KPIs, next-30-day roadmap, and proof-of-work activity log.

---

## Project Structure

```text
src/
├── app/
│   ├── page.tsx                         # Main workbench entry (Suspense + SSR)
│   ├── report/[slug]/page.tsx           # Printable client audit & KPI report
│   ├── approve/[token]/page.tsx         # Scoped client approval portal
│   └── api/
│       ├── businesses/                  # CRUD, import, audit, fixes, reviews, posts, qna, research, kpis, rank-grid, sync, approval-links
│       ├── auth/google/                 # Per-client Google OAuth 2.0 authorize + callback
│       ├── auth/session/                # Optional workspace password session cookie
│       ├── ops/                         # Fleet Daily Ops scan & task execution
│       └── integrations/                # Masked connector status & GBP location lookup
├── components/
│   ├── workbench/                       # GbpWorkbench, ScoreLedger, AuditFindingsTab, FixWorkbenchTab, ReviewStudioTab, PostsQnaTab, GrowthToolsTab, DailyOpsTab, FleetOverviewTab, ActivityLedgerTab, IntakeModal, SettingsModal
│   ├── approve/                         # ClientApprovalView
│   └── report/                          # PrintReportActions
├── lib/
│   ├── agents/                          # audit-agent, fix-agent, review-agent, content-agent, gbp-catalog, gbp-connector, gbp-oauth, gbp-sync, geo-grid, llm
│   ├── db.ts                            # node:sqlite schema, indexes & repository helpers
│   ├── ops-engine.ts                    # Daily Ops SLA detection & automated task runner
│   ├── parser.ts                        # JSON / GBP Takeout / CSV / key-value parser
│   ├── crypto.ts                        # AES-256-GCM secret encryption
│   ├── session.ts & auth.ts             # HMAC session cookies & GBP_API_SECRET guard
│   └── workspace-service.ts             # Audit/fix orchestration & batch apply
mcp/
└── server.mjs                           # MCP server exposing read + authenticated write tools
docs/
└── PLATFORM_ARCHITECTURE.md             # Deep technical architecture & agent change guide
```

---

## Configuration (Optional)

Everything runs locally with zero configuration. Add keys in the UI (**Connectors** modal) or `.env.local` to enable live AI models, Google APIs, and production security:

| Variable | Purpose | Default |
|---|---|---|
| `GBP_DB_PATH` | SQLite database file path | `./data/gbp-signal.db` |
| `GEMINI_API_KEY` | Live Gemini (`gemini-2.5-flash`) copy & synthesis | Local 32-point rubric |
| `OPENAI_API_KEY` | Live OpenAI (`gpt-4o-mini`) copy & synthesis | Local 32-point rubric |
| `GOOGLE_PLACES_API_KEY` | Live Google Places API v1 lookup & 3×3 geo-grid scans | Disabled |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Per-client Google OAuth 2.0 (`business.manage`) | Disabled |
| `GOOGLE_OAUTH_REDIRECT_URI` | Custom OAuth callback URL | `{origin}/api/auth/google/callback` |
| `GBP_ACCESS_TOKEN` | Fallback global GBP OAuth access token | Staged locally |
| `GBP_ENCRYPTION_KEY` | 32-byte key seed for AES-256-GCM token encryption | Dev fallback key |
| `GBP_API_SECRET` | Bearer/`x-gbp-secret` token guarding mutating APIs & cron | Open in local dev |
| `GBP_ADMIN_PASSWORD` | Optional workspace login password for session cookies | Open in local dev |

---

## MCP Server (Agent Integration)

With the app running (`npm run dev`), connect Claude, Cursor, or another MCP-compatible agent via [mcp/server.mjs](./mcp/server.mjs):

```json
{
  "mcpServers": {
    "gbp-signal": {
      "command": "node",
      "args": ["mcp/server.mjs"],
      "env": {
        "GBP_SIGNAL_URL": "http://127.0.0.1:3000"
      }
    }
  }
}
```

Available tools: `list_businesses`, `connection_status`, `keyword_brief`, `run_audit`, `get_desk`, `apply_fix`, `draft_review_reply`, `run_daily_ops`. (Set `GBP_API_SECRET` in `env` if auth is enabled.)

---

## Verification & Docs

```bash
npm test            # Vitest suite (31 tests across 5 suites)
npx tsc --noEmit    # Strict TypeScript check
npm run lint        # ESLint
npm run build       # Next.js 16 production build
```

For full schema details, API contracts, and instructions for agents extending this codebase, see [docs/PLATFORM_ARCHITECTURE.md](./docs/PLATFORM_ARCHITECTURE.md).
