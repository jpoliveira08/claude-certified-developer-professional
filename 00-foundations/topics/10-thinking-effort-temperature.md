# Topic 10 · Thinking, effort, temperature

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Thinking / effort**: how much the model reasons before it answers. More effort helps hard, multi-step tasks, but costs more time and output tokens.
- **Temperature**: a sampling setting for how random word choice is. The docs do not say it guarantees the same answer each time.
- Temperature does **not** make a model more correct or safer. A repeatable wrong answer is still wrong.
- Example: a hard multi-step puzzle gets higher effort. A simple label gets low effort, which is cheap and fast.
- Common confusion: "make answers consistent" is a temperature job; "make answers correct" is not. Fix correctness with the prompt, the data, or checks.

## How to spot it in a scenario
- The same input gives different labels across runs, and the team wants the same label every time. This is a randomness symptom, so the knob is temperature.
- A hard multi-step problem is answered wrongly, and the reasoning is short. This is a reasoning-depth symptom, so the knob is effort.
- The team says "set temperature to 0 and the answers will be right." Repeatable is not the same as correct.
- A simple task is slow or expensive. Lower effort is the usual fix.

## How to solve it
1. Name the symptom: inconsistent, wrong, or too slow and costly. *Why:* each symptom maps to a different knob.
2. For inconsistent answers, lower the temperature for that call. *Why:* temperature is the sampling setting for randomness, but the docs give no repeatability guarantee, so measure the change. On newer models a non-default temperature, `top_p` or `top_k` returns a 400 error on every request, so check the model before relying on this.
3. For hard reasoning that is wrong, raise the effort. *Why:* the model spends more tokens reasoning before it answers; check the result afterward, because more effort also costs more.
4. For wrong facts or format, change the prompt, add the data, or add checks (topics 8 and 9). *Why:* no setting makes an answer true.
- **Rule:** effort controls reasoning depth, temperature controls randomness, and the prompt and checks control correctness.

## Worked scenario
A triage bot labels support tickets as "bug" or "billing." Analysts find that about 1 run in 10 gives a different label for the same ticket. **Question:** what is the best change?
- A. Raise effort to high so the labels stay the same. **Wrong:** effort adds reasoning, not repeatability, and it costs more.
- B. Lower the temperature for the labelling call (on a model that accepts it; newer models return a 400 for a non-default value), then re-run a sample of tickets and count how often the label changes. **Correct:** you can compare the change rate before and after (for example, from 1 in 10 down to rare), so the result is measured.
- C. Raise temperature to 1 so the model considers more labels. **Wrong:** higher temperature adds randomness, the opposite of what is needed.
- D. Raise `max_tokens` so each label is written in full. **Wrong:** a one-word label is not being cut off.

## Wrong answers the exam uses
- "Temperature 0 makes the answers correct." Repeatable wrong answers are still wrong.
- "Raise the effort to fix every problem." It costs more time and tokens, and it does not make output repeatable.
- "Higher temperature for a classifier, to be creative." Randomness is what a classifier does not want.

## In the barbershop
- Try **S15 effort**: set `effort` = `low`, send "Quanto custa corte e barba?", then set `effort` = `high` and send it again. Compare cost and latency of the model-call span in `/obs`. The effort is sent as `output_config.effort` in `llmCall` in [`agent.ts`](../../barbershop/agent.ts). See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** A classifier gives different labels for the same ticket across runs, and the team wants consistent labels. What is the best change?
A. Raise the effort so the labels stay the same
B. Lower the temperature
C. Raise the temperature to explore more label options
D. Raise `max_tokens` so each label is written in full

**Q2.** A legal answer is often wrong. A colleague says: "Lower the temperature and it will be correct." What is the best reply?
A. Agreed, set the temperature to 0 and the answers will be correct
B. Raise the temperature instead, since it makes the model more careful
C. Temperature does not make answers more correct; improve the prompt or add checks
D. Lower temperature makes the model refuse risky questions, which fixes errors

**Q3.** For a hard multi-step puzzle where accuracy matters, what is the best first move?
A. Set the temperature to 0
B. Use the lowest effort to save tokens
C. Set `max_tokens` to 50
D. Raise the effort so the model reasons longer
