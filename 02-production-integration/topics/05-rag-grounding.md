# Topic 5 · Retrieval (RAG) and grounding

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **RAG** (retrieval-augmented generation): fetch relevant text first, put it in the prompt, then generate. **Agentic search** lets the agent search in a loop: more flexible, but slower and costlier.
- **Chunking** = splitting documents into pieces before indexing. **Embeddings** = lists of numbers that represent meaning, so similar text sits close together.
- **Hybrid search** = keyword matching (BM25) plus vector search. **Reranking** = a second, more precise pass that reorders the top results.
- Example: the right document is in the index but ranks 30th, below the top 10 the model sees. The model answers faithfully from those 10, so the fix is retrieval (hybrid search, chunking, reranking), measured as **recall@k** (the share of test questions whose right document appears in the top k).
- Common confusion: a wrong answer is not always a prompt problem. If the right document never reached the model, no prompt change fixes it.

## In the barbershop
- Look at `SERVICES_BLOCK` in [agent.ts](../../barbershop/agent.ts): it is the shop data the model is given. Ask about a service the shop does not list, and check whether the bot invents an answer.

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
