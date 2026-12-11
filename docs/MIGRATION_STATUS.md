# BOOK-YOUR-SHOW migration

This branch implements the revised brief for the same assessment. Main preserves the previously verified FastAPI/SQLite Gather version. No prior commit history is rewritten. Existing Python files, JavaScript frontend and screenshots are legacy reference material until replaced; they are not evidence of the TypeScript application.

Phase 0: scaffold TypeScript/Express, Prisma, PostgreSQL service, CI, lint/typecheck/build, hooks and commit template. CI outcomes must be checked before proceeding. No feature results or coverage are claimed for the new stack yet.

Next: commit authentication integration tests, verify RED on the real PostgreSQL service, then implement and verify GREEN. Follow with event CRUD, search, bookings and concurrency, safe smart search, API docs, frontend, accessibility, reporting and deployment instructions.

Decisions: use BOOK-YOUR-SHOW as the name (the brief also mentions Mela); use the actual AI tool's name ChatGPT in co-authorship instead of falsely attributing this session to Codex; do not publish private interview notes on a public branch. Keep all original AI exports untouched.
