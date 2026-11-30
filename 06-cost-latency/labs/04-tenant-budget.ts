// LAB 06·4 · Stop overspending BEFORE the invoice.   (~15 min, offline)
//
// SCENARIO: Tenant "acme" has a $10 monthly AI budget on your platform. Last month they hit $400 because nothing
// checked spend until the invoice. Add a guard that runs BEFORE every model call, using an estimated cost:
//   - after the call would exceed 100% of budget   -> 'reject'
//   - after the call would pass 80% of budget      -> 'downgrade' (use a cheaper model instead)
//   - otherwise                                     -> 'allow'
//   - a tenant with no budget configured            -> 'reject'
//
// TASK: implement `check(tenant, estimatedCostUsd)` and `record(tenant, actualCostUsd)` in BudgetGuard.
//   "after the call" means: spent + estimate.
//
// DONE WHEN: all checks pass.
// STUCK? 06-cost-latency/README.md → topic 3 "Model routing, batch, budgets".
// Run: node 06-cost-latency/labs/04-tenant-budget.ts
import { check as assert, finish } from '../../lib/sim.ts';

type Decision = 'allow' | 'downgrade' | 'reject';

class BudgetGuard {
  budgets: Record<string, number>;
  spent = new Map<string, number>();

  constructor(budgets: Record<string, number>) {
    this.budgets = budgets;
  }

  check(tenant: string, estimatedCostUsd: number): Decision {
    // TODO 1: look up the budget (this.budgets[tenant]); none -> 'reject'.
    //   after = (this.spent.get(tenant) ?? 0) + estimatedCostUsd
    //   after > budget -> 'reject';  after > 0.8 * budget -> 'downgrade';  else 'allow'
    return 'allow';
  }

  record(tenant: string, actualCostUsd: number): void {
    // TODO 2: add actualCostUsd to this.spent for the tenant.
  }
}

const guard = new BudgetGuard({ acme: 10, globex: 100 });

assert('fresh tenant -> allow', guard.check('acme', 1) === 'allow');
guard.record('acme', 7.5);
assert('7.5 spent + 1 estimate (85%) -> downgrade', guard.check('acme', 1) === 'downgrade');
guard.record('acme', 2);
assert('9.5 spent + 1 estimate (>100%) -> reject', guard.check('acme', 1) === 'reject');
assert('a small call that still fits -> downgrade, not reject', guard.check('acme', 0.2) === 'downgrade');
assert('other tenants are unaffected', guard.check('globex', 1) === 'allow');
assert('unknown tenant -> reject', guard.check('nobody', 0.01) === 'reject');
finish();

// Questions (answer in comments):
// 1. Estimating cost BEFORE the call needs input tokens (known) and output tokens (unknown). How do you estimate?
//    (Hint: max_tokens is an upper bound; the token counting endpoint counts input exactly.)
// 2. Many requests run at once. Two can both pass `check` and together exceed the budget. How would you handle that?
// 3. "Downgrade" means a cheaper model. What must be true for that to be acceptable to the customer?
