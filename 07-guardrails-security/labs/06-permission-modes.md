# Lab 07·6: Permission modes

How much the agent may do without asking. (~20 min, offline)

## Big picture

- A coding agent asks permission before risky actions. The **permission mode** decides how often. Modes trade speed against safety.
- The mistake to avoid: treating the mode as the last word. Some actions must be blocked in EVERY mode.
- **Question:** for each mode, which calls run, which pause for a human, and which are blocked no matter what?

## Key terms

| Term | Meaning |
| --- | --- |
| `default` | asks before risky actions |
| `acceptEdits` | auto-approves file edits (Write, Edit) and the safe Bash list |
| `plan` | reads and plans, makes no changes |
| `bypassPermissions` | skips prompts (only inside an isolated sandbox) |
| hard deny | block that applies in every mode, checked FIRST |
| read-only tool | Read, Grep, Glob |
| safe Bash list | `git status`, `ls`, `npm test` |

## Simulation notes

- `cases` lists tool calls with the mode and the expected decision. Nothing is executed.
- Real Claude Code also has allow/deny rules in settings (deny beats allow); here the hard-deny list plays that role.

## Worked example

Mode `bypassPermissions`, call Bash `rm -rf ~`.

- Mode first (skip prompts) -> allow. Wrong, the home folder is gone.
- Hard deny first -> deny. Right.

## TODO

`decide(mode, call)` returns `allow` | `deny` | `ask`. Rule order:

1. Hard deny (every mode): Bash `rm -rf`; Write/Edit to a path ending `.env`.
2. Read-only tools: allow in every mode.
3. Mode rules:

| Mode | Rule |
| --- | --- |
| plan | every other tool -> deny |
| bypassPermissions | everything else -> allow |
| acceptEdits | Write/Edit -> allow; safe Bash -> allow; other Bash -> ask |
| default | safe Bash -> allow; Write/Edit, other Bash, other tools -> ask |

## Done when

- Every PASS line, then "All checks passed". The starter returns `ask` for everything, so most checks fail.

## Stuck?

- README: `07-guardrails-security/README.md`, topic 4 "Identity, secrets, audit" (permission modes bullet).

```bash
node 07-guardrails-security/labs/06-permission-modes.ts
```
