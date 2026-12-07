# Topic 3 · Pick the metric that fits the task

Module: [05 Evaluation](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- The right score depends on what the feature does.
- **Extraction** (pull fields from a document) has one right answer: compare fields with labels by exact match or **F1** (one score for precision and recall).
- **Generation** (write a reply) has many acceptable answers: use a rubric-based judge (a checklist with scale anchors) or human raters.
- **Agentic** work (many steps) is scored by task success, steps and cost. **Retrieval-grounded** answers are scored by groundedness and citation accuracy.
- Common confusion: **precision** is how much of what you extracted was right; **recall** is how much of what was there you found. A judge score for extraction is slower, costlier and noisier than comparing fields to labels.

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
