# Topic 13 · Agent SDK

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- The **Agent SDK** (`@anthropic-ai/claude-agent-sdk`) is the engine that powers Claude Code, offered as a library you call from your own TypeScript program.
- You get built-in tools, subagents, **sessions** (saved conversations you can resume), hooks and permissions.
- Use it when you want a ready agent loop running in *your* infrastructure, not Anthropic's hosted Managed Agents.
- Example: a backend service calls the SDK from TypeScript to run a coding agent that keeps its sessions.
- Common confusion: the Agent SDK is the topic 5 loop, already written for you. Building the loop by hand shows what it does under the hood.

## In the barbershop
- The barbershop does not use the Agent SDK. `runAgentTurn` in [`agent.ts`](../../barbershop/agent.ts) writes the loop by hand, which is what the SDK gives you ready-made.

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
