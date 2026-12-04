/**
 * LAB 08.3 - An agent that runs at 3 a.m. with nobody watching.
 * Instructions, worked example and hints: see 03-unattended-limits.md
 * Run: node 08-agent-fleet-ops/labs/03-unattended-limits.ts
 */
import { check, finish } from '../../lib/sim.ts';

type StepResult = { done: boolean; costUsd: number; summary: string };

type Agent = (step: number) => StepResult;

type Limits = { maxSteps: number; maxCostUsd: number };

type Report = {
  status: 'done' | 'escalated';
  steps: number;
  costUsd: number;
};

function runUnattended(
  agent: Agent,
  limits: Limits,
  notify: (message: string) => void,
): Report {
  let steps = 0;
  let costUsd = 0;

  /**
   * TODO: runner loop. Per step, in order:
   * 1. Before running: step > maxSteps -> notify 'ESCALATE: step limit reached after N steps';
   *    costUsd >= maxCostUsd -> notify 'ESCALATE: budget exhausted ($X)' (X with 2 decimals). Return 'escalated'.
   * 2. Run agent(step), steps++, costUsd += result.costUsd, notify `step ${step}: ${summary}`.
   * 3. If done: notify `DONE: ${summary}` and return 'done'.
   * Report `steps` (executed), not the loop counter.
   *
   * Suggested shape:
   * for (let step = 1; ; step++) {
   *   if (step > limits.maxSteps) {
   *     notify(...);
   *     return { status: 'escalated', steps, costUsd };
   *   }
   *   if (costUsd >= limits.maxCostUsd) {
   *     notify(...);
   *     return { status: 'escalated', steps, costUsd };
   *   }
   *   const result = agent(step);
   *   steps++;
   *   costUsd += result.costUsd;
   *   notify(`step ${step}: ${result.summary}`);
   *   if (result.done) {
   *     notify(`DONE: ${result.summary}`);
   *     return { status: 'done', steps, costUsd };
   *   }
   * }
   */
  return {
    status: 'done',
    steps,
    costUsd,
  };
}

/** Three fake agents (don't edit). */
const finishesIn3: Agent = (step) => {
  return {
    done: step === 3,
    costUsd: 0.1,
    summary: step === 3 ? 'fix PR opened' : 'investigating',
  };
};

const loopsForever: Agent = () => {
  return {
    done: false,
    costUsd: 0.01,
    summary: 're-running the same failing test',
  };
};

const expensive: Agent = () => {
  return {
    done: false,
    costUsd: 0.6,
    summary: 'analysing huge logs',
  };
};

const limits: Limits = { maxSteps: 10, maxCostUsd: 1.0 };

function runWithLog(agent: Agent): { report: Report; log: string[] } {
  const log: string[] = [];
  const report = runUnattended(agent, limits, (message) => {
    log.push(message);
  });

  return { report, log };
}

const healthy = runWithLog(finishesIn3);
const looping = runWithLog(loopsForever);
const costly = runWithLog(expensive);

console.log({
  a: healthy.report,
  b: looping.report,
  c: costly.report,
});
console.log('b notifications:', looping.log.slice(-2));

check(
  'healthy agent finishes in 3 steps',
  healthy.report.status === 'done' && healthy.report.steps === 3,
);
check(
  'healthy agent sent a DONE notification',
  healthy.log.some((message) => message.startsWith('DONE')),
);
check(
  'looping agent is stopped at the step limit',
  looping.report.status === 'escalated' && looping.report.steps === 10,
);
check(
  'looping agent escalated to a human',
  looping.log.some((message) => message.startsWith('ESCALATE')),
);
check(
  'expensive agent is stopped by budget (2 steps = $1.20)',
  costly.report.status === 'escalated' && costly.report.steps === 2,
);
check(
  'expensive agent overshoots by at most ONE step',
  costly.report.costUsd <= limits.maxCostUsd + 0.6,
);
finish();

/**
 * REFLECTION (answer as bullets; model answers are in labs/ANSWERS.md)
 *
 * 1. The expensive agent spent $1.20 against a $1.00 limit. How would you make the limit HARD?
 *
 * 2. Where should the ESCALATE message go at 3 a.m., and what should it include so a human can pick up without redoing the work?
 *
 * 3. This runner stops the agent between steps. What if one step hangs forever?
 *
 * 4. Which permissions would you give this agent?
 */
