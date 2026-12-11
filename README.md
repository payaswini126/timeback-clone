# Minutely: take your week back

> **Educational clone.** Minutely is a portfolio project inspired by **[Timeback](https://timeback.so/)**, a US startup that helps you "understand where you spend your meetings time". I found it on **[BetaList](https://betalist.com/regions/united-states)** (listing: **https://betalist.com/startups/timeback**). It is not affiliated with or endorsed by Timeback. All code, copy, the name "Minutely", the logo and the artwork are my own. I did not copy any logos, images, trademarks or text from the original. (When I checked on 11 Dec 2026, timeback.so did not respond, so the feature set here follows the BetaList description.)

## What the original does

Timeback describes itself as a personal concierge for your calendar. It sifts through your schedule, shows where your time goes and nudges you towards better choices. It helps you set aside time for your biggest priorities, works out the true cost of your meetings and keeps track of your team's capacity. This clone rebuilds that loop end to end: calendar in, cost and focus analytics, nudges, then a meeting audit that actually changes the calendar.

## Why it matters

- In Microsoft's 2023 Work Trend Index (31,000 workers in 31 countries), **68% of people said they don't have enough uninterrupted focus time during the workday** ([Microsoft WorkLab, *Will AI Fix Work?*, May 2023](https://www.microsoft.com/en-us/worklab/work-trend-index/will-ai-fix-work)).
- In January 2023 Shopify deleted every recurring meeting with three or more people from its calendars, more than **12,000 events, which it said freed up about 322,000 hours a year**. It later added a meeting cost calculator to calendar invites ([Fast Company, May 2023](https://www.fastcompany.com/90888605/shopify-exec-this-is-what-happened-when-we-canceled-all-meetings); [Fortune, Jul 2023](https://fortune.com/2023/07/14/shopify-cfo-meeting-cost-calculator/)).

Calendars show a meeting as one block of time. A one-hour sync with seven people is really seven hours, and with real salaries it has a dollar figure. Minutely makes that visible and gives you one-click fixes.

## Live demo

**https://timeback-clone.vercel.app** (the expected URL once the repo is imported on Vercel)

You don't need to sign up. Each browser gets its own workspace with a SYNTHETIC seven-person team ("Kestrel Labs") and 18 recurring and one-off meetings.

## Features

- **True meeting cost.** Every sitting is priced as the sum of each invited teammate's hourly rate plus guests ($75/h), shown per sitting, per week and per year. Adding a meeting shows the cost live as you pick people and length.
- **Week view.** A Monday to Friday timeline from 08:00 to 18:00. Overlapping meetings get side-by-side lanes and are coloured by type. Pick a person with the pill toggle to see their **focus blocks** (any free gap of 2 hours or more between 09:00 and 17:30, drawn as hatched lime areas).
- **KPIs and capacity.** Weekly cost, person-hours, the share of working hours spent in meetings, focus hours left, and each person's meetings against their own **weekly meeting budget**.
- **Cost by type.** 1:1s, team syncs, planning, reviews, external calls, interviews and social, in dollars and person-hours.
- **Nudges.** Plain-language flags: over budget, no focus block on two or more days, back-to-back hand-offs, meetings outside 09:00-17:30 and the lightest day to protect as a no-meeting day.
- **Meeting audit.** Every recurring series ranked by annual cost, with rule-based suggestions and their exact savings: *shorten* (stand-ups to 15 min, 60 → 45, 90 → 60), *meet every other week* (big weekly syncs and reviews), *trim to 5 teammates* (8+ invitees) and *cancel*. Applying one really changes the calendar, adds to the **time-back counter** (person-hours and dollars a year) and writes to a change log with **undo**.
- **.ics import.** Upload, drop or paste an export from Google Calendar, Outlook or Apple Calendar. The RFC 5545 parser unfolds lines and reads `DTSTART`/`DTEND` or `DURATION`, `RRULE` (daily, weekly, every 2 weeks, monthly, `UNTIL`), `ATTENDEE`/`ORGANIZER` and `STATUS`. Teammates are matched by e-mail and other addresses count as guests. All-day, cancelled and finished events are skipped with a reason. You can preview before importing, and a sample file is included.
- **Team settings.** Edit hourly rates and weekly meeting budgets, or reset the demo workspace.

### Design and motion

The look is cinematic dark with acid-lime accents (Refero families: *Cinematic dark*, *Acid lime accent*, *Monospace & terminal*). It uses a near-black background, lime, lilac, coral, yellow, sky and pink blocks with ink outlines and hard offset shadows, Sora headlines with an Instrument Serif italic word, and JetBrains Mono HUD labels.

- An interactive canvas hero, the **meeting orbit**. A week of meetings circles a lime sundial whose hand follows your cursor. Bubble size is the cost of one sitting and the number is the headcount. Hover a bubble to read its price on the HUD, then click or drag across bubbles to pop them. The time-back counter goes up and the bubbles come back a few seconds later. Scrolling tilts the orbit and speeds it up.
- Mono HUD labels, an edition tag, "Directions", a "Scroll to continue" cue, fade/rise/blur reveals, clip-path wipes, a tilted marquee, a sticky audit section, a frosted nav that shrinks on scroll, View Transitions on data changes, a sliding pill toggle, tilt cards, magnetic buttons, hover morphs on the suggestion pills and bars that grow in.
- WCAG AA contrast, a skip link, labelled meeting buttons ("Daily stand-up, 09:30 to 10:00, $223"), progress bars with ARIA values, keyboard-friendly chips and full `prefers-reduced-motion` support.

The motion helpers are my own small implementations of patterns from the open-source [motion-primitives](https://motion-primitives.com/) library (MIT) and components seen on [21st.dev](https://21st.dev/) (segmented pill toggle, stat cards). I didn't copy any third-party component code. Smooth scroll is [Lenis](https://lenis.darkroom.engineering/) and animation uses [Motion](https://motion.dev/).

## Tech stack

| Layer | Tech |
| --- | --- |
| Client | React 18, TypeScript, Vite, React Router, Motion, Lenis, HTML Canvas, plain CSS |
| Server | Node 24, Express 4, Zod validation |
| Storage | SQLite via Node's built-in `node:sqlite`, at `/tmp/minutely.db`, seeded per workspace on first use |
| Logic | Cadence expansion, interval merging for focus gaps, cost model, rule-based audit with undo, RFC 5545 .ics parser (`server/src/core.ts`, `ics.ts`) |
| Tests | Vitest + Supertest (cadences, focus gaps, classifier, week pricing, audit apply/undo, .ics parsing and import) |
| Hosting | Vercel: static client plus one Express serverless function at `/api` |

## Run locally

```bash
npm install
npm run dev        # API on :4513, web on :4593 (proxies /api)
npm test           # server tests
npm run lint       # type-check client + server
npm run build      # builds the client to client/dist
```

You don't need any environment variables. `.env.example` lists the optional `PORT` and `SQLITE_FILE`, and `MINUTELY_TODAY` (YYYY-MM-DD) pins "today" for tests.

### API

`GET /api/health` · `GET /api/state?week=&member=` · `GET /api/audit` · `POST /api/audit/apply` · `POST /api/changes/:id/undo` · `POST /api/meetings` · `DELETE /api/meetings/:id` · `PATCH /api/members/:id` · `POST /api/import` (`{ ics, dryRun }`) · `GET /api/sample.ics` · `POST /api/reset` (workspace via the `x-workspace` header)

## Deploy on Vercel

Import the repo with **Framework Preset: Other**, **Root Directory** left empty (`./`) and no build, output or install overrides. `vercel.json` sets everything (`npm run build` → `client/dist`, `/api/*` → the Express function, real `robots.txt` and `sitemap.xml`). No env vars are needed. SQLite lives in the function's `/tmp`, so a fresh instance starts again from the seed data.

## Screenshots

| Landing (desktop) | Landing (mobile) |
| --- | --- |
| ![Landing with the meeting orbit](docs/screenshots/landing-desktop.png) | ![Landing on mobile](docs/screenshots/landing-mobile.png) |

| Week view | Meeting audit |
| --- | --- |
| ![Week view with costs and lanes](docs/screenshots/week.png) | ![Audit ranked by annual cost](docs/screenshots/audit.png) |

| Cost ticker | .ics import |
| --- | --- |
| ![Meeting cost sliders](docs/screenshots/cost-ticker.png) | ![Calendar import](docs/screenshots/import.png) |

## Data

The team, rates and meetings are SYNTHETIC demo data for a fictional company. The cost model, focus-gap maths, audit rules, savings and the .ics parser are real and covered by tests. The statistics above come from Microsoft, Fast Company and Fortune as linked.

---

Built by **Payaswini N** ([GitHub](https://github.com/payaswini126) · [Portfolio](https://payaswini-portfolio-seven.vercel.app/)) as an educational clone. Credit for the original product goes to [Timeback](https://timeback.so/).
