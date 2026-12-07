# 01 · Advanced Agent Architecture and Orchestration (17%, Days 4-5, ~3 h)

> **Read, then quiz.** Read the topics in order. Each is explained in a few lines; 📖 links are optional deeper reading. When you're done, take the **[quiz](QUIZ.md)** (6 exam-style questions) to check what stuck.

## Big picture of this module

- **The area**: once you build something that uses Claude to *do things* (not just answer), you must decide how much freedom to give the model, and how to keep it working when runs get long or crash.
- **What the exam asks you**: "given this situation, which design is best?" Four situations come up again and again:
  - Too expensive / too unpredictable → should this be a fixed **workflow** instead of a free-running **agent**?
  - One agent is overloaded → should the work be split across several agents, and what can go wrong?
  - A long run crashes → how do you resume without redoing or duplicating work?
  - The conversation got huge → what do you shrink, and how, without breaking it?
- **Running example** (used in the topics below): a support bot that answers refund and order-status tickets.
  - Workflow = "look up order → apply refund policy → write reply", always in that order.
  - Agent = the model chooses which tool to call next, in a loop, until it decides it's done.

## How the topics connect

- **Topic 1 (workflow or agent?)**: use numbers from logs to decide which kinds of tickets can use the cheaper workflow.
- **Topic 2 (multi-agent)**: when one agent is overloaded, split the work, and watch for what can go wrong.
- **Topic 3 (durable execution)**: what to save so a crashed agent restarts mid-way, and why repeated actions (emails) must be safe.
- **Topic 4 (context and memory)**: shrink a conversation that grew too big, without making the API reject it.
- Order: *decide the architecture* (1, 2) → *make it survive failures* (3) → *keep it from growing too big* (4).

## Topics at a glance

| # | Topic | The exam question it answers |
|---|---|---|
| 1 | Workflow vs agent | When is a fixed workflow better than an agent? |
| 2 | Multi-agent orchestration | When should work be split across agents, and what can go wrong? |
| 3 | Durable execution | How do you resume a crashed run without repeating side effects? |
| 4 | Context and memory | What do you shrink, and how, when the conversation gets huge? |

Each topic is explained here in a few lines; 📖 links are optional deeper reading. Unknown word? [../glossary.md](../glossary.md). Needs the basics (agent loop, tool use, context window) from [00-foundations](../00-foundations/README.md).

---

**Topics.** Read them in order.

## 1. Workflow vs agent: which to build

**In plain words**
- **Workflow**: *your code* fixes the steps (classify → retrieve → draft → check). Cheap, predictable, easy to test.
- **Agent**: *the model* decides the next step in a loop. Flexible, but costlier and less predictable.

**Example (support bot)**
- "Where is my order?" always needs the same two steps (look up tracking, reply). A workflow does it for ~$0.01.
- "Charged twice, my cousin's name is on the card, and change my address after the refund" has no fixed path. An agent (~$0.04) can improvise; a workflow would likely fail.

**How to decide**
- Start with the simplest thing: single call → workflow → agent. Go agentic only when cost/quality *data* show fixed paths fail.
- Move *back* to a workflow when data show most tasks follow one path.
- The decision is made **per kind of task**, from averages in your logs. At runtime a cheap *classifier* step labels each incoming task, then routes it. A wrong label sends a hard task down the rigid path.
- Standardize: one harness/framework per team and reusable patterns, not a new stack per project.

**Common confusion**
- "Agent" doesn't mean "better". It means "model-driven control flow", which you pay for in cost and unpredictability.
- A hybrid is normal: workflow for the common 95%, agent for the unusual 5%.

📖 https://www.anthropic.com/engineering/building-effective-agents

## 2. Multi-agent orchestration

**In plain words**: several agents cooperate on one job instead of one agent doing everything.

- **Supervisor/worker**: one agent plans and delegates; workers handle focused subtasks.
  - Example: a "research" supervisor asks three workers to each read a different source, then merges their findings.
- **Parallel dispatch**: independent subtasks run at once. Faster, but burns more tokens (each worker pays for its own context).
- **Context isolation**: each subagent has its *own* context window and returns only a summary, so the supervisor's context stays small.
  - Risk 1: the summary loses detail.
  - Risk 2: a vague delegation message ("look into the bug") makes the worker solve the wrong problem.
  - Debugging habit: always ask "what exactly did the worker receive, and what exactly did it return?"
- **Inter-agent failures**: a worker returns nothing, the wrong format, or loops forever → add timeouts, max turns and a fallback.
- **Human-in-the-loop (HITL)**: pause for a human's approval before irreversible or high-risk actions (pay, delete, email externally).

**Common confusion**: more agents is not automatically better. Each extra agent adds cost and another place for things to go wrong.

📖 https://www.anthropic.com/engineering/multi-agent-research-system · https://platform.claude.com/docs/en/agent-sdk/subagents · https://platform.claude.com/docs/en/managed-agents/multiagent-orchestration

## 3. Durable execution (agents that run minutes to hours)

**Why it matters**: a long agent run *will* eventually crash (network, deploy, timeout). The goal is to continue from where it stopped, not start over.

- **Checkpoint**: save the state (the message history) after each completed step. **Resume**: load it and continue from the last checkpoint.
- Save only at a **consistent point**: after a `tool_use` has its matching `tool_result`. A saved history ending in a `tool_use` with no result is invalid, and the API rejects it.
- **Idempotent** = doing it twice has the same effect as once. Why you need it: after a crash, the resumed agent may repeat the last tool call.
  - Example: the crash happens *after* the email was sent but *before* the checkpoint was saved. On resume the agent sends it again → the customer gets two emails.
  - Fix: send every email/charge with a **stable idempotency key** that the *receiving service* checks. Use a business key (e.g. `refund-email + order A-1001`), or the `tool_use` id if you saved it *before* running the tool.
  - A key kept only in your own in-memory map is lost in the crash, so it doesn't help.
- **Memory**: short-term = the messages in the context; long-term = stored outside the context (memory tool, files, DB) and loaded when needed.
- **Model version changes**: a saved session resumed on a newer model can behave differently. Re-run your evals; never assume equivalence.

📖 https://platform.claude.com/docs/en/managed-agents/sessions · https://code.claude.com/docs/en/agent-sdk/sessions · https://code.claude.com/docs/en/agent-sdk/session-storage

## 4. Context and memory: when the window or the bill gets too big

**In plain words**
- The API is *stateless*: it remembers nothing, so every turn resends the whole history.
- Long agents therefore get slower and costlier each turn, and eventually overflow the **context window** (the maximum tokens one call can hold).
- Typical culprits: big old tool outputs, or hundreds of tool definitions sent on every request.

Four tools, each for a different cause:

| Technique | What it does | Use when |
|---|---|---|
| **Compaction** | Summarizes older conversation into something shorter | Long chats where continuity matters |
| **Context editing** | Clears stale tool results/thinking from the history | Big tool outputs no longer needed |
| **Memory tool** | Stores facts outside the window, retrievable later | Must survive across sessions |
| **Tool search** | Loads tool definitions on demand | Hundreds of tools bloat every request |

**Cache-safe changes**
- *Prompt caching* lets Claude reuse the already-processed *beginning* ("prefix") of your prompt at a lower price. Full explanation in [folder 06](../06-cost-latency/README.md).
- Editing the system prompt or tool list mid-conversation changes the beginning → the cache no longer matches → cost spike.
- Prefer *appending* new instructions later in the conversation.

**Common confusion**
- Compaction vs context editing: compaction *summarizes* (you keep the gist of everything); context editing *clears* specific stale items (you keep the structure but lose their content).
- Deleting messages by hand is the tempting wrong answer: it can orphan a `tool_use`/`tool_result` pair and it invalidates the cache.

📖 https://platform.claude.com/docs/en/build-with-claude/compaction · https://platform.claude.com/docs/en/build-with-claude/context-editing · https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool · https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool · https://platform.claude.com/docs/en/build-with-claude/context-windows

## 5. Building a tool-using agent step by step (reference)

If the loop still feels fuzzy, this tutorial walks through it: https://platform.claude.com/docs/en/agents-and-tools/tool-use/build-a-tool-using-agent

## Exam traps

- "Add more agents" is rarely the answer. More agents = more cost and more failure surface.
- Deleting old messages manually can break `tool_use`/`tool_result` pairing and the cache. Prefer built-in compaction/context editing.
- Restarting a crashed agent from scratch + non-idempotent tools = duplicated side effects.
- The answer that adds *data-driven* evolution (look at cost/quality numbers first) beats gut-feel rewrites.


## Practice questions

**Q1.** A support pipeline always does classify → retrieve → draft → check. Cost data show 95% of tickets follow this exact path, and a fully agentic version costs 4x with the same quality. What should the team do?
A. Keep the agent and raise the turn limit. B. Move the common path to a fixed workflow and keep an agentic branch for the unusual 5%. C. Add more subagents to parallelize. D. Switch the whole system to a larger model.
My answer: B

**Q2.** A 60-step agent crashes at step 40 and is restarted from scratch, emailing customers twice. Best fix?
A. Increase the HTTP timeout. B. Checkpoint after each completed tool round and make side-effecting tools idempotent. C. Lower the temperature. D. Run two copies for redundancy.
My answer: 

**Q3.** An agent has 200 tool definitions in every request and large, old tool outputs in its history, and is near the context limit. Which approach is best?
A. Delete the first half of the messages. B. Tool search for the catalog plus context editing for stale tool results (memory for durable facts). C. Shorten the system prompt. D. Move to a model with a larger context window and change nothing else.

<details><summary>Answers</summary>

**Q1: B.** Use data to pull a predictable path back into a workflow; keep agentic flexibility only where needed. A/C/D add cost without addressing the finding.
**Q2: B.** Checkpoint + idempotency solves both lost progress and duplicate side effects. A/C/D don't touch either problem.
**Q3: B.** Targets both causes (tool catalog and stale outputs). A can break tool pairing and the cache; C barely helps; D doesn't fix cost and just postpones the problem.
</details>

## Topic checks

Each topic has a short page with 3 questions in [topics/](topics/). Answers:

| Topic | Page | Answers |
|---|---|---|
| 1 | [Workflow vs agent](topics/01-workflow-vs-agent.md) | 1-C, 2-A, 3-D |
| 2 | [Multi-agent orchestration](topics/02-multi-agent-orchestration.md) | 1-B, 2-D, 3-A |
| 3 | [Durable execution](topics/03-durable-execution.md) | 1-D, 2-C, 3-B |
| 4 | [Context and memory](topics/04-context-and-memory.md) | 1-A, 2-B, 3-C |
