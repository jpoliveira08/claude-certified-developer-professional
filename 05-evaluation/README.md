# 05 · Evaluation Engineering and Quality Assurance (12%, Day 11, ~1.5 h)

> **Read, then quiz.** Read the topics in order. Each is explained in a few lines; 📖 links are optional deeper reading. When you're done, take the **[quiz](QUIZ.md)** (8 exam-style questions) to check what stuck.

## Big picture of this module

- **The area**: you changed a prompt, model or agent. How do you *know* the new version is better, and not just different? Evaluation = measuring that with tests instead of gut feeling.
- **What the exam asks you**: "given these numbers, is this test or judge trustworthy, and what do you do next?" Typical situations:
  - A release gate approved a change that broke something important → fix the gate (per-category rules, not just an average).
  - An AI judge "agrees with humans 87%" → is that good, or just luck from lopsided data?
  - A test suite always passes but users complain → it is saturated; refresh it.
  - The judge itself is biased (e.g. likes whatever answer is shown first) → calibrate it before it gets any power.
- **Rule of thumb throughout**: a measuring tool must be checked before you trust its readings. Never "fix" a failing check by lowering the bar.
- **Running example** (used in the topics below): a support chatbot whose prompt changes often. A 100-case test (an **eval**) runs before every release: 25 cases each for refunds, shipping, billing and safety. A **judge** model grades answers that have no single right string.

## How the topics connect

- **Topic 4 (LLM-as-judge)**: can an AI grader be trusted? Test it for position bias (it favors "Answer 1") by swapping the order, and calibrate it against human labels.
- **Topic 1 (offline evaluation)**: turn test scores into a ship/block decision. The average alone can hide a safety regression.
- **Topic 2 (keeping a suite valid)**: check whether the test suite itself can still detect change.
- Order: *can the grader be trusted?* (4) → *how do scores become a decision?* (1) → *is the test still any good?* (2).

## Topics at a glance

| # | Topic | The exam question it answers |
|---|---|---|
| 1 | Offline evaluation systems | Does this change pass the gate, and which category dropped? |
| 2 | Keeping a suite valid over time | Why does the suite always pass? |
| 3 | Pick the metric that fits the task | Exact match, judge, or humans? |
| 4 | LLM-as-judge | Can this AI grader be trusted? |
| 5 | Online quality measurement | How do you measure on live traffic? |

Each topic is explained here; 📖 links are optional. Unknown word? [../glossary.md](../glossary.md). An **eval** = an automated test for model behavior: run inputs, score outputs.

---

**Topics.** Read them in order.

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
- Without a gate, a prompt tweak can quietly make things worse and you find out from users.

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

**Example**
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
- If the judge is wrong, every release decision built on it is wrong (see topic 4).

**Calibration**
- Compare its verdicts with human labels on a sample; track agreement % and **Cohen's kappa** (agreement beyond chance). Low agreement → it can't gate releases.
- **Example**: 100 outputs, 90 good. Raw agreement 87%. A judge that always says "good" gets 90%. Kappa corrects for this: (0.87 - 0.844) / (1 - 0.844) = 0.17 (0.844 is the agreement luck alone gives). Kappa 0 = pure luck, 1 = perfect.
- Also check **recall on bad outputs** (how many truly bad outputs does it flag?): here 2 of 10 = 20%.

**Biases**
- **Position bias** (favors first/second answer): swap the order and count "flips" (the winning answer changes when the order changes).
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

## Topic checks

Each topic has a short page with 3 questions in [topics/](topics/). Answers:

| Topic | Page | Answers |
|---|---|---|
| 1 | [Offline evaluation](topics/01-offline-evaluation.md) | 1-A, 2-C, 3-D |
| 2 | [Keeping a suite valid](topics/02-keeping-suite-valid.md) | 1-B, 2-D, 3-A |
| 3 | [Pick the metric](topics/03-pick-the-metric.md) | 1-C, 2-A, 3-B |
| 4 | [LLM-as-judge](topics/04-llm-as-judge.md) | 1-D, 2-B, 3-C |
| 5 | [Online quality](topics/05-online-quality.md) | 1-A, 2-D, 3-B |
