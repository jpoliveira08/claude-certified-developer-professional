/**
 * LAB 01·2 · Workflow or agent? Let the data decide.
 * Full instructions: ./02-pick-architecture.md
 * Run: node 01-agent-architecture/labs/02-pick-architecture.ts
 */
import { rng, check, finish } from '../../lib/sim.ts';

type Run = { type: string; success: boolean; costUsd: number };

type WorkflowStats = { successRate: number; costUsd: number };

type Summary = { share: number; successRate: number; avgCost: number };

type Architecture = 'workflow' | 'agent';

/** Tolerance picked by the lab: the workflow may be at most 5 percentage points less reliable. */
const RELIABILITY_TOLERANCE = 0.05;

/** Generated data (don't edit). Agent runs: 70% refund, 25% status, 5% weird. Agent costs ~$0.04 per run. */
const rand = rng(7);
const AGENT_SUCCESS: Record<string, number> = {
  refund: 0.96,
  status: 0.97,
  weird: 0.9,
};

function pickTicketType(roll: number): string {
  if (roll < 0.7) {
    return 'refund';
  }

  if (roll < 0.95) {
    return 'status';
  }

  return 'weird';
}

const agentRuns: Run[] = Array.from({ length: 200 }, () => {
  const roll = rand();
  const type = pickTicketType(roll);

  return {
    type,
    success: rand() < AGENT_SUCCESS[type]!,
    costUsd: 0.04,
  };
});

/** Measured offline for the fixed-workflow version of each task type. */
const workflow: Record<string, WorkflowStats> = {
  refund: { successRate: 0.96, costUsd: 0.01 },
  status: { successRate: 0.97, costUsd: 0.01 },
  /** Rigid paths fail on unusual tickets. */
  weird: { successRate: 0.55, costUsd: 0.01 },
};

function summarize(runs: Run[]): Record<string, Summary> {
  /**
   * TODO 1: one Summary per task type (200 rows in, 3 out).
   * share = type runs / all runs; successRate = successes / type runs; avgCost = mean costUsd.
   */
  const grouped = Object.groupBy(runs, (run) => run.type);
  const summary: Record<string, Summary> = {};

  for (const [type, group] of Object.entries(grouped)) {
    if (!group) {
      continue;
    }

    const count = group.length;
    const successes = group.filter((run) => run.success).length;
    const totalCost = group.reduce((sum, run) => sum + run.costUsd, 0);

    summary[type] = {
      share: count / runs.length,
      successRate: successes / count,
      avgCost: totalCost / count,
    };
  }

  return summary;
}

function choose(type: string, agent: Summary): Architecture {
  /**
   * TODO 2: 'workflow' only if cheaper (workflow cost < agent.avgCost)
   * and reliable (workflow successRate >= agent.successRate - 0.05); otherwise 'agent'.
   */
  const workflowStats = workflow[type];

  if (!workflowStats) {
    return 'agent';
  }

  const cheaper = workflowStats.costUsd < agent.avgCost;
  const reliable = workflowStats.successRate >= agent.successRate - RELIABILITY_TOLERANCE;

  if (cheaper && reliable) {
    return 'workflow';
  }

  return 'agent';
}

function costPerTicket(type: string, summaryOfType: Summary, pick: Architecture): number {
  if (pick === 'workflow') {
    return workflow[type]!.costUsd;
  }

  return summaryOfType.avgCost;
}

const summary = summarize(agentRuns);
console.table(summary);

let allAgent = 0;
let hybrid = 0;

for (const [type, typeSummary] of Object.entries(summary)) {
  const pick = choose(type, typeSummary);
  console.log(`${type}: ${pick}`);

  /**
   * TODO 3: add this type's contribution to both totals (dollars per ticket).
   * allAgent += share x agent avgCost; hybrid += share x (workflow cost if picked, else agent avgCost).
   */
  allAgent += typeSummary.share * typeSummary.avgCost;
  hybrid += typeSummary.share * costPerTicket(type, typeSummary, pick);
}

console.log({ allAgentPerRequest: allAgent, hybridPerRequest: hybrid });

/** ---- checks (don't edit) ---- */
check('three task types found', Object.keys(summary).length === 3);
check('refund -> workflow', summary.refund !== undefined && choose('refund', summary.refund) === 'workflow');
check('status -> workflow', summary.status !== undefined && choose('status', summary.status) === 'workflow');
check('weird -> agent', summary.weird !== undefined && choose('weird', summary.weird) === 'agent');
check('hybrid is cheaper than all-agent', hybrid > 0 && hybrid < allAgent);
finish();

/**
 * REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md)
 * The exam says: "evolve between workflow and agentic patterns based on production cost/reliability/quality data".
 *
 * Conclusion: (hybrid cost vs all-agent cost, in dollars per ticket and as a % saving)
 *
 * Why: (which types go where, and the one reason for each)
 *
 * The data: (Q1. Which numbers in this lab are "the data" that justified the decision?)
 *
 * What to monitor: (Q2. What would you track over time to notice that the 'weird' group has grown, or that a workflow got worse?)
 *
 * Caveat: (Q3. How many 'weird' runs are in the log, and why is that a problem? Hint: look at the console.table output.
 *          Also: where does the "5% weird" come from: measured, or assumed by the data generator?)
 */

/**
 * Decide which support tickets should use a cheap fixed workflow and which should
 * keep the expensive agent, based on the logged data.
 * Then measure how much money the mixed setup saves compared with using the
 * agent for everything.
 * - TODO 1: Groups the 200 agent runs by ticket type and computes, for each type,
 * how much of the traffic it is, how often it succeeded, and its average cost
 * - TODO 2: For each type, picks workflow if the workflow is cheaper than the
 * agent and its success rate is at most 5 points worse
 * - TODO 3: Adds up the cost per request in two scenarios. allAgent assumes every ticket uses
 * the agent. hybrid uses the workflow cost for the types TODO 2 picked as workflow,
 * ang agent cost for the rest
 */
