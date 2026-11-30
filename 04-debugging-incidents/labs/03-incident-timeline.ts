// LAB 04·3 · Incident: find the change, mitigate, and make sure it can't repeat silently.   (~25 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - It is 13:10. Your assistant's error rate jumps from about 1% to about 8%. Users are being affected right now.
// - Good incident response follows a fixed loop (README topic 3):
//     TRIAGE (when did it start? what changed?) -> MITIGATE (stop the damage) -> COMMUNICATE -> POSTMORTEM -> CLOSE THE LOOP
// - This lab implements the parts you can compute:
//     - when did it start?                         (TODO 1)
//     - which change is the prime suspect?         (TODO 2)
//     - what alert threshold would have caught it? (TODO 3, the "close the loop" step)
// - Mitigate FIRST, diagnose after: you do not need the root cause to roll back the suspect change.
// - The one question this lab answers: "what changed, what do we do right now, and how do we notice sooner next time?"
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - error rate       : fraction of requests that failed in a time window (0.08 = 8%).
// - series           : the error rate measured every 5 minutes, as a list of { at, rate } points.
// - `at` / minutes   : a time of day stored as minutes since midnight. 13:10 = 13 x 60 + 10 = 790.
// - threshold        : a line; a point ABOVE it counts as "abnormal".
// - blip             : one abnormal point that goes away. That is why TODO 1 needs two points in a row.
// - baseline         : what "normal" looks like. Here: the error rates measured BEFORE 13:00.
// - mean             : the average of the baseline.
// - standard deviation (sd): how much the baseline normally wobbles around its mean. Small sd = steady system.
// - mean + 3 x sd    : a standard alert line. Normal wobble almost never crosses it, a real jump does.
// - change log       : the list of what was deployed or changed and when (prompts, SDKs, model versions...).
// - model alias      : a name like "latest" that points to a specific model version and can be moved to a newer one
//                      without you editing your code. That is the hidden risk here.
// - pin              : fix a specific model version so it can't change under you. Pinning is the mitigation.
// - mitigation       : an action that stops the harm quickly (roll back, switch to a fallback, flip a flag).
// - postmortem       : a blameless write-up afterwards (about systems, not people): timeline, cause, what to change.
// - regression eval  : a saved test case that fails if this exact problem comes back.
//
// ═══ 3. THE SIMULATION (and what this lab simplifies) ═══════════════════════════════════════════════════════════════
// - `changes`: 4 changes today: 09:10 prompt v12, 11:40 SDK upgrade, 13:05 model alias moved, 14:20 dashboard color.
// - `series`: 25 points, one per 5 minutes from 12:00 to 14:00. Seeded random wobble, so it prints the same every time.
//     12:00 to 13:05 -> about 1% (0.008 to 0.011).     13:10 to 14:00 -> about 8% (0.078 to 0.082).
// - `baseline`: the 12 points before 13:00 (12:00 to 12:55). The alert threshold is learned from these.
// - SIMPLIFICATIONS:
//     - The jump is built to start exactly one 5-minute step after the model change (13:05 -> 13:10). Real effects can
//       be gradual, delayed, or hit only some traffic.
//     - "Suspect = the most recent change before the start" is a good FIRST guess, not proof. You still confirm it,
//       e.g. replay traffic on old vs new (Lab 2). The 14:20 dashboard change is after the incident, so it can't be the cause.
//     - Real error rates come from a monitoring system, not a perfect list; and real alerts also need a minimum
//       traffic volume to avoid false alarms.
//
// ═══ 4. WORKED EXAMPLE (round numbers; not the lab's data) ═══════════════════════════════════════════════════════
// TODO 1: rates [0.01, 0.09, 0.01, 0.09, 0.09], threshold 0.02.
//   index 1 is above the threshold but index 2 is not -> a blip, skip it.
//   index 3 is above AND index 4 is above -> incident starts at index 3's time.
// TODO 2: changes at 09:10, 11:40, 13:05, 14:20 and the incident starts 13:10.
//   keep only changes at or before 13:10 -> 09:10, 11:40, 13:05. The most recent is 13:05 -> the suspect.
// TODO 3: baseline [0.01, 0.01, 0.012, 0.008].
//   mean = 0.01.  Distances from the mean: 0, 0, +0.002, -0.002.  Variance (average of the squares) = 0.000002.
//   sd = sqrt(0.000002) = 0.0014.  Threshold = 0.01 + 3 x 0.0014 = 0.0142.
//   So an error rate above 1.42% is "unusual for this system". 8% is far above it.
//
// ═══ 5. YOUR 3 TODOs (they chain together) ════════════════════════════════════════════════════════════════════════
//   baseline --TODO 3--> threshold --TODO 1--> incident start time --TODO 2--> suspect change --> mitigation (printed)
//
//   TODO 3  alertThreshold(baseline)  input: list of normal error rates   output: one number (the alert line)
//           WHY: a threshold learned from your own normal data adapts to your system. It is computed first
//           in the code below and TODO 1 uses it.
//   TODO 1  incidentStart(series, threshold)  input: the series + threshold   output: minute the incident began, or -1
//           WHY: you need the exact start time to compare against the change log.
//   TODO 2  suspectChange(changes, startMinute)   input: change log + start minute   output: one change (or undefined)
//           WHY: "what changed?" is the first triage question. The printed mitigation depends on its text:
//                it matches /model/ -> "Pin the previous model version", /prompt/ -> "Roll back the prompt", etc.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 3 checks print PASS.
// - A correct run prints roughly:
//     { threshold: '0.0123', start: '13:10', suspect: { at: 785, what: 'model alias moved to a new model version' } }
//     Mitigation: Pin the previous model version (roll back the alias), then investigate with evals.
// - Before you implement it: threshold 1, start -1 (printed as a weird time), suspect undefined, 3 checks FAIL.
// - You wrote the three postmortem lines at the bottom.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 04-debugging-incidents/README.md → topic 3 "Incident response loop".
// Hint ladder: Do TODO 3 first (the others need its result). Then TODO 1, then TODO 2.
//              TODO 3: compute mean, then sd (square the distances, average them, Math.sqrt), then return mean + 3 * sd.
//              TODO 1: a `for` loop to length - 1 (so s[i + 1] exists); `?.` is safe if i + 1 is past the end.
//              TODO 2: .filter() to the changes at or before the start, then .sort() newest first, then take [0].
// Run: node 04-debugging-incidents/labs/03-incident-timeline.ts
import { rng, check, finish } from '../../lib/sim.ts';

const m = (hh: number, mm: number) => hh * 60 + mm; // minutes since midnight

const changes = [
  { at: m(9, 10), what: 'prompt v12 deployed' },
  { at: m(11, 40), what: 'SDK minor upgrade' },
  { at: m(13, 5), what: 'model alias moved to a new model version' },
  { at: m(14, 20), what: 'dashboard color change' },
];

// error rate every 5 minutes from 12:00 to 14:00
const rand = rng(3);
const series = Array.from({ length: 25 }, (_, i) => {
  const at = m(12, 0) + i * 5;
  const base = at >= m(13, 10) ? 0.08 : 0.01;
  return { at, rate: base + (rand() - 0.5) * 0.004 };
});

const MITIGATIONS: [RegExp, string][] = [
  [/model/i, 'Pin the previous model version (roll back the alias), then investigate with evals.'],
  [/prompt/i, 'Roll back to the previous prompt version.'],
  [/sdk|library|dependency/i, 'Roll back the dependency.'],
];

function incidentStart(s: { at: number; rate: number }[], threshold: number): number {
  // TODO 1: loop over s; return s[i].at for the first i where s[i].rate > threshold AND s[i + 1]?.rate > threshold.
  //   WHAT: find the first point that is abnormal and is confirmed by the next point also being abnormal.
  //   WHY: "two in a row" ignores one-off blips so you don't declare an incident on a single noisy reading.
  //   RETURN: the `at` (minutes since midnight) of that first point; -1 if there is no such point.
  return -1;
}

function suspectChange(cs: { at: number; what: string }[], startMinute: number) {
  // TODO 2: among changes with at <= startMinute, return the one with the biggest `at` (the most recent). undefined if none.
  //   WHAT: of everything that changed up to the moment the incident began, pick the latest change.
  //   WHY: the change closest before the symptom is the most likely cause, so it is the first thing to roll back.
  //   Example: changes at 785 (13:05) and 700 (11:40), start 790 -> both qualify, 785 is bigger -> return that one.
  return undefined as { at: number; what: string } | undefined;
}

function alertThreshold(baseline: number[]): number {
  // TODO 3: mean + 3 * standard deviation.
  //   WHAT: the alert line: the baseline's average plus three typical wobbles.
  //   WHY: normal readings sit below this line; a real incident (8%) is far above it. Also: it is not a hand-picked
  //        number, it comes from your own data (worked example above: 0.01 + 3 x 0.0014 = 0.0142).
  //   mean = sum / n;  variance = average of (x - mean) ** 2;  standard deviation = Math.sqrt(variance)
  return 1;
}

const baseline = series.filter((p) => p.at < m(13, 0)).map((p) => p.rate);
const threshold = alertThreshold(baseline);
const start = incidentStart(series, threshold);
const suspect = suspectChange(changes, start);
console.log({ threshold: threshold.toFixed(4), start: `${Math.floor(start / 60)}:${String(start % 60).padStart(2, '0')}`, suspect });
console.log('Mitigation:', suspect ? (MITIGATIONS.find(([re]) => re.test(suspect.what))?.[1] ?? 'Investigate') : 'unknown');

check('alert threshold is above baseline but far below the incident level', threshold > 0.011 && threshold < 0.03, `(got ${threshold.toFixed(4)})`);
check('incident starts at 13:10', start === m(13, 10));
check('suspect is the model alias change', suspect?.what.includes('model alias') === true);
finish();

// ═══ REFLECTION (write one line each, as comments; model answers are in labs/ANSWERS.md) ═══
// - Regression eval: what test case would you add so a model change can't ship without being checked?
//   A good answer contains: a saved set of real inputs with expected results that runs automatically on every model/prompt
//   change, and a pass/fail bar (e.g. malformed-output rate must stay under X%).
// - Alert: you just computed a threshold. How many minutes after the change would it have fired? (the change was 13:05)
//   A good answer contains: the first series point above your threshold (look at your printed start), then
//   subtract 13:05. Note that TODO 1 needs two points in a row, so a "two in a row" alert would take one step longer.
// - Process: the alias moved without anyone deciding to. What control prevents that? (pin versions, staged migration)
//   A good answer contains: pin an exact model version, move it deliberately after the regression eval passes, and
//   roll out to a small share of traffic first (staged / canary).
