// LAB 05·4 · An eval suite that always passes.   (~15 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Your team has a 40-case eval suite and runs it on every release. The scores look great, so leadership says
//   "quality is solved". Meanwhile users keep complaining.
// - Both can be true: a test that EVERY version passes cannot tell a good version from a bad one. It is like a math exam
//   where everyone gets 100%: it says nothing about who is better.
// - A suite in that state is SATURATED. You'll check how many of the 40 cases still give a useful signal.
// - The question this lab answers: "How much of this suite can actually detect a change, and what do we do with the rest?"
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - eval suite / item : the set of test cases / one test case in it.
// - release           : one version of your prompt or model that was tested. We have the results of 6 releases.
// - history           : for ONE item, a list of 6 true/false values: did it pass in release 0, 1, 2 ... 5?
// - saturated         : (a suite) nearly everything passes every time, so the score can't move when quality changes.
// - never-failed item : passed in ALL 6 releases. Can't detect a regression, because it already passes.
// - always-failed item: failed in ALL 6 releases. Suspicious: maybe the expected answer is wrong, or it's truly unsolved.
// - informative item  : passed in some releases and failed in others. The only items whose result reacts to changes.
// - regression        : a version gets worse at something it used to do.
// - contamination     : test cases leaking into the prompt (e.g. as few-shot examples), so the model has "seen the exam".
//
// ═══ 3. THE DATA ══════════════════════════════════════════════════════════════════════════════════════════════════
// - `items`: 40 generated items, each with an `id` and a `history` of 6 booleans (true = passed). Fixed, not random.
//     ids 0-33  : pass in every release        (34 items)
//     ids 34-37 : pass sometimes, fail sometimes (4 items). Example: id 34 reads  pass pass FAIL pass pass FAIL.
//     ids 38-39 : fail in every release        (2 items)
// - Scenario simplification: the story says "scores 95-100%". With THIS data the per-release score is actually 90-92.5%
//   (36 or 37 of 40 pass; the 2 always-failing items cap it at 95% anyway). The point is the same: the score hardly moves.
// - This lab assumes the 6 releases were each run once and are comparable. Real runs also have random noise.
//
// ═══ 4. WORKED EXAMPLE (tiny, by hand) ═══════════════════════════════════════════════════════════════════════════
// Three items, 4 releases (P = pass, F = fail):
//     item X : P P P P    -> every()  true  -> never-failed (saturated)
//     item Y : F F F F    -> no true at all -> always-failed
//     item Z : P F P P    -> some true AND some false -> informative
// Suite of 40 with 34 never-failed: 34 / 40 = 85% saturation. Add the 2 always-failed items and 36 of 40 never change
// result, so only the remaining 4 items (10%) carry any signal.
// Rule: an item that never changes result cannot tell you anything about a change.
//
// ═══ 5. YOUR 3 TODOs (independent, same idea three times) ═════════════════════════════════════════════════════════
//   items --TODO 1--> never-failed   items --TODO 2--> always-failed   items --TODO 3--> informative   (the 3 groups cover all 40)
//
//   TODO 1  neverFailed(xs)   keep items whose history has EVERY entry true.  WHY: these are the saturated, "dead weight" items.
//   TODO 2  alwaysFailed(xs)  keep items whose history has EVERY entry false. WHY: likely a bad label or an impossible case;
//                             worth a human look. They also can't detect change.
//   TODO 3  informative(xs)   keep items with at least one true AND at least one false. WHY: these are the only items whose
//                             outcome moves, so they are what the suite's score really measures.
//   Afterwards you decide what to do with each group (see REFLECTION).
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 3 checks at the bottom print PASS.
// - A correct run prints roughly:
//     { total: 40, neverFailed: 34, alwaysFailed: 2, informative: 4, saturation: '85%' }
// - You answered the REFLECTION questions at the bottom.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 05-evaluation/README.md → topic 2 "Keeping a suite valid over time".
// Hint ladder: TODO 1: xs.filter((x) => x.history.every(...)) with `Boolean` or `(h) => h` inside.
//              TODO 2: same, but every entry must be false (negate it).
//              TODO 3: combine `.some` for a true entry and `.some` for a false entry with &&.
//
// Run: node 05-evaluation/labs/04-saturation.ts
import { check, finish } from '../../lib/sim.ts';

type Item = { id: number; history: boolean[] }; // history[r] = did it pass in release r (6 releases)

// Generated (don't edit): items 0-33 always pass, 34-37 flip around, 38-39 always fail.
const items: Item[] = Array.from({ length: 40 }, (_, id) => ({
  id,
  history: Array.from({ length: 6 }, (_, r) => (id < 34 ? true : id < 38 ? (id + r) % 3 !== 0 : false)),
}));

function neverFailed(xs: Item[]): Item[] {
  // TODO 1: keep items where every entry of history is true. (Array.every)
  //   WHY: an item that passed in all 6 releases is saturated. It cannot detect a regression because it can't get any better.
  //   Example: history [true, true, true, true, true, true] -> kept. [true, false, true, ...] -> dropped.
  return [];
}
function alwaysFailed(xs: Item[]): Item[] {
  // TODO 2: keep items where every entry of history is false.
  //   WHY: an item nobody ever passes is either broken (wrong expected answer) or a real unsolved gap; either way a human
  //   should look at it, and it carries no signal about change.
  //   Example: history [false x 6] -> kept. A history with one true -> dropped. (Hint: "every entry is NOT true".)
  return [];
}
function informative(xs: Item[]): Item[] {
  // TODO 3: the rest: some true AND some false. (Array.some)
  //   WHY: these items flip between pass and fail, so their result reacts to changes. They are the useful part of the suite.
  //   Example: id 34 is pass pass FAIL pass pass FAIL -> has a true AND a false -> informative.
  return [];
}

const sat = neverFailed(items);
console.log({
  total: items.length,
  neverFailed: sat.length,
  alwaysFailed: alwaysFailed(items).length,
  informative: informative(items).length,
  saturation: `${((100 * sat.length) / items.length).toFixed(0)}%`,
});

check('34 items never failed', sat.length === 34);
check('2 items always failed', alwaysFailed(items).length === 2);
check('4 items carry the signal', informative(items).length === 4);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. Only 10% of the suite (4 of 40) can detect a change. What do you add? Where do NEW test cases come from?
//    Good answer contains: real production failures and incidents (each incident becomes a regression case), plus harder
//    variants of items that already pass; keep a few easy ones only as smoke tests.
// 2. The 2 always-failing items: bug in the suite or bug in the product? How do you find out?
//    Good answer contains: have a human read the question and expected answer. If the label is wrong or the question is
//    ambiguous, fix the suite; if the label is right and the model fails, it is a real product gap to work on.
// 3. "Contamination": if the failing examples get pasted into your prompt as few-shot examples, what happens to the suite?
//    Good answer contains: the model has seen the answers, so the score jumps without real improvement; the suite no longer
//    measures generalization. Keep eval data separate from prompt examples.
