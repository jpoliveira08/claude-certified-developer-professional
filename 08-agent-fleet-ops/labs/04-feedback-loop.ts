// LAB 08·4 · A feedback loop is only as good as the check it runs against.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You give a coding agent a bug. It edits code, runs a check, and reads the result. If the check fails, it tries
//   again. That loop is the agent's FEEDBACK LOOP, and it is the reason agents can finish work unattended.
// - The trap: the agent can see the test it runs. An agent that sees a test can make the test pass without fixing
//   the bug (for example by editing the test, or special-casing its input). The visible check then says "done" when
//   the code is still wrong.
// - The fix: a second check the agent cannot see (a hidden test, owned by the team or CI) decides whether the work is
//   really done. The agent's visible check only gives feedback. The hidden check gives the verdict.
// - The question this lab answers: how often does a visible-only loop declare victory falsely, and what does a
//   hidden check plus a retry limit change?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - attempt        : one round of "edit the code, run the check". Here it is a record with two results.
// - visible test   : the test the agent can read and run. It gives feedback.
// - hidden test    : a test the agent never sees. It gives the verdict.
// - false done     : the loop stops as "done" but the work is not actually fixed.
// - escalate       : stop after the retry limit and hand the task to a human. This is a success of the design,
//                    not a failure: a stuck agent that says so clearly is the intended outcome.
//
// ═══ 3. THE DATA / THE SIMULATION ═════════════════════════════════════════════════════════════════════════════════
// - `scenarios` below are four tasks. Each is a list of attempts the agent would make, in order.
// - Nothing is executed. Each attempt says whether the visible test passed and whether the hidden test passed.
// - Simplification: real agents do not simply try different patches in a fixed list. The list stands in for "what the
//   agent produces on each round".
//
// ═══ 4. WORKED EXAMPLE ════════════════════════════════════════════════════════════════════════════════════════════
// Attempt 1: visible passes, hidden fails (the agent special-cased the test input).
//   Stop on the visible check -> status 'done' after 1 try  WRONG: the bug is still there (false done).
//   Stop on the hidden check  -> keep going, the loop continues                          RIGHT.
//
// ═══ 5. YOUR TODO ═════════════════════════════════════════════════════════════════════════════════════════════════
//   runLoop(attempts, passes, maxTries)  returns { status: 'done' | 'escalate', tries, falseDone }
//     - try the attempts in order, at most maxTries of them
//     - an attempt passes when passes(attempt) is true -> status 'done', tries = the attempt number (1-based)
//     - falseDone = true when the loop stopped as 'done' but the hidden test did NOT pass
//     - if no attempt passes within maxTries -> status 'escalate', tries = how many were run
//   visibleCheck(a) = a.visiblePassed      hiddenCheck(a) = a.hiddenPassed
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - Every PASS line, then "All checks passed". The starter always escalates after 0 tries, so most checks FAIL.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 08-agent-fleet-ops/README.md → section 5 "Steering long sessions, feedback loops, and preparing the team".
// Run: node 08-agent-fleet-ops/labs/04-feedback-loop.ts
import { check, finish } from '../../lib/sim.ts';

type Attempt = { id: number; visiblePassed: boolean; hiddenPassed: boolean };
type Result = { status: 'done' | 'escalate'; tries: number; falseDone: boolean };

const MAX_TRIES = 3;

function runLoop(attempts: Attempt[], passes: (a: Attempt) => boolean, maxTries: number): Result {
  // TODO: implement the rules in section 5.
  void attempts;
  void passes;
  void maxTries;
  return { status: 'escalate', tries: 0, falseDone: false }; // starter: gives up before trying
}

const visibleCheck = (a: Attempt): boolean => a.visiblePassed;
const hiddenCheck = (a: Attempt): boolean => a.hiddenPassed;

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

// Part A: the visible-only loop. How many tasks does it wrongly declare done?
const visibleOnly = scenarios.map(s => runLoop(s.attempts, visibleCheck, MAX_TRIES));
const falseDoneCount = visibleOnly.filter(r => r.falseDone).length;
check('visible-only loop: exactly 1 false done', falseDoneCount === 1, `(got ${falseDoneCount})`);

// Part B: the hidden check decides. Nothing should be falsely done.
const hiddenDecides = scenarios.map(s => runLoop(s.attempts, hiddenCheck, MAX_TRIES));
check('hidden check: no false done', hiddenDecides.every(r => !r.falseDone));
check('hidden check: "fixed on try 2" finishes on try 2',
  hiddenDecides[0].status === 'done' && hiddenDecides[0].tries === 2,
  `(got ${hiddenDecides[0].status} after ${hiddenDecides[0].tries})`);
check('hidden check: "never fixed" escalates after 3 tries',
  hiddenDecides[2].status === 'escalate' && hiddenDecides[2].tries === 3,
  `(got ${hiddenDecides[2].status} after ${hiddenDecides[2].tries})`);
check('hidden check: "fixed on try 3" finishes on try 3',
  hiddenDecides[3].status === 'done' && hiddenDecides[3].tries === 3,
  `(got ${hiddenDecides[3].status} after ${hiddenDecides[3].tries})`);

// Reflection (answer in a comment, no code needed):
//   1. Why should the visible test give feedback but not the verdict?
//   2. What should happen to the "never fixed" task in a real pipeline, and who is told?
finish();
