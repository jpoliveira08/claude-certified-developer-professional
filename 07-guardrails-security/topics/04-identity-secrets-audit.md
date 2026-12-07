# Topic 4 · Identity, secrets, audit

Module: [07 Guardrails and security](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Each agent has its own identity and short-lived credentials (for example via workload identity federation, a trust setup that issues temporary tokens), not long-lived static API keys.
- Secrets live in a vault (a secret manager), injected at the tool boundary and never in the prompt. Least privilege: each tool gets only the scopes its task needs.
- Permission modes: default asks before risky actions, acceptEdits auto-approves file edits, plan reads and plans without changes, bypassPermissions skips prompts (sandbox only).
- Audit logging records which agent, which tool, what arguments, the result, and the approval.
- Example: a nightly report agent gets a short-lived token that can read one bucket, not a shared admin key in an env var.
- Common confusion: deny rules (rules that block a tool call) beat allow rules, and a hook blocks a call whatever the mode is.

## In the barbershop
- The API key comes from the env file: `new Anthropic()` at the top of [agent.ts](../../barbershop/agent.ts) reads it, so no key is ever in a prompt.

## Check yourself
**Q1.** Three agents in a pipeline all call the billing API with one long-lived admin key stored in CI variables. Which change is the best improvement?
A. Rotate the admin key every month.
B. Give each agent its own identity with short-lived, narrowly scoped credentials from workload identity federation.
C. Rename the variable so the key is harder to find.
D. Paste the key into each agent's system prompt so the model can use it.

**Q2.** An agent needs to call a payments API. Where should the API key come from?
A. The system prompt, so the model knows which key to use.
B. The user's first chat message.
C. The agent's memory file, so it persists between sessions.
D. A vault, injected at the tool boundary so it never enters the prompt or context.

**Q3.** A read-only reporting agent needs to read one dashboard, but its token can also delete records. Which principle is violated, and what is the fix?
A. Audit logging: add more log lines so deletes are visible.
B. Permission modes: switch the agent to bypassPermissions to reduce prompts.
C. Least privilege: narrow the token to the read scope the task needs.
D. Model choice: use a smaller model that is less likely to delete.
