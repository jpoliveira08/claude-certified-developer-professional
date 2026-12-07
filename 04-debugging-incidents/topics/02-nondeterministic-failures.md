# Topic 2 · Non-deterministic and multi-step failures

Module: [04 Debugging and incidents](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Non-deterministic** means the same input can give different outputs, so "it failed once" may just be bad luck.
- A **failure rate** is failures ÷ runs (5 failures in 500 runs = 1%). Replay saved inputs many times, with and without the suspected change, and compare rates.
- In multi-step runs the symptom often shows up many steps after the cause, so walk the trace **backwards** to the first wrong step.
- **Refusals** are their own failure class: don't retry blindly; first check whether the input legitimately triggered the refusal.
- Example: old config 1% failures, new 8%. At 20 runs each you may see one failure in both and think they are equal; at 500 runs each the gap is clearly real.
- Common confusion: "0 failures in 20 runs" does not mean "never fails". A 1% failure rate gives 0 failures in 20 runs about 82% of the time.

## In the barbershop
- Try **S21 flaky_failure_rate**: run the evals with --runs 5, then watch `vague_time_afternoon`, which shows flakiness across runs. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** After a prompt change, your agent failed 1 of 20 runs. A teammate says the change made it worse. What is the best FIRST action?
A. Revert the prompt now, since one failure proves the change is bad.
B. Replay the same saved inputs many times, with and without the change, and compare failure rates.
C. Declare it fine, since 19 of 20 runs passed.
D. Run the same request once more to see whether the failure repeats.

**Q2.** In a 10-step multi-agent run, the final answer is wrong. The first visible symptom appears at step 9. Where do you look first?
A. Only at step 9, and tune that agent's prompt.
B. Retry the whole run until it gives the right answer, then ship.
C. Raise the temperature on the final agent to see if the answer changes.
D. Walk the trace backwards from step 9 to the first step that went wrong.

**Q3.** The model refuses about 3% of production requests. Your team's first idea is to retry each refused request until it succeeds. What is the best FIRST step?
A. Check whether the input legitimately triggered the refusal, rather than retrying blindly.
B. Retry each refused request up to five times, which is the standard fix.
C. Lower the temperature so the model is less likely to refuse.
D. Increase max_tokens so the model has room to explain itself.
