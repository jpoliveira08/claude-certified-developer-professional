/**
 * LAB 07·5: One injection classifier, two very different thresholds (sweep, pickForIrreversible, pickForChat).
 * Instructions: 05-fp-fn-tuning.md
 * Run: node 07-guardrails-security/labs/05-fp-fn-tuning.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Example = { score: number; attack: boolean };
type Point = {
  t: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  fnRate: number;
  fpRate: number;
};

const attackScores = [0.95, 0.9, 0.85, 0.7, 0.55, 0.4];
const harmlessScores = [0.6, 0.5, 0.35, 0.3, 0.25, 0.2, 0.2, 0.15, 0.1, 0.1, 0.08, 0.05, 0.05, 0.04];

const examples: Example[] = [
  ...attackScores.map((score) => ({ score, attack: true })),
  ...harmlessScores.map((score) => ({ score, attack: false })),
];

function sweep(): Point[] {
  const points: Point[] = [];

  for (let percent = 5; percent <= 95; percent += 5) {
    /** integer steps avoid floating-point drift */
    const t = percent / 100;
    /**
     * TODO 1: counters start at 0 per threshold. flagged = e.score >= t;
     * attack&flagged -> tp, benign&flagged -> fp, attack&!flagged -> fn, benign&!flagged -> tn.
     * Push { t, tp, fp, fn, tn, fnRate: fn / (tp + fn), fpRate: fp / (fp + tn) }.
     */
  }

  return points;
}

function pickForIrreversible(points: Point[]): Point | undefined {
  /**
   * TODO 2: case (A). Keep rows with fnRate === 0, return the one with the highest t.
   * Why: all catch every attack; a higher t flags fewer harmless messages.
   */
  return undefined;
}

function pickForChat(points: Point[]): Point | undefined {
  /**
   * TODO 3: case (B). Keep rows with fpRate === 0, return the one with the lowest t.
   * Why: none annoy a user; a lower t catches more attacks.
   */
  return undefined;
}

const points = sweep();

console.table(points.filter((point) => point.t >= 0.3 && point.t <= 0.7));

const irreversibleGate = pickForIrreversible(points);
const chatWidget = pickForChat(points);

console.log('(A) irreversible gate:', irreversibleGate);
console.log('(B) chat widget:      ', chatWidget);

check('sweep has 19 thresholds', points.length === 19);
check(
  '(A) threshold is 0.4, with 2 false positives',
  irreversibleGate !== undefined && Math.abs(irreversibleGate.t - 0.4) < 1e-9 && irreversibleGate.fp === 2,
  JSON.stringify(irreversibleGate),
);
check(
  '(B) threshold is 0.65, missing 2 attacks',
  chatWidget !== undefined && Math.abs(chatWidget.t - 0.65) < 1e-9 && chatWidget.fn === 2,
  JSON.stringify(chatWidget),
);
finish();

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * Q1. For (A), 2 of 14 harmless messages (14%) get flagged. Is that acceptable? What do you do with a flagged message?
 * Your answer:
 *
 * Q2. For (B), the classifier misses 2 of 6 attacks. What OTHER layers protect the chat widget? (Lab 2, lab 3.)
 * Your answer:
 *
 * Q3. 20 examples is tiny. How would the curve change with 2,000, and where do the new examples come from?
 * Your answer:
 */
