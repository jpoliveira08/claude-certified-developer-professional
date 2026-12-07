# 00 · Foundations (Days 1-3, ~4.5 h)

The Professional exam **assumes** you know this. Each topic below is explained in a few lines, so you can understand it without leaving the page. The 📖 link is optional, for when you want the official detail. Unknown word? [../glossary.md](../glossary.md)

Order matters: each topic builds on the one above it.

## Big picture of this module

- **The area**: the basic building blocks every later module uses. How you talk to Claude over an API, and how that grows into an "agent".
- **What the exam expects**: you already know these without looking. Later questions ("which design is best?") silently assume them.
- **Judgment calls it asks about**:
  - Which level to build on: raw API, Agent SDK, or Managed Agents (topic 1).
  - What your code must do with each `stop_reason` (topic 6).
  - Why cost and context grow every turn (topics 3 and 4).
  - What streaming does and does not fix (topic 7).
- **Running example** (used in the topics below): a support bot asked "Where is my order A-1001?"
  - Claude can't look up orders. It *asks* your code to do it (tool use), your code answers, and Claude writes the reply.
  - Each answer from Claude comes with a `stop_reason` that tells your code what to do next.

## How the topics connect

- **Topics 1-4 = talking to the model**
  - 1 picks *how* you call it, 2 makes the first call, 3 explains why you resend history, 4 explains how that history gets too big.
- **Topics 5-6 = the agent loop**
  - 5 adds tools and the loop; 6 is the signal (`stop_reason`) the loop reads. The **Try it yourself** task at the end builds this loop by hand.
- **Topics 7-10 = shaping the call**
  - Streaming (feel), prompting (content), structured output (format), thinking/temperature (reasoning and randomness).
- **Topics 11-14 = the ecosystem**
  - MCP (shared tool plugs), Claude Code and the Agent SDK (ready-made agents), platforms (where you can run it).
- **Chain to remember**: stateless API (3) → you resend history (3) → history grows (4) → tools add turns (5) → `stop_reason` decides when the loop ends (6).

---

## 1. What Claude is, and the three ways to build with it ✅ Done

**In plain words**
- Claude is a language model you call over an **HTTP API** (you send a request over the internet, you get a reply).
- Anthropic offers it at three levels, from "most control" to "least work":

| Level | What it is | You write | Anthropic runs |
|---|---|---|---|
| **Messages API** | Direct access to the model: send a prompt, get a reply | The prompt, the agent loop, tools, state | The model only |
| **Agent SDK** | A library that gives you Claude Code's ready-made agent loop, tools, subagents and sessions inside *your* program | Your app around it | The model (loop runs in your process) |
| **Claude Managed Agents** | A pre-built, configurable agent harness that runs in managed infrastructure | Configuration | Model + loop + sandbox + sessions |

**Why it matters**: Domain 1 and 8 ask you to pick between these and judge trade-offs (control vs operational burden).

**Small example (support bot)**
- Need a custom loop with your own rules and storage → Messages API.
- Want Claude Code's agent engine inside your own server → Agent SDK.
- Don't want to run anything, just configure an agent → Managed Agents.

**Common confusion**
- "Agent SDK vs Managed Agents": both give you a ready agent loop. The difference is *where it runs* (your process vs Anthropic's infrastructure).

**Your notes**
- Messages API: direct model prompt access
- Claude Managed Agents: pre-built, configurable agent harness that runs in managed infrastructure

📖 https://platform.claude.com/docs/en/intro · Agent SDK: https://code.claude.com/docs/en/agent-sdk/overview · Managed Agents: https://platform.claude.com/docs/en/managed-agents/overview

## 2. Your first call (quickstart) ✅ Done

**In plain words**
- An **API key** is a secret string that identifies your account. Keep it in `.env`, never in code or git.
- One request = "here is the conversation so far, please write the next reply".

**Small example**: one request looks like this:

```ts
const res = await client.messages.create({
  model: 'claude-haiku-5-5',   // which model answers (cheap/fast here)
  max_tokens: 1024,            // hard cap on the length of the REPLY
  system: 'You are terse.',    // optional standing instructions
  messages: [{ role: 'user', content: 'Hi' }], // the conversation so far
});
// res.content = array of blocks (text, tool_use, ...), res.stop_reason, res.usage
```

**Key points**
- The reply is an **array of content blocks** (pieces like text or tool requests), not a string.
- `max_tokens` limits only the output, not your input.
- `usage` tells you how many tokens you were billed for.

**Common confusion**
- "Where is the answer?" It is in `res.content[i].text` for the blocks whose `type` is `'text'`, not in `res.text`.

📖 https://platform.claude.com/docs/en/get-started

## 3. The Messages API is stateless

**In plain words**
- "Stateless" = the server remembers **nothing** between calls.
- To continue a conversation you resend the *entire* history (all earlier user and assistant messages) every time.
- Roles alternate `user` / `assistant`. The `system` prompt is separate from `messages` (topic 8).

**Why it matters**: you will meet these consequences again and again.
- The request grows each turn, so **cost and latency grow**.
- Eventually you hit the context window (topic 4).

**Small example**
- Turn 1 you send: `[user: "My name is Ana"]`. Claude replies "Hi Ana".
- Turn 2, if you send only `[user: "What's my name?"]`, Claude has no idea. You must send all three messages: Ana's first message, Claude's reply, then the new question.

**Common confusion**
- "Doesn't Claude remember me?" Only because *your code* put the old messages back in. The history array is the memory.

**Your notes**
- The Messages API is stateless, which means that you always send the full conversational history to the API.
- With message threads, in beta, the API can keep the conversation, so each later request sends only the new messages. A thread expires 5 minutes after its last request and is deleted no more than 1 hour after its last use.

📖 https://platform.claude.com/docs/en/build-with-claude/working-with-messages

## 4. Tokens and the context window

**In plain words**
- A **token** is a chunk of text, roughly ¾ of a word.
- You are billed per token, and *output* tokens cost more than *input* tokens.
- The **context window** is the maximum number of tokens (your whole input + the reply) the model can handle in one call.

**Why it matters**: long-running agents fill the window up, and Domain 1 is largely about what to do then (compaction, memory, etc.).

**Small example**
- A 12-round research agent where each tool result is ~3000 tokens sends ~38,000 tokens of history on the last call. Every earlier round was paid for again. (Folder 01, topic 4, shrinks exactly this.)

**Common confusion**
- The window counts input *and* output together. A huge prompt leaves little room for the reply.

📖 https://platform.claude.com/docs/en/build-with-claude/context-windows

## 5. Tool use and the agent loop

**In plain words**
- Claude can't run code or call your systems by itself.
- **Tool use** lets it *ask* your code to do something, and your code answers.
- Repeating that ask-and-answer until Claude is done is what people call an **agent loop**.

**The steps**
1. You describe each tool: a `name`, a `description` (Claude reads this to decide when to use it) and an `input_schema` (JSON Schema for the arguments).
2. Claude replies with a `tool_use` block: "call `get_order_status` with `{order_id: 'A-1001'}`" and `stop_reason: "tool_use"`.
3. **Your code** runs the function.
4. You send back a `tool_result` block with the same `tool_use_id`.
5. Claude continues, maybe asking for more tools. Repeat until it answers.

**Small example** (the loop by hand)
- You send: "Where is my order A-1001?" plus the `get_order_status` tool.
- Claude replies with a `tool_use` block (`order_id: 'A-1001'`) and `stop_reason: "tool_use"`.
- Your code looks up the order and finds `'shipped'`. You send back a `tool_result` with `'shipped'`.
- Claude replies with text ("Your order has shipped") and `stop_reason: "end_turn"`. Loop over.

**Rules worth remembering**
- One reply can contain *several* `tool_use` blocks. Answer all of them in one user message.
- Always cap the number of loop turns, or a bug can run up costs forever.
- Tool descriptions are prompts. Vague descriptions cause wrong tool choices.

**Workflow vs agent**
- In a *workflow* your code fixes the steps. In an *agent* the model chooses the next step.
- Workflows are cheaper and more predictable; agents are more flexible. (Folder 01 digs into this.)

**Common confusion**
- "Claude ran my function." No. Claude only *asked*. Your code ran it, and Claude only sees the text you send back.

📖 https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works · https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls

## 6. Stop reasons

**In plain words**
- `stop_reason` says *why* Claude stopped writing, and **your code must branch on it**.
- It is the signal the agent loop (topic 5) reads to decide: loop again, finish, or handle a problem.

| `stop_reason` | Meaning | You should |
|---|---|---|
| `end_turn` | Finished normally | Use the answer |
| `tool_use` | Wants a tool run | Run it, send `tool_result`, call again |
| `max_tokens` | Hit *your* output cap, so the answer is cut off | Raise the cap or ask for shorter; don't blindly retry |
| `refusal` | Model declined | Handle as a safety case, don't retry the same thing |
| others (`stop_sequence`, `pause_turn`, context-window stop) | See the doc | Check the page |

**Why it matters**: this is the single most-tested idea in Domain 2 (see its sample question in the exam guide).

**Small example**
- A JSON report comes back cut off in the middle and `stop_reason` is `max_tokens`. The cap *you* set was too low.
- Retrying the same request cuts it off at the same place. Raise the cap or ask for a shorter report.

**Common confusion**
- `max_tokens` here is *your* output cap, not the model's context window limit. Don't mix the two.

📖 https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons

## 7. Streaming

**In plain words**
- Normally you wait for the full reply, then get it all at once.
- With **streaming**, the API sends the reply piece by piece as it's generated, so a user sees text immediately.
- It improves **time to first token (TTFT)**, the time until the first words appear.

**Small example**
- A reply takes 8 seconds to generate. Without streaming the user stares at a blank screen for 8 seconds.
- With streaming, text starts appearing after about 1 second. It *still* finishes at 8 seconds.

**Common confusion**
- Streaming improves the *perceived* speed. It does **not** make the total time shorter. (Exam favorite, Domain 6.)

📖 https://platform.claude.com/docs/en/build-with-claude/streaming

## 8. Prompting basics

**In plain words**: a prompt is the instructions you give. Clear instructions get better answers.

- Say exactly what task, for whom, in what output format. Vague prompts get vague answers.
- Give 2-3 **examples** when the output format matters.
- Put long documents first and your question last; wrap inputs in XML-style tags like `<document>…</document>` so instructions aren't confused with data.
- **System prompt** = standing rules and role (stable). **User message** = this turn's task. Never put secrets in either.
- Treat prompts like code: version them and test them (Domains 2 and 5).

**Small example**
- Vague: "Summarize this."
- Clear: "Summarize the ticket below in 2 sentences for a support manager. Output plain text.", then `<ticket>…</ticket>`.

📖 https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices

## 9. Structured outputs

**In plain words**
- Asking for JSON in plain words works *most* of the time.
- **Structured outputs** make it guaranteed: you give a **JSON Schema** (a description of the allowed fields and types) and the reply matches it.

**Why it matters**: use it for extraction and for passing data between steps of a pipeline, where a parse error would break the next step.

**Small example**
- Schema: `{ "category": "refund" | "status", "urgent": boolean }`.
- Reply is always parseable, e.g. `{"category":"refund","urgent":true}`, never "Sure! Here's the JSON: …".

**Common confusion**
- Structured output guarantees the *shape*, not that the *content* is true. A well-formed answer can still be wrong.

📖 https://platform.claude.com/docs/en/build-with-claude/structured-outputs

## 10. Thinking, effort, temperature

**In plain words**
- **Thinking/effort**: letting the model reason longer before answering. Better on hard tasks, but slower and costlier. *Effort* is the dial (used again in Domain 6).
- **Temperature**: how random word choice is. Lower = more repeatable. It does **not** make a model safer or more correct. Treat any answer claiming it does as wrong.

**Small example**
- Hard multi-step puzzle → raise effort (more thinking, more tokens, slower).
- Simple classification → low effort. Cheap and fast.
- "Make answers consistent" → lower temperature. "Make answers correct" → *not* temperature; improve the prompt or add checks.

📖 https://platform.claude.com/docs/en/build-with-claude/effort

## 11. MCP (Model Context Protocol)

**In plain words**
- An open standard for plugging tools and data into AI apps, so you don't write a custom integration per app.
- An **MCP server** exposes tools/data (e.g., a GitHub server).
- An **MCP client** (Claude Code, your own app) connects to it and offers those tools to the model.
- Servers run **locally** (started as a process on your machine, "stdio") or **remotely** (over HTTP, needs authentication, which Domain 2 covers).

**Small example**
- Instead of writing your own `get_issue` tool, you connect a GitHub MCP server. Claude now sees its tools, and the tool-use loop from topic 5 works the same way.

**Common confusion**
- MCP is not a new kind of tool use. It is a standard way to *supply* tools to the loop you already know.
- Security note for Domain 7: an MCP server's tool descriptions and results are *untrusted input*.

📖 https://modelcontextprotocol.io/introduction

## 12. Claude Code

**In plain words**
- Anthropic's coding agent that runs in your terminal/IDE.
- You'll hear its extension points constantly:

- **CLAUDE.md**: a markdown file of standing instructions Claude Code reads at the start of a session (project conventions, commands to run).
- **Hooks**: *your scripts* that run automatically at set moments (before/after a tool runs, when a session ends). A "before tool" hook can **block** the action. They are deterministic code, not requests to the model, which is why Domain 7 loves them.
- **Skills**: folders of instructions (and scripts) loaded only when relevant, so they don't bloat context.
- **Subagents**: helper agents with their own context window that return only a result.
- **Plugins**: bundles that package skills, hooks, subagents, MCP servers for sharing.
- **Headless mode**: `claude -p "prompt"` runs once with no human at the keyboard, for scripts and CI (Domain 8).
- **Permissions / settings**: what Claude Code may do without asking; admins can enforce them org-wide (**managed settings**, Domain 8).

**Small example**
- Rule: "never edit files in `/prod`". A **hook** that blocks the edit always works. A line in `CLAUDE.md` is only a request the model might ignore.

**Common confusion**
- CLAUDE.md = advice the model reads. Hooks and permissions = rules your code enforces.

📖 In order: [overview](https://code.claude.com/docs/en/overview) → [how it works](https://code.claude.com/docs/en/how-claude-code-works) → [CLAUDE.md](https://code.claude.com/docs/en/memory) → [hooks guide](https://code.claude.com/docs/en/hooks-guide) → [skills](https://code.claude.com/docs/en/skills) → [subagents](https://code.claude.com/docs/en/sub-agents) → [headless](https://code.claude.com/docs/en/headless) → [MCP](https://code.claude.com/docs/en/mcp)

## 13. Agent SDK

**In plain words**
- The same engine that powers Claude Code, as a library (`@anthropic-ai/claude-agent-sdk`).
- You get built-in tools, subagents, **sessions** (saved conversations you can resume), hooks and permissions, all callable from your TypeScript program.

**When you'd care**: you want a ready agent loop but want it running in *your* infrastructure (vs. Managed Agents, hosted by Anthropic).

**Common confusion**
- It is the topic 5 loop, already written for you. Building the loop by hand (the task at the end of this module) shows what the SDK does under the hood.

📖 https://code.claude.com/docs/en/agent-sdk/overview · https://code.claude.com/docs/en/agent-sdk/quickstart

## 14. First-party vs cloud platforms

**In plain words**
- Claude is sold directly by Anthropic (**first-party** API) and also through **Amazon Bedrock, Google Cloud, Microsoft Foundry**.
- Same models, but *not every feature* (especially **beta** ones, features still being tested) is available on every platform.
- Setup differs too (auth, model names).

**Why it matters**: the exam asks about this when designing fallbacks (Domain 2).

**Small example**
- Your primary uses the first-party API with a beta feature. A fallback on a cloud platform may not have that feature, so the fallback must work without it.

📖 https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock · https://platform.claude.com/docs/en/api/beta-headers

---

## Try it yourself (45 min, optional)

Build the smallest agent loop by hand (topics 2, 5, 6 in code):
- Call `client.messages.create` with one tool, `get_order_status`.
- When `stop_reason` is `tool_use`, run the tool, send back a `tool_result` with the same id, and call again.
- Stop on `end_turn`, and cap the loop at 5 turns.
- Use a fake lookup that returns `shipped`. For "Where is my order A-1001?" the final answer should say the order has shipped.
- Needs an API key (topic 2). Use `claude-haiku-5-5`, the cheap model. Cost is a few cents at most.
- Run it with `node --env-file=.env your-file.ts`.

## Quiz

Then take the **[quiz](QUIZ.md)** (3 exam-style questions).

## Check yourself (answers below)

1. A response has `stop_reason: "tool_use"`. What must your next request contain?
  - Full history, `tool_result`
2. Why does the API need you to resend all previous messages?
  - Because the API is stateless, one request has no clue about the previous one.
3. Name two things that differ between Agent SDK and Managed Agents.
  - Where the loop runs, Agent SDK if managed by us while Managed Agents is hosted in Anthropic sandbox
4. Streaming is on and users still wait 8 seconds for the *complete* answer. Did streaming fail?
  - Nop, stream only impres time to first token, the total reponse time is the same with/without streaming, the different is with streaming you can see chunks of the response instead of getting it all at once, at the end of the proccess time.

<details><summary>Answers</summary>

1. The full history including Claude's assistant message (with its `tool_use` block), followed by a `user` message with a `tool_result` block whose `tool_use_id` matches.
2. It's stateless; the server keeps no conversation. (Which is why context size and caching matter.)
3. Where the loop runs (your process vs Anthropic-hosted sandbox) and who manages sessions/infrastructure (you vs Anthropic).
4. No. Streaming improves time-to-first-token, not total time.
</details>

## Topic checks

Each topic has a short page with 3 questions in [topics/](topics/). Answers (letter per question):

| Topic | Page | Answers |
|---|---|---|
| 1 | [What Claude is](topics/01-what-claude-is.md) | 1-A, 2-B, 3-C |
| 2 | [Your first call](topics/02-first-call.md) | 1-B, 2-C, 3-D |
| 3 | [Stateless API](topics/03-stateless-api.md) | 1-C, 2-D, 3-A |
| 4 | [Tokens and context window](topics/04-tokens-context-window.md) | 1-D, 2-A, 3-B |
| 5 | [Tool use and the agent loop](topics/05-tool-use-agent-loop.md) | 1-A, 2-B, 3-C |
| 6 | [Stop reasons](topics/06-stop-reasons.md) | 1-B, 2-C, 3-D |
| 7 | [Streaming](topics/07-streaming.md) | 1-C, 2-D, 3-A |
| 8 | [Prompting basics](topics/08-prompting-basics.md) | 1-D, 2-A, 3-B |
| 9 | [Structured outputs](topics/09-structured-outputs.md) | 1-A, 2-B, 3-C |
| 10 | [Thinking, effort, temperature](topics/10-thinking-effort-temperature.md) | 1-B, 2-C, 3-D |
| 11 | [MCP](topics/11-mcp.md) | 1-C, 2-D, 3-A |
| 12 | [Claude Code](topics/12-claude-code.md) | 1-D, 2-A, 3-B |
| 13 | [Agent SDK](topics/13-agent-sdk.md) | 1-A, 2-B, 3-C |
| 14 | [Cloud platforms](topics/14-cloud-platforms.md) | 1-B, 2-C, 3-D |
