# GBP Signal — AI Google Business Profile Optimization Platform

## Goal
Build a full-stack multi-client Google Business Profile (GBP) audit, optimization, and local SEO agent platform where businesses or agencies upload/enter business details, run a multi-agent audit to uncover missing points and ranking blockers, approve AI-generated fixes (descriptions, categories, services, Q&A, JSON-LD schema, review replies, and Google Posts), and export client-ready audit reports.

## Tasks
- [x] Task 1: Initialize Next.js App Router + TypeScript + Tailwind v4 project with `lucide-react` and SQLite persistence (`node:sqlite` / `zod`) → Verify: `npm run build` succeeds on clean scaffold
- [x] Task 2: Design SQLite schema (`businesses`, `audits`, `agent_fixes`, `reviews`, `gbp_posts`, `qna_items`) and repository layer with realistic multi-client demo seed data → Verify: unit test confirms DB migrations and CRUD operations
- [x] Task 3: Build Multi-Agent Engine (`AuditAgent`, `OptimizationFixAgent`, `ReviewReplyAgent`, `PostContentAgent`, `LocalSeoRoadmapAgent`) with Gemini/OpenAI live support + deterministic 32-point GBP rubric fallback and GBP/Places connector adapter → Verify: agent tests pass for scoring, diff fixes, and review replies
- [x] Task 4: Implement Next.js API Route Handlers (`/api/businesses`, `/api/businesses/import`, `/api/businesses/[id]/audit`, `/api/businesses/[id]/fixes`, `/api/businesses/[id]/reviews`, `/api/businesses/[id]/posts`, `/api/integrations`) with Zod validation → Verify: API endpoints return expected JSON payloads and status codes
- [x] Task 5: Craft editorial Cartographic Ledger UI (`globals.css` tokens, client switcher, 6-pillar health ledger, audit findings table, agent fix diff drawer, review reply studio, posts/Q&A scheduler, local SEO roadmap) → Verify: responsive desktop/mobile layout with zero TypeScript errors
- [x] Task 6: Build Business Intake & File Upload Modal (JSON/CSV/text parser + guided form) and printable/shareable Client Audit Report page (`/report/[slug]`) → Verify: uploading a JSON/CSV profile creates a business, runs audit, and renders `/report/[slug]`
- [x] Task 7: Run test suite, lint, typecheck, production build, and live HTTP smoke checks → Verify: all tests, lint, and `npm run build` pass

## Done When
- [x] User can upload/import or enter business details, run a multi-agent GBP audit, inspect missing points & scores, approve/apply agent fixes, draft/publish review replies & GBP posts, and view/print a client-ready audit report.
- [x] All automated tests, lint, and production build pass cleanly.
