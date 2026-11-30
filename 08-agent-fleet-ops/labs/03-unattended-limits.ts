// LAB 08·3 · An agent that runs at 3 a.m. with nobody watching.   (~25 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Whenever the build on `main` fails (CI = the server that builds and tests every change), an event fires.
// - That event starts a job on a CI runner (a machine in the cloud, not your laptop). The job runs a coding agent in
//   HEADLESS mode (`claude -p "investigate the failing test and open a fix PR"`): no human typing, no pop-up asking
//   "allow this command?". Nobody is awake to watch.
// - One night such an agent got stuck re-running the same failing test 4,000 times. At the lab's fake price of $0.01
//   per step that is $40 and a whole night of CI machines, for nothing.
// - Without controls an unattended agent can: loop forever, overspend, or do something risky and nobody notices until morning.
// - So you put a RUNNER around the agent. The runner is YOUR code, outside the agent. It counts steps and dollars,
//   reports progress, and when a limit is hit it stops the agent and ESCALATES (calls a human) instead of looping.
// - The question this lab answers: how do you let an agent work alone, safely?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - unattended   : running with no human watching.
// - headless mode: running Claude Code non-interactively from a script or CI (`claude -p "..."`).
// - step         : one unit of agent work (think: one model call plus the tool it asked for).
// - limits       : `maxSteps` (most steps allowed) and `maxCostUsd` (most dollars allowed). Lab values: 10 steps, $1.00.
//                  They are chosen by the lab; in real life you pick them from what a normal successful run costs.
// - notify       : a function that sends a message to a human or a log (here it just collects strings in an array;
//                  in real life: Slack, pager, ticket).
// - escalate     : hand the problem to a human because the agent can't or shouldn't continue.
// - runner       : the wrapper loop you write (`runUnattended`). It is not the agent; it supervises the agent.
// - overshoot    : spending more than the limit because the cost is only known AFTER a step has run.
// - scoped permissions: the agent is allowed only the tools and folders its job needs (least privilege).
// - checkpoint   : saved progress so a human (or a restart) can continue instead of redoing the work.
//
// ═══ 3. THE SIMULATION (and what this lab skips on purpose) ═══════════════════════════════════════════════════════
// - An agent is just a function: agent(step) -> { done, costUsd, summary }. Calling it = doing one step.
// - Three fake agents are provided (don't edit them):
//     finishesIn3  : costs $0.10 per step, says done on step 3                      (the healthy case)
//     loopsForever : costs $0.01 per step, never done                               (the 4,000-times night)
//     expensive    : costs $0.60 per step, never done                               (the "huge logs" night)
// - The limits are maxSteps 10 and maxCostUsd 1.00.
// - SKIPPED / SIMPLIFIED: real agent steps have unpredictable cost known only after the step. The lab does not simulate
//   a step that hangs (see reflection Q3), real notifications, real permissions or real checkpoints. It only tests the
//   runner's logic.
//
// ═══ 4. WORKED EXAMPLE (round numbers, not the lab's data) ════════════════════════════════════════════════════════
// Limits: maxSteps 3, maxCostUsd $0.50. An agent that costs $0.30 per step and never finishes:
//   step 1: 1 > 3? no.  spent $0.00 >= $0.50? no.  -> run it, spent $0.30, notify "step 1: ..."
//   step 2: 2 > 3? no.  spent $0.30 >= $0.50? no.  -> run it, spent $0.60, notify "step 2: ..."
//   step 3: 3 > 3? no.  spent $0.60 >= $0.50? YES  -> notify "ESCALATE: budget exhausted ($0.60)", stop.
// Report: escalated, 2 steps, $0.60.  It overshot $0.50 by $0.10, because the check happens BEFORE a step and
// the step's cost is only known AFTER it ran.
//
// ═══ 5. YOUR TODO ═════════════════════════════════════════════════════════════════════════════════════════════════
//   runUnattended(agent, limits, notify)   input: an agent, the limits, a notify function.   output: a Report.
//   Loop step = 1, 2, 3, ... and for each step, in this order:
//     1. BEFORE running: if step > limits.maxSteps          -> notify('ESCALATE: step limit reached after N steps'), stop
//                         if costUsd >= limits.maxCostUsd   -> notify('ESCALATE: budget exhausted ($X)'), stop
//                         (N = steps actually executed; X = total cost with 2 decimals)
//     2. run the step: call agent(step), count it, add its cost, notify(`step N: <summary>`)
//     3. if the step says done                               -> notify('DONE: <summary>'), stop
//   Report = { status: 'done' | 'escalated', steps: steps executed, costUsd: total spent }.
//   WHY: limits stop loops and runaway spend; notify makes the night visible; ESCALATE tells a human to take over.
//   WHAT USES IT: the 3 fake agents below, then the checks.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 6 checks print PASS.
// - A correct run prints roughly:
//     a: { status: 'done',      steps: 3,  costUsd: 0.3 }   (floating-point noise like 0.30000000000000004 is fine)
//     b: { status: 'escalated', steps: 10, costUsd: 0.1 }
//     c: { status: 'escalated', steps: 2,  costUsd: 1.2 }
//     b notifications: [ 'step 10: re-running the same failing test', 'ESCALATE: step limit reached after 10 steps' ]
// - Before you code: the starter returns 'done' with 0 steps for every agent and 5 checks FAIL. That is expected.
// - You answered the REFLECTION questions at the bottom (model answers in labs/ANSWERS.md).
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 08-agent-fleet-ops/README.md → topic 3 "Unattended and event-driven operation".
// Hint ladder: 1) the shape is written for you in the TODO comment in the function; remove the `//` and fill the notify texts.
//              2) the limit checks come BEFORE `agent(step)`; the `done` check comes AFTER it.
//              3) report `steps` (steps executed), not `step` (the loop counter); they differ when you escalate.
// Run: node 08-agent-fleet-ops/labs/03-unattended-limits.ts
import { check, finish } from '../../lib/sim.ts';

type StepResult = { done: boolean; costUsd: number; summary: string };
type Agent = (step: number) => StepResult;
type Limits = { maxSteps: number; maxCostUsd: number };
type Report = { status: 'done' | 'escalated'; steps: number; costUsd: number };

function runUnattended(agent: Agent, limits: Limits, notify: (msg: string) => void): Report {
  let steps = 0;
  let costUsd = 0;
  // TODO: implement the runner loop described in section 5 at the top of this file.
  //   WHY: nobody is watching, so YOUR code must decide when the agent has run long enough or spent enough, and call a human.
  //   Order matters: limits are checked BEFORE a step (so you never start step 11), `done` is checked AFTER it.
  //   Example (maxSteps 10, agent never done): steps 1..10 run, then step 11 fails `step > 10`
  //     -> notify 'ESCALATE: step limit reached after 10 steps' and return { status: 'escalated', steps: 10, ... }.
  //   Example (maxCostUsd 1.00, agent costs 0.60): step 1 runs ($0.60), step 2 runs ($1.20), step 3 sees $1.20 >= $1.00 -> escalate.
  //   Suggested shape (uncomment and complete it; `steps` counts executed steps, `step` is just the loop counter):
  //   for (let step = 1; ; step++) {
  //     if (step > limits.maxSteps) { notify(...); return { status: 'escalated', steps, costUsd }; }
  //     if (costUsd >= limits.maxCostUsd) { notify(...); return { status: 'escalated', steps, costUsd }; }
  //     const r = agent(step); steps++; costUsd += r.costUsd; notify(`step ${step}: ${r.summary}`);
  //     if (r.done) { notify(`DONE: ${r.summary}`); return { status: 'done', steps, costUsd }; }
  //   }
  return { status: 'done', steps, costUsd };
}

// Three fake agents (don't edit):
const finishesIn3: Agent = (n) => ({ done: n === 3, costUsd: 0.1, summary: n === 3 ? 'fix PR opened' : 'investigating' });
const loopsForever: Agent = () => ({ done: false, costUsd: 0.01, summary: 're-running the same failing test' });
const expensive: Agent = () => ({ done: false, costUsd: 0.6, summary: 'analysing huge logs' });

const limits: Limits = { maxSteps: 10, maxCostUsd: 1.0 };
const run = (agent: Agent) => {
  const log: string[] = [];
  const report = runUnattended(agent, limits, (m) => log.push(m));
  return { report, log };
};

const a = run(finishesIn3);
const b = run(loopsForever);
const c = run(expensive);
console.log({ a: a.report, b: b.report, c: c.report });
console.log('b notifications:', b.log.slice(-2));

check('healthy agent finishes in 3 steps', a.report.status === 'done' && a.report.steps === 3);
check('healthy agent sent a DONE notification', a.log.some((m) => m.startsWith('DONE')));
check('looping agent is stopped at the step limit', b.report.status === 'escalated' && b.report.steps === 10);
check('looping agent escalated to a human', b.log.some((m) => m.startsWith('ESCALATE')));
check('expensive agent is stopped by budget (2 steps = $1.20)', c.report.status === 'escalated' && c.report.steps === 2);
check('expensive agent overshoots by at most ONE step', c.report.costUsd <= limits.maxCostUsd + 0.6);
finish();

// ═══ REFLECTION (write your answers as bullets; model answers are in labs/ANSWERS.md) ═══
// 1. The expensive agent spent $1.20 against a $1.00 limit. How would you make the limit HARD?
//    Good answer: says what you must know BEFORE each step (an estimate of its cost) and what you do if it would cross the limit.
//
// 2. Where should the ESCALATE message go at 3 a.m., and what should it include so a human can pick up without redoing the work?
//    Good answer: names a channel that wakes someone (pager, Slack, ticket) and lists the content (what it was doing, why it
//    stopped, links to the branch/checkpoint/logs, a suggested next step).
//
// 3. This runner stops the agent between steps. What if one step hangs forever?
//    Good answer: says the step-count check never runs while a step hangs, and names the fix (timeouts per step and overall).
//
// 4. Which permissions would you give this agent?
//    Good answer: least privilege: only the tools/folders the job needs, nothing destructive, plus a sandbox (see folder 07).
