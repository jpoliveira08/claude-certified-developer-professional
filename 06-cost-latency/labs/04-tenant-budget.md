# Lab 06.4: Stop overspending BEFORE the invoice

~15 min, offline.

## Scenario

Tenant "acme" has a $10 monthly AI budget. Last month they hit $400 because nothing checked spend until the invoice.
Add a guard that runs BEFORE every model call, using an estimated cost. "After the call" means `spent + estimate`.

| Situation | Decision |
| --- | --- |
| after > 100% of budget | `reject` |
| after > 80% of budget | `downgrade` (use a cheaper model) |
| otherwise | `allow` |
| no budget configured | `reject` |

## Your TODOs

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `BudgetGuard.check(tenant, estimatedCostUsd)` | tenant + estimate -> `Decision` | Decides before the spend happens. |
| 2 `BudgetGuard.record(tenant, actualCostUsd)` | adds actual cost to the tenant's total | Feeds `check` on later calls. |

## Done when

All checks pass.

## Stuck?

- `06-cost-latency/README.md`, topic 3 "Model routing, batch, budgets".

```bash
node 06-cost-latency/labs/04-tenant-budget.ts
```
