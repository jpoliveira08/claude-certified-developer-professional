# Quiz · 04 Debugging and incident response (7 questions, ~12 min)

Answer before opening each answer. Aim for 6/7.

## Lab 01 · Who broke it

> Terms: **harness** = the code you wrote around the model (builds the prompt, cuts or reformats text). **Supervisor/worker** = one agent delegates subtasks to helper agents and combines their results. **Trace** = the saved record of what each step received and returned.

**Q1.** An agent that looks up live prices answers with a made-up price. The pricing tool call timed out, and the model improvised from nothing. Where is the first fix?
A. Make the system prompt more insistent about accuracy. B. Handle the tool failure explicitly (timeout/retry, and make the agent say it couldn't fetch the price). C. Switch to a larger model. D. Remove the tool.

<details><summary>Answer</summary>

**B.** The origin is the tool, and the harness should surface errors honestly. A/C treat the symptom; D removes the capability.
</details>

**Q2.** A supervisor agent gives a wrong final report even though the worker's output (in the trace) contains the right fact. What do you inspect first?
A. Replace the supervisor model. B. Exactly what the supervisor received at that step: the harness may have truncated or reformatted the worker's output. C. Lower the temperature. D. Add another worker.

<details><summary>Answer</summary>

**B.** If the model never saw the fact, it can't be a model failure. Log what the model actually received.
</details>

## Lab 02 · Flaky failure rate

> Terms: **non-deterministic** = the same input can give different results on different runs. **Failure rate** = failures ÷ runs. **Replay** = run the same saved inputs again.

**Q3.** After a prompt change a teammate reports "it failed once in 20 runs, so it's broken", and another says the old prompt "never fails" (0 of 20). What's the right next step?
A. Revert immediately. B. Keep the change. C. Replay many times (hundreds) on the same inputs for both versions and compare failure rates with their uncertainty. D. Ask the model whether it's reliable.

<details><summary>Answer</summary>

**C.** Non-deterministic systems need rates, and 20 runs can't separate a 1% from an 8% failure rate.
</details>

**Q4.** You suspect a new model version causes about 3% malformed tool calls. How do you confirm it was the model and not the data?
A. Compare today's failures with last month's. B. Replay the same saved inputs against both model versions, many times, holding everything else constant. C. Read three failing traces. D. Ask users.

<details><summary>Answer</summary>

**B.** Same inputs, one variable changed, enough repetitions.
</details>

## Lab 03 · Incident timeline

> Terms: **model alias** = a name that points at a model version and can move to a newer one without your code changing. **Pin** = fix an exact version so it can't move. **Postmortem** = the write-up after an incident. **Regression eval** = a saved test that fails if the problem returns. **σ (sigma)** = standard deviation, how much a normal metric wobbles; mean + 3σ is a common alert line.

**Q5.** Error rate jumps right after a model alias moved to a new version. Users are affected now. What is the best FIRST action?
A. Write a long postmortem. B. Mitigate: pin or roll back to the previous model version, then investigate with traces and evals. C. Wait for more data. D. Rewrite all prompts.

<details><summary>Answer</summary>

**B.** Stop the damage first, diagnose second.
</details>

**Q6 (select TWO).** Which postmortem outputs most reduce the chance of a repeat?
A. A regression eval case that would have caught it. B. An alert that would have fired within minutes. C. A reminder to be more careful. D. Naming who deployed it.

<details><summary>Answer</summary>

**A and B.** They are testable and automated. C and D don't change the system.
</details>

**Q7.** Your alert fires when the 24-hour average error rate exceeds 5%. The incident (8% for 30 minutes) never triggers it. Best improvement?
A. Raise the threshold. B. Alert on a short window against a baseline-derived threshold (e.g. mean + 3σ). C. Remove alerts. D. Alert only on request count.

<details><summary>Answer</summary>

**B.** Long averages dilute short incidents; a short window with a baseline-based threshold catches them quickly.
</details>
