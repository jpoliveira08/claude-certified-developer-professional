# Quiz · 04 Debugging and incident response (7 questions, ~12 min)

Exam style: scenario, one best answer, plausible distractors. Answer before opening each answer. Aim for 6/7.

## Who broke it (topic 1)

> Terms: **harness** = the code you wrote around the model (builds the prompt, cuts or reformats text). **Supervisor/worker** = one agent delegates subtasks to helper agents and combines their results. **Trace** = the saved record of what each step received and returned.

**Q1.** An agent that looks up live prices answers with a made-up price. The trace shows the pricing tool call timed out and the model then answered from nothing. Where is the most direct first fix?  
A. Add "never guess prices" to the system prompt.  
B. Force the pricing tool with `tool_choice` on every turn.  
C. Handle the tool failure explicitly: timeout/retry, return a structured error, and have the agent say it couldn't fetch the price.  
D. Lower the temperature so the model improvises less.

<details><summary>Answer</summary>

**C.** The failure originates in the tool path, so the harness must surface it honestly. A and D are advisory/probabilistic, and B doesn't help when the tool itself times out.
</details>

**Q2.** A supervisor agent writes a wrong final report, even though the worker's output in the trace contains the right fact. What do you inspect first?  
A. Exactly what the supervisor received at that step, since the harness may have truncated or reformatted the worker output.  
B. Instruct the supervisor to quote worker facts verbatim.  
C. Re-run the worker at higher effort.  
D. Swap the supervisor for a different model.

<details><summary>Answer</summary>

**A.** If the model never saw the fact, it isn't a model failure. B, C and D change things before you know where the fact was lost.
</details>

## Flaky failure rate (topic 2)

> Terms: **non-deterministic** = the same input can give different results on different runs. **Failure rate** = failures ÷ runs. **Replay** = run the same saved inputs again.

**Q3.** After a prompt change one engineer says "it failed once in 20 runs, it's broken" and another says the old prompt "never fails" (0 of 20). What is the best next step?  
A. Revert now: one failure proves a regression.  
B. Keep the change: 1 in 20 is within noise.  
C. Run 20 more times per version and decide on the larger totals.  
D. Replay hundreds of runs per version on the same inputs and compare failure rates with their uncertainty.

<details><summary>Answer</summary>

**D.** 20 runs can't separate a 1% from an 8% rate, and 40 barely can either. A and B decide on noise, and C is the same underpowered test.
</details>

**Q4.** You suspect a new model version causes about 3% malformed tool calls. How do you confirm the model, rather than the data, is responsible?  
A. Compare today's failure rate with last month's.  
B. Read 50 failing traces and look for a common pattern.  
C. Replay the same saved inputs against both versions, many times, holding everything else constant.  
D. Check the provider's status page for incidents.

<details><summary>Answer</summary>

**C.** Same inputs, one variable changed, enough repetitions. A mixes in changes in traffic and data, B has no control group, D is unrelated to your outputs.
</details>

## Incident timeline (topic 3)

> Terms: **model alias** = a name that points at a model version and can move to a newer one without your code changing. **Pin** = fix an exact version so it can't move. **Postmortem** = the write-up after an incident. **Regression eval** = a saved test that fails if the problem returns. **σ (sigma)** = standard deviation, how much a normal metric wobbles; mean + 3σ is a common alert line.

**Q5.** Error rate jumps right after a model alias moved to a new version. Users are affected right now. What is the best FIRST action?  
A. Start a postmortem document while collecting data.  
B. Roll back to the last known-good prompt version.  
C. Pin the previous model version to stop the damage, then investigate with traces and evals.  
D. Write an eval for the new behavior and wait for it to confirm the cause.

<details><summary>Answer</summary>

**C.** Mitigate first, diagnose second. B changes something that did not change (the prompt), and A and D delay mitigation.
</details>

**Q6 (select TWO).** Which postmortem outputs most reduce the chance of a repeat?  
A. A note reminding engineers to review deploys more carefully.  
B. An alert that would have fired within minutes of the error-rate jump.  
C. A regression eval that reproduces the failure and runs before every release.  
D. A checklist item asking engineers to "check dashboards after deploy".

<details><summary>Answer</summary>

**B and C.** They are automated and testable. A and D depend on people remembering.
</details>

**Q7.** Your alert fires when the 24-hour average error rate exceeds 5%. An incident ran at 8% for 30 minutes and never triggered it. What is the best improvement?  
A. Raise the threshold to 8%.  
B. Lower the threshold to 2% on the same 24-hour average.  
C. Alert on error count instead of error rate.  
D. Alert on a short window against a baseline-derived threshold (e.g. mean + 3σ).

<details><summary>Answer</summary>

**D.** Long averages dilute short incidents. B just trades missed incidents for false alarms, C breaks as traffic changes, A makes it worse.
</details>
