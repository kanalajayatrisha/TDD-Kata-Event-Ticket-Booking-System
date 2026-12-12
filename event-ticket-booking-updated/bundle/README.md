# Stubhub Lite: Event Ticket Booking System

A full-stack event ticketing app built for the Incubyte TDD kata. People can register, browse and search upcoming events, book a chosen number of tickets and cancel before the event starts. Admins can add, edit and delete events and add seats.

> **Admin portal:** log in as `admin@example.com` / `Admin@1234` and open the **Manage** tab (regular users do not see it). Screenshots are in the Screenshots section below.

## Features beyond the brief

- **Sort events** by date, price or name (`sort` / `order` on search; the column list is whitelisted, never interpolated).
- **Admin sales dashboard**: revenue, tickets sold, confirmed/cancelled bookings and best sellers (`GET /api/admin/stats`). Only confirmed bookings count as sales.
- **Past events for admins** (`includePast=true`, admin only), so finished events can be reviewed or cleaned up.
- **Session check**: the SPA calls `GET /api/auth/me` on load, so an expired token logs out cleanly and a role change is picked up without logging in again.
- **My bookings**: booking references (`BK-0042`) and All / Confirmed / Cancelled filters with counts.
- **Production safety**: with `NODE_ENV=production` the server refuses to start with a missing/short `JWT_SECRET` or the default admin password.

- **Backend:** Node.js, TypeScript, Express, SQLite (Node built-in `node:sqlite`, file-backed, no native build needed), JWT auth, bcrypt
- **Frontend:** React 19, TypeScript, Tailwind CSS 3, Vite
- **Tests:** Vitest + Supertest (backend, 93 tests); Vitest + Testing Library (frontend, 60 tests: helpers, API client and every page)

## Run it locally

You need Node.js 22.13 or newer (the backend uses the built-in `node:sqlite`, so no C++ build tools are required).

```bash
# 1. Backend (http://localhost:4000)
cd backend
npm install
cp .env.example .env      # optional; sensible dev defaults are built in
npm run dev

# 2. Frontend (http://localhost:5173), in a second terminal
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the backend.

On first start the backend creates `tickets.db`, an admin account and eight demo events.

| Role  | Email               | Password     |
|-------|---------------------|--------------|
| Admin | `admin@example.com` | `Admin@1234` |
| User  | register in the UI  | (8+ chars)   |

Change these with `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `JWT_SECRET` (see `backend/.env.example`). Anyone who registers is a regular user; the role is never read from the request.

## Troubleshooting

If `npm test` crashes with `Bus error` or a native-module error right after `npm install`, a native binary was downloaded incompletely. Delete `node_modules` and run `npm install` again.

## Tests

```bash
cd backend  && npm test          # or: npm run coverage
cd frontend && npm test
```

Full output is in [docs/TEST_REPORT.md](docs/TEST_REPORT.md). Backend line coverage is about 98%, frontend about 89%. Tests use an in-memory SQLite database for speed; the app itself always uses a file database. A fake clock is injected into the app so "event already started" rules are tested without sleeping.

## API

All endpoints except auth need `Authorization: Bearer <token>`. Errors are `{ "error": "message" }`.

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/api/auth/register` | public | `{name,email,password}` |
| POST | `/api/auth/login` | public | returns `{token,user}` |
| GET | `/api/events` | user | upcoming events, soonest first |
| GET | `/api/auth/me` | user | the logged-in user |
| GET | `/api/events/search` | user | `name, venue, category, from, to, minPrice, maxPrice, sort (date\|price\|name), order (asc\|desc)`; `includePast=true` is admin only |
| GET | `/api/admin/stats` | admin | revenue, tickets sold, booking counts, top 5 events |
| POST | `/api/events` | admin | `{code,name,venue,category,date,price,seats}` |
| PUT | `/api/events/:id` | admin | partial update |
| DELETE | `/api/events/:id` | admin | also deletes the event's bookings |
| POST | `/api/events/:id/book` | user | `{tickets}` |
| POST | `/api/events/:id/add-seats` | admin | `{seats}` |
| GET | `/api/bookings/me` | user | newest first, includes event and `cancellable` |
| POST | `/api/bookings/:id/cancel` | owner only | returns tickets to the event |

### Business rules and where they live

- **Unique event code** (case-insensitive): `EventService.assertCodeFree`, plus a `UNIQUE` column. Duplicates return 409.
- **Ticket count**: whole number, at least 1, no more than seats available (400 or 409). Seats never change on a rejected request.
- **No past events**: booking an event whose start has passed returns 409.
- **Booking record**: user, event, tickets, unit price at booking time, total (rounded to cents), booking time, status.
- **Cancellation**: owner only (even admins get 403), before the event starts, once only. Seats return in the same transaction.
- Seat changes and booking rows are written in one SQLite transaction, with a guarded `UPDATE` so seats cannot go negative.

### Design decisions

- Deleting an event cascades to its bookings (the spec does not say otherwise).
- The admin screen lists upcoming events by default; a checkbox adds past ones.
- The session (token and user) is kept in `localStorage`; a 401 from the API logs the person out.

## Structure

```
backend/src   app.ts (wiring) · auth.ts · eventService.ts · bookingService.ts · statsService.ts · config.ts · db.ts · bootstrap.ts · server.ts
backend/tests auth · events · searchExtras · bookings · stats · config · db · bootstrap
frontend/src  App.tsx · api.ts · lib.ts · components/{AuthPage,EventsPage,BookingsPage,AdminPage,ui}.tsx
frontend/tests lib · api · App · AuthPage · EventsPage · BookingsPage · AdminPage
```

Services know nothing about HTTP; routes only translate requests into service calls (single responsibility), and the clock and database are injected (dependency inversion).

## Screenshots

| | |
|---|---|
| ![Login](docs/screenshots/01-login.png) Login / register | ![Events](docs/screenshots/02-events.png) Events with search, filters and sorting |
| ![Sorted](docs/screenshots/03-search-sort.png) Concerts sorted by price | ![Booking](docs/screenshots/04-book-dialog.png) Choosing the number of tickets |
| ![Bookings](docs/screenshots/05-my-bookings.png) My bookings with Cancel | ![Admin](docs/screenshots/06-admin.png) Admin dashboard and event management |
| ![Mobile](docs/screenshots/07-mobile-events.png) Responsive mobile layout | ![Add event](docs/screenshots/08-admin-add-event.png) Admin add-event form |

## My AI Usage

**Tools used:** Claude (Anthropic), through the Claude chat app, in two separate sessions. No other AI tools (Copilot, ChatGPT, Gemini) were used.

**How I used it:**
- **Session 1, first version.** I gave Claude the kata brief and asked it to build the project. It chose the stack (Node, TypeScript, Express, SQLite, React, Tailwind), wrote the backend tests first and then the code to make them pass, built the React UI, and wrote the README and test report. The git history shows red (failing test) commits followed by green (passing) commits.
- **Windows install fix.** `npm install` failed on my machine because `better-sqlite3` needs Visual Studio C++ build tools. I pasted the error back to Claude, which replaced it with Node's built-in `node:sqlite` so no compiler is needed.
- **Session 2, audit and extras.** I handed the partly finished project back to Claude. It audited it against the brief, fixed the missing frontend `test` script, and wrote failing tests first and then the code for: search sorting, admin `includePast`, `GET /api/admin/stats`, `GET /api/auth/me` and the production config guard. It also added the matching UI, component tests, screenshots (captured with Playwright) and documentation.
- **Debugging.** Claude traced a vitest `Bus error` to a truncated native `rolldown` download in `node_modules`; a clean reinstall fixed it, which is why there is a Troubleshooting note.
- **My own part.** I ran the app locally, installed and tested it on Windows, checked the screenshots and the admin screens against the brief, and reviewed the final README and submission files before pushing.

**Reflection:** AI made the biggest difference in speed. Writing the tests first, then the code, and then a full UI would have taken me far longer by hand. It was also useful for catching things I would have missed, such as the Windows build failure and the missing test script. It was not always right the first time: the first version needed fixes after I ran it on my own machine, so I learned to run and read everything rather than trust it. Because every commit with AI help has a co-author trailer and the chats are in `prompts/`, my AI use is open to review. Next time I would write more of the tests and the refactoring myself, so I understand the code well enough to explain every decision in the interview.

Every AI-assisted commit carries a `Co-authored-by:` trailer. The unedited chat history is in [`prompts/`](prompts/).
