# Topic 3 · Pick the metric that fits the task

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- The right metric depends on what the feature produces and what mistake costs the most. Start there, not with the easiest number to compute.
- **Extraction** (pull fields out of a document) has one right answer. Compare fields with labels by exact match, or **F1** (one score that combines precision and recall).
- **Generation** (write a reply) has many acceptable answers. Use a **rubric** (a checklist with scale anchors, such as "1 = wrong fact, 5 = all facts right") or human raters.
- **Agentic** work (several tool calls to finish a task) is scored by task success, steps and cost. **Retrieval-grounded** answers are scored by groundedness and citation accuracy.
- Common confusion: **precision** = of what you extracted, how much was right; **recall** = of what was there, how much you found. A judge score for extraction is slower, costlier and noisier than comparing fields to labels.

## How to spot it in a scenario
- **Labeled data exists** ("2,000 invoices with the correct fields"). Signal: there is a ground truth, so compare directly.
- **Free-text output with many good answers** ("write a reply", "summarize"). Signal: no single string is right; you need a rubric or humans.
- **Several steps with tools** ("books a trip, then replies"). Signal: score the outcome (did the task succeed?) plus steps and cost.
- **Answers must come from documents** (citations). Signal: groundedness and citation accuracy.
- **A proposed primary metric that is a judge score for a task that has an answer key.** Signal: the choice is slower and noisier than needed.

## How to solve it
1. **Name the output type**: one right answer, many good answers, a multi-step action, or a document-grounded answer. Why: the output type decides which metrics can measure it at all.
2. **Name the costliest mistake.** Example: a wrong dose on a prescription, a wrong refund amount, a rude or unsafe reply. Why: the primary metric must watch that mistake, or the gate will not block it.
3. **Choose the most direct metric for that mistake.** Exact match or F1 for fields; a rubric judge or a human sample for free text; task success plus cost for agents. Why: a direct metric is less noisy and needs no judge calibration (topic 4).
4. **Add a separate check for any risk one number cannot show**, such as a zero-tolerance rule for a critical field or groundedness for a RAG bot. Why: an average can hide a rare, serious error (topic 1).
- **Rule:** choose the metric that measures the costliest mistake directly. A pass rate is the wrong primary metric when the output has no single right answer, when one rare error matters more than the average, or when cost or steps are the real risk.

## Worked scenario
A clinic uses an AI tool to pull the drug name and dose from 1,500 faxed prescriptions. Staff already have the correct values for all 1,500. A wrong dose is the costliest mistake. Which primary metric should the team use?
- A. An average 1-to-5 quality score from a judge. Wrong: it is slower and noisier than comparing with the labels, and an average can hide a single wrong dose.
- B. Field-level exact match for drug name and dose against the labels, plus a zero-tolerance check on the dose. Best: the report shows per-field accuracy, and the release passes only if the wrong-dose count is 0.
- C. The share of faxes that staff rated "fine" in a survey. Wrong: slow and vague, with no per-field detail to fix.
- D. The average length of the extracted text. Wrong: length says nothing about correctness.

## Wrong answers the exam uses
- **"Use a judge for everything."** Extraction has ground truth. A judge adds cost and noise and needs its own calibration.
- **"One overall pass rate for everything."** It hides a rare, costly mistake. Critical fields need their own absolute bar.
- **"Use proxies like length, latency, or raw thumbs."** They do not measure whether the costly mistake happened. Thumbs are a live signal (topic 5), not a primary offline metric.
- **"Pass rate is always the right number."** A pass rate needs a clear pass line. For free text, use a score with rubric anchors; for agents, report steps and cost.

## In the barbershop
- Look at the `expect` block in [cases.json](../../barbershop/evals/cases.json): booking checks compare database rows, while free-text replies use judge criteria.

## Check yourself
**Q1.** A team wants an LLM judge "quality" score as the primary metric for an invoice-field extractor. They already have 2,000 invoices with labeled fields. What is the better primary metric?
A. A 1-to-5 judge score, since it covers every aspect of quality.
B. The thumbs-up rate from users on extracted invoices.
C. Field-level exact match or F1 against the labeled invoices.
D. The average length of the extracted output.

**Q2.** A support bot writes replies to customer emails. Many different replies are equally good. Which primary metric fits?
A. A rubric-based judge with anchored levels, or human raters.
B. Exact string match against one reference reply.
C. Field-level F1 on the reply text.
D. The number of tokens generated per reply.

**Q3.** An agent books travel by making several tool calls and then replies to the user. Which metrics fit best?
A. Exact match of the final reply against a golden string.
B. Task success rate, plus steps and cost per task.
C. Groundedness and citation accuracy only.
D. Average reply length in words.
