# Product Council

Build the foundation of "Product Intelligence OS", a decision-support tool used by senior product and business leaders (VPs, Directors, CPOs) to review evidence-backed feature decision briefs. Supabase is already connected and ALL tables, policies and storage already exist. Do NOT create or modify any tables, migrations, RLS policies or edge functions.

DESIGN DIRECTION: "board paper", not "startup app"

It must feel like a well-typeset briefing document from a top consultancy or the Financial Times: calm, authoritative, typographic, information-dense yet spacious. It must NOT look like a typical AI-generated app.

Strictly avoid: gradients, glassmorphism, glows, drop shadows, purple/blue "AI" palettes, emoji, pill-shaped everything, hero illustrations, card-grid dashboards, bouncy animations, marketing copy, and the words "AI-powered", "magic" or "supercharge".

Typography (Google Fonts):

- Headings/display: "Newsreader" (serif) 400/500, slightly tight tracking at large sizes.

- UI and body: "IBM Plex Sans" 400/500.

- Figures, IDs, citations: "IBM Plex Mono". Tabular numerals for all numbers.

- Section labels: IBM Plex Sans 11–12px, uppercase, letter-spacing 0.08em, colour --ink-2.

- Type scale: 40 / 28 / 22 / 18 / 16 / 14 / 12.

Colour tokens (CSS variables + Tailwind theme; use nothing else):

--paper #F6F4EF (app background), --surface #FFFFFF, --ink #16181D, --ink-2 #5B5F66, --ink-3 #8A8F98, --rule #DCD8CF, --rule-strong #BDB8AC, --accent #1F3A5F (deep navy: links, primary buttons, focus rings).

Semantic: --go #2F5D46, --conditions #8A6A1F, --evidence #4A5568, --nogo #7A1F2B, --contested #5A4E7C. Use these only as text, dots, or 1px borders over an 8% tint of the same colour, never as large solid fills.

Layout and components:

- Separate content with 1px hairline rules (--rule) instead of boxed cards. When a container is needed: white surface, 1px --rule border, 4px radius, no shadow.

- Left navigation rail, 232px, on --paper with a 1px right rule: serif wordmark "Product Intelligence OS" (17px) at top; nav items Portfolio, Commission a brief; the user's email and "Sign out" at the bottom. Active item = --ink text with a 2px navy left rule; others --ink-2.

- Content column max-width 1160px, 48px side padding, vertical spacing in multiples of 8.

- Buttons: primary = navy fill, white text, 4px radius, 36px tall; secondary = white with 1px --rule-strong border; tertiary = text link in navy. No icons in buttons unless essential.

- Icons: lucide-react, 16px, stroke 1.5, used sparingly.

- Tables: no zebra stripes, hairline row dividers, 48px rows, right-aligned numbers, uppercase small-caps headers.

- Status: small-caps text preceded by a 6px dot. No pills.

- Motion: only 150ms colour/opacity transitions; respect prefers-reduced-motion.

- Accessibility: WCAG AA contrast, visible navy focus rings, full keyboard navigation, never colour alone.

- Dates like "23 Sep 2026". Copy is concise and executive, bottom line first.

SHARED VOCABULARY (put in a shared constants file)

verdict → label: go "Proceed", go_with_conditions "Proceed with conditions", need_more_evidence "Evidence required", no_go "Do not proceed". Colours: go --go, go_with_conditions --conditions, need_more_evidence --evidence, no_go --nogo.

status → label: draft "Draft", queued "Queued", ingesting "Reading evidence", analysing "Council analysing", reviewing "Cross-review", scoring "Scoring", synthesising "Drafting brief", evaluating "Assurance checks", ready "Awaiting decision", decided "Decided", failed "Failed".

confidence 0–100 → High ≥75, Medium 50–74, Low <50. Reusable <Confidence> component: mono number, "· Medium", and a thin 48px bar.

BUILD NOW

1. Auth with Supabase (email/password and Google). Sign-in page: split layout. Left 55% on --paper: large Newsreader statement "Decisions, with the evidence attached." and subtitle "Evidence-graded feature briefs for product leadership." Right: a quiet sign-in form on white. All other routes require sign-in.

2. App shell with the left rail.

3. Portfolio page at "/":

- Small-caps date, then "Portfolio" in Newsreader 40px.

- One row of four figures separated by vertical hairlines (NOT cards): "Awaiting decision" (evaluations with status ready), "In preparation" (statuses queued through evaluating), "Decided this quarter" (decisions with decided_at in the current quarter), "Leadership override rate" (percentage of decisions where overrode_ai = true, or "—"). Figures in Newsreader 32px, labels in small caps.

- Filter links: All · Awaiting decision · In preparation · Decided (active one underlined).

- "Decision register" table from evaluations left-joined with decisions: Feature (feature_title in Newsreader 16px), Recommendation (verdict label with coloured dot, or "—"), Confidence (<Confidence>), Status, Commissioned (created_at), Decision (pm_verdict label or "—"). Clicking a row: status draft → /new?id=<id>, otherwise /evaluations/<id>.

- Empty state: Newsreader line "No briefs yet." and a secondary button "Commission a brief".

4. Placeholder pages for /new and /evaluations/:id (title only; built in later steps).

Tables (read-only here):

evaluations(id, user_id, feature_title, problem, target_users, hypothesis, decision_needed, prepared_for, status, error, verdict, overall_confidence, created_at)

decisions(id, evaluation_id, pm_verdict, overrode_ai, reason, decided_at)

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d41b1bf1-e965-4592-a22d-7d2e03d9877a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
