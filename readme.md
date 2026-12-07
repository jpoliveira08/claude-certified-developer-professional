# CCDV-P study plan (Claude Certified Developer – Professional)

Exam facts (from [the exam guide](Claude_Certified_Developer-Professional_Exam_Guide.pdf)): 70 scenario-based multiple-choice questions (60 scored), 120 min, pass = 720/1000, $175, no coding on the exam.
**The exam tests judgment**: "given this situation, which change is best?" So this repo is **theory-first**: each folder's README explains the judgment calls, and its QUIZ checks them. The mock labs were removed (git history keeps them).

Assumptions (tell me if wrong): exam on **10 December**, ~1.5 h/day, beginner level, TypeScript code you run yourself.

## Schedule (17 study days + exam day)

| Day | Date | Folder | Weight |
|---|---|---|---|
| 1-3 | Nov 23-25 | [00-foundations](00-foundations/README.md) (assumed knowledge, don't skip) | – |
| 4-5 | Nov 26-27 | [01-agent-architecture](01-agent-architecture/README.md) | 17% |
| 6-8 | Nov 28-30 | [02-production-integration](02-production-integration/README.md) | **20%** |
| 9 | Dec 1 | [03-observability](03-observability/README.md) | 12% |
| 10 | Dec 2 | [04-debugging-incidents](04-debugging-incidents/README.md) | 10% |
| 11 | Dec 3 | [05-evaluation](05-evaluation/README.md) | 12% |
| 12 | Dec 4 | [06-cost-latency](06-cost-latency/README.md) | 8% |
| 13-14 | Dec 5-6 | [07-guardrails-security](07-guardrails-security/README.md) | 11% |
| 15 | Dec 7 | [08-agent-fleet-ops](08-agent-fleet-ops/README.md) | 10% |
| 16-17 | Dec 8-9 | Review: redo wrong questions, reread "Exam traps" in every folder | – |
| 18 | Dec 10 | **Exam** | |

If you fall behind, cut the optional tasks first, never the "Exam traps" and practice questions. Domains 1-3 + 5 + 7 are ~72% of the exam.

**Stuck on a term?** [glossary.md](glossary.md): one-line meaning plus a link for every jargon word used in the folders.

**How the files are written:** see [STYLE.md](STYLE.md). Modules 00, 01, 04, 05 and 08 have the new beginner-friendly format (big picture, defined terms, worked examples, explained TODOs, model answers). Modules 02, 03, 06 and 07 are still in the old format.

## How each folder works

1. Read the folder's `README.md` (theory). Skip "Exam traps" until the end.
2. Stuck on a term? [glossary.md](glossary.md) has a one-line meaning for each.
3. Take the folder's **`QUIZ.md`** (2-3 exam-style questions per topic; aim for 75%+, the real pass mark is about 72%). A miss tells you which topic to revisit.
4. Last: read "Exam traps" and do the extra practice questions in the README.

## Setup (once)

```bash
cd /Users/joao/learning/ccdv
npm install
cp .env.example .env      # then paste your key into .env (never commit it)
# Node 24 runs TypeScript directly:
npm run check             # type-check everything
node --env-file=.env barbershop/server.ts   # runnable agent app, see barbershop/README.md
```

Get a key: https://platform.claude.com/docs/en/get-api-key

## Admin to do now

- Schedule the exam today: https://anthropic-partners.skilljar.com/path/claude-certified-developer-professional → Register → Pearson. A failed attempt forces a **14-day wait**, which would pass your deadline, so you effectively have one try.
- The ID name must match your registration exactly (guide section 10).
- I could not read the Skilljar page (needs login). If it lists courses/videos, paste the titles and I'll map them to these folders.

## Progress

- [x] 00 foundations
- [x] 01 agent architecture
- [ ] 02 production integration
- [ ] 03 observability
- [ ] 04 debugging & incidents
- [ ] 05 evaluation
- [ ] 06 cost & latency
- [ ] 07 guardrails & security
- [ ] 08 agent fleet ops
- [ ] Review
