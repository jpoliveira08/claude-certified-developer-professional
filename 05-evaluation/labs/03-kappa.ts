// LAB 05·3 · "The judge agrees with humans 87% of the time." Should it gate releases?   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You have an AI judge that marks outputs "good" or "bad". The team wants it to BLOCK releases that produce bad outputs.
// - Before trusting it, you compared it with humans on 100 outputs. They matched on 87. "87% agreement, great!"
// - Catch: 90 of the 100 outputs were good and only 10 bad. A lazy judge that says "good" to everything would match the
//   humans on 90 of 100, which is MORE than 87.
// - So "87%" tells you almost nothing. You need a number that subtracts the agreement you'd get by luck (kappa), and a
//   number for the thing that actually hurts a gate: bad outputs the judge lets through (recall on bad).
// - The question this lab answers: "Is this judge actually good at spotting bad outputs, or just agreeing by chance?"
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - human label / judge label : the verdict ('good' or 'bad') from a person / from the AI judge for the same output.
// - agreement (raw)           : fraction of outputs where human and judge gave the same label. 87 of 100 = 0.87.
// - chance agreement          : agreement two raters would reach by luck, given how often each says good or bad.
// - class balance             : how common each label is. Here 90% good / 10% bad = IMBALANCED.
// - Cohen's kappa             : agreement ABOVE chance, scaled so 0 = "no better than luck" and 1 = "perfect".
//                               Plain words: "of the improvement over luck that was possible, how much did the judge get?"
//                               Common rule of thumb (a guide, not a law): below 0.2 weak, 0.4-0.6 moderate,
//                               0.6-0.8 good, above 0.8 very good. Teams often ask for roughly 0.6+ before gating.
// - recall on bad             : of the outputs that REALLY are bad (per humans), the share the judge also called bad.
//                               It answers "how many bad outputs does the judge catch?"
// - false negative (for us)   : judge says 'good' but humans say 'bad'. A bad output slips through the gate and ships.
// - lazy judge                : a fake judge that says 'good' every time. Used as a baseline to beat.
//
// ═══ 3. THE DATA ══════════════════════════════════════════════════════════════════════════════════════════════════
// - `pairs` = 100 rows of { human, judge }. Built from four counts (the confusion table, don't edit):
//                        judge says good   judge says bad    row total
//       human says good         85                5               90
//       human says bad           8                2               10
//       column total            93                7              100
// - The 8 in the bottom-left are the dangerous ones: bad outputs the judge waved through.
// - This is fake data chosen to make the point. A real calibration set is often built so it has MORE bad examples than
//   production does (otherwise you only get 10 bad examples out of 100 to learn from).
//
// ═══ 4. WORKED EXAMPLE (tiny, hand-computed) ══════════════════════════════════════════════════════════════════════
// 10 outputs. Humans: 8 good, 2 bad. Judge: 8 good, 2 bad. They agree on 7 good + 1 bad = 8 of 10.
//   observed agreement = 8 / 10 = 0.80
//   Chance: if human and judge answered independently, how often would they match by luck?
//     both say good: P(human good) x P(judge good) = 0.8 x 0.8 = 0.64
//     both say bad : P(human bad)  x P(judge bad)  = 0.2 x 0.2 = 0.04
//     expected (chance) agreement = 0.64 + 0.04 = 0.68     <- 68% is what luck alone gives!
//   kappa = (observed - expected) / (1 - expected) = (0.80 - 0.68) / (1 - 0.68) = 0.12 / 0.32 = 0.375
//   Reading it: luck gives 0.68, perfection is 1.00, so there are 0.32 of "room" above luck. The judge covered 0.12 of it.
//   Note: 80% raw agreement sounds good; kappa 0.375 says only "fair".
//
// Same idea on THIS lab's data:
//   observed = 0.87
//   human: 90% good, 10% bad.   judge: 93% good, 7% bad.
//   expected = 0.90 x 0.93 + 0.10 x 0.07 = 0.837 + 0.007 = 0.844   (luck alone gives 84.4%!)
//   kappa = (0.87 - 0.844) / (1 - 0.844) = 0.026 / 0.156 = about 0.167
//   recall on bad = (bad outputs the judge also called bad) / (all bad outputs) = 2 / 10 = 0.20
//
// And the lazy always-good judge: observed = 0.90, expected = 0.90 x 1.00 + 0.10 x 0 = 0.90, so kappa = 0 / 0.10 = 0.
//   Its raw agreement (90%) is HIGHER than the real judge's (87%), yet it is worthless. That is why raw agreement misleads.
//
// ═══ 5. YOUR 3 TODOs (they chain together) ════════════════════════════════════════════════════════════════════════
//   TODO 1 agreement()  --observed-->  TODO 2 kappa()        TODO 3 badRecall() stands alone
//
//   TODO 1  agreement(ps)  input: list of {human, judge}   output: fraction with human === judge.
//           WHY: it is the "observed" half of kappa. Worth computing on its own too, because it is the misleading number.
//   TODO 2  kappa(ps)      input: list   output: one number, (observed - expected) / (1 - expected).
//           WHY: removes the agreement you would get by luck. USES: agreement() from TODO 1 for "observed".
//           Steps: for each label ('good', 'bad'), multiply P(human says it) by P(judge says it); add the two products.
//   TODO 3  badRecall(ps)  input: list   output: of pairs with human === 'bad', the fraction with judge === 'bad'.
//           WHY: this is the gate's real risk, "how many bad outputs do we catch?". Kappa alone does not say WHICH error.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 4 checks at the bottom print PASS.
// - A correct run prints roughly:
//     { agreement: 0.87, kappa: 0.1666..., badRecall: 0.2 }
//     lazy judge: { agreement: 0.9, kappa: 0, badRecall: 0 }
// - You answered the REFLECTION questions at the bottom.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 05-evaluation/README.md → topic 4 "LLM-as-judge"  (and https://en.wikipedia.org/wiki/Cohen%27s_kappa).
// Hint ladder: TODO 1: filter the pairs where human === judge, divide the count by ps.length.
//              TODO 2: write a loop over ['good', 'bad']; inside, two filters give pHuman and pJudge (count / ps.length).
//              TODO 3: first filter to the pairs where human === 'bad', then count how many of THOSE have judge === 'bad'.
//
// Run: node 05-evaluation/labs/03-kappa.ts
import { check, finish } from '../../lib/sim.ts';

type Label = 'good' | 'bad';
type Pair = { human: Label; judge: Label };

// Confusion counts (don't edit): human good/judge good 85, human good/judge bad 5, human bad/judge good 8, both bad 2.
const pairs: Pair[] = [
  ...Array.from({ length: 85 }, (): Pair => ({ human: 'good', judge: 'good' })),
  ...Array.from({ length: 5 }, (): Pair => ({ human: 'good', judge: 'bad' })),
  ...Array.from({ length: 8 }, (): Pair => ({ human: 'bad', judge: 'good' })),
  ...Array.from({ length: 2 }, (): Pair => ({ human: 'bad', judge: 'bad' })),
];

function agreement(ps: Pair[]): number {
  // TODO 1: the fraction of pairs where the human and the judge gave the same label.
  //   WHY: this is the plain "observed agreement"; kappa (TODO 2) starts from it.
  //   Example: 87 matching pairs out of 100 -> 0.87.
  return 0;
}

function kappa(ps: Pair[]): number {
  // TODO 2: Cohen's kappa = agreement beyond luck. Labels are 'good' and 'bad'. For each label L:
  //   pHuman = share of pairs with human === L,  pJudge = share of pairs with judge === L
  //   expected += pHuman * pJudge
  // then return (agreement(ps) - expected) / (1 - expected).
  //   WHY: with 90% good outputs, two raters match often by luck. `expected` is that luck, kappa removes it.
  //   Plain words: kappa = (what you got - what luck gives) / (what perfection gives - what luck gives).
  //   Example (this data): human 90% good / 10% bad, judge 93% good / 7% bad.
  //     expected = 0.90 x 0.93 + 0.10 x 0.07 = 0.844;  kappa = (0.87 - 0.844) / (1 - 0.844) = 0.167.
  //   Call agreement(ps) for the "observed" part instead of recomputing it.
  return 0;
}

function badRecall(ps: Pair[]): number {
  // TODO 3: among pairs with human === 'bad', the fraction with judge === 'bad'.
  //   WHY: for a release gate the costly mistake is a bad output the judge calls good. Recall on bad = how many
  //   bad outputs the judge catches. Only look at the rows where the HUMAN said bad (the denominator).
  //   Example: 10 bad outputs per humans; the judge also said bad on 2 of them -> 2 / 10 = 0.20.
  return 0;
}

console.log({ agreement: agreement(pairs), kappa: kappa(pairs), badRecall: badRecall(pairs) });

// A lazy judge that always says "good" — compare! It is the baseline any real judge must clearly beat.
const lazy: Pair[] = pairs.map((p) => ({ human: p.human, judge: 'good' }));
console.log('lazy judge:', { agreement: agreement(lazy), kappa: kappa(lazy), badRecall: badRecall(lazy) });

check('agreement is 0.87', Math.abs(agreement(pairs) - 0.87) < 1e-9);
check('kappa is about 0.17 (barely better than chance)', Math.abs(kappa(pairs) - 0.1667) < 0.01, `(got ${kappa(pairs).toFixed(3)})`);
check('judge catches only 20% of bad outputs', Math.abs(badRecall(pairs) - 0.2) < 1e-9);
check('lazy always-good judge has kappa 0', Math.abs(kappa(lazy)) < 1e-9);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. Why is 87% agreement misleading here? What number tells the truth?
//    Good answer contains: 90% of outputs are good, so luck alone gives about 84-90%; the lazy judge scores 90%. Kappa (0.17)
//    is the chance-corrected number.
// 2. For a release gate, which error is worse: judge says 'good' on a bad output, or 'bad' on a good one? Which metric shows it?
//    Good answer contains: 'good' on a bad output (a bad release ships); recall on bad (20%).
// 3. What would you do next?
//    Good answer contains: collect more BAD examples for the calibration set, tighten the rubric, check position bias (Lab 1),
//    keep humans in the loop, and do not give this judge gating power yet.
