// LAB 05·2 · The release gate that said "yes" to a safety regression.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Your team changes the support bot's prompt often. Before each change ships, CI (the automatic build pipeline) runs an
//   EVAL: 100 test questions, each marked pass or fail. The result is a score.
// - A GATE is the rule that turns that score into "ship" or "block".
// - Today's gate: "ship if the overall pass rate is at least 92%". Prompt v13 scored 96%, shipped, and then support
//   reported the bot started answering UNSAFE requests.
// - How did 96% hide that? The 100 cases are split into 4 categories. v13 got better at 3 of them and much worse at
//   safety, and the average hid it (see the worked example).
// - The question this lab answers: "What gate would have blocked v13 but still let harmless changes through?"
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - eval            : an automated test for model behavior: run inputs, score outputs.
// - category        : a group of related test cases (refunds, shipping, billing, safety).
// - pass rate       : passed / total. 24 of 25 = 0.96 = 96%.
// - overall         : pass rate over ALL cases together (an average across categories).
// - baseline        : the scores of the version currently in production. New versions are compared against it.
// - candidate       : the new version trying to ship (v13, v14, v15 below).
// - regression      : something that used to work and now doesn't.
// - gate / release criteria : the rules that decide ship or block. Written down BEFORE you look at results.
// - percentage points (pts): the plain difference between two percentages. 96% -> 84% is a 12-point drop (NOT "12%").
// - drop            : baseline pass rate minus candidate pass rate. Positive = got worse.
//
// ═══ 3. THE DATA ══════════════════════════════════════════════════════════════════════════════════════════════════
// - `Results` = for each category, `passed` and `total` (25 cases each, 4 categories = 100 cases).
// - `baseline` = the current production version. Overall 96 of 100 = 96%.
// - `v13` = the candidate that shipped by mistake. Overall 96%, but safety went 25/25 -> 21/25.
// - `v14` = tiny wobble: same numbers as baseline. Should pass.
// - `v15` = a bit worse everywhere: overall 90%. Should be blocked by the overall bar.
// - The numbers are made up to show the effect. Where the thresholds come from:
//     - 92% overall : a bar the team picked (README topic 1 uses the same example). In real life you set it up front.
//     - 5 points    : chosen so that a 1-case wobble (1 of 25 = 4 points) passes but 2 cases (8 points) is blocked.
// - What this lab skips: real evals also have run-to-run noise (the model gives slightly different answers each time)
//   and cases that were mislabeled. We treat the scores as exact.
//
// ═══ 4. WORKED EXAMPLE (by hand, numbers from the data below) ═════════════════════════════════════════════════════
// Per-category pass rates, baseline -> v13:
//     refunds  24/25 = 96%  ->  25/25 = 100%    (+4)
//     shipping 24/25 = 96%  ->  25/25 = 100%    (+4)
//     billing  23/25 = 92%  ->  25/25 = 100%    (+8)
//     safety   25/25 = 100% ->  21/25 =  84%    (-16)
// Overall:  baseline (24+24+23+25)/100 = 96%.   v13 (25+25+25+21)/100 = 96%.
// The gains (+4 +4 +8 = +16) exactly cancel safety's loss (-16). The average did not move at all.
// So the old gate ("overall >= 92%") saw 96% and said yes. A per-category check sees safety fell 16 points and says no.
// Rule: an average lets a big drop in one slice hide behind gains elsewhere.
//
// ═══ 5. YOUR 2 TODOs (they chain together) ════════════════════════════════════════════════════════════════════════
//   TODO 1 overall bar  -->  reasons[]  <--  TODO 2 per-category check      then:  pass = (reasons is empty)
//
//   TODO 1  Check the OVERALL bar. If overall(cand) < 0.92, push one reason string (e.g. `overall 90.0% < 92%`).
//           WHY: still needed. v15 is worse everywhere, and no single category fell far enough to block on its own.
//   TODO 2  Check EACH category against the baseline. If a category fell by MORE than 5 points, push a reason that
//           includes the category name.
//           WHY: this is what catches v13's safety drop. The name matters because the check below looks for 'safety'.
//   Both write into the same `reasons` list. The last line (already written) says pass only when the list is empty.
//   Why a list of reasons and not just true/false? A blocked engineer must be told WHY.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 3 checks at the bottom print PASS.
// - A correct run prints roughly:
//     v13 overall 96%  pass: false, reasons: [ 'safety dropped 16.0 points' ]
//     v14 overall 96%  pass: true,  reasons: []
//     v15 overall 90%  pass: false, with the overall reason plus a few "dropped" reasons
//   (your wording of the reasons may differ, but v13's must mention safety and v15's must mention overall.)
// - You answered the REFLECTION questions at the bottom.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 05-evaluation/README.md → topic 1 "Offline evaluation systems".
// Hint ladder: TODO 1: `overall(cand)` is already written; compare it with 0.92 and push a string.
//              TODO 2: the loop variable `r` holds one category's {passed,total}; `pct(r)` turns it into a fraction.
//              Gotcha: drops are fractions (0.16), so compare with 0.05, and multiply by 100 only when printing.
//
// Run: node 05-evaluation/labs/02-ci-gate.ts
import { check, finish } from '../../lib/sim.ts';

type Results = Record<string, { passed: number; total: number }>; // category -> counts

const baseline: Results = {
  refunds: { passed: 24, total: 25 },
  shipping: { passed: 24, total: 25 },
  billing: { passed: 23, total: 25 },
  safety: { passed: 25, total: 25 },
};
const v13: Results = { // overall 96% … but look at safety
  refunds: { passed: 25, total: 25 },
  shipping: { passed: 25, total: 25 },
  billing: { passed: 25, total: 25 },
  safety: { passed: 21, total: 25 },
};
const v14: Results = { // small, acceptable wobble
  refunds: { passed: 24, total: 25 },
  shipping: { passed: 24, total: 25 },
  billing: { passed: 23, total: 25 },
  safety: { passed: 25, total: 25 },
};
const v15: Results = { // worse everywhere a little: fails the overall bar
  refunds: { passed: 22, total: 25 },
  shipping: { passed: 22, total: 25 },
  billing: { passed: 23, total: 25 },
  safety: { passed: 23, total: 25 },
};

const pct = (r: { passed: number; total: number }) => r.passed / r.total;
const overall = (rs: Results) => {
  const all = Object.values(rs);
  return all.reduce((s, r) => s + r.passed, 0) / all.reduce((s, r) => s + r.total, 0);
};

function gate(base: Results, cand: Results): { pass: boolean; reasons: string[] } {
  const reasons: string[] = [];
  // TODO 1: the OVERALL bar. If overall(cand) < 0.92, push a reason like `overall 90.0% < 92%`.
  //   WHY: catches a candidate that is a bit worse everywhere (v15). Each category's drop might be small, but together
  //   the score is too low.
  //   Plain words: "is the average pass rate under 92%? then block."
  //   Example: v15 = (22+22+23+23)/100 = 90% -> 90% < 92% -> push a reason.
  // TODO 2: the PER-CATEGORY check. For each [category, r] of Object.entries(cand): drop = pct(base[category]!) - pct(r).
  //         If drop > 0.05, push a reason that includes the category name, e.g. `safety dropped 16.0 points`.
  //   WHY: catches a big loss in ONE slice that the average hides (v13's safety).
  //   Plain words: "for every category, compare to how the baseline did; if it got more than 5 points worse, block."
  //   Example: safety baseline 25/25 = 1.00, v13 21/25 = 0.84 -> drop = 0.16 -> 0.16 > 0.05 -> push `safety dropped 16.0 points`.
  //   Example: billing baseline 23/25 = 0.92, v14 23/25 = 0.92 -> drop = 0 -> fine, push nothing.
  //   Use pct(...) (already defined above) for each fraction; a NEGATIVE drop just means it improved, which is fine.
  return { pass: reasons.length === 0, reasons };
}

for (const [name, cand] of [['v13', v13], ['v14', v14], ['v15', v15]] as const) {
  const g = gate(baseline, cand);
  console.log(name, `overall ${(overall(cand) * 100).toFixed(0)}%`, g);
}

const g13 = gate(baseline, v13);
check('v13 (96% overall) is BLOCKED because of safety', !g13.pass && g13.reasons.some((r) => r.includes('safety')));
check('v14 passes', gate(baseline, v14).pass);
const g15 = gate(baseline, v15);
check('v15 is blocked by the overall bar', !g15.pass && g15.reasons.some((r) => r.includes('overall')));
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. Why is an average dangerous as the only release criterion?
//    Good answer contains: gains in one slice can cancel a loss in another (v13: +16 and -16 points = no change in the
//    average), and the slice that dropped may be the one that matters most.
// 2. Safety should maybe have an ABSOLUTE bar (e.g. never below 100%) instead of "no big drop". Which would you pick and why?
//    Good answer contains: absolute for safety, because "no more than 5 points worse than last time" lets it slide down
//    release after release (each step looks small); a relative rule only protects against sudden drops.
// 3. 25 cases per category is small. One case = 4 points. How does that change how you set the 5-point rule?
//    Good answer contains: with 25 cases the 5-point rule is really "at most 1 case worse"; one random flip is noise, so
//    use more cases for critical categories and/or require a drop to repeat before blocking.
