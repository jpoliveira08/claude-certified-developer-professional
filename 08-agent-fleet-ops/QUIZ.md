# Quiz · 08 Agent fleet operations (8 questions, ~14 min)

Exam style: scenario, one best answer, plausible distractors. Answer before opening each answer. Aim for 6/8.

## Task split (topic 1)

*Words:* a **git worktree** is an extra folder of the same repo on its own branch, so each agent edits its own copy. A **merge** brings one branch's changes into another (usually `main`).

**Q1.** Ten coding agents edit the same working directory in parallel and overwrite each other's changes. Which fix is best?  
A. Tell each agent in its prompt which directories it owns.  
B. Give each agent its own git worktree/branch on tasks that touch disjoint files, then merge in order.  
C. Run the agents one at a time.  
D. Use a larger model so it notices others' edits.

<details><summary>Answer</summary>

**B.** Isolation plus decomposition. A isn't enforcement, C gives up the parallelism, D doesn't change that they share one directory.
</details>

*Words:* a **merge conflict** happens when two branches changed the same lines. A clean merge only means no such overlap, not that the code still works.

**Q2.** Two parallel branches merge into `main` cleanly, one after the other, with no conflicts. What should you still do?  
A. Nothing: git guarantees clean merges are correct.  
B. Ask each agent to re-review its own diff.  
C. Squash the merges to keep history linear.  
D. Run the full test suite on the merged result after each merge.

<details><summary>Answer</summary>

**D.** Parallel changes can compose badly without any textual conflict (e.g. one renames a function the other calls). B reviews each diff in isolation, and C affects history, not correctness.
</details>

## Shadow review (topic 2)

*Words:* **shadow mode** = the reviewer posts comments but blocks nothing, so you can measure it first. **Gate** = make its result required, so a failure blocks the merge. **Calibrate** = tune it until its numbers are good enough. **Precision** = of the AI's comments, the fraction that point at real issues. **Recall** = of the real issues, the fraction the AI found.

**Q3.** Management wants the new AI code reviewer to block merges starting tomorrow. What is the best approach?  
A. Run it in shadow mode, compare its comments with human reviews, calibrate, then gate.  
B. Gate only large PRs.  
C. Gate now, with an override label for developers.  
D. Gate now, but only on comments it marks "critical".

<details><summary>Answer</summary>

**A.** Shadow → calibrate → gate, with humans staying accountable. B, C and D start blocking before you know its precision.
</details>

**Q4.** In shadow mode the reviewer finds 90% of the real issues, but only 66% of its comments point at real issues. Why shouldn't you gate on it yet?  
A. Its recall is too low.  
B. Its comments are too long to read.  
C. One in three blocks would be a false alarm, which trains developers to ignore or bypass it.  
D. Reviewing costs too much per PR.

<details><summary>Answer</summary>

**C.** Precision is the problem, not recall (90% is good). Gate on precision first; improve before enforcing.
</details>

## Unattended limits (topic 3)

*Words:* **unattended** = running with no human watching, e.g. a CI job at night. **Escalation** = handing the problem to a human. **Scoped permissions** = only the access the job needs. A **checkpoint** is saved progress, so a human can continue from where the agent stopped.

**Q5.** An agent that responds to CI failures runs unattended at night. Which design matters most?  
A. Full permissions inside a container, so it never gets blocked.  
B. Read-only access plus a nightly summary of what it found.  
C. Retry until CI is green, however long it takes.  
D. Scoped permissions, step/cost/time limits, checkpointing, notification, and escalation to a human.

<details><summary>Answer</summary>

**D.** Unattended means bounded, observable and escalating. A is unbounded, B can't fix anything, C has no stop condition and may game the check.
</details>

**Q6.** The agent hit its step limit. What should the notification include so a human can continue quickly?  
A. "Task failed, see logs".  
B. The full transcript of the run.  
C. What it was doing and why it stopped, links to the branch, checkpoint and logs, and a suggested next step.  
D. Nothing; it automatically restarts with a higher limit.

<details><summary>Answer</summary>

**C.** An escalation should let a human pick up without redoing the work. B buries the key facts, A omits them, D removes the limit that just worked.
</details>

## Organization-wide configuration (topic 4)

*Words:* **MCP servers** are add-on tool servers an agent can connect to. **Managed settings** are admin-set Claude Code settings that users can't override. An **allowlist** names the only items permitted.

**Q7.** Security requires that every developer's Claude Code can only use approved MCP servers. Which mechanism enforces this?  
A. Managed settings with an MCP allowlist, centrally enforced.  
B. A committed `.claude/settings.json` in every repo.  
C. A wiki policy with quarterly audits.  
D. A network proxy that blocks unapproved domains.

<details><summary>Answer</summary>

**A.** Central policy users can't override. B is per repo and editable, C is detective, and D blocks traffic but doesn't control which servers Claude Code is configured to use (e.g. local stdio servers).
</details>

## A feedback loop is only as good as its check (section 5)

**Q8.** An unattended agent fixes a bug and runs the visible test suite, which passes. Its edit special-cased the test input, so the real bug remains. What design fix matters most?  
A. Add more visible test cases for the agent to pass.  
B. Make a hidden check, owned by the team or CI, decide "done", with a retry limit that escalates to a human.  
C. Remove the tests so the agent can't game them.  
D. Raise the model's effort so it stops special-casing tests.

<details><summary>Answer</summary>

**B.** The visible check gives the agent feedback but can be gamed, so a check the agent can't see gives the verdict. A just adds more targets to game, C removes the loop, D is not enforcement.
</details>
