# Barbershop booking simulator

A WhatsApp-style booking flow driven by a `claude-haiku-5-5` agent with real API calls.

- Run: `node --env-file=.env barbershop/server.ts` (needs `ANTHROPIC_API_KEY` in `.env`)
- Customer chat: http://localhost:3000 · barber dashboard: `/barber` · observability: `/obs`
- Evals: `node --env-file=.env barbershop/evals/run.ts` (separate DB at `data/evals.db`)
- Data lives in `barbershop/data/` (SQLite, git-ignored). Model and prices are in `config.ts`.
