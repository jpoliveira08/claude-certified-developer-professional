# CCDV-P study plan (Claude Certified Developer – Professional)

Exam facts (from [the exam guide](Claude_Certified_Developer-Professional_Exam_Guide.pdf)): 70 scenario-based multiple-choice questions (60 scored), 120 min, pass = 720/1000, $175, no coding on the exam.
**The exam tests judgment**: "given this situation, which change is best?" So this repo is **lab-first**: each lab is a small real-world scenario (15-30 min) where you make that judgment call in code, and you read theory only when a lab leaves you stuck.

Assumptions (tell me if wrong): exam on **10 December**, ~1.5 h/day, beginner level, TypeScript labs you run yourself.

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

If you fall behind, cut labs first, never the "Exam traps" and practice questions. Domains 1-3 + 5 + 7 are ~72% of the exam.

**Stuck on a term?** [glossary.md](glossary.md): one-line meaning plus a link for every jargon word used in the folders.

**How the files are written:** see [STYLE.md](STYLE.md). Modules 00, 01, 04, 05 and 08 have the new beginner-friendly format (big picture, defined terms, worked examples, explained TODOs, model answers). Modules 02, 03, 06 and 07 are still in the old format.

## How each folder works

1. Open the folder's `README.md` and look at the **lab table at the top**. Skip the rest for now.
2. Do the labs in order (`labs/NN-name.ts`). Each starts with a SCENARIO, a TASK, and a "done when". Most are **offline** (simulated data, no API key, no cost) and print PASS/FAIL checks; a few call the API.
3. Stuck? Each lab names the README topic to open. Read just that topic (it's a few lines, with an optional 📖 link).
4. Finished? Compare with `labs/ANSWERS.md` (solution + the exam takeaway), then answer the labs' "Questions" comments.
5. Take the folder's **`QUIZ.md`** (2-3 exam-style questions per lab; aim for 75%+, the real pass mark is about 72%). A miss tells you which lab and topic to revisit.
6. Last: read "Exam traps" and do the extra practice questions in the README.

Time check: Domains 3 and 6 have ~2 h and ~1.6 h of labs, a bit over 1.5 h/day. If you run short, do their last lab on a review day.

## Setup (once)

```bash
cd /Users/joao/learning/ccdv
npm install
cp .env.example .env      # then paste your key into .env (never commit it)
# Run a lab (Node 24 runs TypeScript directly):
node --env-file=.env 00-foundations/lab.ts                      # labs that call the API need the key
node 02-production-integration/labs/02-retry-storm.ts           # offline labs don't (no --env-file)
npm run check             # type-check everything
```

Get a key: https://platform.claude.com/docs/en/get-api-key
All labs default to the cheapest model, so the whole course should cost a few dollars at most.

## Admin to do now

- Schedule the exam today: https://anthropic-partners.skilljar.com/path/claude-certified-developer-professional → Register → Pearson. A failed attempt forces a **14-day wait**, which would pass your deadline, so you effectively have one try.
- The ID name must match your registration exactly (guide section 10).
- I could not read the Skilljar page (needs login). If it lists courses/videos, paste the titles and I'll map them to these folders.

## Progress

- [x] 00 foundations
- [x] 01 agent architecture (optional extra labs in 01-agent-architecture/labs/)
- [ ] 02 production integration
- [ ] 03 observability
- [ ] 04 debugging & incidents
- [ ] 05 evaluation
- [ ] 06 cost & latency
- [ ] 07 guardrails & security
- [ ] 08 agent fleet ops
- [ ] Review
