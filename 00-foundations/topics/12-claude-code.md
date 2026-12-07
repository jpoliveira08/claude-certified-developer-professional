# Topic 12 · Claude Code

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Claude Code** is Anthropic's coding agent, in your terminal or IDE. Its **CLAUDE.md** file holds standing instructions that Claude reads at session start.
- **Hooks** are your scripts that run at set moments (e.g., before a tool runs). A "before tool" hook can **block** the action, since it is code, not a request to the model.
- **Skills** load only when relevant; **subagents** have their own context window and return only a result; **headless mode** (`claude -p "prompt"`) runs once with no one at the keyboard.
- Example: a "never edit `/prod`" hook always works; the same rule in CLAUDE.md is only a request the model might ignore.
- Common confusion: CLAUDE.md is advice the model reads; hooks and permissions are rules your code enforces.

## In the barbershop
- Set `approval_mode=1` on `/barber`, then ask to cancel a booking: the cancel waits in the Approvals panel even if the model asks for it. That is a code rule, like a hook.

## Check yourself
**Q1.** A team's rule is "never edit files in `/prod`". Which setup enforces the rule reliably?
A. A line in CLAUDE.md asking Claude not to edit `/prod`
B. A skill that describes the `/prod` rule
C. A subagent prompt that says to avoid `/prod`
D. A hook that blocks any edit to `/prod`

**Q2.** Which statement about CLAUDE.md is correct?
A. It is advice the model reads at session start, not a rule your code enforces
B. It blocks tool calls that break a project convention
C. It loads only when the current task matches its description
D. It runs automatically before every tool call

**Q3.** A CI job needs Claude Code to run once on a prompt, with no person at the keyboard. Which feature fits?
A. A subagent, which runs in the background
B. Headless mode, `claude -p "prompt"`
C. A plugin that bundles skills and hooks
D. Permission settings that allow every tool
