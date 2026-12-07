# Topic 1 · What Claude is, and the three ways to build with it

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Claude is a language model you call over an **HTTP API**: you send a request over the internet and get a reply back.
- Three levels: the **Messages API** (most control, you write the loop, tools and state), the **Agent SDK** (Claude Code's agent loop as a library in your program), and **Claude Managed Agents** (a pre-built, configurable agent harness that Anthropic runs).
- More control means more work for you; less work means less control.
- Example: a support bot with a custom loop and its own storage uses the Messages API; a bot where you only configure an agent uses Managed Agents.
- Common confusion: Agent SDK and Managed Agents both give a ready agent loop. The difference is *where it runs*: your process or Anthropic's infrastructure.

## In the barbershop
- The barbershop uses the Messages API: `callModel` in [`agent.ts`](../../barbershop/agent.ts) calls it directly, and `runAgentTurn` runs the loop.

## Check yourself
**Q1.** A team wants full control over how the loop picks tools and stores its state. Which level fits best?
A. Messages API, where you write the loop, tools and state
B. Claude Managed Agents, configured with the team's rules
C. Agent SDK, which provides a ready loop with less freedom
D. Claude Code, with the team's rules in a CLAUDE.md file

**Q2.** A team wants Claude Code's agent engine running inside its own server. Which level fits best?
A. Claude Managed Agents, since they run inside the team's server
B. Agent SDK, which runs the loop in the team's own program
C. Messages API, with the Claude Code prompt pasted in
D. Claude Code installed on a laptop, shared by the team

**Q3.** A team does not want to host or run anything; it only wants to configure an agent. Which level fits best?
A. Messages API, since it gives the most control
B. Agent SDK, deployed on the team's own servers
C. Claude Managed Agents, which Anthropic runs for you
D. Messages API, with the loop written by a contractor
