/**
 * LAB 04.1: Four wrong answers, four different culprits.
 * Details, worked example and hints: 01-who-broke-it.md
 * Run: node 04-debugging-incidents/labs/01-who-broke-it.ts
 */
import { check, finish } from '../../lib/sim.ts';

type ToolCall = {
  name: string;
  ok: boolean;
  error?: string;
};

type Trace = {
  id: string;
  goldFact: string;
  upstream: string;
  contextSeen: string;
  tools: ToolCall[];
  finalAnswer: string;
};

const traces: Trace[] = [
  /** A: asked for the refund window; the index didn't have the policy page */
  {
    id: 'A',
    goldFact: '30 days',
    upstream: 'Shipping takes 3-5 business days. Returns require a receipt.',
    contextSeen: 'Shipping takes 3-5 business days. Returns require a receipt.',
    tools: [],
    finalAnswer: 'Refunds are possible within 14 days.',
  },
  /** B: asked for today's price; the pricing tool timed out and the model improvised */
  {
    id: 'B',
    goldFact: '$49',
    upstream: '',
    contextSeen: 'TOOL get_price failed: timeout',
    tools: [{ name: 'get_price', ok: false, error: 'timeout' }],
    finalAnswer: 'The price is $39.',
  },
  /** C: a worker agent returned a long report; the orchestrator cut it to 200 chars before the supervisor read it */
  {
    id: 'C',
    goldFact: 'contract expires 2027-03-01',
    upstream: 'Summary of 14 clauses... [800 chars] ...the contract expires 2027-03-01 unless renewed.',
    contextSeen: 'Summary of 14 clauses... [first 200 chars only]',
    tools: [],
    finalAnswer: 'The contract has no stated expiry date.',
  },
  /** D: everything was delivered correctly; the model still misread it */
  {
    id: 'D',
    goldFact: '30 days',
    upstream: 'Our refund window is 30 days from delivery.',
    contextSeen: 'Our refund window is 30 days from delivery.',
    tools: [],
    finalAnswer: 'You have 3 days to request a refund.',
  },
];

type Culprit = 'tool' | 'data' | 'harness' | 'model';

function diagnose(trace: Trace): Culprit {
  /**
   * TODO: return the FIRST culprit with evidence, in this order:
   * tool failed (`trace.tools.some((tool) => !tool.ok)`) -> 'tool';
   * `!upstream.includes(goldFact)` -> 'data';
   * upstream has it but `!contextSeen.includes(goldFact)` -> 'harness'.
   * Why: checks overlap (B also has empty upstream), earliest cause wins.
   * Keep the fallback: the model saw the fact and still got it wrong.
   */

  return 'model';
}

const expected: Record<string, Culprit> = {
  A: 'data',
  B: 'tool',
  C: 'harness',
  D: 'model',
};

for (const trace of traces) {
  const culprit = diagnose(trace);

  check(`trace ${trace.id} -> ${expected[trace.id]}`, culprit === expected[trace.id], `(got ${culprit})`);
}
finish();

/**
 * REFLECTION (answer in comments, as bullets; model answers are in labs/ANSWERS.md)
 *
 * 1. For each ticket, what is the FIRST thing you'd do? (A: ?, B: ?, C: ?, D: ?)
 *    Options: fix ingestion / add timeout+retry+error handling / raise the truncation limit or summarize properly /
 *    add an eval case + try a clearer prompt.
 */

/**
 * 2. Which ticket would "rewrite the system prompt" have fixed? What would it have cost you in the other three?
 */

/**
 * 3. Why is it important to log `contextSeen` (what the model actually received), not just the original inputs?
 */
