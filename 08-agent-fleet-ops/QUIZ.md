# Quiz · 08 Agent fleet operations (7 questions, ~12 min)

Answer before opening each answer. Aim for 6/7.

## Lab 01 · Task split

**Q1.** Ten coding agents edit the same working directory in parallel and overwrite each other's changes. Best fix?
A. Run them one at a time forever. B. Give each agent its own git worktree/branch on tasks that touch disjoint files, then merge in order. C. Tell them in the prompt not to touch each other's files. D. Use a bigger model.

*Words:* a **git worktree** is an extra folder of the same repo on its own branch, so each agent edits its own copy. A **merge** brings one branch's changes into another (usually `main`).

<details><summary>Answer</summary>

**B.** Isolation plus decomposition; a prompt rule (C) isn't enforcement.
</details>

**Q2.** Two parallel branches merge cleanly one after the other. What should you still do before the second merge?
A. Nothing: no conflicts means it's correct. B. Re-run the tests after the first merge (and again after the second); clean merges can still break behavior. C. Skip review. D. Delete the branches.

*Words:* a **merge conflict** happens when two branches changed the same lines; git can't pick a winner. A clean merge only means no such overlap, not that the code still works.

<details><summary>Answer</summary>

**B.** Parallel changes don't automatically compose.
</details>

## Lab 02 · Shadow review

**Q3.** Management wants the new AI code reviewer to block merges starting tomorrow. Best approach?
A. Agree. B. Run it in shadow mode, compare its comments with human reviews, calibrate, then gate. C. Never use it. D. Gate only large PRs.

*Words:* **shadow mode** = the reviewer posts comments but blocks nothing, so you can measure it first. **Gate** = make its result required, so a failure blocks the merge. **Calibrate** = tune it until its numbers are good enough.

<details><summary>Answer</summary>

**B.** Shadow → calibrate → gate, with humans staying accountable.
</details>

**Q4.** In shadow mode the reviewer's comments are real issues only 66% of the time. Why is that a problem for gating?
A. Nobody cares. B. A blocker with low precision stalls developers with false alarms and trains them to ignore or bypass it. C. It needs more recall. D. It makes PRs shorter.

*Words:* **precision** = of the AI's comments, the fraction that point at real issues (66% means 1 in 3 is a false alarm). **Recall** = of the real issues, the fraction the AI found.

<details><summary>Answer</summary>

**B.** Gate on precision first; improve before enforcing.
</details>

## Lab 03 · Unattended limits

**Q5.** An agent that responds to CI failures runs unattended at night. Which design matters most?
A. Maximum permissions so it never blocks. B. Scoped permissions, step/cost/time limits, checkpointing, notification, and escalation to a human. C. No logging. D. Running it only on weekends.

*Words:* **unattended** = running with no human watching, e.g. a CI job at night. **Escalation** = handing the problem to a human. **Scoped permissions** = only the access the job needs.

<details><summary>Answer</summary>

**B.** Unattended means bounded, observable, and escalating.
</details>

**Q6.** The agent hit its step limit. What should the notification include so a human can continue quickly?
A. Only "failed". B. What it was doing and why it stopped, plus links to the branch, checkpoint and logs, and a suggested next step. C. Nothing; it will retry. D. The model's temperature.

*Words:* a **checkpoint** is saved progress, so a human can continue from where the agent stopped.

<details><summary>Answer</summary>

**B.** An escalation should let a human pick up without redoing the work.
</details>

## No lab · Organization-wide configuration

**Q7.** Security requires that every developer's Claude Code can only use approved MCP servers. Best mechanism?
A. Email guidelines. B. Managed settings with an MCP allowlist (centrally enforced). C. Each developer edits their own settings. D. Trust the model to refuse.

*Words:* **MCP servers** are add-on tool servers an agent can connect to. **Managed settings** are admin-set Claude Code settings that users can't override. An **allowlist** names the only items permitted.

<details><summary>Answer</summary>

**B.** Enforced, central policy rather than per-developer choice.
</details>

## Lab 04 · A feedback loop is only as good as its check

**Q8.** An unattended agent fixes a bug and runs the visible test suite, which passes. Its edit special-cased the test input, so the real bug remains. What is the design fix that matters most?
A. Let the agent keep retrying until the visible suite passes. B. Make a hidden check, owned by the team or CI, decide "done", with a retry limit that escalates to a human. C. Remove all tests so the agent cannot game them. D. Raise the model's effort so it doesn't special-case tests.

<details><summary>Answer</summary>

**B.** The visible check gives feedback to the agent, but it can be gamed, so a hidden check must give the verdict. A retry limit with escalation handles the cases the agent cannot fix. Removing tests (C) removes the feedback loop itself.
</details>
