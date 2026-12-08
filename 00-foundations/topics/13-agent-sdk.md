# Topic 13 · Agent SDK

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- The **Agent SDK** (`@anthropic-ai/claude-agent-sdk`) is the engine that powers Claude Code, offered as a library you call from your own TypeScript program.
- You get built-in tools, **subagents** (helper agents with their own context), **sessions** (saved conversations you can resume), **hooks** (your code run at set moments) and **permissions** (rules on what the agent may do).
- It runs in *your* infrastructure. Managed Agents, by default, run on Anthropic's infrastructure (a self-hosted option exists).
- Example: a backend service calls the SDK from TypeScript to run a coding agent, and resumes its saved sessions the next day.
- Common confusion: the Agent SDK is the topic 5 loop, already written for you. Writing the loop by hand shows what the SDK does under the hood.

## How to spot it in a scenario
- The team wants Claude Code's agent engine inside its own app or servers. This points to the SDK.
- The scenario needs to resume an earlier conversation. Sessions are the feature for that.
- Anthropic should host the sandbox and the loop by default. That is Managed Agents, not the SDK.
- The team needs full control of every request and its own loop. That is the Messages API.

## How to solve it
1. Decide where the loop runs: your process (SDK) or Anthropic's (Managed Agents). *Why:* this decides who hosts, scales and stores the agent's state.
2. If it runs in your process, decide whether you need the ready features (tools, subagents, sessions, hooks, permissions) or your own loop. *Why:* the SDK saves you from building those features; a hand-written loop is only worth it for unusual control.
3. Enforce hard rules with hooks and permissions, as in topic 12. *Why:* the same code-enforced rules apply inside the SDK.
- **Rule:** SDK means a ready loop in your own house; Managed Agents means a ready loop in Anthropic's house; the Messages API means you build the house.

## Worked scenario
A backend team needs an agent that refactors code in a customer's repository, resumes the session the next day, and runs inside the team's own cloud network. **Question:** which option fits best?
- A. Agent SDK in the team's backend, using sessions and permissions. **Correct:** the loop runs in the team's service, and the saved session resumes the next day.
- B. Managed Agents. **Wrong:** by default the loop runs on Anthropic's infrastructure, not inside the team's network; the self-hosted option is a separate setup.
- C. The raw Messages API with a hand-written loop. **Wrong:** it could work, but the team would build sessions, tools and permissions itself, for no gain.
- D. Claude Code installed on a laptop. **Wrong:** a person runs it by hand; it is not a service in the backend.

## Wrong answers the exam uses
- "The Agent SDK is a hosted service." It is a library that runs in your program.
- "Managed Agents, since our data must stay in our network." Managed Agents run on Anthropic's infrastructure by default.
- "Write the loop by hand, it is the same thing." It is the same idea, with all the building left to you.

## In the barbershop
- The barbershop does not use the Agent SDK. `agentLoop` in [`agent.ts`](../../barbershop/agent.ts) writes the loop by hand, which is what the SDK gives you ready-made.

## Check yourself
**Q1.** A team wants a ready agent loop with built-in tools and saved sessions, running in its own infrastructure. Which option fits best?
A. Agent SDK, which runs inside the team's own program
B. Claude Managed Agents, which run on Anthropic's infrastructure
C. The raw Messages API, with the loop and tools written by hand
D. Claude Code's terminal app, deployed to a web page

**Q2.** Which statement about the Agent SDK is correct?
A. It is a hosted service that Anthropic runs for you
B. It is a library that gives you Claude Code's agent loop inside your own program
C. It removes the need for an agent loop, since it replaces tool use
D. It works only through a cloud platform such as Bedrock

**Q3.** A developer thinks the Agent SDK uses a different loop from the agent loop in topic 5. What is the best correction?
A. The SDK uses a loop with no tool results
B. The SDK loop is faster because it skips stop reasons
C. The SDK provides the topic 5 loop, already written for you
D. The SDK loop runs only while Claude Code is open
