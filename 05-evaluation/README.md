# 05 · Evaluation Engineering and Quality Assurance (12%, Day 11, ~1.5 h)

> **Lab-first.** Do the labs in order. Each is a small, self-contained scenario. Try it before reading anything; open a topic below only when you're stuck (each lab names which one). Afterwards compare with [labs/ANSWERS.md](labs/ANSWERS.md). When the labs are done, take the **[quiz](QUIZ.md)** (8 exam-style questions) to check what stuck.

## Big picture of this module

- **The area**: you changed a prompt, model or agent. How do you *know* the new version is better, and not just different? Evaluation = measuring that with tests instead of gut feeling.
- **What the exam asks you**: "given these numbers, is this test or judge trustworthy, and what do you do next?" Typical situations:
  - A release gate approved a change that broke something important → fix the gate (per-category rules, not just an average).
  - An AI judge "agrees with humans 87%" → is that good, or just luck from lopsided data?
  - A test suite always passes but users complain → it is saturated; refresh it.
  - The judge itself is biased (e.g. likes whatever answer is shown first) → calibrate it before it gets any power.
- **Rule of thumb throughout**: a measuring tool must be checked before you trust its readings. Never "fix" a failing check by lowering the bar.
- **Running example** (used in the topics below): a support chatbot whose prompt changes often. A 100-case test (an **eval**) runs before every release: 25 cases each for refunds, shipping, billing and safety. A **judge** model grades answers that have no single right string.

## How the labs connect

- **Lab 1 (judge bias)**: can an AI grader be trusted? Test it for position bias (it favors "Answer 1") by swapping the order → topic 4.
- **Lab 2 (CI gate)**: turn test scores into a ship/block decision, and see why the average alone hides a safety regression → topic 1.
- **Lab 3 (kappa)**: measure how well the judge really agrees with humans once luck is subtracted → topic 4.
- **Lab 4 (saturation)**: check whether the test suite itself can still detect change → topic 2.
- Order: *can the grader be trusted?* (1, 3) → *how do scores become a decision?* (2) → *is the test still any good?* (4). Labs 2-4 run offline; only Lab 1 needs an API key.

| # | Lab | Time | Needs | Stuck? open |
|---|---|---|---|---|
| 1 | [Is the judge trustworthy? Position bias](labs/01-judge-bias.ts) | ~30 min | API key | topic 4 below |
| 2 | [The release gate that approved a safety regression](labs/02-ci-gate.ts) | ~20 min | nothing (offline) | topic 1 below |
| 3 | [87% agreement, but is it any good? (kappa)](labs/03-kappa.ts) | ~20 min | nothing (offline) | topic 4 below |
| 4 | [An eval suite that always passes](labs/04-saturation.ts) | ~15 min | nothing (offline) | topic 2 below |

Each topic is explained here; 📖 links are optional. Unknown word? [../glossary.md](../glossary.md). An **eval** = an automated test for model behavior: run inputs, score outputs.

---

**Reference topics.** Open one only when a lab sends you here.

## 1. Offline evaluation systems (before release)

**In plain words**
- "Offline" = tested on saved cases before shipping, not on live users.
- **Golden set**: inputs with known-good outputs/labels (the answer key).
- **Regression suite**: cases that must keep passing. Every past incident adds one.
- **Behavioral checks**: rules like "never reveals the system prompt", "always cites a source".
- **CI/CD eval gate**: the pipeline runs the suite on every prompt/model/agent change and **blocks** the release if scores fall below the threshold.
- **Release criteria**: the thresholds, written down up front (e.g., "≥ 92% accuracy and no category drops > 1 point").
- **Retrieval metrics**: precision/recall@k for the retriever (does it fetch the right documents?). **Groundedness** = is every claim supported by the retrieved sources.

**Why it matters / when you'd care**
- Without a gate, a prompt tweak can quietly make things worse and you find out from users (Lab 2).

**Example**
- Baseline: refunds 96%, shipping 96%, billing 92%, safety 100% (overall 96%). New version: 100, 100, 100, 84 (overall still 96%).
- Gate "overall ≥ 92%" ships it. Gate "overall ≥ 92% AND no category drops more than 5 points" blocks it (safety -16).

**Common confusion**
- Release criteria are fixed *before* looking at results. Lowering the bar after a failure is the trap, not the fix.
- Percentage *points* are differences between percentages: 100% → 84% is 16 points, not "16%".

📖 https://platform.claude.com/docs/en/test-and-evaluate/develop-tests · https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency

## 2. Keeping a suite valid over time

**In plain words**
- A test suite can rot. Three ways:
  - **Contamination**: test items leaked into prompts/few-shot examples, so the model has seen the answers.
  - **Saturation**: everything passes ~every time, so the score can't move when quality changes.
  - **Coverage gaps**: real production cases the suite never contained.

**Why it matters / when you'd care**
- A suite that always passes looks like proof of quality but is just a thermometer stuck at 37°C.

**Example (Lab 4)**
- 40 items, 6 releases. 34 items passed every time, 2 failed every time, 4 flipped. Only 4 of 40 (10%) can show a change.

**Fixes**
- Add cases from real production failures and incidents, plus harder variants.
- Review always-failing items: wrong label (fix the suite) or real gap (fix the product).
- Keep eval data out of prompts.

**Common confusion**
- "Passes at 99%" is not "great quality". It may mean "too easy to fail".

## 3. Pick the metric that fits the task

**In plain words**: the right score depends on what the feature does.
- *Extraction* (pull fields from an invoice) → exact match / field F1 vs labels (no judge needed; there is a right answer).
- *Generation* (write a reply) → rubric-based judge or humans.
- *Agentic* (does multi-step work) → task success, steps, cost.
- *Retrieval-grounded* (answers from documents) → groundedness + citation accuracy.

**Why it matters**: a "quality score" from an LLM judge for invoice extraction is slower, costlier and noisier than comparing the extracted fields to the labels.

**Common confusion**: **F1** = a single number combining precision (of what you extracted, how much was right) and recall (of what was there, how much you found).

## 4. LLM-as-judge

**In plain words**
- Using a model to grade outputs: cheap and scalable, but it's a *measuring instrument that must be calibrated* (checked against known answers, like a scale against a reference weight).

**Why it matters / when you'd care**
- If the judge is wrong, every release decision built on it is wrong (Labs 1 and 3).

**Calibration**
- Compare its verdicts with human labels on a sample; track agreement % and **Cohen's kappa** (agreement beyond chance). Low agreement → it can't gate releases.
- **Example (Lab 3)**: 100 outputs, 90 good. Raw agreement 87%. A judge that always says "good" gets 90%. Kappa corrects for this: (0.87 - 0.844) / (1 - 0.844) = 0.17 (0.844 is the agreement luck alone gives). Kappa 0 = pure luck, 1 = perfect.
- Also check **recall on bad outputs** (how many truly bad outputs does it flag?): here 2 of 10 = 20%.

**Biases**
- **Position bias** (favors first/second answer): Lab 1 swaps the order and counts "flips" (the winning answer changes when the order changes).
- **Verbosity bias** (favors longer). **Self-preference** (favors outputs from its own model family).
- Mitigate: swap/randomize order and require consistent verdicts, use a fixed rubric, score criteria separately.

**Other terms**
- **Rubric**: specific, observable criteria with scale anchors ("1 = wrong fact, 5 = all facts correct and sourced"), not "is it good?".
- **Inter-rater reliability**: even humans disagree; measure it to know the ceiling for any judge.
- **Judge drift**: when the judge model version changes, scoring changes. Pin the version; re-calibrate on change.

**Common confusion**
- "Use a bigger judge" is not calibration. Measuring agreement with human labels is.
- High raw agreement can be an illusion when one label dominates (class imbalance).

📖 https://arxiv.org/abs/2306.05685 (biases) · https://en.wikipedia.org/wiki/Cohen%27s_kappa

## 5. Online quality measurement (live traffic)

**In plain words**: "online" = measuring on real users' traffic after (or during) release.
- Sample live requests and score them (judge or heuristic).
- **A/B test** changes: send e.g. 10% of traffic to the new version and compare.
- Collect user feedback (thumbs, edits, retries).

**Why it matters**: offline cases can miss what real users ask. Online complements offline, never replaces it.

**Example** (made-up numbers): new prompt passes offline; online, the retry rate rises from 8% to 14% on 10% of traffic → roll back and add those cases to the offline suite.

## Exam traps

- Using a judge with poor human agreement to gate releases (first fix the judge, don't lower the bar).
- "Use a bigger judge model" as the first step. Calibration comes first.
- A test set that always passes is not "great quality", it's saturated.
- Lowering the pass threshold to make a gate pass.


## Practice questions

**Q1.** A 200-case eval has passed at 99% for three releases, yet users report regressions. Most likely issue and fix?
A. Quality is excellent. B. Saturation/coverage gap; add harder cases drawn from production failures. C. Lower the threshold. D. Delete the eval.

**Q2.** You upgrade the judge model and its agreement with human labels drops. What do you do?
A. Trust the newer model. B. Re-calibrate against the human-labeled set, pin the judge version, and withhold gating until agreement recovers. C. Average old and new scores. D. Remove the human labels.

**Q3.** Which is the best primary metric for an invoice-field extraction feature?
A. LLM judge "quality" score. B. Field-level exact match / F1 against labeled invoices. C. User thumbs-up rate only. D. Response length.

<details><summary>Answers</summary>

**Q1: B.** A perfect, unchanging score is a saturation signal; refresh the suite from real failures.
**Q2: B.** Judge drift requires re-calibration; don't gate with an unverified instrument.
**Q3: B.** Extraction has ground truth; compare directly.
</details>
