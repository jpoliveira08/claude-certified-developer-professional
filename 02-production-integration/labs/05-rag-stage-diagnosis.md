# Lab 02.5: Which stage of the RAG pipeline failed?

Offline, about 20 min.

## Big picture

- A knowledge assistant: the user asks, the system searches your documents, Claude answers from them (RAG, retrieval-augmented generation).
- Some answers are wrong. The instinct is "tweak the prompt", but the cause can be earlier in the pipeline:
  `index -> retrieve top-5 -> rerank to top-3 -> generate with citations`
- If the right document is never retrieved, no prompt can recover it.
- You get logs for 6 questions, find the first failing stage for each, then measure retrieval quality.
- Question answered: "which stage broke, so I fix that stage and not the prompt by default?"

## Key terms

| Term | Meaning |
| --- | --- |
| index / indexed | The searchable document store; indexed = the doc is in it. |
| gold doc | The one document containing the correct answer. |
| retrieve (top-5) | Search and return the 5 best matches. |
| rerank (top-3) | A more careful second pass keeping the best 3. |
| `citedDocs` | Docs the final answer cited. |
| recall@k | Share of questions whose gold doc is in the top-k retrieved. |
| hybrid search | Keyword (BM25) plus vector (embedding) search together. |
| groundedness | The answer is supported by retrieved docs. |
| first failing stage | Earliest stage that went wrong; later ones cannot succeed without it. |

## Data notes

- `cases` has 6 hand-written logs. Fields: `q` question, `gold` answer doc, `indexed` all docs, `retrievedTop5`, `rerankedTop3`, `citedDocs`, `answerCorrect` (human judged).
- All fake and tiny. Some top-5 lists have fewer than 5 items; one reranked list repeats `blog-1` (ignore it).
- `recallAtK` divides by ALL cases, including never-indexed ones (the lab keeps it simple).

## Worked example

Question "Cancel an order?", gold = `faq`:

- `faq` in `indexed`? yes. In `retrievedTop5`? yes. In `rerankedTop3` `[blog-1, policy-shipping, blog-1]`? NO.
- Diagnosis: `rerank_drop`. A prompt rewrite cannot fix it: the model never saw the right doc.
- Check in order: a not-indexed doc also is missing from top-5, so looking at retrieval first blames the wrong stage.
- recall@5 on a toy list: gold found in 2 of 4 questions -> 0.5.

## TODOs

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `diagnose(c)` | one Case -> Stage | Different stages have different fixes. |
| 2 `recallAtK(all)` | all Cases -> number 0..1 | One dashboard number to spot retrieval getting worse. |

Order for TODO 1: `not_indexed -> retrieval_miss -> rerank_drop -> generation_failure -> ok`. They are independent: TODO 1 explains one case, TODO 2 summarises all.

## Done when

- All 7 checks print PASS (6 diagnoses plus recall@5 = 3/6).
- Diagnoses in order: not_indexed, retrieval_miss, rerank_drop, generation_failure, ok, retrieval_miss.
- Starter returns `'ok'` and recall 0, so most checks fail.
- Reflection questions answered.

## Stuck?

- README topic 5 "Retrieval (RAG) and grounding".
- Hints: one `if` per stage in pipeline order, `'ok'` last. Last stage fails if gold not in `citedDocs` OR answer not correct. TODO 2: `all.filter(...).length / all.length`.

Run:

```
node 02-production-integration/labs/05-rag-stage-diagnosis.ts
```
