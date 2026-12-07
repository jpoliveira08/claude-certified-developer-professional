# Topic 1 · Offline evaluation systems (before release)

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Offline means tested on saved cases before shipping. A **golden set** is inputs with known-good answers, the answer key.
- A **regression suite** holds cases that must keep passing; every past incident adds one.
- A **CI/CD eval gate** runs the suite on every prompt, model or agent change and blocks the release if scores fall below the **release criteria** (thresholds written down in advance).
- Example: baseline refunds 96%, shipping 96%, billing 92%, safety 100% (overall 96%). New version: 100%, 100%, 100%, 84% (overall still 96%).
- Common confusion: release criteria are fixed before looking at results; lowering the bar after a failure is the trap, not the fix.

## In the barbershop
- Try **S26 eval_gate**: run the evals with --min-pass 0.9 and check the exit code; 1 means the gate blocked the release. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** Baseline: refunds 96%, shipping 96%, billing 92%, safety 100%. New version: 100%, 100%, 100%, 84%. The gate checks only overall ≥ 92%. What is the best fix?
A. Add a per-category rule (no category may drop more than 5 points) and block this release.
B. Keep the gate: overall 96% is above 92%, so the release is fine.
C. Ship, since three of four categories reached 100%.
D. Drop the safety cases from the suite, since they are the ones that fell.

**Q2.** Release criteria written last month say overall ≥ 95%. The new version scores 93%. A teammate says, "The bar is too strict; set it to 93 and ship." What is right?
A. Agree: 93% is close, and the criteria were only a guess.
B. Ship now and fix the threshold in the next release.
C. Block the release, keep the 95% criteria, and investigate the failing cases.
D. Ship only the categories that passed, and leave the rest out.

**Q3.** A RAG support bot gives fluent answers that pass the behavior checks, but many claims cite no retrieved source. Which offline metric catches this?
A. Golden-set accuracy on the final answers.
B. Average response latency.
C. Precision@k of the retriever.
D. Groundedness: is every claim supported by the retrieved sources?
