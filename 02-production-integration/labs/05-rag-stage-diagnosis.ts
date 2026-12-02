// LAB 02·5 · Which stage of the RAG pipeline failed?   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ════════════════════════════════════════════════════════════════════════════════════════════
// - You run a knowledge assistant: a user asks a question, the system searches your documents, and Claude writes an answer from them.
// - Some answers are wrong. The team's instinct: "tweak the prompt". But a wrong answer can come from several places.
// - This design is called RAG (retrieval-augmented generation). It is a pipeline of stages:
//     index (is the document even stored?) -> retrieve top-5 -> rerank to top-3 -> generate an answer with citations
// - If the right document never gets retrieved, no prompt can recover it. Fixing the wrong stage wastes time.
// - You have logs for 6 questions, showing what each stage did. You find the FIRST stage that failed for each, then measure retrieval quality.
// - The question this lab answers: "which stage broke, so I fix that stage and not the prompt by default?"
//
// ═══ 2. WORDS USED IN THIS LAB ═════════════════════════════════════════════════════════════════════════════════════
// - RAG             : retrieve relevant text, put it in the prompt, then let the model generate the answer from it.
// - index / indexed : the searchable store of your documents. "Indexed" = the document is in the store.
// - gold doc        : the one document that actually contains the correct answer (the "right" answer key for a test question).
// - retrieve (top-5): search the index and return the 5 best-matching documents.
// - rerank (top-3)  : a second, more careful pass that re-orders those 5 and keeps the best 3 for the model.
// - generate        : the model writes the answer from the top-3 documents.
// - cite / citedDocs: the answer points to the documents it used. A good answer cites the gold doc.
// - recall@k        : of all questions, the share where the gold doc is inside the top-k retrieved. recall@5 = gold is in the top 5.
// - hybrid search   : keyword search (BM25) and vector search (embeddings, meaning-based) used together.
// - chunking        : how documents are split into pieces before indexing.
// - groundedness    : the answer is supported by the retrieved documents (not invented).
// - first failing stage : the earliest stage in the pipeline that went wrong; later stages cannot succeed without earlier ones.
//
// ═══ 3. THE DATA / THE SIMULATION ══════════════════════════════════════════════════════════════════════════════════
// - `cases` holds 6 hand-written log entries, one per question. Fields:
//     q               the user's question          gold            the doc that holds the answer
//     indexed         every doc in the index       retrievedTop5   what retrieval returned
//     rerankedTop3    what the reranker kept       citedDocs       docs the final answer cited
//     answerCorrect   did a human judge it right?
// - Everything is fake and tiny (tiny indexes, 1 gold doc per question). Some retrievedTop5 lists have fewer than 5 items because the
//   index is small. One reranked list repeats 'blog-1'; just ignore that oddity.
// - Real systems log these stages through tracing; the lab hands you the logs so you can practice diagnosis.
// - recallAtK divides by ALL cases, including ones where the doc was never indexed. Some teams exclude those; the lab keeps it simple.
//
// ═══ 4. WORKED EXAMPLE ═════════════════════════════════════════════════════════════════════════════════════════════
// Question "Cancel an order?"  gold = 'faq'.
// - Is 'faq' in `indexed` [faq, blog-1, policy-shipping]?          yes -> stage 1 fine
// - Is 'faq' in `retrievedTop5` [blog-1, policy-shipping, faq]?    yes -> stage 2 fine
// - Is 'faq' in `rerankedTop3` [blog-1, policy-shipping, blog-1]?  NO  -> the reranker threw the right doc away
// - Diagnosis: 'rerank_drop'. A prompt rewrite could never fix this: the model never saw the right document.
// Why check in ORDER: a not-indexed doc also won't appear in the top-5. If you looked at retrieval first you would blame retrieval
// when the real cause is ingestion. The FIRST failure is the root cause.
// recall@5 on a toy list: 4 questions, gold found in the top-5 for 2 of them -> 2 / 4 = 0.5.
//
// ═══ 5. YOUR 2 TODOs ═══════════════════════════════════════════════════════════════════════════════════════════════
//   one case --TODO 1 diagnose()--> a stage name        all cases --TODO 2 recallAtK()--> one number
//
//   TODO 1  diagnose(c)    Return the FIRST stage that failed, checking in pipeline order:
//                            not_indexed -> retrieval_miss -> rerank_drop -> generation_failure -> ok
//                          input : one Case      output: a Stage string
//                          WHY: tells you which stage to fix. Different stages have different fixes.
//                          USED BY: the checks, and (in real life) a dashboard that counts failures per stage.
//   TODO 2  recallAtK(all) Share of cases where retrievedTop5 contains the gold doc (count / total).
//                          input : all Cases     output: a number from 0 to 1
//                          WHY: one number you can put on a dashboard to notice retrieval getting worse before users complain.
//   They are independent: TODO 1 explains ONE case; TODO 2 summarises ALL cases for stage 2 only.
//
// ═══ 6. DONE WHEN ══════════════════════════════════════════════════════════════════════════════════════════════════
// - All 7 checks print PASS: 6 diagnoses and recall@5 = 3/6.
// - The diagnoses, in order: not_indexed, retrieval_miss, rerank_drop, generation_failure, ok, retrieval_miss.
// - Before you implement it, the starter returns 'ok' for everything and recall 0, so most checks FAIL.
// - You answered the REFLECTION questions (and picked a first fix per stage).
//
// ═══ 7. STUCK? ═════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 02-production-integration/README.md -> topic 5 "Retrieval (RAG) and grounding".
// Hint ladder: TODO 1: write one `if (...) return '...';` per stage, in pipeline order, and `return 'ok'` last.
//              For the last stage: it failed if the gold doc is NOT in citedDocs OR the answer is not correct.
//              TODO 2: `all.filter(...).length / all.length`.
// Run: node 02-production-integration/labs/05-rag-stage-diagnosis.ts
import { check, finish } from '../../lib/sim.ts';

type Case = {
  q: string;
  gold: string; // the doc that contains the answer
  indexed: string[]; // all docs in the index
  retrievedTop5: string[];
  rerankedTop3: string[];
  citedDocs: string[]; // docs the final answer cited
  answerCorrect: boolean;
};

const cases: Case[] = [
  { q: 'Refund window?', gold: 'policy-refunds', indexed: ['policy-shipping', 'faq'], retrievedTop5: ['faq', 'policy-shipping'], rerankedTop3: ['faq'], citedDocs: ['faq'], answerCorrect: false },
  { q: 'Do you ship to Chile?', gold: 'policy-shipping', indexed: ['policy-shipping', 'faq', 'blog-1', 'blog-2', 'blog-3', 'blog-4'], retrievedTop5: ['blog-1', 'blog-2', 'faq', 'blog-3', 'blog-4'], rerankedTop3: ['blog-1', 'blog-2', 'faq'], citedDocs: ['blog-1'], answerCorrect: false },
  { q: 'Cancel an order?', gold: 'faq', indexed: ['faq', 'blog-1', 'policy-shipping'], retrievedTop5: ['blog-1', 'policy-shipping', 'faq'], rerankedTop3: ['blog-1', 'policy-shipping', 'blog-1'], citedDocs: ['blog-1'], answerCorrect: false },
  { q: 'Warranty length?', gold: 'policy-warranty', indexed: ['policy-warranty', 'faq'], retrievedTop5: ['policy-warranty', 'faq'], rerankedTop3: ['policy-warranty', 'faq'], citedDocs: ['faq'], answerCorrect: false },
  { q: 'Store hours?', gold: 'faq', indexed: ['faq', 'policy-shipping'], retrievedTop5: ['faq'], rerankedTop3: ['faq'], citedDocs: ['faq'], answerCorrect: true },
  { q: 'Gift cards?', gold: 'policy-gifts', indexed: ['policy-gifts', 'faq', 'x1', 'x2', 'x3', 'x4', 'x5'], retrievedTop5: ['x1', 'x2', 'x3', 'x4', 'x5'], rerankedTop3: ['x1', 'x2', 'x3'], citedDocs: ['x1'], answerCorrect: false },
];

type Stage = 'not_indexed' | 'retrieval_miss' | 'rerank_drop' | 'generation_failure' | 'ok';

function diagnose(c: Case): Stage {
  // TODO 1: check the stages IN ORDER and return the first one that failed.
  //   WHY: the first failing stage is the root cause; a later stage can't work without the earlier ones.
  //   `array.includes(x)` tells you whether x is in an array. Example for the first stage:
  //     if (!c.indexed.includes(c.gold)) return 'not_indexed';
  //   Then the same pattern for the next stages:
  //     gold not in c.retrievedTop5   -> 'retrieval_miss'
  //     gold not in c.rerankedTop3    -> 'rerank_drop'
  //     gold not in c.citedDocs, OR c.answerCorrect is false -> 'generation_failure'
  //   If none of those fired, return 'ok' (the existing last line does that for now).
  if (!c.indexed.includes(c.gold)) return 'not_indexed';
  if (!c.retrievedTop5.includes(c.gold)) return 'retrieval_miss';
  if (!c.rerankedTop3.includes(c.gold)) return 'rerank_drop';
  if (!c.citedDocs.includes(c.gold) || !c.answerCorrect) return 'generation_failure';
  return 'ok';
}

function recallAtK(all: Case[]): number {
  // TODO 2: fraction of cases where c.retrievedTop5 includes c.gold.
  //   WHY: recall@5 measures ONLY the retrieval stage, so you can watch it separately from the model's behaviour.
  //   Formula: (number of cases whose top-5 contains the gold doc) / (number of cases).  Example: 3 of 6 -> 0.5.

  return all.filter((c) => c.retrievedTop5.includes(c.gold)).length / all.length;
}

const expected: Stage[] = ['not_indexed', 'retrieval_miss', 'rerank_drop', 'generation_failure', 'ok', 'retrieval_miss'];
cases.forEach((c, i) => check(`"${c.q}" -> ${expected[i]}`, diagnose(c) === expected[i], `(got ${diagnose(c)})`));
check('recall@5 = 3/6', Math.abs(recallAtK(cases) - 3 / 6) < 1e-9, `(got ${recallAtK(cases).toFixed(3)})`);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. The team wanted to rewrite the generation prompt. How many of the 5 failures would that have fixed? Which ones?
//    Good answer contains: a number and the case(s). Hint: only failures where the model actually HAD the gold doc can be a prompt problem.
// Only one, generation_failure, the other four never had the right document to work with

// 2. Pick a first fix for each stage: not_indexed / retrieval_miss / rerank_drop / generation_failure.
//    (Options: ingestion fix, hybrid search, better chunking, reranker, citation instructions, bigger model.)
//    Good answer contains: one fix per stage, each matched to what that stage does (not "a bigger model" for everything).
// not_indexed, fix the ingestion; retrieval_miss, hybrid search, better chuking or better embeddings; rerank_drop, a better reranker or a larger candidate pool, generation_failure, citation instructions and a groundedness check

// 3. Which metric would you put on a dashboard so "retrieval_miss" is caught before users complain?
//    Good answer contains: retrieval recall@k on a labelled question set (and maybe groundedness of answers), tracked over time.
// We could track retrieval recall on a labelled question set, plus the groundedness of answers, over time

// 4. This corpus returns 'I invented an answer' when the doc isn't there at all. What should the assistant do instead?
//    Good answer contains: say "I don't know" and cite nothing, instead of guessing (grounding).
// Should never invent an answer, grounding means: answering only from retrieved sources and admitting when they don't contain the answer.