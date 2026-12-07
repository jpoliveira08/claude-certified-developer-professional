# Topic 10 · Thinking, effort, temperature

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Thinking / effort**: how much the model reasons before it answers. More effort helps hard tasks but costs more time and tokens.
- **Temperature**: how random word choice is. Lower means more repeatable output.
- Temperature does **not** make a model safer or more correct.
- Example: a hard multi-step puzzle gets higher effort; a simple classification gets low effort, which is cheap and fast.
- Common confusion: "make answers consistent" means lower temperature; "make answers correct" is not a temperature job. Improve the prompt or add checks.

## In the barbershop
- Try **S15 effort**: send the same request with `effort=low`, then with `high`. Compare cost and latency per turn in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
