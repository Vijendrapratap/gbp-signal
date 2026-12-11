# GBP Signal — Platform Flow, Features & Agent Engineering Guide

> **Objective:** Enable local SEO agencies and business owners to upload or import business details, run automated Google Business Profile (GBP) audits, identify missing ranking signals, apply agent-crafted fixes, manage review replies, posts, and Q&A, and deliver client-ready audit reports.

---

## 1. What We Are Trying to Achieve

Most local businesses lose Google Maps / Local 3-Pack visibility due to silent profile gaps: missing secondary categories, short or non-geo-aligned descriptions, empty service catalogs, unconfigured attributes, untracked website URLs, unanswered customer reviews, and stale posting/Q&A activity.

**GBP Signal** turns this into a repeatable, measurable agent workflow:

1. **Zero-Friction Intake:** Businesses can be onboarded from GBP Takeout JSON, CSV exports, pasted key-value notes, a guided manual form, or a live Google Places API search.
2. **Evidence-Based Audit (0–100):** Every profile is scored across 6 weighted Local SEO & AI-Answer Readiness pillars, producing an exact list of missing points, illustrative category benchmarks, honest keyword coverage gaps, and a 30-day execution roadmap.
3. **Human-in-the-Loop Fix Workbench:** Agents propose concrete, diff-ready optimizations (`Current` vs. `Agent Proposal`) that can be edited, copied, applied individually, or batch-applied (`apply_all`)—immediately updating the stored profile and recalculating the audit score.
4. **Reputation, Posts & AI-Answer FAQ Agents:** Draft tone-matched review replies (weaving local/service keywords naturally), weekly Google Posts (Updates, Offers, Events), and Website FAQs with `FAQPage` JSON-LD schema (replacing deprecated Google Q&A APIs for Google's AI "Ask" surface).
5. **Fleet Management, Proof-of-Work & Reporting:** Multi-client Fleet Overview (`FleetOverviewTab`), immutable `activity_logs` ledger (`ActivityLedgerTab`), and printable `/report/[slug]` executive reports.
6. **Zero-Key Default + Live AI/Google Upgrade:** Works offline/locally out of the box via a deterministic 32-point GBP rubric, and automatically upgrades to live Gemini / OpenAI synthesis, Google Places lookup, and GBP OAuth sync when keys are provided.

---

## 2. End-to-End Platform Flows

### 2.1 High-Level Lifecycle

```mermaid
flowchart LR
    A["1. Intake / Upload\n(JSON, CSV, Text, Form, Places API)"] --> B["2. Normalize & Persist\n(parser.ts → db.ts)"]
    B --> C["3. Audit Agent\n(6-Pillar Score + Missing Points)"]
    C --> D["4. Fix Proposal Agent\n(Diffs + Schema + Categories)"]
    D --> E{"5. Operator Action"}
    E -->|"Apply Fix"| F["Update Business Profile\n& Re-Run Audit Loop"]
    E -->|"Review Studio"| G["Draft & Publish\nReview Replies"]
    E -->|"Posts & Q&A"| H["Generate Weekly Posts\n& Seed FAQs"]
    F --> C
    G --> C
    H --> C
    C --> I["6. Client Audit Report\n(/report/[slug] Print/PDF)"]
```

### 2.2 Business Intake & Import Flow

1. User clicks **Upload / Add Business** in `GbpWorkbench` (`src/components/workbench/IntakeModal.tsx`).
2. Three intake paths route into the backend:
   - **Upload JSON / CSV / Text:** `POST /api/businesses/import` (`mode: "upload"`) → `parseBusinessUpload()` in `src/lib/parser.ts` normalizes GBP Takeout JSON, CSV rows, or `Key: Value` text into `CreateBusinessInput` + optional `reviews`.
   - **Guided Form:** `POST /api/businesses` validates fields with Zod (`CreateBusinessSchema`).
   - **Google Places Lookup:** `POST /api/businesses/import` (`mode: "places"`) → `lookupGooglePlace()` in `src/lib/agents/gbp-connector.ts` queries Google Places API v1 when `GOOGLE_PLACES_API_KEY` is configured.
3. After inserting the business (and any imported reviews) into SQLite, `runFullAuditAndGenerateFixes()` in `src/lib/workspace-service.ts` automatically runs the initial audit and generates pending fixes.

### 2.3 Audit → Fix → Live Score Lift Loop

1. `runAuditAgent()` (`src/lib/agents/audit-agent.ts`) evaluates the profile and reviews across **6 weighted pillars (100 total points)**:
   - `identity` (20 pts): Verification status, secondary categories (2+ recommended), 7-day operating hours.
   - `relevance` (20 pts): Description length (450–750 chars), city/geo-signal in copy, structured services with descriptions (3+ detailed).
   - `nap_schema` (15 pts): Complete address/service area + phone, website URL with `utm_source=` tracking, Maps URI / Place ID binding.
   - `reputation` (20 pts): Star rating (`>= 4.5`) & review volume (`>= 25`), owner review response SLA (% of reviews published).
   - `engagement` (15 pts): Visual media (`15+` photos), recent Google Posts (`2+`), pre-seeded Q&A (`3+`).
   - `local_pack` (10 pts): GBP attributes (`4+`), tracked local target keywords (`3+`).
2. `generateFixProposals()` (`src/lib/agents/fix-agent.ts`) inspects failed/partial checks and produces diff-ready `AgentFix` records (`description`, `secondaryCategories`, `services`, `attributes`, `website`, `hours`, `schema`).
3. When the operator clicks **Approve & Apply** in `FixWorkbenchTab.tsx`:
   - `PATCH /api/businesses/[id]/fixes` (`action: "apply"`) calls `applyAgentFixToBusiness()` (`src/lib/workspace-service.ts`).
   - The target field is applied to the `businesses` row, the fix is marked `applied`, `pushUpdateToGbpApi()` runs (pushing live if `gbpAccessToken` is set, or staging locally), and `runFullAuditAndGenerateFixes()` immediately recalculates the score and remaining gaps.

### 2.4 Review Reply, Posts & Q&A Flows

- **Reviews (`ReviewStudioTab.tsx` → `/api/businesses/[id]/reviews`):**
  - `POST` logs a new review and auto-drafts a reply.
  - `PATCH` supports `draft` (single review with selectable tone: `warm_local`, `professional_concise`, `service_recovery`), `draft_all` (all pending reviews), and `publish` (saves final reply, marks `published`, and re-runs audit to lift the Reputation pillar score).
- **Posts (`PostsQnaTab.tsx` → `/api/businesses/[id]/posts`):**
  - `POST` calls `generateGbpPostDraft()` (`update`, `offer`, `event`) with optional topic and UTM CTA URL.
  - `PATCH` marks a post `published`, increments `postsCount`, and re-runs audit.
- **Q&A (`PostsQnaTab.tsx` → `/api/businesses/[id]/qna`):**
  - `POST` calls `generateSeedQnaItems()` using vertical knowledge templates or live LLM.
  - `PATCH` marks Q&A `published`, increments `qnaCount`, and re-runs audit.

---

## 3. Feature Inventory & Codebase Map

| Layer | File | Responsibility |
|---|---|---|
| **Domain Types** | `src/lib/types.ts` | Shared TypeScript interfaces (`BusinessProfile`, `AuditReport`, `AgentFix`, `BusinessReview`, `GbpPost`, `QnaItem`, `BusinessWorkspace`) |
| **SQLite Layer** | `src/lib/db.ts` | `node:sqlite` (`DatabaseSync`) connection, schema migration, CRUD helpers, masked integration settings |
| **Upload Parser** | `src/lib/parser.ts` | Parses GBP Takeout JSON, generic JSON, CSV, and `Key: Value` text into normalized business + review inputs |
| **Demo Seeder** | `src/lib/seed.ts` | Seeds *Apex Dental & Implant Studio* and *Harbor Roasters & Sourdough* on empty DB |
| **Orchestrator** | `src/lib/workspace-service.ts` | Coordinates `runFullAuditAndGenerateFixes()` and `applyAgentFixToBusiness()` |
| **LLM Client** | `src/lib/agents/llm.ts` | Structured JSON caller for Gemini (`gemini-2.5-flash`) and OpenAI (`gpt-4o-mini`), returning `null` cleanly if unconfigured/unreachable |
| **Vertical Catalog** | `src/lib/agents/gbp-catalog.ts` | Industry templates (Dental, Coffee/Food, Home Services, Default) for categories, attributes, services, schema `@type`, keywords, and Q&A |
| **Audit Agent** | `src/lib/agents/audit-agent.ts` | 6-pillar scoring engine, missing points diagnosis, keyword matrix, competitor benchmark, 30-day roadmap |
| **Fix Agent** | `src/lib/agents/fix-agent.ts` | Diff proposals for description, categories, services, attributes, UTM website, 7-day hours, and JSON-LD schema |
| **Review Agent** | `src/lib/agents/review-agent.ts` | Tone-matched owner reply drafting with natural local keyword weaving |
| **Content Agent** | `src/lib/agents/content-agent.ts` | Weekly GBP Posts and FAQ seed generation |
| **GBP Connector** | `src/lib/agents/gbp-connector.ts` | Google Places API v1 lookup + GBP OAuth publishing adapter |
| **Workbench UI** | `src/components/workbench/*` | `GbpWorkbench`, `ScoreLedger`, `AuditFindingsTab`, `FixWorkbenchTab`, `ReviewStudioTab`, `PostsQnaTab`, `IntakeModal`, `SettingsModal`, `ui-primitives` |
| **Client Report** | `src/app/report/[slug]/page.tsx` | Printable/shareable executive audit report with `@media print` support (`PrintReportActions.tsx`) |
| **Tests** | `src/lib/__tests__/gbp-platform.test.ts` | Vitest suite using `:memory:` SQLite |

---

## 4. Database Schema (`src/lib/db.ts`)

SQLite file defaults to `data/gbp-signal.db` (overridable via `GBP_DB_PATH`, e.g., `:memory:` in tests):

- `businesses`: Core GBP profile fields, JSON-serialized `secondary_categories_json`, `hours_json`, `attributes_json`, `services_json`, `target_keywords_json`, counts (`photos_count`, `posts_count`, `qna_count`), rating/review totals, and `slug` for `/report/[slug]`.
- `audits`: Historical snapshots per business (`overall_score`, `grade`, `engine_mode`, `pillar_scores_json`, `issues_json`, `keyword_opportunities_json`, `competitor_benchmarks_json`, `roadmap_json`).
- `agent_fixes`: Pending, approved, applied, or dismissed diffs (`field_name`, `current_value`, `proposed_value`, `estimated_score_lift`, `status`). Note: `replaceAgentFixes()` replaces only `pending` fixes so historical `applied`/`dismissed` fixes stay visible.
- `reviews`: Customer reviews with `sentiment`, `reply_tone`, `reply_status`, `draft_reply_text`, `reply_text`, and `keywords_used_json`.
- `gbp_posts`: Draft/scheduled/published Google Posts (`post_type`, `title`, `body`, `cta_type`, `cta_url`, `target_keyword`).
- `qna_items`: Pre-seeded FAQ pairs (`question`, `answer`, `target_keyword`, `status`).
- `settings`: Server-side key/value store for optional runtime API keys (`geminiApiKey`, `openaiApiKey`, `googlePlacesApiKey`, `gbpAccessToken`). Never exposed raw to client components (`getIntegrationConfigStatus()` returns booleans only).

---

## 5. API Reference

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/businesses` | `GET` | List all onboarded businesses (triggers `ensureSeeded()` if DB is empty) |
| `/api/businesses` | `POST` | Create a business via guided form JSON, run audit + generate fixes |
| `/api/businesses/import` | `POST` | Import via `{ mode: "upload", content }` (JSON/CSV/Text) or `{ mode: "places", query }` |
| `/api/businesses/[id]` | `GET` | Fetch full `BusinessWorkspace` by `id` or `slug` |
| `/api/businesses/[id]` | `PATCH` | Update business fields and re-run audit |
| `/api/businesses/[id]` | `DELETE` | Delete business (cascades audits, fixes, reviews, posts, Q&A) |
| `/api/businesses/[id]/audit` | `POST` | Re-run multi-agent audit and refresh pending fixes |
| `/api/businesses/[id]/fixes` | `PATCH` | `{ action: "apply_all" }` or `{ fixId, action: "apply" \| "approve" \| "dismiss" \| "edit", proposedValue? }` |
| `/api/businesses/[id]/reviews` | `POST` | Log new review + auto-draft reply |
| `/api/businesses/[id]/reviews` | `PATCH` | `{ action: "draft" \| "draft_all" \| "publish", reviewId?, tone?, replyText? }` |
| `/api/businesses/[id]/posts` | `POST` | Draft a new GBP post (`postType`, `topic?`) |
| `/api/businesses/[id]/posts` | `PATCH` | Update post status (`draft`, `scheduled`, `published`) or copy (deduplicated counter) |
| `/api/businesses/[id]/qna` | `POST` | Generate vertical-specific Website FAQs for `FAQPage` schema & AI-answer readiness |
| `/api/businesses/[id]/qna` | `PATCH` | Update Website FAQ status (`draft`, `approved`, `published`) |
| `/api/integrations` | `GET` / `POST` | Read masked connector status or save server-side API keys (protected by `GBP_API_SECRET` when set) |

---

## 6. Guardrails & How Other Agents Should Make Changes

### Technical Constraints (Next.js 16 + Node 24)

1. **`cacheComponents: true` & `partialPrefetching: true` (`next.config.ts`):**
   - Any Server Component reading SQLite, `params`, `cookies()`, or `headers()` **must** execute inside a `<Suspense>` boundary. For dynamic routes like `src/app/report/[slug]/page.tsx`, pass `params` into an async child component *inside* `<Suspense>` and `await params` there.
   - Do **not** export `export const runtime = 'nodejs'` or `export const dynamic = 'force-dynamic'` (incompatible with `cacheComponents`).
2. **Native SQLite (`node:sqlite`):**
   - Keep `"node:sqlite"` listed in `serverExternalPackages` inside `next.config.ts`.
   - Always import DB helpers only in Server Components, Route Handlers, or server modules—never in `"use client"` files.
3. **API Keys & Graceful Fallback:**
   - Every AI feature (`audit-agent.ts`, `fix-agent.ts`, `review-agent.ts`, `content-agent.ts`) must keep working deterministically when `callLlmJson()` returns `null`. Never require external API keys for core functionality.

### Extending the Platform

- **Add a new industry vertical:** Add an entry to `VERTICAL_MAP` in `src/lib/agents/gbp-catalog.ts` with `match` regex, `schemaType`, `secondaryCategories`, `recommendedAttributes`, `defaultServices`, `keywordTemplates`, and `qnaTemplates`.
- **Add a new audit check:** Add the check inside `runAuditAgent()` in `src/lib/agents/audit-agent.ts` under one of the 6 `AuditPillarId` groups and adjust `maxScore` weights so total points across all 6 pillars remain `100`.
- **Add a new auto-applicable fix:**
  1. Add the field name to `FixFieldName` in `src/lib/types.ts`.
  2. Generate the `AgentFix` proposal in `src/lib/agents/fix-agent.ts`.
  3. Handle applying the field in `applyAgentFixToBusiness()` inside `src/lib/workspace-service.ts`.
- **Live GBP push** is limited to description, website, and hours. `pushUpdateToGbpApi()` PATCHes the Business Information API only when an OAuth token and a `locations/{id}` are both present. It must report `synced: false` when Google is not actually called. Categories, services, attributes, and JSON-LD stay on the desk. A Places id is not a location resource.

### UI & Design System Rules (`src/app/globals.css`)

- Maintain the **Cartographic / Editorial Survey Ledger** aesthetic:
  - Canvas `--paper` (`#FAF8F4`), elevated `--paper-elevated` (`#FFFFFF`), recessed `--paper-recessed` (`#F2EFE9`), ink `--ink` (`#141917`).
  - Primary accent is `--signal` (`#0F6B4A`); semantic statuses are `--warn` (`#B45309`) and `--critical` (`#B91C1C`).
  - **Do not** introduce purple/violet/indigo gradients, glassmorphism, or aurora blobs.
  - Use `tabular-nums` on all scores, metrics, and counts; keep interactive components crisp (`4px`–`6px` radius) and keyboard-accessible.

### Required Verification After Any Change

Run all four checks before considering any change complete:

```bash
npm test            # Vitest suite (uses :memory: SQLite)
npx tsc --noEmit    # Strict TypeScript check
npm run lint        # ESLint
npm run build       # Next.js 16 production build & Suspense/PPR verification
```
