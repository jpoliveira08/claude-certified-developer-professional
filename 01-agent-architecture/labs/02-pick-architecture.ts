// LAB 01·2 · Workflow or agent? Let the data decide.   (~15 min, offline, optional extra)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You run a customer-support bot. Today an AI AGENT answers every ticket, and finance says it costs too much.
// - There are two ways to answer a ticket:
//     AGENT    = the model decides each next step itself. Flexible, but costs about $0.04 per ticket.
//     WORKFLOW = your code runs fixed steps (look up order -> apply policy -> reply). Rigid, about $0.01 per ticket.
// - A workflow is cheaper, but it can FAIL on tickets that don't fit its fixed steps.
// - So the question is: for which KINDS of ticket is the cheap workflow good enough, and how much money does that save?
// - You answer with numbers from logs, not gut feeling. Exam idea: "move between workflow and agent based on
//   production cost / reliability data".
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - task type   : the KIND of ticket. Here: 'refund', 'status' (where is my order?) and 'weird' (messy, unusual).
// - run         : one handled ticket. We logged its type, whether it succeeded, and what it cost in dollars.
// - share       : what fraction of all tickets are this type (0.70 = 70% of traffic).
// - success rate: fraction of runs that solved the ticket (0.96 = 96%).
// - avg cost    : average dollars per run.
// - all-agent   : the current setup: the agent handles every ticket.
// - hybrid      : the new setup: workflow for the types where it is good enough, agent for the rest.
// - "5 points"  : 5 percentage points. 0.96 vs 0.91 is 5 points worse. The 5 is a tolerance the lab picks for you.
//
// ═══ 3. THE DATA (and what this lab skips on purpose) ═════════════════════════════════════════════════════════════
// - `agentRuns`: 200 logged runs of the AGENT (type, success, cost). Fake but seeded, so it prints the same every time.
// - `workflow`: numbers measured separately for the WORKFLOW, per type (success rate, cost). Note 'weird' is only 55%.
// - We decide PER TYPE, not per ticket. The log gives averages per type, not a verdict on each individual ticket.
//     Decision made once (this lab):  refund -> workflow, status -> workflow, weird -> agent.
//     Later, in production:           a ticket arrives -> a CLASSIFIER labels its type -> send it where that type points.
// - This lab SKIPS the classifier and assumes every ticket's type is already known. In real life the classifier can be
//   wrong (a 'weird' ticket labelled 'refund' goes to the workflow and fails). That is a real risk, just not tested here.
//
// ═══ 4. WORKED EXAMPLE (round numbers; your run prints slightly different ones) ═══════════════════════════════════
// Suppose 100 tickets arrive: 70 refund, 25 status, 5 weird.
//   All-agent: 100 x $0.04                              = $4.00
//   Hybrid   : 70 x $0.01 + 25 x $0.01 + 5 x $0.04      = $0.70 + $0.25 + $0.20 = $1.15
// Refund and status tickets go to the workflow because it is 4x cheaper and just as reliable.
// Weird tickets stay with the agent because the workflow would fail ~45% of them (55% success vs the agent's 90%).
// Saving: about 70%.
//
// ═══ 5. YOUR 3 TODOs (they chain together) ════════════════════════════════════════════════════════════════════════
//   logs  --TODO 1-->  one row per type  --TODO 2-->  a choice per type  --TODO 3-->  total cost of each design
//
//   TODO 1  summarize()   Turn 200 raw runs into one row per type: share, successRate, avgCost.
//                         WHY: raw rows can't be compared; per-type numbers can.
//   TODO 2  choose()      For ONE type, return 'workflow' or 'agent'. Return 'workflow' only if BOTH are true:
//                           - cheaper : the workflow's cost is lower than the agent's avgCost
//                           - reliable: the workflow's successRate >= the agent's successRate - 0.05
//                         WHY: cheap alone isn't enough (a cheap workflow that fails is worse), and
//                              reliable alone isn't enough (no point switching if there are no savings).
//   TODO 3  the loop      For each type, add its contribution to two running totals (cost PER TICKET):
//                           allAgent += share x agent avgCost
//                           hybrid   += share x (workflow cost if you picked 'workflow', else agent avgCost)
//                         WHY: weighting by share makes common types count more. The two totals are the payoff.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All checks at the bottom print PASS.
// - A finished run prints roughly:  refund: workflow / status: workflow / weird: agent,
//   and  allAgentPerRequest ~ 0.04,  hybridPerRequest ~ 0.011  (about 70% cheaper).
// - You filled in the REFLECTION template at the bottom of the file.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 01-agent-architecture/README.md → topic 1 "Workflow vs agent".
// Hint ladder: TODO 1: group the runs by `run.type` first, then compute the three numbers for each group.
//              TODO 2: compute `cheaper` and `reliable` as two separate booleans, then combine them with &&.
//              TODO 3: copy the two formulas from section 5 almost word for word.
// Run: node 01-agent-architecture/labs/02-pick-architecture.ts
import { rng, check, finish } from '../../lib/sim.ts';

type Run = { type: string; success: boolean; costUsd: number };

// Generated data (don't edit). Agent runs: 70% refund, 25% status, 5% weird. Agent costs ~$0.04 per run.
const rand = rng(7);
const AGENT_SUCCESS: Record<string, number> = { refund: 0.96, status: 0.97, weird: 0.9 };
const agentRuns: Run[] = Array.from({ length: 200 }, () => {
  const r = rand();
  const type = r < 0.7 ? 'refund' : r < 0.95 ? 'status' : 'weird';
  return { type, success: rand() < AGENT_SUCCESS[type]!, costUsd: 0.04 };
});

// Measured offline for the fixed-workflow version of each task type.
const workflow: Record<string, { successRate: number; costUsd: number }> = {
  refund: { successRate: 0.96, costUsd: 0.01 },
  status: { successRate: 0.97, costUsd: 0.01 },
  weird: { successRate: 0.55, costUsd: 0.01 }, // rigid paths fail on unusual tickets
};

type Summary = { share: number; successRate: number; avgCost: number };

function summarize(runs: Run[]): Record<string, Summary> {
  // TODO 1: return one Summary per task type found in `runs`.   (200 rows in -> 3 rows out)
  //   WHY: you can't compare "agent vs workflow" on raw rows. You need one set of numbers per type.
  //   share       = (runs of that type) / (all runs)               e.g. 140 refunds of 200 -> 0.70
  //   successRate = (successful runs of that type) / (runs of that type)   e.g. 130 of 140 -> 0.93
  //   avgCost     = average of costUsd over that type              e.g. every run cost $0.04 -> 0.04
  //   Tip: first group runs by `run.type` (a Map<string, Run[]> or a plain object), then compute per group.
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
      successRate: successes/count,
      avgCost: totalCost/count,
    };
  }

  return summary;
}

function choose(type: string, agent: Summary): 'workflow' | 'agent' {
  // TODO 2: decide for ONE type. `agent` holds that type's agent numbers; workflow[type] holds the workflow numbers.
  //   Return 'workflow' only if BOTH hold, otherwise 'agent':
  //     cheaper  = workflow cost < agent.avgCost
  //     reliable = workflow success rate >= agent.successRate - 0.05   (at most 5 points worse)
  //   Example: agent 0.96 success, workflow 0.96, $0.01 vs $0.04 -> cheaper and reliable -> 'workflow'.
  //   Example: agent 0.90 success, workflow 0.55 -> not reliable (0.55 < 0.85) -> 'agent'.
  //   Types with no measured workflow must stay on the agent (nothing to compare against).
  const wf = workflow[type];
  if (!wf) {
    return 'agent';
  }

  const cheaper = wf.costUsd < agent.avgCost;
  const reliable = wf.successRate >= agent.successRate - 0.05;


  return cheaper && reliable ? 'workflow' : 'agent';
}
const summary = summarize(agentRuns);
console.table(summary);

let allAgent = 0;
let hybrid = 0;
for (const [type, s] of Object.entries(summary)) {
  const pick = choose(type, s);
  console.log(`${type}: ${pick}`);
  // TODO 3: add this type's contribution to the two totals. Both totals mean "average dollars per ticket".
  //   Multiply by `share` so a type that is 70% of traffic counts 70%, and a type that is 5% counts 5%.
  //   allAgent: this type's share x the agent's avgCost.
  //   hybrid  : this type's share x (the workflow's cost if pick === 'workflow', otherwise the agent's avgCost).
  allAgent += s.share * s.avgCost
  hybrid += s.share * (pick === 'workflow' ? workflow[type]!.costUsd : s.avgCost)
}
console.log({ allAgentPerRequest: allAgent, hybridPerRequest: hybrid });

// ---- checks (don't edit) ----
check('three task types found', Object.keys(summary).length === 3);
check('refund -> workflow', summary.refund !== undefined && choose('refund', summary.refund) === 'workflow');
check('status -> workflow', summary.status !== undefined && choose('status', summary.status) === 'workflow');
check('weird -> agent', summary.weird !== undefined && choose('weird', summary.weird) === 'agent');
check('hybrid is cheaper than all-agent', hybrid > 0 && hybrid < allAgent);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// The exam says: "evolve between workflow and agentic patterns based on production cost/reliability/quality data".
//
// Conclusion: (hybrid cost vs all-agent cost, in dollars per ticket and as a % saving)
//
// Why: (which types go where, and the one reason for each)
//
// The data: (Q1. Which numbers in this lab are "the data" that justified the decision?)
//
// What to monitor: (Q2. What would you track over time to notice that the 'weird' group has grown, or that a workflow got worse?)
//
// Caveat: (Q3. How many 'weird' runs are in the log, and why is that a problem? Hint: look at the console.table output.
//          Also: where does the "5% weird" come from: measured, or assumed by the data generator?)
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
