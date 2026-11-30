// LAB 08·2 · When is the AI code reviewer allowed to block merges?   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Coding agents now write code faster than people can review it, so REVIEW is the bottleneck.
// - Your company added an AI reviewer. It runs in CI (a server that checks every pull request) and posts review
//   comments on each PR, like "this query is not escaped".
// - It started in SHADOW MODE: its comments are visible, but nothing is blocked. The normal human review continues,
//   and you LOG how the AI compares with the humans.
// - Management now says: "make it block merges starting tomorrow." Blocking = "gating": the PR cannot merge until
//   the AI's comments are dealt with.
// - Risk if the AI is wrong too often: developers get blocked by false alarms, learn to ignore or bypass the gate,
//   and the real protection is lost.
// - The question this lab answers: does the data say the reviewer is ready to gate yet, and if not, why not?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - PR (pull request): a proposed code change waiting for review before it is merged.
// - shadow mode  : the new check runs and reports, but cannot block anything, so you can measure it safely first.
// - gate / gating: making the check REQUIRED, so a failing result blocks the merge.
// - flagged      : the number of comments the AI posted on a PR.
// - true positive: an AI comment that points at a REAL issue (a human confirmed it). Not-real comments are false alarms.
// - humanIssues  : real issues the human reviewer found on that PR.
// - caught       : how many of those human-found issues the AI ALSO flagged.
// - precision    : of the AI's comments, what fraction were real?  Σ truePositives / Σ flagged.
//                  Low precision = lots of false alarms.
// - recall       : of the real issues humans found, what fraction did the AI find?  Σ caught / Σ humanIssues.
//                  Low recall = the AI misses things.
// - Σ ("sum")    : add the value over ALL PRs. We sum first and divide once, so busy PRs count more.
// - calibrate    : adjust the reviewer (prompt, rules, which comments to show) until its numbers are good enough.
// - sample       : how many PRs the numbers are based on. Too few and the numbers may just be luck.
//
// ═══ 3. THE DATA (and what this lab skips on purpose) ═════════════════════════════════════════════════════════════
// - week2 : 12 PRs, early and noisy. Each PR: AI posted 4 comments, 3 real (2 real on every 3rd PR), humans found 2 issues,
//           the AI caught 1 of them.   Totals: flagged 48, truePositives 32, humanIssues 24, caught 12.
// - week10: 60 PRs, after tuning. Each PR: AI posted 3 comments, 3 real (2 real on every 10th PR), humans found 2 issues,
//           the AI caught 2 on even PRs and 1 on odd PRs.   Totals: flagged 180, truePositives 174, humanIssues 120, caught 90.
// - The data is fake but fixed, so it prints the same numbers every time.
// - ASSUMPTIONS the lab makes (real life is messier):
//     * "truePositives" is known for sure. In practice someone must label each AI comment real or false.
//     * Human reviewers are treated as the yardstick, but they also miss things. `humanIssues` is NOT "all real issues".
//     * The thresholds (at least 50 PRs, precision >= 0.9) are this lab's choice, not an official rule. 0.9 means at most
//       about 1 comment in 10 may be a false alarm. 50 PRs is "enough that a lucky streak won't fool you".
//
// ═══ 4. WORKED EXAMPLE (round numbers, not the lab's data) ════════════════════════════════════════════════════════
// 10 PRs. The AI posted 20 comments in total; 15 pointed at real issues. Humans found 10 real issues; the AI flagged 6 of them.
//   precision = 15 / 20 = 0.75   -> 1 comment in 4 is a false alarm
//   recall    =  6 / 10 = 0.60   -> the AI finds 6 of every 10 issues humans find
//   ready to gate?  10 PRs < 50 (sample too small)  AND  0.75 < 0.90 (precision too low)  -> NO, two reasons.
//
// ═══ 5. YOUR 2 TODOs (they chain together) ════════════════════════════════════════════════════════════════════════
//   PR log  --TODO 1-->  { precision, recall }  --TODO 2-->  { ready, why[] }
//
//   TODO 1  metrics(prs)       Add up the four columns over all PRs, then divide twice.
//                              WHY: precision and recall are the two numbers that describe how good the reviewer is.
//                              USED BY: TODO 2, and the checks.
//   TODO 2  readyToGate(prs)   Return ready = true only if BOTH conditions hold; push one reason string per failing one.
//                                - at least 50 PRs (otherwise the reason must mention "sample")
//                                - precision >= 0.9 (otherwise the reason must mention "precision")
//                              WHY: the reasons tell management what to fix, not just "no". The two conditions fail independently.
//                              Why precision and not recall? A missed issue is no worse than today (humans still review).
//                              A false alarm that BLOCKS a merge is a new cost, so precision is the gate.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 5 checks print PASS.
// - A correct run prints roughly:
//     week 2  { precision: 0.667, recall: 0.5 }   { ready: false, why: [ 'sample too small...', 'precision 0.67 < 0.90' ] }
//     week 10 { precision: 0.967, recall: 0.75 }  { ready: true,  why: [] }
// - Before you code: the starter returns zeros and says week 2 is ready. That is wrong; your code fixes it.
// - You answered the REFLECTION questions at the bottom (model answers in labs/ANSWERS.md).
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 08-agent-fleet-ops/README.md → topic 2 "Verification and AI code review".
// Hint ladder: TODO 1: `sum(prs, 'truePositives')` already adds one column; you need two sums per ratio.
//              TODO 2: write two separate `if` statements (not else-if) so BOTH reasons can appear for week 2.
// Run: node 08-agent-fleet-ops/labs/02-shadow-review.ts
import { check, finish } from '../../lib/sim.ts';

type PR = { flagged: number; truePositives: number; humanIssues: number; caught: number };

// week 2: 12 PRs, noisy reviewer
const week2: PR[] = Array.from({ length: 12 }, (_, i) => ({ flagged: 4, truePositives: i % 3 === 0 ? 2 : 3, humanIssues: 2, caught: 1 }));
// week 10: 60 PRs, tuned reviewer
const week10: PR[] = Array.from({ length: 60 }, (_, i) => ({ flagged: 3, truePositives: i % 10 === 0 ? 2 : 3, humanIssues: 2, caught: i % 2 === 0 ? 2 : 1 }));

const sum = (prs: PR[], key: keyof PR) => prs.reduce((s, p) => s + p[key], 0);

function metrics(prs: PR[]): { precision: number; recall: number } {
  // TODO 1: compute the reviewer's two quality numbers over ALL the PRs given.   (input: PR[] -> output: { precision, recall })
  //   WHY: precision tells you if its comments can be trusted; recall tells you how much it finds. TODO 2 needs precision.
  //   precision = sum(truePositives) / sum(flagged)      "of everything it said, how much was real?"
  //   recall    = sum(caught) / sum(humanIssues)         "of what humans found, how much did it also find?"
  //   Use the `sum(prs, 'column')` helper above. Add everything up first, then divide ONCE (not an average of per-PR ratios).
  //   Example: week2 -> truePositives 32 / flagged 48 = 0.667.  Careful: precision and recall have DIFFERENT denominators.
  return { precision: 0, recall: 0 };
}

function readyToGate(prs: PR[]): { ready: boolean; why: string[] } {
  const why: string[] = [];
  // TODO 2: decide if the reviewer may block merges, and say why not when it may not.
  //   (input: PR[] -> output: { ready, why }; `ready` is already computed below as "no reasons were pushed")
  //   WHY: "not ready" alone doesn't tell anyone what to fix. One reason string per unmet condition does.
  //   Condition A: prs.length < 50          -> push a reason that contains the word "sample" (too few PRs to trust the numbers)
  //   Condition B: precision < 0.9          -> push a reason that contains the word "precision" (too many false alarms)
  //   Use two separate `if`s: week2 fails BOTH, so `why` must end up with 2 entries (the week-2 check tests exactly that).
  //   Example: 12 PRs and precision 0.67 -> why = ['sample too small: 12 PRs (need 50)', 'precision 0.67 < 0.90'].
  return { ready: why.length === 0, why };
}

for (const [name, prs] of [['week 2', week2], ['week 10', week10]] as const) {
  console.log(name, metrics(prs), readyToGate(prs));
}

const m2 = metrics(week2);
const m10 = metrics(week10);
check('week 2 precision is 2/3', Math.abs(m2.precision - 32 / 48) < 1e-9, `(got ${m2.precision.toFixed(3)})`);
check('week 10 precision is about 0.97', Math.abs(m10.precision - 174 / 180) < 1e-9, `(got ${m10.precision.toFixed(3)})`);
check('week 10 recall is 0.75', Math.abs(m10.recall - 0.75) < 1e-9, `(got ${m10.recall.toFixed(3)})`);
const g2 = readyToGate(week2);
check('week 2: NOT ready, for two reasons', !g2.ready && g2.why.length === 2);
check('week 10: ready to gate', readyToGate(week10).ready);
finish();

// ═══ REFLECTION (write your answers as bullets; model answers are in labs/ANSWERS.md) ═══
// 1. Week 10 recall is only 75%: the AI still misses a quarter of what humans find. Does it replace the human review?
//    What does "gating" change, and what stays with humans?
//    Good answer: says no, and separates "AI comments can block" from "who approves and is accountable for what ships".
//
// 2. Why gate on PRECISION first? What does a low-precision blocker do to developers' behavior?
//    Good answer: contrasts the cost of a false alarm (blocks work) with a miss (same as today), and names the behavior
//    (ignoring, bypassing, resentment).
//
// 3. What would you watch AFTER enabling the gate to notice the reviewer drifting (model update, new kind of code)?
//    Good answer: names metrics to keep measuring (precision, recall, how often devs override it) and the events that
//    should trigger a re-check.
