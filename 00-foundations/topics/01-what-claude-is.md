# Topic 1 · What Claude is, and the three ways to build with it

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Claude is a language model you call over an **HTTP API**: your code sends a request over the internet and gets a reply back.
- Three build levels, from most control to least work:
  - **Messages API**: you write the prompt, the **agent loop** (the repeat-until-done cycle, topic 5), the tools and the state.
  - **Agent SDK**: Claude Code's agent loop as a library, running inside *your* program.
  - **Claude Managed Agents**: a pre-built, configurable agent **harness** (the code around the model that builds prompts, runs tools and keeps history) that Anthropic runs for you.
- More control means more work for you. Less work means less control.
- Common confusion: Agent SDK and Managed Agents both give you a ready loop. The difference is *where it runs*: your process, or Anthropic's infrastructure.

## How to spot it in a scenario
- "The team must control how tools are picked, how state is stored, or where each retry happens." This points to the **Messages API**, the only level where you write every piece.
- "Claude Code's engine, inside our own server or program." This points to the **Agent SDK**.
- "We do not want to host or run anything, only configure an agent." This points to **Managed Agents**.
- Claude Code (the terminal or IDE app) shows up as an option. It is a developer product, not a build level for a customer-facing system.

## How to solve it
1. Ask who must own the loop: you, or Anthropic. *Why:* the owner decides who writes retries, stores state and runs the sandbox (the isolated place where tools run).
2. If you need your own rules inside the loop, or your own storage, pick the Messages API. *Why:* only it gives you every step to write.
3. If you want the ready loop but in your own program, pick the Agent SDK. *Why:* you get tools, sessions and hooks without writing them, and you still host it.
4. If you want nothing hosted by you, pick Managed Agents. *Why:* by default Anthropic runs the loop, sandbox and sessions; you only configure. A self-hosted option exists.
- **Rule:** choose the lowest level that gives the control the scenario needs. Each step down the list means more code you own.

## Worked scenario
A support team must save every customer message in its own Postgres database. Its code, not the model, must decide when the bot stops asking for tools. **Question:** which level fits best?
- A. Messages API, where you write the loop, the storage and the stop rule. **Correct.** Your code saves each turn to Postgres and checks `stop_reason` itself.
- B. Managed Agents, configured. **Wrong:** the loop and its state run on Anthropic's side, not in the team's database.
- C. Claude Code with a CLAUDE.md file. **Wrong:** CLAUDE.md is advice for a developer's coding session, not a runtime for a customer bot.
- D. "Save every message to Postgres" in the system prompt. **Wrong:** the model cannot write to your database; only your code can.

## Wrong answers the exam uses
- "Claude Code, since it is the most capable." It is a product, and it does not replace the choice of build level.
- "Managed Agents, since it is the least work." True, but the scenario asked for control, and Managed Agents gives control up.
- "Ask the model to store its own state." The model has no database. Your code stores state.

## In the barbershop
- The barbershop uses the Messages API. `callModel` in [`agent.ts`](../../barbershop/agent.ts) makes the HTTP call, `agentLoop` runs the loop, and `runAgentTurn` starts each customer turn.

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
