# Topic 4 · Identity, secrets, audit

Module: [07 Guardrails and security](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Each agent has its own identity and short-lived credentials (for example via workload identity federation, a trust setup that issues temporary tokens), not long-lived static API keys.
- Secrets live in a vault (a secret manager), injected at the tool boundary and never in the prompt. Least privilege: each tool gets only the scopes its task needs (a scope is one allowed action on one resource).
- Permission modes in Claude Code (six): default prompts before most edits, shell commands and network requests; acceptEdits auto-accepts file edits and common filesystem commands in the working directories; plan makes no source edits; auto is checked by a classifier, with no routine prompts; dontAsk auto-denies anything that would prompt; bypassPermissions skips prompts, except for actions no mode auto-approves.
- Audit logging records which agent, which tool, what arguments, the result, and the approval. It detects; it does not prevent.
- Example: a nightly report agent gets a short-lived token that can read one bucket, not a shared admin key in an env var.
- Common confusion: rules are checked deny, then ask, then allow, so an allow rule cannot override a deny rule. A hook that blocks a call stops it before permission rules are evaluated.

## How to spot it in a scenario
- Several agents or jobs share one credential (one API key in CI variables, one admin token). Meaning: no per-agent identity; one leak exposes everything and the logs cannot tell agents apart.
- A long-lived secret sits in an env var, a repo, or a prompt. Meaning: it can leak and never expires; move it to a vault and use short-lived tokens.
- The token can do more than the task needs (a read-only agent can also delete). Meaning: least privilege is broken; narrow the scope.
- The proposed fix is rotation, renaming, or a looser mode. Meaning: rotation still shares one key; renaming hides nothing; bypassPermissions skips most prompts.

## How to solve it
1. Ask who is acting: one agent, or several using one identity? Why: a shared identity makes audit and blame impossible.
2. Give each agent its own identity with short-lived, scoped credentials. Why: a stolen token expires and reaches only its scope.
3. Inject secrets at the tool boundary from a vault, not into the prompt or context. Why: the model can repeat what it sees, so a secret in context can leak into output.
4. Narrow scopes to the task's actions and resources (read one bucket, not the whole account). Why: the damage a leaked token can do equals its scope.
5. Pick the narrowest permission mode that lets the task finish, and enforce hard limits with deny rules or hooks. Why: the mode sets the default; deny rules are checked before allow rules, and an allow rule cannot override a deny; a hook can block a call before permission rules are evaluated.
- Rule: the correct answer gives each agent its own identity, short-lived tokens, least privilege, and keeps secrets out of the prompt. Rotation, renaming, or a looser mode is not the fix.

## Worked scenario
A nightly data pipeline runs three agents (extract, transform, publish). All three use one long-lived API key with full project rights, stored as a CI variable. Only the publish agent needs to write, and only to the reports bucket. Which change is best?
- A. Put the key in the prompt so each agent gets it at start. Fails: the key now sits in context and in logs.
- B. Keep the key and rotate it weekly. Fails: all three still share one powerful key between rotations; nothing is narrowed.
- C. Give each agent its own workload identity, with a token that lives only as long as one run (minutes to an hour), and let publish write only to the reports bucket. Best: a publish attempt to touch another resource is refused, and the audit log names the agent.
- D. Set all three agents to bypassPermissions so CI is rarely stopped by prompts. Fails: it skips most checks, the opposite of the goal.

## Wrong answers the exam uses
- "Rotate the shared key more often": still shared, still full rights between rotations.
- "Rename or hide the variable": obscurity, not a control.
- "Put the key in the system prompt": moves the secret into the context where it can be repeated.
- "bypassPermissions to reduce prompts": skips most checks, since it only still prompts for actions no mode auto-approves.

## In the barbershop
- The API key comes from the environment file: `new Anthropic(...)` at the top of [agent.ts](../../barbershop/agent.ts) (line 11) has no key in code; `node --env-file` loads `ANTHROPIC_API_KEY`, so no key is in a prompt.
- Gap to know: the barbershop uses one key for one agent, so it does not show per-agent identity. The exam's answer still applies to multi-agent setups.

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
