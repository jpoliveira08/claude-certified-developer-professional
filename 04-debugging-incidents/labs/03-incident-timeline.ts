/**
 * LAB 04.3: Incident: find the change, mitigate, and make sure it can't repeat silently.
 * Details, worked example and hints: 03-incident-timeline.md
 * Run: node 04-debugging-incidents/labs/03-incident-timeline.ts
 */
import { rng, check, finish } from '../../lib/sim.ts';

type Change = {
  at: number;
  what: string;
};

type SeriesPoint = {
  at: number;
  rate: number;
};

/** minutes since midnight */
function toMinutes(hours: number, minutes: number): number {
  return hours * 60 + minutes;
}

const changes: Change[] = [
  { at: toMinutes(9, 10), what: 'prompt v12 deployed' },
  { at: toMinutes(11, 40), what: 'SDK minor upgrade' },
  { at: toMinutes(13, 5), what: 'model alias moved to a new model version' },
  { at: toMinutes(14, 20), what: 'dashboard color change' },
];

/** error rate every 5 minutes from 12:00 to 14:00 */
const rand = rng(3);
const series: SeriesPoint[] = Array.from({ length: 25 }, (_, index) => {
  const at = toMinutes(12, 0) + index * 5;
  const baseRate = at >= toMinutes(13, 10) ? 0.08 : 0.01;

  return {
    at,
    rate: baseRate + (rand() - 0.5) * 0.004,
  };
});

const MITIGATIONS: [RegExp, string][] = [
  [/model/i, 'Pin the previous model version (roll back the alias), then investigate with evals.'],
  [/prompt/i, 'Roll back to the previous prompt version.'],
  [/sdk|library|dependency/i, 'Roll back the dependency.'],
];

function incidentStart(points: SeriesPoint[], threshold: number): number {
  /**
   * TODO 1: return points[i].at for the first i where points[i].rate > threshold
   * AND points[i + 1]?.rate > threshold; -1 if none.
   * Why: "two in a row" ignores one-off blips.
   */

  return -1;
}

function suspectChange(changeLog: Change[], startMinute: number): Change | undefined {
  /**
   * TODO 2: among changes with at <= startMinute, return the one with the biggest `at`; undefined if none.
   * Why: the change closest before the symptom is the first thing to roll back.
   * Example: 785 (13:05) and 700 (11:40), start 790 -> 785.
   */

  return undefined;
}

function alertThreshold(baseline: number[]): number {
  /**
   * TODO 3: mean + 3 * standard deviation.
   * mean = sum / n; variance = average of (x - mean) ** 2; sd = Math.sqrt(variance).
   * Why: normal readings sit below it, an 8% incident far above, and it comes from your own data.
   * Example: 0.01 + 3 x 0.0014 = 0.0142.
   */

  return 1;
}

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = String(minutes % 60).padStart(2, '0');

  return `${hours}:${remainingMinutes}`;
}

function describeMitigation(suspect: Change | undefined): string {
  if (!suspect) {
    return 'unknown';
  }

  const match = MITIGATIONS.find(([pattern]) => pattern.test(suspect.what));

  return match?.[1] ?? 'Investigate';
}

const baseline = series
  .filter((point) => point.at < toMinutes(13, 0))
  .map((point) => point.rate);
const threshold = alertThreshold(baseline);
const start = incidentStart(series, threshold);
const suspect = suspectChange(changes, start);

console.log({
  threshold: threshold.toFixed(4),
  start: formatMinutes(start),
  suspect,
});
console.log('Mitigation:', describeMitigation(suspect));

check('alert threshold is above baseline but far below the incident level', threshold > 0.011 && threshold < 0.03, `(got ${threshold.toFixed(4)})`);
check('incident starts at 13:10', start === toMinutes(13, 10));
check('suspect is the model alias change', suspect?.what.includes('model alias') === true);
finish();

/**
 * REFLECTION (write one line each, as comments; model answers are in labs/ANSWERS.md)
 *
 * - Regression eval: what test case would you add so a model change can't ship without being checked?
 */

/**
 * - Alert: you just computed a threshold. How many minutes after the change would it have fired? (the change was 13:05)
 */

/**
 * - Process: the alias moved without anyone deciding to. What control prevents that? (pin versions, staged migration)
 */
