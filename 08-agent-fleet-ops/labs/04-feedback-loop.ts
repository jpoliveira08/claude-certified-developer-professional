/**
 * LAB 08.4 - A feedback loop is only as good as the check it runs against.
 * Instructions, worked example and hints: see 04-feedback-loop.md
 * Run: node 08-agent-fleet-ops/labs/04-feedback-loop.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Attempt = { id: number; visiblePassed: boolean; hiddenPassed: boolean };

type Result = { status: 'done' | 'escalate'; tries: number; falseDone: boolean };

const MAX_TRIES = 3;

function runLoop(
  attempts: Attempt[],
  passes: (attempt: Attempt) => boolean,
  maxTries: number,
): Result {
  /** TODO: implement the rules in 04-feedback-loop.md (try in order, stop on pass, escalate after maxTries). */
  void attempts;
  void passes;
  void maxTries;

  /** starter: gives up before trying */
  return {
    status: 'escalate',
    tries: 0,
    falseDone: false,
  };
}

const visibleCheck = (attempt: Attempt): boolean => {
  return attempt.visiblePassed;
};

const hiddenCheck = (attempt: Attempt): boolean => {
  return attempt.hiddenPassed;
};

const scenarios: { name: string; attempts: Attempt[] }[] = [
  {
    name: 'fixed on try 2',
    attempts: [
      { id: 1, visiblePassed: false, hiddenPassed: false },
      { id: 2, visiblePassed: true, hiddenPassed: true },
    ],
  },
  {
    name: 'special-cased the visible test on try 1',
    attempts: [
      { id: 1, visiblePassed: true, hiddenPassed: false },
      { id: 2, visiblePassed: true, hiddenPassed: true },
    ],
  },
  {
    name: 'never fixed within the limit',
    attempts: [
      { id: 1, visiblePassed: false, hiddenPassed: false },
      { id: 2, visiblePassed: false, hiddenPassed: false },
      { id: 3, visiblePassed: false, hiddenPassed: false },
    ],
  },
  {
    name: 'fixed on try 3 only',
    attempts: [
      { id: 1, visiblePassed: false, hiddenPassed: false },
      { id: 2, visiblePassed: false, hiddenPassed: false },
      { id: 3, visiblePassed: true, hiddenPassed: true },
    ],
  },
];

/** Part A: the visible-only loop. How many tasks does it wrongly declare done? */
const visibleOnly = scenarios.map((scenario) => {
  return runLoop(scenario.attempts, visibleCheck, MAX_TRIES);
});
const falseDoneCount = visibleOnly.filter((result) => result.falseDone).length;

check(
  'visible-only loop: exactly 1 false done',
  falseDoneCount === 1,
  `(got ${falseDoneCount})`,
);

/** Part B: the hidden check decides. Nothing should be falsely done. */
const hiddenDecides = scenarios.map((scenario) => {
  return runLoop(scenario.attempts, hiddenCheck, MAX_TRIES);
});

check(
  'hidden check: no false done',
  hiddenDecides.every((result) => !result.falseDone),
);
check(
  'hidden check: "fixed on try 2" finishes on try 2',
  hiddenDecides[0].status === 'done' && hiddenDecides[0].tries === 2,
  `(got ${hiddenDecides[0].status} after ${hiddenDecides[0].tries})`,
);
check(
  'hidden check: "never fixed" escalates after 3 tries',
  hiddenDecides[2].status === 'escalate' && hiddenDecides[2].tries === 3,
  `(got ${hiddenDecides[2].status} after ${hiddenDecides[2].tries})`,
);
check(
  'hidden check: "fixed on try 3" finishes on try 3',
  hiddenDecides[3].status === 'done' && hiddenDecides[3].tries === 3,
  `(got ${hiddenDecides[3].status} after ${hiddenDecides[3].tries})`,
);

/**
 * Reflection (answer in a comment, no code needed):
 *   1. Why should the visible test give feedback but not the verdict?
 *   2. What should happen to the "never fixed" task in a real pipeline, and who is told?
 */
finish();
