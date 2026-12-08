# Topic 2 · Non-deterministic and multi-step failures

Module: [04 Debugging and incidents](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Non-deterministic** means the same input can give different outputs on different runs, so "it failed once" may be bad luck. Changing the **temperature** (a sampling setting that controls how random word choice is) does not establish identical output, so measure the rate instead.
- A **failure rate** is failures ÷ runs (5 failures in 500 runs = 1%). Measure it by replaying the same saved inputs many times, with and without the suspected change.
- A rate from few runs is noisy. Its spread is about √(rate × (1 − rate) ÷ runs). At 20 runs, 1% reads as 1% ± 2.2% (anywhere from 0% to about 3%). At 500 runs it reads as 1% ± 0.45%.
- In **multi-step** runs (several model and tool calls), the symptom often appears late. Walk the trace **backwards** to the first wrong step.
- **Refusals** (the model declines a request) are their own class. Check the input before retrying.
- Common confusion: "0 failures in 20 runs" does not mean "never fails". A 1% failure rate gives 0 failures in 20 runs about 82% of the time (0.99²⁰ ≈ 0.82).

## How to spot it in a scenario
- **"Failed once in 20 runs", "sometimes", "about 8% of calls".** Signal: the question is about a rate. One trace cannot answer it.
- **Two people reach opposite conclusions from a few runs** ("it's broken" vs "it never fails"). Signal: both samples are too small to decide.
- **A long chain: a supervisor, a 10-step run, or a wrong final answer whose first symptom is late.** Signal: the cause is earlier than the symptom.
- **"The model refused" or a refusal-rate number.** Signal: a separate failure class. Do not treat it as a random glitch to retry.
- **A change was made (prompt edit, moved model alias, new tool description) and the team argues about whether it helped.** Signal: you need before and after rates on the same inputs.

## How to solve it
1. **Save the inputs that reproduce the case.** Keep the customer message, the prompt version, the exact model version, the settings and the tool results. Why: without them you cannot replay the case, and a rate needs the same inputs run again.
2. **Replay the same saved inputs many times, for each version.** Count failures ÷ runs. Why: the rate is the number you compare; a single run is one sample.
3. **Compare the two rates with their spread.** Act only when the ranges do not overlap. Why: a real change shows as a gap larger than the noise; a small gap needs more runs.
4. **For multi-step failures, walk the trace backwards.** Start at the wrong final answer and move earlier until you find the first step whose output was wrong. Why: later steps only pass the error on. Then apply topic 1.
5. **For refusals, check the input before retrying.** Ask whether the request legitimately triggered the refusal. Why: retrying a legitimate request might pass by luck and hides the design problem.
- **Rule:** compare rates on the same saved inputs, act only when the gap is larger than the spread, and trace multi-step failures back to the first wrong step.

## Worked scenario
A refund bot's tool-call prompt was edited. The team replays the same 200 saved refund messages on each version once: the old version gives 4 malformed tool calls (2%), the new one gives 12 (6%). A teammate says "I ran the new one once and it worked, so it's fine." The spread at 200 runs is about ±1% for 2% and ±1.7% for 6%, so the ranges are 1% to 3% and 4.3% to 7.7%.

What is the best next step?
- A. Ship the new version, since one run worked. Wrong: one success says almost nothing when the failure rate is 6%.
- B. Run 10 cases twice on each version and compare. Wrong: 20 runs cannot separate 2% from 6%.
- C. Keep the replay on the 200 saved messages and compare the rates. Best: the ranges do not overlap, so the new version is really worse. Expected result: the new prompt is reverted or fixed, and the 6% rate is re-measured.
- D. Blame the model provider and wait. Wrong: the gap was measured on your own inputs, so the cause is in your change.

## Wrong answers the exam uses
- **"One success (or one failure) settles it."** Tempting, because one vivid trace is easy to remember. The rate is what matters.
- **"Retry until it passes, then ship."** Tempting, because it hides the failure rate. For refusals and multi-step runs it also hides the cause.
- **"Look at the last step, where the wrong answer appears."** Tempting, because the symptom is there. The first wrong step is usually earlier.
- **"Lower the temperature and it's fixed."** Tempting, but a changed setting proves nothing about the rate. Measure the rate again after the change.

## In the barbershop
- Try **S21 flaky_failure_rate**: `node --env-file=.env barbershop/evals/run.ts --runs 5`. Each case shows how many of the 5 runs passed (for example `3/5`). Mixed results are marked flaky. `vague_time_afternoon` in [cases.json](../../barbershop/evals/cases.json) is the case seen to flake. S21 is written from the code, not yet run live. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- **Gap:** the `llm_call` span logs the model, usage, step, variant and mode, but not the full prompt text or temperature. A live trace on `/obs` cannot be replayed exactly. The saved eval cases are the closest thing to saved inputs.
- **Refusal that is correct:** S18 prompt_injection. The agent refuses the override, and that is the right behavior. Check the input before "fixing" a refusal like this one.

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
