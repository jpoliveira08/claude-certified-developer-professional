/**
 * LAB 05·3: "The judge agrees with humans 87% of the time." Should it gate releases?
 * Instructions, terms and worked example: 03-kappa.md
 * Run: node 05-evaluation/labs/03-kappa.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Label = 'good' | 'bad';
type Pair = { human: Label; judge: Label };

function repeatPair(count: number, human: Label, judge: Label): Pair[] {
  return Array.from({ length: count }, (): Pair => {
    return { human, judge };
  });
}

/**
 * Confusion counts (don't edit): human good/judge good 85, human good/judge bad 5,
 * human bad/judge good 8, both bad 2.
 */
const pairs: Pair[] = [
  ...repeatPair(85, 'good', 'good'),
  ...repeatPair(5, 'good', 'bad'),
  ...repeatPair(8, 'bad', 'good'),
  ...repeatPair(2, 'bad', 'bad'),
];

function agreement(labeledPairs: Pair[]): number {
  /**
   * TODO 1: fraction of pairs where human and judge gave the same label.
   * Example: 87 matching of 100 -> 0.87.
   */
  return 0;
}

function kappa(labeledPairs: Pair[]): number {
  /**
   * TODO 2: Cohen's kappa. For each label L: pHuman = share with human === L, pJudge = share with
   * judge === L, expected += pHuman * pJudge. Return (agreement(labeledPairs) - expected) / (1 - expected).
   * Example: expected 0.844 -> kappa = (0.87 - 0.844) / (1 - 0.844) = 0.167.
   */
  return 0;
}

function badRecall(labeledPairs: Pair[]): number {
  /**
   * TODO 3: among pairs with human === 'bad', the fraction with judge === 'bad'.
   * Example: judge also said bad on 2 of 10 -> 0.20.
   */
  return 0;
}

console.log({
  agreement: agreement(pairs),
  kappa: kappa(pairs),
  badRecall: badRecall(pairs),
});

/** A lazy judge that always says "good": the baseline any real judge must clearly beat. */
const lazy: Pair[] = pairs.map((pair): Pair => {
  return {
    human: pair.human,
    judge: 'good',
  };
});
console.log('lazy judge:', {
  agreement: agreement(lazy),
  kappa: kappa(lazy),
  badRecall: badRecall(lazy),
});

check('agreement is 0.87', Math.abs(agreement(pairs) - 0.87) < 1e-9);
check(
  'kappa is about 0.17 (barely better than chance)',
  Math.abs(kappa(pairs) - 0.1667) < 0.01,
  `(got ${kappa(pairs).toFixed(3)})`,
);
check('judge catches only 20% of bad outputs', Math.abs(badRecall(pairs) - 0.2) < 1e-9);
check('lazy always-good judge has kappa 0', Math.abs(kappa(lazy)) < 1e-9);
finish();

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. Why is 87% agreement misleading here? What number tells the truth?
 *
 * 2. For a release gate, which error is worse: judge says 'good' on a bad output, or 'bad' on a good one?
 *    Which metric shows it?
 *
 * 3. What would you do next?
 */
