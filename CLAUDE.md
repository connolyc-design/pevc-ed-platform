# PEVC Ed Platform — Build Spec

Dec 19, 2026 · Connoly Chavez

## How to work in this repo (for Claude Code)

- This file is the source of truth. If a request conflicts with it, ask before changing the plan, then update this file.
- Build one feature at a time, end to end (migration, server logic, UI, a test), in the order under "Build plan and timeline". Show a working result before starting the next feature.
- All schema changes go through Supabase migrations in `supabase/migrations/`. Never edit the production database by hand.
- Enforce permissions with row-level security, not only in the UI.
- Never commit anything in `content/raw/`, `.env*` or real member data. Use seed data with fake names for development.
- Follow the Design section for colours, type and components; the colour tokens live once in the Tailwind theme (`@theme` in `src/app/globals.css`, since Tailwind v4 has no config file) and are used everywhere through utility classes.

## Repo notes

- **Commands:** `npm run dev`, `npm run build`, `npm test` (Vitest unit tests), `npm run test:db` (SQL permission tests in `supabase/tests/`, run against a local database after `npx supabase start` or `npx supabase db reset`).
- **Next.js 16:** request handling lives in `src/proxy.ts` (the old `middleware`), and Cache Components are on, so any component that reads the session sits behind a `<Suspense>` boundary. Read `node_modules/next/dist/docs/` before using an unfamiliar API.
- **Components:** shared UI is in `src/components/ui.tsx`, written to the Design section. shadcn/ui can be added later; its registry was unreachable when the repo was set up.
- **Setup and accounts:** see `docs/setup.md`. Moving the accounts to a new owner (and the yearly VP Ed handover): `docs/handover.md`.

## Overview

The PEVC Ed Platform is one logged-in website where \~20 Michigan PEVC freshmen get everything for the education program: curriculum, homework, attendance, a historical interview question bank, practice drills and mock interviews. Version 1 must be live for the first session in mid-January 2027. It is built by Connoly Chavez (VP of Education) with Claude Code; Shruthi Swaminathan co-runs the Ed program as a content admin.

**Goal:** by fall 2027, every member walks into sophomore recruiting having covered every technical module, done graded homework on each, and practiced on real questions from the firms they apply to.

**Success criteria for v1 (mid-January):**

- Every freshman signs in with their umich.edu Google account; no one outside the roster gets in.
- Week 1 materials, homework and attendance run entirely through the site, with no Google Drive links.
- Admins see attendance and homework completion for every member on one page.

**Out of scope for v1:** recruiting tracker, alumni directory, mobile app, payments, public pages beyond a login screen.

## Roles and permissions

There are three roles. A user’s role is stored on their profile row, and every permission is enforced in the database with Supabase row-level security, not only hidden in the UI.

| Role | Who | Can do |
| --- | --- | --- |
| Admin | Connoly, Shruthi | Everything: manage roster and roles, publish modules and homework, see all grades and attendance, edit the question bank, run imports |
| Grader | Upperclassmen who mock and grade (\~5–8) | Grade assigned homework, fill mock scorecards, see the members assigned to them, read all content and answer keys |
| Member | Freshmen (\~20) | See published content, submit homework, check in to sessions, practice, book mocks; see only their own grades, scores and attendance |

**Access rules:**

- Sign-in is allowed only for emails on the roster table. An admin adds emails (paste a list or upload a CSV); unknown umich.edu accounts see a “not on the roster” page.
- Answer keys and interviewer keys are visible to Admins and Graders always, and to Members only after the homework due date or after the mock is done.
- Members never see other members’ grades, scores or submissions.

## Tech stack, auth and deployment

The stack is Next.js on Vercel with Supabase for the database, auth and file storage. All three have free tiers that cover a 30-person club, and Claude Code builds well with them.

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript | One codebase for pages and server logic |
| UI | Tailwind CSS + shadcn/ui | Clean components without design work |
| Database | Supabase Postgres | Relational data (members, submissions, grades) with row-level security |
| Auth | Supabase Auth, Google provider | umich.edu runs on Google, so no passwords |
| File storage | Supabase Storage (private buckets) | Homework uploads and decks, served by signed URLs |
| Hosting | Vercel, connected to GitHub | Every push to `main` deploys; pull requests get preview links |
| Email (Phase 2) | Resend | Due-date reminders and grade notifications |

**Auth flow:**

1. User clicks “Sign in with Google”. The Google OAuth client passes `hd=umich.edu` so only Michigan accounts appear.
2. On callback, the server checks the email against the `roster` table. Not on it: sign out and show the “not on the roster” page.
3. First sign-in creates a `profiles` row with the role from the roster.

**Environments:** one Supabase project for production and one for development, so testing never touches real grades. Schema changes go only through Supabase migrations checked into the repo.

**Domain:** start on the free `*.vercel.app` address; a custom domain (about $12/year) can be added later without code changes.

**Claude Code setup:** this spec lives in the repo as `CLAUDE.md`, with a `docs/` folder for the data model and content plan. Each feature is built end to end (database, server, UI, test) before the next one starts.

## Design

The platform follows the look of the Michigan PEVC website: deep navy, white, an editorial serif for headlines and a clean sans-serif for everything else. A muted gold accent is added for highlights and progress, used sparingly so the site reads as calm and professional.

### Colour tokens

| Token | Hex | Use |
| --- | --- | --- |
| `navy-900` | #0F1F3D | Sidebar, login hero overlay, footer |
| `navy-700` | #1B2F55 | Primary buttons, active nav item, headings on light backgrounds |
| `navy-500` | #3A5283 | Links, focus rings, secondary buttons |
| `slate-300` | #A9B4C8 | Eyebrow labels and secondary text on navy |
| `paper` | #F7F6F2 | App background (warm off-white) |
| `white` | #FFFFFF | Cards, text on navy |
| `ink` | #1A1F2B | Body text |
| `gold-500` | #C2A14D | Accent only: progress bars, streaks, “due soon” badges, the active module |
| `success` / `warning` / `danger` | #2E7D5B / #B7791F / #B3423A | Grades, attendance status, overdue work |

### Type

- **Headlines:** Playfair Display, 600 weight, for page titles, module names and the login hero (the PEVC site’s serif style).
- **UI and body:** Inter, 400/500/600, for navigation, tables, forms and body text.
- **Eyebrow labels:** Inter, 12–13 px, uppercase, letter-spacing 0.2em, `slate-300` on navy or `navy-500` on light backgrounds, as in “STEPHEN M. ROSS SCHOOL OF BUSINESS”.
- **Numbers:** Inter with tabular figures in grade tables, scores and drills, so columns line up.

### Layout and components

- **Login page:** full-screen Ross building photo under a `navy-900` overlay at about 80% opacity, the PEVC wordmark top left, “PEVC Education” in Playfair, one solid white “Sign in with Google” button. Same feel as the club homepage.
- **App shell:** fixed `navy-900` sidebar with the wordmark, nav items in white Inter and a gold left bar on the active item; content area on `paper`.
- **Navigation (Connoly, Dec 20):** Dashboard, Homework, Resources, Attendance, Historicals / bank-specific mocks (shown locked to members until unlocked), plus Roster for admins. There is no Curriculum tab; module pages stay reachable from links.
- **Buttons:** square corners (2 px radius), like the club site. Primary = solid `navy-700`; secondary = 1 px outline; on navy backgrounds, solid white and white outline.
- **Cards and tables:** white, 1 px `#E3E1DA` border, 4 px radius, no heavy shadows. Thin hairline rules separate sections, echoing the short divider lines on the PEVC homepage.
- **Motion:** subtle only: 150 ms fades and hover states, no bouncing.
- **Responsive:** every member page works on a phone (check-in and flashcards are mostly used on phones); admin pages are designed for laptops.
- **Accessibility:** text contrast at least 4.5:1 (gold is never used for text on white); visible focus rings.

**Assets needed:** the official PEVC wordmark as SVG and one licensed or club-owned Ross building photo for the login page.

## Features by phase

Phase 1 is the minimum for the first session; Phase 2 makes the site the main place members practice; Phase 3 is added before fall 2027 recruiting.

### Phase 1 — live by the first session (mid-January)

1. **Sign-in and roster.** Google sign-in limited to the roster; admin page to add, remove and re-role members; profile with name, class year and photo from Google.
2. **Dashboard.** Members see this week’s session, homework due, their attendance % and missing work. Admins see a roster table: attendance %, homework submitted / graded, flags for anyone below 75% attendance or with 2+ missing assignments.
3. **Curriculum.** Modules in order (Accounting, EV & Equity Value, Valuation, DCF, M&A, LBO, Restructuring, Behaviorals). Each module page has its deck, readings, notes, homework and linked practice questions. Admins can publish a module on a set date.
4. **Homework.** Admin creates an assignment with instructions, attachments (student version), due date and rubric. Members handwrite their homework and upload it as a PDF; one resubmission allowed before the deadline. Graders score against the rubric and leave comments. The answer key unlocks for members after the due date.
5. **Attendance.** Each session has a check-in page shown on the projector: a QR code with a 6-character code that changes every 30 seconds. Members scan it or type the code while signed in. Admins can mark excused absences and fix records by hand.
6. **Resource library.** Every file searchable and filterable by module and type (deck, guide, cheatsheet, answer key).

### Phase 2 — February to April

1. **Question bank.** Every historical and curriculum question in one searchable table, filtered by firm, round, topic, difficulty, and technical vs. behavioral. Admins and graders see answers; members see answers after attempting. Historical firm questions stay locked to members until an admin unlocks them (see Content plan).
2. **Practice mode.** Flashcards that show missed questions more often (spaced repetition), plus timed technical drills with numeric answers graded automatically within a tolerance.
3. **Mock interviews.** Graders publish open slots; members book them. The grader fills a digital version of the current superday mock scoresheet. Members see their score history by category.
4. **Progress page.** Per member: modules completed, homework scores, mock scores over time, practice accuracy by topic, weakest topics.
5. **Notifications.** Email reminders 48 hours before a due date and when a grade is posted.

### Phase 3 — summer 2027, before recruiting

1. **Firm pages.** One page per firm: its historical questions by round, process notes and timeline, written by admins.
2. **Recruiting tracker.** Each member logs applications, interview stages and deadlines; admins see where the class stands.
3. **Alumni and networking directory.** Former members by firm and group, with opt-in contact info.

## Data model

The database has 16 tables in three groups: people, program and question bank. Every table has `id` (uuid), `created_at` and `updated_at`; the table below lists only the other key fields.

| Table | Key fields | Notes |
| --- | --- | --- |
| `roster` | email, role, cohort, active | Who may sign in; the source of a new user’s role |
| `profiles` | user\_id, email, full\_name, role, cohort, avatar\_url | One per signed-in user |
| `cohorts` | name (e.g. “Class of 2030”), year | Lets next year’s VP Ed start a new class without losing this one |
| `modules` | slug, title, position, summary, publish\_at | Accounting, DCF, LBO, …; `position` is the teaching order (`order` is a reserved word in SQL) |
| `resources` | module\_id, title, type, storage\_path or url, visibility | type = deck / reading / guide / notes / cheatsheet / answer\_key / interviewer\_key; visibility = members / staff (library keys are always staff) |
| `sessions` | cohort\_id, module\_id, title, starts\_at, location | One per meeting |
| `attendance` | session\_id, user\_id, status, method, checked\_in\_at | status = present / excused / absent; method = qr / manual |
| `checkin_codes` | session\_id, code, expires\_at | Rotating 30-second codes |
| `assignments` | module\_id (optional), title, instructions, due\_at, rubric (json), student\_file, key\_file | key\_file unlocks after due\_at; Homework 1–10 are created as standalone slots |
| `submissions` | assignment\_id, user\_id, storage\_path, submitted\_at, version | Latest version is graded; version 1 or 2, accepted only before due\_at |
| `grades` | submission\_id, grader\_id, score, rubric\_scores (json), comments | One per graded submission |
| `questions` | prompt, answer, type, topic, subtopic, difficulty, quantitative, source, source\_ref, label, status | The question bank; see the content plan |
| `question_appearances` | question\_id, firm, round, recruiting\_year, group | Where a question was asked; one question can appear at many firms |
| `practice_attempts` | user\_id, question\_id, correct, confidence, next\_review\_at | Drives spaced repetition (Phase 2) |
| `mock_slots` / `mock_scores` | grader\_id, member\_id, starts\_at, firm\_style; scores by category (json), notes | Phase 2 |

**Storage:** two private buckets. `materials` holds decks, resources and assignment files (admins upload; members download only what they may see, keys after the due date). `submissions` holds homework at `<assignment id>/<user id>/<file>`. Files are served through `/files/...`, which checks access and redirects to a one-minute signed URL.

**Enums:**

- `questions.type`: technical, behavioral, market, deal, firm\_fit, case.
- `questions.topic`: accounting, ev\_equity\_value, valuation, dcf, ma, lbo, restructuring, behavioral, markets.
- `questions.difficulty`: basic, intermediate, advanced.
- `questions.label`: verbatim, adapted, original (same labels Jacob’s registries use).
- `questions.status`: draft, reviewed, published. Only published questions are shown to members.

## Content plan

All content enters the site through a repeatable import pipeline, never by hand-uploading into the database. Raw files stay outside the app; scripts turn them into reviewed, anonymized JSON; a seed script loads that JSON. Next year’s VP Ed reruns the same scripts with new files.

### Source inventory

The inputs are the five emails from Jacob Harleton (Dec 19, 2026) plus three Google Drive files.

| Source | Files | Becomes on the site |
| --- | --- | --- |
| Historical question banks | 2024, 2025, 2026 Questions.xlsx: one tab per firm, rows by round; about 1,560 filled cells across 28 firms (2026 holds about 1,330) | Question bank with firm, round and year tags (Phase 2); firm pages (Phase 3) |
| Education decks | Six MIBC Ed decks: Accounting, Valuation, DCF, M&A, LBO, Restructuring | Module decks, rebranded; their answered questions seed the curriculum bank |
| Answered question guide | Technical Interview Question Guide (89 answered questions, already debranded and corrected) + its build notes | First published questions in the bank, with verified answers |
| Question registries | LBO Part 1 and Part 2 registries + answer verification logs | Question rows with difficulty, concept, source and label already filled in |
| Homework and mocks | MA2 homework (student + key), MA2 Mock 1 (interviewee + key), MA2 cheatsheet and source grid; Jefferies, PWP, Evercore Mock 2 interviewer keys; hard qualitative mock set 2 answers | Assignments with locked answer keys; mock templates for graders |
| Weekly decks | Week 2 Accounting, Week 2 office hours (pptx); Week 1 deck and Mock Sets 1A, 2A (Google Drive) | Session materials for weeks 1–2 |
| Third-party guides | BIWS Core Concepts, EV/Equity Value, Restructuring, Core Mastery; 400 Question Guide; RedBook | Admin-only reference library; source of adapted questions |

**Still missing:** email 5 of 6 never arrived, and the three Google Drive files must be exported as .pptx/.docx. Both are requested from Jacob before the import runs.

### Pipeline

1. **Raw.** All source files go in `content/raw/`, which is listed in `.gitignore` and never committed. The repo stays private.
2. **Extract.** One script per source type. The xlsx parser reads each firm tab, fills the round label down, and splits multi-question cells on line breaks and numbering (“1.”, “2.”). PDF and pptx parsers pull slide text and any printed question/answer pairs.
3. **Anonymize.** Every extracted record passes the anonymization rules below; flagged records go to a review queue.
4. **Classify.** A script sends each question to the Claude API to suggest type, topic, subtopic, difficulty and quantitative yes/no. Suggestions are stored as `draft`, never auto-published.
5. **Deduplicate.** Near-identical prompts (“TMAY”, “Tell me about yourself”, “Walk me through yourself”) merge into one canonical question with many `question_appearances`, so members can see that a question came up at 12 firms.
6. **Review.** An admin page lists draft questions with the raw text beside the cleaned text. Approve, edit or reject; approved rows become `reviewed`. Quantitative answers must be checked before `published`, following Jacob’s verification-log practice.
7. **Seed.** `content/clean/*.json` is loaded with `npm run seed`, which upserts by a stable key so reruns never duplicate rows.

### Anonymization rules

No personal names and no other club’s names appear anywhere on the site. Firm names stay, since they are what members filter by.

- **Club names:** no other Michigan club is named anywhere in the site’s materials: decks, notes, homework, mocks, answer keys or historical questions. This covers MIBC and “MIBC Ed” and every other campus club or organization. Mentions are removed, or replaced with “PEVC” where the sentence needs a name. Decks are re-exported as “PEVC Ed — \[Module\]” with neutral styling, the way Jacob’s v2 guide already did. The import blocks publishing any record that still contains a name on the club blocklist.
- **Student names:** names of the people who wrote the notes or are mentioned in them (for example “Sarah’s questions”, “Merrick (across 3 screeners)”, “Kevin gives you $25”) are removed. In a question’s text, a name becomes a role or a generic name: “Kevin gives you $25 a year” becomes “Someone gives you $25 a year”.
- **Interviewer names:** removed. “Interviewed by \[name\], an MD in sponsors” keeps only “MD in sponsors”.
- **Identifying asides:** details that point to one student (“bc IOE #twin”, “tailored to my engineering background”, a hometown or major) are cut. Useful process notes are kept but rewritten neutrally (“Interviewer leaned on LBO questions”).
- **How:** a name list (roster names, known club names) plus Claude flagging capitalized words that look like people. Every flagged record needs a person to approve it; a record with an unresolved flag cannot be published.
- **Raw text** is never stored in the production database, only the cleaned version.

### Historical questions start locked

The historical question banks (2024–2026 firm and round questions) are hidden from members when the platform launches. Admins and graders can see and use them from day one; members cannot see the questions, the firm pages or any count of them.

- A single admin switch, **Unlock historicals**, opens them to members, either for the whole cohort or one firm at a time. The planned unlock is before sophomore recruiting, once the technical modules are done.
- While locked, curriculum questions (from the decks, guide and registries) are fully available, so members learn concepts first instead of memorizing firm questions.
- The lock is enforced with row-level security on `question_appearances` and on questions whose only source is a historical bank, not just hidden in the UI.

### Module mapping

| Module | Deck | Homework / mock | Question sources |
| --- | --- | --- | --- |
| Accounting | Accounting deck, Week 2 Accounting | Week 2 office hours | Guide (19), historicals, 400Q, Core Concepts |
| EV & Equity Value | Valuation deck (EV part) | — | Guide, EV/Equity Value guide, historicals |
| Valuation | Valuation deck | — | Guide (10), historicals |
| DCF | DCF deck | — | Guide (13), historicals |
| M&A | M&A deck | MA2 homework, MA2 Mock 1, cheatsheet | Guide (22), MA2 source grid, historicals |
| LBO | LBO deck | LBO Part 1 and 2 homework and mocks | Guide (11), LBO registries (Part 1 = 63 items), historicals |
| Restructuring | Restructuring deck | — | Guide (14), BIWS Restructuring, historicals |
| Behaviorals and fit | Week 1 deck | Mock Sets 1A, 2A; hard qualitative set 2; firm mocks (Jefferies, PWP, Evercore) | Historicals (behavioral, firm fit, deals, markets) |

## Build plan and timeline

Phase 1 takes about three and a half weeks and finishes two days before the first session, which is assumed to be Jan 13, 2027 until the date is set.

*Chart: Phase 1 is built and tested in time for the first session (Phase 1 build plan · 5 workstreams, 1 milestone)*

**Build order and definition of done for each step:**

1. **Setup, sign-in, roster (Dec 20–23).** Repo, Supabase dev and prod projects, Vercel deploy, Google sign-in limited to umich.edu, roster check, admin roster page. Done when a test account not on the roster is refused and Connoly signs in as admin on the live URL.
2. **Curriculum, resources, homework (Dec 26–Jan 2).** Module pages, resource library, assignment creation, file upload, grading with rubric, answer key unlock. Done when a full homework cycle (post, submit, grade, unlock key) works end to end.
3. **Attendance and dashboards (Jan 3–6).** Rotating QR check-in, manual edits, member dashboard, admin roster table with flags.
4. **Import week 1–2 content (Jan 4–8).** Rebranded decks, Week 1 and 2 materials, MA2 homework as the template assignment. Historical questions are imported in Phase 2.
5. **Test with graders (Jan 8–11).** 3–4 upperclassmen act as members and graders on phones and laptops; fix what breaks; load the real roster.

**After launch:** the question bank import, anonymization review and practice mode run in February; mock booking and scorecards in March; Phase 3 over summer 2027.

## Open questions

- [ ] Exact date and weekly time of the first session.
- [ ] Week-by-week order of modules for the semester (needed for publish dates).
- [ ] Which upperclassmen are graders, and which members each one grades.
- [ ] Email 5 of 6 from Jacob, and the Week 1 deck and Mock Sets 1A and 2A exported from Google Drive.
- [ ] Whether the club holds BIWS or other licenses that allow sharing those files with members.
- [ ] Attendance policy: what counts as excused, and what attendance % members must keep.
- [ ] Site name and whether to buy a custom domain.
- [ ] Who owns the Supabase, Vercel and GitHub accounts long term (a club account is better than a personal one for handing over to the next VP Ed).
