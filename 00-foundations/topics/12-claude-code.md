# Topic 12 · Claude Code

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Claude Code** is Anthropic's coding agent, in your terminal or IDE. Its **CLAUDE.md** file holds standing instructions that Claude reads at session start.
- **Hooks** are your scripts that run at set moments (for example, before a tool runs). A "before tool" hook can **block** the action, because it is code, not a request to the model.
- **Skills** are instruction folders that load only when relevant. **Subagents** have their own context window and return only a result. **Headless mode** (`claude -p "prompt"`) runs once with no one at the keyboard.
- Example: a "never edit `/prod`" hook always works. The same rule in CLAUDE.md is only a request the model might ignore.
- Common confusion: CLAUDE.md is advice the model reads. Hooks and permissions are rules your code enforces.

## How to spot it in a scenario
- "A rule must never be broken," or "must be enforced." Use a hook or a permission, not CLAUDE.md.
- "The team's conventions for how the code should look." This is CLAUDE.md, since it is guidance.
- "A nightly job or CI run with no one watching." This is headless mode, and any action that needs approval must be decided beforehand.
- "A long exploration would fill the main context." A subagent keeps that work separate and returns only the result.

## How to solve it
1. Decide: is this advice or an enforced rule? *Why:* advice in CLAUDE.md can be ignored; a hook runs as code and can block the action.
2. Decide where it runs: an interactive session, or headless. *Why:* headless has no person to approve an action, so the rules must be set before the run.
3. For reusable instructions, use a skill; for isolated work, use a subagent. *Why:* a skill loads only when relevant, and a subagent keeps long work out of the main context.
- **Rule:** what must always hold is a hook or a permission. What informs the model is CLAUDE.md, a skill, or a subagent prompt.

## Worked scenario
A team runs Claude Code nightly in CI to update documentation. The rule is "never modify files under `/legal`." A teammate suggests adding that line to CLAUDE.md. **Question:** what is the best setup?
- A. Add the rule to CLAUDE.md and check the CI logs each morning. **Wrong:** CLAUDE.md is advice, so an edit can still happen.
- B. Add a hook for the CI run that blocks any edit under `/legal`. **Correct:** the edit is refused by code before it happens, whatever the model asks for.
- C. Put the rule in a docs skill. **Wrong:** a skill loads only when relevant, so the rule may not be loaded when it matters.
- D. Run the job as a subagent. **Wrong:** a subagent has its own context, not a fence on files.

## Wrong answers the exam uses
- "CLAUDE.md enforces the rule." It is advice the model reads.
- "A skill or subagent keeps the rule." Neither blocks an action.
- "Headless mode means everything is allowed." Headless has no person, so the permissions still matter.

## In the barbershop
- Set `approval_mode` = `1` on `/barber`, then ask to cancel a booking. The cancel waits in the Approvals panel, even if the model asks for it. `needsApproval` and `queueAction` in [`agent.ts`](../../barbershop/agent.ts) enforce this in code, like a hook.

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
