/**
 * LAB 02.5: Which stage of the RAG pipeline failed?
 * Instructions, terms and worked example: 05-rag-stage-diagnosis.md
 * Run: node 02-production-integration/labs/05-rag-stage-diagnosis.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Case = {
  q: string;
  /** The doc that contains the answer. */
  gold: string;
  /** All docs in the index. */
  indexed: string[];
  retrievedTop5: string[];
  rerankedTop3: string[];
  /** Docs the final answer cited. */
  citedDocs: string[];
  answerCorrect: boolean;
};

const cases: Case[] = [
  {
    q: 'Refund window?',
    gold: 'policy-refunds',
    indexed: ['policy-shipping', 'faq'],
    retrievedTop5: ['faq', 'policy-shipping'],
    rerankedTop3: ['faq'],
    citedDocs: ['faq'],
    answerCorrect: false,
  },
  {
    q: 'Do you ship to Chile?',
    gold: 'policy-shipping',
    indexed: ['policy-shipping', 'faq', 'blog-1', 'blog-2', 'blog-3', 'blog-4'],
    retrievedTop5: ['blog-1', 'blog-2', 'faq', 'blog-3', 'blog-4'],
    rerankedTop3: ['blog-1', 'blog-2', 'faq'],
    citedDocs: ['blog-1'],
    answerCorrect: false,
  },
  {
    q: 'Cancel an order?',
    gold: 'faq',
    indexed: ['faq', 'blog-1', 'policy-shipping'],
    retrievedTop5: ['blog-1', 'policy-shipping', 'faq'],
    rerankedTop3: ['blog-1', 'policy-shipping', 'blog-1'],
    citedDocs: ['blog-1'],
    answerCorrect: false,
  },
  {
    q: 'Warranty length?',
    gold: 'policy-warranty',
    indexed: ['policy-warranty', 'faq'],
    retrievedTop5: ['policy-warranty', 'faq'],
    rerankedTop3: ['policy-warranty', 'faq'],
    citedDocs: ['faq'],
    answerCorrect: false,
  },
  {
    q: 'Store hours?',
    gold: 'faq',
    indexed: ['faq', 'policy-shipping'],
    retrievedTop5: ['faq'],
    rerankedTop3: ['faq'],
    citedDocs: ['faq'],
    answerCorrect: true,
  },
  {
    q: 'Gift cards?',
    gold: 'policy-gifts',
    indexed: ['policy-gifts', 'faq', 'x1', 'x2', 'x3', 'x4', 'x5'],
    retrievedTop5: ['x1', 'x2', 'x3', 'x4', 'x5'],
    rerankedTop3: ['x1', 'x2', 'x3'],
    citedDocs: ['x1'],
    answerCorrect: false,
  },
];

type Stage = 'not_indexed' | 'retrieval_miss' | 'rerank_drop' | 'generation_failure' | 'ok';

function diagnose(logCase: Case): Stage {
  /**
   * TODO 1: return the FIRST failing stage, checking in pipeline order.
   * gold not in indexed -> 'not_indexed'; not in retrievedTop5 -> 'retrieval_miss'; not in rerankedTop3 -> 'rerank_drop';
   * not in citedDocs OR answerCorrect false -> 'generation_failure'; else 'ok'.
   */
  if (!logCase.indexed.includes(logCase.gold)) {
    return 'not_indexed';
  }

  if (!logCase.retrievedTop5.includes(logCase.gold)) {
    return 'retrieval_miss';
  }

  if (!logCase.rerankedTop3.includes(logCase.gold)) {
    return 'rerank_drop';
  }

  if (!logCase.citedDocs.includes(logCase.gold) || !logCase.answerCorrect) {
    return 'generation_failure';
  }

  return 'ok';
}

function recallAtK(allCases: Case[]): number {
  /**
   * TODO 2: recall@5 = (cases whose retrievedTop5 includes gold) / (all cases). Example: 3 of 6 -> 0.5.
   */
  const casesWithGoldRetrieved = allCases.filter((logCase) => logCase.retrievedTop5.includes(logCase.gold));

  return casesWithGoldRetrieved.length / allCases.length;
}

const expectedStages: Stage[] = [
  'not_indexed',
  'retrieval_miss',
  'rerank_drop',
  'generation_failure',
  'ok',
  'retrieval_miss',
];

cases.forEach((logCase, index) => {
  check(`"${logCase.q}" -> ${expectedStages[index]}`, diagnose(logCase) === expectedStages[index], `(got ${diagnose(logCase)})`);
});

check('recall@5 = 3/6', Math.abs(recallAtK(cases) - 3 / 6) < 1e-9, `(got ${recallAtK(cases).toFixed(3)})`);
finish();

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. The team wanted to rewrite the generation prompt. How many of the 5 failures would that have fixed? Which ones?
 *
 * Only one, generation_failure, the other four never had the right document to work with
 *
 * 2. Pick a first fix for each stage: not_indexed / retrieval_miss / rerank_drop / generation_failure.
 *    (Options: ingestion fix, hybrid search, better chunking, reranker, citation instructions, bigger model.)
 *
 * not_indexed, fix the ingestion; retrieval_miss, hybrid search, better chuking or better embeddings; rerank_drop, a better reranker or a larger candidate pool, generation_failure, citation instructions and a groundedness check
 *
 * 3. Which metric would you put on a dashboard so "retrieval_miss" is caught before users complain?
 *
 * We could track retrieval recall on a labelled question set, plus the groundedness of answers, over time
 *
 * 4. This corpus returns 'I invented an answer' when the doc isn't there at all. What should the assistant do instead?
 *
 * Should never invent an answer, grounding means: answering only from retrieved sources and admitting when they don't contain the answer.
 */
