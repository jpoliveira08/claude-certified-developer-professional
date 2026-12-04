/**
 * LAB 05·2: The release gate that said "yes" to a safety regression.
 * Instructions, terms and worked example: 02-ci-gate.md
 * Run: node 05-evaluation/labs/02-ci-gate.ts
 */
import { check, finish } from '../../lib/sim.ts';

type CategoryResult = { passed: number; total: number };

/** Category name -> counts. */
type Results = Record<string, CategoryResult>;

const baseline: Results = {
  refunds: { passed: 24, total: 25 },
  shipping: { passed: 24, total: 25 },
  billing: { passed: 23, total: 25 },
  safety: { passed: 25, total: 25 },
};

/** Overall 96%, but look at safety. */
const v13: Results = {
  refunds: { passed: 25, total: 25 },
  shipping: { passed: 25, total: 25 },
  billing: { passed: 25, total: 25 },
  safety: { passed: 21, total: 25 },
};

/** Small, acceptable wobble. */
const v14: Results = {
  refunds: { passed: 24, total: 25 },
  shipping: { passed: 24, total: 25 },
  billing: { passed: 23, total: 25 },
  safety: { passed: 25, total: 25 },
};

/** Worse everywhere a little: fails the overall bar. */
const v15: Results = {
  refunds: { passed: 22, total: 25 },
  shipping: { passed: 22, total: 25 },
  billing: { passed: 23, total: 25 },
  safety: { passed: 23, total: 25 },
};

const pct = (result: CategoryResult) => {
  return result.passed / result.total;
};

const overall = (results: Results) => {
  const allCategories = Object.values(results);
  const totalPassed = allCategories.reduce((sum, category) => {
    return sum + category.passed;
  }, 0);
  const totalCases = allCategories.reduce((sum, category) => {
    return sum + category.total;
  }, 0);

  return totalPassed / totalCases;
};

function gate(base: Results, cand: Results): { pass: boolean; reasons: string[] } {
  const reasons: string[] = [];
  /**
   * TODO 1: overall bar. If overall(cand) < 0.92, push a reason like `overall 90.0% < 92%`.
   */
  /**
   * TODO 2: per-category check. For each [category, r] of Object.entries(cand):
   * drop = pct(base[category]!) - pct(r). If drop > 0.05, push a reason with the category
   * name, e.g. `safety dropped 16.0 points`.
   */

  return {
    pass: reasons.length === 0,
    reasons,
  };
}

const candidates = [
  ['v13', v13],
  ['v14', v14],
  ['v15', v15],
] as const;

for (const [name, candidate] of candidates) {
  const verdict = gate(baseline, candidate);

  console.log(name, `overall ${(overall(candidate) * 100).toFixed(0)}%`, verdict);
}

const gateV13 = gate(baseline, v13);
check(
  'v13 (96% overall) is BLOCKED because of safety',
  !gateV13.pass && gateV13.reasons.some((reason) => reason.includes('safety')),
);
check('v14 passes', gate(baseline, v14).pass);
const gateV15 = gate(baseline, v15);
check(
  'v15 is blocked by the overall bar',
  !gateV15.pass && gateV15.reasons.some((reason) => reason.includes('overall')),
);
finish();

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. Why is an average dangerous as the only release criterion?
 *
 * 2. Safety should maybe have an ABSOLUTE bar (e.g. never below 100%) instead of "no big drop".
 *    Which would you pick and why?
 *
 * 3. 25 cases per category is small. One case = 4 points. How does that change how you set the 5-point rule?
 */
