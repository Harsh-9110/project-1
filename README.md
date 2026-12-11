# Gather — Event Ticket Booking System

An event discovery and booking platform for the Incubyte TDD Kata, with a responsive React client, FastAPI REST service, and persistent SQLite database. Customers can discover events, reserve and cancel tickets; organisers manage their catalogue and inventory.

## Architecture

- **React + Vite + Tailwind CSS:** responsive catalogue, date and price filters, ticket totals, booking history, organiser dashboard, keyboard-accessible native dialogs.
- **FastAPI:** typed request validation, JWT bearer authentication, role and ownership checks, clear HTTP errors.
- **SQLite:** WAL mode, foreign keys, unique event codes, nonnegative inventory, and atomic write transactions.
- **Testing:** pytest API tests, concurrent request tests, GitHub Actions, Playwright browser tests.

The booking operation runs in a single SQLite immediate transaction, checking availability and the event start time before decrementing inventory and recording the booking. Cancellation verifies ownership, status and start time, then restores inventory exactly once. Integer minor units (paise, named price_cents and total_cents) avoid floating-point rounding; the total is recorded at the time of purchase. Timestamps are normalized to UTC. Events with active bookings cannot be deleted; events without active bookings are soft-deleted to preserve booking history. These deletion rules are deliberate design choices beyond the minimum specification.

## Run locally

Requires Python 3.11+ and Node.js 22+.

### Backend

```sh
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
export JWT_SECRET="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')"
export ADMIN_EMAIL="organizer@example.com"
export ADMIN_PASSWORD="replace-with-a-strong-local-password"
python -m uvicorn app.main:app --reload --port 8000
```

On PowerShell use `.venv\Scripts\Activate.ps1` and `$env:JWT_SECRET = "..."`, `$env:ADMIN_EMAIL = "..."` and `$env:ADMIN_PASSWORD = "..."`. Keep the JWT key stable across restarts and never commit secrets. Admin credentials bootstrap the organiser on first startup. Ordinary registration cannot create an administrator. Set DATABASE_PATH to choose a different persistent database file.

API docs: http://localhost:8000/docs

Optional: with the same admin environment variables, run `python seed_demo.py` in a second terminal in backend/ to populate fictional sample events.

### Frontend

```sh
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Set VITE_API_URL to the backend API base URL (default http://localhost:8000/api). Set CORS_ORIGINS on the backend if using another frontend origin. Build with `npm run build`. Once the CI-generated lockfile is present, use `npm ci` for reproducible installs.

## API reference

| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| GET | /api/auth/me | Authenticated |
| POST | /api/events | Admin |
| GET | /api/events | Authenticated |
| GET | /api/events/search | Authenticated |
| PUT | /api/events/{id} | Admin |
| DELETE | /api/events/{id} | Admin |
| POST | /api/events/{id}/book | Authenticated |
| POST | /api/events/{id}/add-seats | Admin |
| GET | /api/bookings/me | Authenticated |
| POST | /api/bookings/{id}/cancel | Booking owner |

Search supports name, venue, category, date_from, date_to, min_price_cents and max_price_cents. Booking input: `{"tickets":2}`; seat addition: `{"seats":50}`. Invalid integer counts and ranges return 422; conflicts return 409; permission errors return 403; missing records return 404. Failed operations do not change inventory.

## Test-driven development and verification

This repository is a transparent reconstruction of the same assignment's recovered source ZIP. The ZIP did not contain the earlier Git objects, so the original commit history could not be preserved. The authentication, events and bookings cycles were independently re-executed locally against incremental snapshots and uploaded to this new repository as separate RED, GREEN and REFACTOR commits. These are not claimed to be the original development commits. GitHub Actions independently recorded failing RED runs and a successful final backend run.

```sh
cd backend
python -m pytest -q --cov=app --cov-report=term-missing
```

The final local backend suite passed 29 tests at 99% statement coverage. See [test report](docs/test-report.md) and [GitHub Actions](https://github.com/Harsh-9110/project-1/actions). The React production build passed GitHub CI before the browser test workflow was added. Browser test outcomes are recorded by GitHub Actions; do not assume a pass without checking the run.

To run browser checks locally with ports 8000 and 5173 free and Python dependencies installed in the active environment:

```sh
cd frontend
npm install
npx playwright install chromium
npm run test:e2e
```

## Screenshots

The browser workflow captures genuine screenshots only while executing the application against the test API. Successful runs publish the evidence below; until the files exist, the screenshots are pending. See [screenshots folder](docs/screenshots/) and the browser-evidence artifact on the Actions run.

| Discover | Booking |
|---|---|
| ![Event catalogue](docs/screenshots/discover.png) | ![Booking dialog](docs/screenshots/booking.png) |
| ![Booking history](docs/screenshots/bookings.png) | ![Admin dashboard](docs/screenshots/admin.png) |

Additional views: [Login](docs/screenshots/login.png) and [mobile](docs/screenshots/mobile.png).

## My AI Usage

ChatGPT retrieved the assignment at the candidate's request, designed the architecture, wrote the implementation, authored tests, ran local tests, reconstructed the test-first snapshots and created GitHub commits and CI workflows. It also adapted the recovered UI into reusable React components with a separate API client and drafted this README. AI-assisted commits include a co-authorship trailer. The work is AI-generated assistance, not a claim that the candidate wrote or manually reviewed these changes independently.

AI accelerated implementation and helped identify concurrency and invalid-input cases. A significant limitation was that the recovered ZIP had no Git history. We transparently reconstructed and re-tested the phases instead of inventing the original commits. The candidate should personally review the implementation, add their own genuine reflection, and be prepared to explain it.

**Required before submission:** include every original AI session export or permitted public share link in [prompts/](prompts/README.md). The assistant cannot export the complete history from this environment. The placeholder is not a substitute. Only credentials, personal information and local paths may be redacted under the assignment rules.

## Deployment boundary

This is a local kata, not a production payment system. The optional live deployment has not been verified. For live hosting, configure HTTPS, a stable JWT secret, admin credentials, exact CORS origins, and a durable database volume. Ephemeral serverless storage is not suitable for persistent SQLite. Add rate limiting, monitoring and a migration strategy before real production use.
