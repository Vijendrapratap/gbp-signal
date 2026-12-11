# GBP Signal

Multi-client Google Business Profile (GBP) audit, optimization, and local SEO agent platform built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4, and Node's built-in `node:sqlite`.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Two demo businesses are seeded automatically on first load (*Apex Dental & Implant Studio* and *Harbor Roasters & Sourdough*).

## Key Features

- **Business Intake & Upload:** Import GBP Takeout JSON, CSV, or key-value text exports, enter details via guided form, or search live via Google Places API.
- **6-Pillar GBP Audit Agent:** Scores profiles 0–100 across Identity & Categories, Keywords & Relevance, NAP & Local Schema, Reputation & Reviews, Media/Posts/Q&A, and 3-Pack Attributes, plus a Keyword Gap Matrix, Competitor Benchmark, and 30-Day Local SEO Roadmap.
- **Fix Agent Workbench:** Generates side-by-side diffs (`Current` vs. `Agent Proposal`) for 750-char descriptions, secondary categories, service catalogs, attributes, UTM-tracked website links, 7-day hours, and `LocalBusiness` JSON-LD schema—with 1-click apply and immediate score recalculation.
- **Review Reply Studio:** Drafts tone-matched replies (`Warm & Local`, `Professional`, `Service Recovery`) with natural local keyword weaving and bulk drafting.
- **Google Posts & Q&A Studio:** Generates weekly GBP Updates, Offers, and Events plus pre-seeded customer FAQs.
- **Client Audit Report:** Printable/shareable executive report at `/report/[slug]`.

## Configuration (Optional)

The platform runs out of the box with a local 32-point GBP Expert Rubric. Add optional keys in the UI (**Connectors** modal) or `.env.local` to enable live AI synthesis and Google APIs:

| Variable | Purpose | Default |
|---|---|---|
| `GBP_DB_PATH` | SQLite database file path | `./data/gbp-signal.db` |
| `GEMINI_API_KEY` | Live Gemini (`gemini-2.5-flash`) agent synthesis | Local rubric |
| `OPENAI_API_KEY` | Live OpenAI (`gpt-4o-mini`) agent synthesis | Local rubric |
| `GOOGLE_PLACES_API_KEY` | Live Google Places API v1 lookup | Disabled |
| `GBP_ACCESS_TOKEN` | Direct Google Business Profile OAuth sync | Staged locally |

## Documentation

- [Platform Flow, Features & Agent Engineering Guide](./docs/PLATFORM_ARCHITECTURE.md)
- [Project Plan](./gmb-agent-platform.md)

## Verification

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```
