# 08 · Agent Fleet Operations for Software Delivery (10%, Day 15, ~1.5 h)

> **Read, then quiz.** Read the topics in order. Each is explained in a few lines; 📖 links are optional deeper reading. When you're done, take the **[quiz](QUIZ.md)** (7 exam-style questions) to check what stuck.

## Big picture of this module

- **The area**: running Claude Code and agents on engineering work at the scale of a whole organization, not one developer at one keyboard.
- **What changes at scale**:
  - Many agents work at once, so they can overwrite each other.
  - Agents write code faster than people can review it.
  - Some agents run at night with nobody watching.
  - Hundreds of developers need the same safety rules, which each person cannot be trusted to configure alone.
- **What the exam asks you**: "given this situation, which control fixes it?" The recurring answers:
  - Agents colliding → separate worktrees, disjoint tasks, ordered merges with tests.
  - AI reviewer too eager → shadow mode, calibrate, then gate.
  - Agent with nobody watching → scoped permissions, limits, notification, escalation.
  - Rules must hold for everyone → managed settings, not per-developer settings.
- **Running example** (used in the topics below): a company migrating 200 files to a new library.
  - An orchestrator splits the work into tasks and starts one agent per task, each on its own branch.
  - An AI reviewer comments on every resulting pull request.
  - A nightly agent fixes CI failures on its own.
  - The security team sets the rules for all developers' Claude Code.

## How the topics connect

- **Topic 1 (parallel agents)**: split the migration so parallel agents never edit the same file at the same time.
- **Topic 2 (verification and AI review)**: use numbers to decide when the AI reviewer may block merges.
- **Topic 3 (unattended operation)**: an agent that runs at 3 a.m. needs limits and escalation, so it cannot loop or overspend.
- Order: *produce the changes safely* (1) → *verify them* (2) → *run it without people watching* (3).
- Topic 4 (organization-wide configuration) is covered by the practice questions and the enterprise checklist.

## Topics at a glance

| # | Topic | The exam question it answers |
|---|---|---|
| 1 | Parallel agents for engineering tasks | How do you run many agents without them colliding? |
| 2 | Verification and AI code review | When may the AI reviewer block merges? |
| 3 | Unattended and event-driven operation | What limits and escalation does an agent need when nobody is watching? |
| 4 | Organization-wide configuration | How do you make a rule hold for everyone? |
| 5 | Steering long sessions and feedback loops | How do you keep a long session on track? |

Running **many coding agents** (Claude Code / Agent SDK) on engineering work, with humans supervising. Each topic is explained here; 📖 links are optional. Unknown word? [../glossary.md](../glossary.md).

---

**Topics.** Read them in order.

## 1. Parallel agents for engineering tasks

**In plain words**
- **Fan-out**: split a big task (e.g., migrate 200 files) into **independent** pieces and run one agent per piece in parallel.
- **Git worktree**: a second working folder of the *same* repo on its own branch. Give each agent its own worktree so they can't overwrite each other's files or tests.
- **Decomposition**: cut the work into tasks with clear boundaries and disjoint files (no file in two tasks). Overlapping tasks → merge conflicts.
- **Merge strategy**: integrate branches one at a time, rerun tests after each merge, assign file ownership, finish with an integration step. Parallel branches don't automatically compose.
- **Fleet telemetry**: track success rate, cost per task, retries, time, which agents stall or loop. Many agents failing the same way = shared cause (broken environment, bad prompt, rate limit).

**Why it matters / when you'd care**
- Ten agents in one folder is the classic failure: one agent's edit or half-run test breaks another's.
- Worktrees fix the live clobbering. They do not fix two branches editing the same file; that shows up as a conflict at merge time.

**Example**
- Tasks A (edits `x.ts`), B (edits `x.ts` and `y.ts`), C (edits `z.ts`).
- A and C can run together (wave 1). B waits for wave 2, started after wave 1 is merged.
- After each merge, run the tests.

**Common confusion**
- "No git conflict" does not mean "works". Task A renames a function; task B (different file) still calls the old name. Only tests catch that.

📖 [worktrees](https://code.claude.com/docs/en/worktrees) · [git worktree](https://git-scm.com/docs/git-worktree) · [Agent SDK subagents](https://platform.claude.com/docs/en/agent-sdk/subagents) · [Claude Code Analytics API](https://platform.claude.com/docs/en/manage-claude/claude-code-analytics-api)

## 2. Verification and AI code review

**In plain words**
- When generation outpaces human review, the bottleneck moves to **verification**. Add automated checks (tests, linters, type-check) *and* AI review.
- **Shadow mode**: the AI reviewer comments but doesn't block. Compare its comments with human reviews, measure precision (how many were real issues) and misses, **calibrate**, and only then let it gate merges. Humans stay accountable for what ships.
- **Oversight design**: humans review risk-ranked changes (auth, payments, migrations) rather than everything equally.

**Why it matters / when you'd care**
- A new reviewer that is wrong often will block good PRs. Developers then ignore or bypass it.
- Shadow mode lets you collect the evidence before anyone is affected.

**Example (shadow-review numbers)**
- Week 2: 48 AI comments, 32 real → precision 0.67 (1 comment in 3 is a false alarm), and only 12 PRs. Not ready.
- Week 10: 180 comments, 174 real → precision 0.97, over 60 PRs. Ready to gate, but recall is 0.75, so humans still review.

**Common confusion**
- **Precision** = of the AI's comments, how many were real. **Recall** = of the real issues, how many the AI found. Gate on precision first, because a false alarm blocks work and a miss changes nothing from today.
- Gating does not mean the AI approves PRs. A human still approves.

## 3. Unattended and event-driven operation

**In plain words**
- Agents that run with nobody watching: toward a **goal**, on a **schedule** (nightly dependency updates), or **event-driven** (CI fails → agent investigates → opens a fix PR).
- **Headless mode** (`claude -p "prompt"`) is how Claude Code runs in CI: it takes a prompt, runs, prints a result, and never waits for a human.
- Required: scoped permissions, **budget/turn/time limits**, checkpointing, **notification** of what it did, **escalation** to a human when stuck or risky, a clear "done" criterion.

**Why it matters / when you'd care**
- There is no human to press "stop" or to approve a risky command. The controls must be built into the runner.
- Without them one stuck agent can loop for hours and spend real money.

**Example (unattended limits)**
- Limits: 10 steps, $1.00. A looping agent at $0.01 per step is stopped after 10 steps ($0.10) and a human is paged.
- Without the limit, 4,000 steps would cost $40.

**Common confusion**
- The limits live in the runner around the agent, not in the agent's prompt. A prompt can be ignored; a counter cannot.
- Escalation is not failure. A stuck agent that tells a human clearly is the intended outcome.

📖 [headless](https://code.claude.com/docs/en/headless) · [GitHub Actions](https://code.claude.com/docs/en/github-actions) · [scheduled deployments](https://platform.claude.com/docs/en/managed-agents/scheduled-deployments) · [webhooks](https://platform.claude.com/docs/en/managed-agents/webhooks) · Agent SDK [hosting](https://code.claude.com/docs/en/agent-sdk/hosting) and [session storage](https://code.claude.com/docs/en/agent-sdk/session-storage)

## 4. Organization-wide configuration

**In plain words**
- **Managed settings**: central, admin-enforced settings/policies that users can't override (permissions, hooks).
- **MCP allowlist**: only approved MCP servers (add-on tool servers the agent can connect to) may be used.
- **Telemetry**: org usage/cost through OpenTelemetry (a standard way to export metrics) and the analytics API.
- **Gateway routing**: a central proxy for auth, logging, routing, per-platform consistency.
- **Governance for sharing** prompts, Skills and MCP servers across teams: review for quality and safety first; they run with your permissions, so treat them like code.

**Why it matters / when you'd care**
- A rule that each developer must set up themselves will be skipped by someone. Security needs rules that hold for everyone.

**Example**
- Security wants only 3 approved MCP servers. Admin pushes managed settings with an MCP allowlist; a developer cannot add a 4th, even in their own settings.

**Common confusion**
- Guidelines, emails and "the model will refuse" are not enforcement. Managed settings are.
- A Skill or MCP server shared across the org is code that runs with each user's permissions, so review it before sharing.

**Enterprise rollout checklist** (the five settings the course groups together; each points to content above)
- **Structure and identity**: how orgs, teams and users map to accounts and SSO/SCIM provisioning. Each agent gets its own identity (module 07 §4).
- **Access**: which models, tools and MCP servers each group may use. Managed settings and the MCP allowlist enforce this.
- **Governance**: who approves shared Skills, plugins and MCP servers, and the review bar before sharing.
- **Spend**: per-team or per-tenant budgets and limits (module 06 §3).
- **Visibility**: telemetry and cost dashboards that show who used what (module 03 §1–2).

📖 [set up for your org](https://code.claude.com/docs/en/admin-setup) · [managed settings](https://code.claude.com/docs/en/managed-settings) · [managed MCP](https://code.claude.com/docs/en/managed-mcp) · [monitoring](https://code.claude.com/docs/en/monitoring-usage) · [analytics](https://code.claude.com/docs/en/analytics) · [costs](https://code.claude.com/docs/en/costs) · [plugin security and trust](https://code.claude.com/docs/en/plugins/security) · [managed settings API](https://platform.claude.com/docs/en/api/beta/organization/claude_code/managed_settings/configuration)

## 5. Steering long sessions, feedback loops, and preparing the team

**In plain words**
- **Steering a long session**: check in at the points that matter (plan approval, a sub-result, a risky step) instead of watching every step. Interrupt when the agent drifts, and restart from a checkpoint rather than arguing with a session that has gone off track.
- **Give the agent a feedback loop**: the agent should be able to check its own work with a command it can run (tests, type-check, a build, a script). A loop that checks itself converges; one that only the human can judge does not scale.
- **Team preparation**: agents work as members of the team, so the team needs shared conventions (Skills, CLAUDE.md, review rules) and an agreed owner for each agent's output. This is not an explicit exam objective, so this section is short on purpose.

**Common confusion**
- A long session is not a better session. Context fills up and the agent drifts; a fresh session with a good summary often beats a continued one.
- A feedback loop only helps if the check is trustworthy. A test suite that passes on bad code gives false confidence.

## Exam traps

- Several agents in the *same* checkout.
- Letting AI review block merges on day one.
- Unattended agent with broad permissions and no budget/escalation.
- Per-developer local settings where the scenario needs enforced org policy (answer = managed settings).
- Sharing a Skill/MCP server org-wide without review.

## Hands-on checks (20 min, optional but cheap)

1. In any throwaway git repo: `git worktree add ../wt-a -b agent-a` and `git worktree add ../wt-b -b agent-b`. Edit a different file in each, commit both, then merge both into main one by one. Now edit the *same line* in both and see the conflict. That's the whole lesson.
2. If you have Claude Code installed: run `claude -p "Say hello in one word"` in a terminal. That's headless mode; note it ran with no interaction.

## Practice questions

**Q1.** Ten agents edit the same working directory in parallel and keep clobbering each other. Best fix?
A. Run them sequentially forever. B. Give each agent its own git worktree/branch on disjoint tasks and merge sequentially with tests. C. Tell agents not to touch each other's files. D. Use a bigger model.

**Q2.** A team wants AI code review to block merges starting tomorrow. Best approach?
A. Agree, it's faster. B. Run it in shadow mode, compare against human reviews, calibrate, then gate. C. Never use it. D. Gate only on length of comments.

**Q3.** An agent triggered by CI failures will investigate and open fix PRs unattended. Which design is most important?
A. Maximum permissions so it never blocks. B. Scoped permissions, budget/turn limits, checkpointing, notification, and escalation to a human. C. Disable logging. D. Run it only on weekends.

**Q4.** A security team must ensure every developer's Claude Code can only use approved MCP servers. Best mechanism?
A. Email guidelines. B. Managed settings with an MCP allowlist. C. Each dev edits their own settings. D. Trust the model to refuse.

<details><summary>Answers</summary>

**Q1: B.** Isolation + decomposition + ordered merge with tests.
**Q2: B.** Shadow → calibrate → gate.
**Q3: B.** Unattended means bounded, observable, and escalatable.
**Q4: B.** Enforced, centrally managed policy.
</details>

## Topic checks

Each topic has a short page with 3 questions in [topics/](topics/). Answers:

| Topic | Page | Answers |
|---|---|---|
| 1 | [Parallel agents](topics/01-parallel-agents.md) | 1-B, 2-C, 3-D |
| 2 | [Verification and review](topics/02-verification-and-review.md) | 1-A, 2-B, 3-C |
| 3 | [Unattended operation](topics/03-unattended-operation.md) | 1-C, 2-D, 3-A |
| 4 | [Organization configuration](topics/04-org-configuration.md) | 1-B, 2-D, 3-C |
| 5 | [Long sessions and feedback](topics/05-long-sessions-and-feedback.md) | 1-D, 2-A, 3-B |
