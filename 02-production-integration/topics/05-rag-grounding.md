# Topic 5 · Retrieval (RAG) and grounding

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **RAG** (retrieval-augmented generation): fetch relevant text first, put it in the prompt, then generate. **Agentic search** lets the agent search in a loop: more flexible, but slower and costlier.
- **Index**: the stored, searchable copy of your documents. **Chunking** = splitting documents into pieces before indexing. **Embeddings** = lists of numbers that represent meaning, so similar text sits close together.
- **Top-k** = the k best-matching chunks returned by search. **Reranking** = a second, more precise pass that reorders the top results. **Hybrid search** = keyword matching (BM25, a classic ranking by word matches) plus vector search.
- **Grounding** = the answer is supported by the retrieved sources, cited, and says "I don't know" when they lack the answer.
- Common confusion: a wrong answer is not always a prompt problem. If the right chunk never reached the model, no prompt change fixes it.

## How to spot it in a scenario
- The stem says the **right document exists** or was uploaded, but answers are wrong. Signal: find the first stage that loses the document (index, retrieval, ranking, use).
- A **recent upload** is missing from answers. Signal: the index was not rebuilt after the upload, so the document never entered the search.
- The model **invents an answer** for a question the documents do not cover. Signal: a grounding problem, fixed by citations and an "I don't know" rule.
- The team proposes **a bigger model or a longer prompt** first. Signal: check which stage failed before changing the model.
- The stem reports **recall@k** (the share of test questions whose right chunk appears in the top k) or a rank number. Signal: a retrieval measurement; use it to locate the stage.

## How to solve it
1. **Check the index: is the right document in it?** Why: nothing downstream can find a document that was never indexed. If it is missing, re-ingest first.
2. **Check retrieval: is it in the top k?** Measure recall@k over a set of test questions with known right documents. Example: recall@5 = 62% means 62 of 100 questions had the right chunk in the top 5. Why: if the chunk never reaches the candidate list, the rest of the pipeline never sees it.
3. **Check ranking: is it near the top of what the model gets?** If it is in the top 30 but only the top 10 reach the model, a reranker or hybrid search moves it up. Why: the model only uses what you pass it.
4. **Check use: does the answer follow the retrieved text, with citations?** Why: a faithful answer from the wrong chunks still fails, and citations make that visible.
5. **Fix the first stage that failed, and measure again.** Why: a fix later in the pipeline cannot repair an earlier loss.

**Rule:** diagnose in pipeline order (index, retrieval, ranking, use); fix only the first stage that loses the answer; for questions the corpus cannot answer, require citations and an "I don't know" path.

## Worked scenario
A company's HR assistant answers "How many days of parental leave do we get?" with the 2024 figure. The new 2026 policy was uploaded last week, but the index was built before the upload. Search for the question never returns the 2026 policy. Which change should the team make first?

- **A. Rewrite the system prompt to say "use the newest policy".** Wrong: the model never received the new document, so no wording can make it use it.
- **B. Re-run ingestion so the new policy is chunked and indexed, then measure recall@k on questions about it.** Correct: the document enters the index and can be retrieved. Expected result: a test question about parental leave returns the 2026 policy chunk in the top 5.
- **C. Switch to a larger model that knows the newest policies.** Wrong: the model's built-in knowledge is not your private policy, and the question still gets no retrieved text.
- **D. Add a reranker so the new policy ranks higher.** Wrong: a reranker can only reorder chunks that were retrieved, and this chunk is not in the index yet.

## Wrong answers the exam uses
- **"Rewrite the prompt."** Tempting because it is the cheapest change. Wrong when the right chunk never reached the model, or was ranked too low for the model to see.
- **"Use a bigger model."** Tempting because it sounds more capable. Wrong when retrieval failed: the bigger model answers from the same wrong text.
- **"Raise k to 100 so something always matches."** Tempting because more chunks means more chance. Wrong: it adds noise and cost, and the model may still miss the right chunk among the rest.
- **"Remove the citations so answers sound confident."** Tempting for a cleaner reply. Wrong: citations are how you check grounding; removing them hides invented answers.

## In the barbershop
- Look at `SERVICES_BLOCK` in [agent.ts](../../barbershop/agent.ts): it is the shop data the model is given in the system prompt, the closest thing here to a document set. Ask about a service the shop does not list, and check whether the bot invents an answer or says it does not know.
- The barbershop has no retrieval index and no S-number for this topic, so the check above is a manual exercise.

## Check yourself
**Q1.** Logs show the correct document is in the index and is retrieved, but it ranks 30th, below the top 10 chunks the model receives. The model's answer faithfully follows those 10. Which stage should you fix first?

A. The generation prompt.
B. Switch to a larger model.
C. Ranking (add or tune reranking).
D. Re-ingest the whole index, since the document must be missing.

**Q2.** A user asks about a policy that is not in your documents, and the assistant invents a plausible answer. Which change best addresses this?

A. Switch to a larger model so it knows the policy.
B. Require citations, and have the assistant say "I don't know" when the sources lack the answer.
C. Increase top-k to 100 so something always matches.
D. Remove citations so answers sound more confident.

**Q3.** A RAG answer is wrong. What is the best order to diagnose it?

A. Check groundedness first, then whether the document was retrieved.
B. Check the prompt wording first, since it is the cheapest change.
C. Switch to agentic search and see whether it finds the answer.
D. Check: is the right doc in the index, is it in the top k, is it ranked high, is the model using it correctly.
