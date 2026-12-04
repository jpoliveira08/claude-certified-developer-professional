/**
 * LAB 08.2 - When is the AI code reviewer allowed to block merges?
 * Instructions, worked example and hints: see 02-shadow-review.md
 * Run: node 08-agent-fleet-ops/labs/02-shadow-review.ts
 */
import { check, finish } from '../../lib/sim.ts';

type PR = {
  flagged: number;
  truePositives: number;
  humanIssues: number;
  caught: number;
};

/** week 2: 12 PRs, noisy reviewer */
const week2: PR[] = Array.from({ length: 12 }, (_, index) => {
  return {
    flagged: 4,
    truePositives: index % 3 === 0 ? 2 : 3,
    humanIssues: 2,
    caught: 1,
  };
});

/** week 10: 60 PRs, tuned reviewer */
const week10: PR[] = Array.from({ length: 60 }, (_, index) => {
  return {
    flagged: 3,
    truePositives: index % 10 === 0 ? 2 : 3,
    humanIssues: 2,
    caught: index % 2 === 0 ? 2 : 1,
  };
});

function sum(prs: PR[], key: keyof PR): number {
  return prs.reduce((total, pr) => total + pr[key], 0);
}

function metrics(prs: PR[]): { precision: number; recall: number } {
  /**
   * TODO 1: precision = sum(truePositives) / sum(flagged); recall = sum(caught) / sum(humanIssues).
   * Sum over all PRs first, then divide once. Use sum(prs, 'column').
   */
  return {
    precision: 0,
    recall: 0,
  };
}

function readyToGate(prs: PR[]): { ready: boolean; why: string[] } {
  const why: string[] = [];

  /**
   * TODO 2: push one reason per unmet condition (use two separate ifs).
   * A: prs.length < 50 -> reason containing "sample".
   * B: precision < 0.9 -> reason containing "precision".
   * Example: ['sample too small: 12 PRs (need 50)', 'precision 0.67 < 0.90'].
   */
  return {
    ready: why.length === 0,
    why,
  };
}

const weeks = [
  ['week 2', week2],
  ['week 10', week10],
] as const;

for (const [name, prs] of weeks) {
  console.log(name, metrics(prs), readyToGate(prs));
}

const week2Metrics = metrics(week2);
const week10Metrics = metrics(week10);
const week2Gate = readyToGate(week2);

check(
  'week 2 precision is 2/3',
  Math.abs(week2Metrics.precision - 32 / 48) < 1e-9,
  `(got ${week2Metrics.precision.toFixed(3)})`,
);
check(
  'week 10 precision is about 0.97',
  Math.abs(week10Metrics.precision - 174 / 180) < 1e-9,
  `(got ${week10Metrics.precision.toFixed(3)})`,
);
check(
  'week 10 recall is 0.75',
  Math.abs(week10Metrics.recall - 0.75) < 1e-9,
  `(got ${week10Metrics.recall.toFixed(3)})`,
);
check(
  'week 2: NOT ready, for two reasons',
  !week2Gate.ready && week2Gate.why.length === 2,
);
check('week 10: ready to gate', readyToGate(week10).ready);
finish();

/**
 * REFLECTION (answer as bullets; model answers are in labs/ANSWERS.md)
 *
 * 1. Week 10 recall is only 75%: the AI still misses a quarter of what humans find. Does it replace the human review?
 *    What does "gating" change, and what stays with humans?
 *
 * 2. Why gate on PRECISION first? What does a low-precision blocker do to developers' behavior?
 *
 * 3. What would you watch AFTER enabling the gate to notice the reviewer drifting (model update, new kind of code)?
 */
