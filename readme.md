# CCDV-P study repo (Claude Certified Developer – Professional)

Theory-first study material for the Claude Certified Developer – Professional exam. The exam is scenario-based and tests judgment: "given this situation, which change is best?" Each topic folder explains those judgment calls in its `README.md`, and its `QUIZ.md` checks them.

## Repo layout

| Folder | Topic |
|---|---|
| [00-foundations](00-foundations/README.md) | Core API, tool use, streaming, structured outputs, MCP, Claude Code, Agent SDK |
| [01-agent-architecture](01-agent-architecture/README.md) | Workflows vs agents, multi-agent orchestration, durable execution, context and memory |
| [02-production-integration](02-production-integration/README.md) | Failure classification, throughput, production MCP, change management, RAG grounding |
| [03-observability](03-observability/README.md) | Traces, metrics and logs, SLOs and alerting, cache performance, quality drift, privacy |
| [04-debugging-incidents](04-debugging-incidents/README.md) | Finding the origin of failures, nondeterministic failures, incident response |
| [05-evaluation](05-evaluation/README.md) | Offline and online evaluation, choosing metrics, LLM-as-judge, keeping suites valid |
| [06-cost-latency](06-cost-latency/README.md) | Cost anatomy, prompt caching, routing and batch budgets, latency |
| [07-guardrails-security](07-guardrails-security/README.md) | Prompt injection, lethal trifecta, layered guardrails, identity and secrets, red teaming |
| [08-agent-fleet-ops](08-agent-fleet-ops/README.md) | Parallel agents, verification and review, unattended operation, org configuration |

Other files:

- [glossary.md](glossary.md): one-line meaning and link for each jargon term used in the folders.
- [STYLE.md](STYLE.md): how topic READMEs and quizzes are written.
- [exam-mindmap.html](exam-mindmap.html): visual overview of the exam domains.
- [lib/](lib/): shared helpers (API client, pricing, simulation).
- [barbershop/](barbershop/README.md): runnable agent app with its own evals.

## How to study a folder

1. Read the folder's `README.md`. Leave the "Exam traps" section for last.
2. Look up unfamiliar terms in [glossary.md](glossary.md).
3. Take the folder's `QUIZ.md` and revisit any topic you miss.
4. Read "Exam traps" and work through the extra practice questions in the README.

## Setup

```bash
npm install
cp .env.example .env      # then add your API key to .env (never commit it)
# Node 24 runs TypeScript directly:
npm run check             # type-check everything
node --env-file=.env barbershop/server.ts   # runnable agent app, see barbershop/README.md
```

Get an API key: https://platform.claude.com/docs/en/get-api-key

The official exam guide is in [Claude_Certified_Developer-Professional_Exam_Guide.pdf](Claude_Certified_Developer-Professional_Exam_Guide.pdf).
