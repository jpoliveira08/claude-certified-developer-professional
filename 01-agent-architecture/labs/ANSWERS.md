# Domain 1 · Answers (open AFTER you've tried the lab)

Lab 01 (checkpoint/resume, `../lab.ts`) is yours already. Takeaways to keep:
- Save a checkpoint only after a `tool_use` has its matching `tool_result`.
- Make side effects idempotent with a stable key that the *receiving service* checks.
- The lab's local `doneToolCalls` map teaches the idea, but it is lost if the crash happens after the email is sent and before the checkpoint is saved. The model then re-asks with a **new** `tool_use` id, so only a business key (or an id persisted before the call) saves you.

---

## 02 · Pick the architecture

### Goal in one sentence
Decide, per kind of ticket, whether the cheap fixed **workflow** is good enough or the expensive **agent** should stay, then measure the money saved.

### What each TODO does and why
- **TODO 1 `summarize`**: turns 200 raw log rows into 3 rows (one per ticket type) with `share`, `successRate`, `avgCost`. Without it you have nothing to compare.
- **TODO 2 `choose`**: for one type, returns `'workflow'` only if the workflow is **cheaper** AND **reliable enough** (success rate no more than 5 points below the agent's). Otherwise `'agent'`.
  - Cheaper alone is not enough: a cheap workflow that fails is worse than the agent.
  - Reliable alone is not enough: if it saves nothing, there is no reason to switch.
- **TODO 3 the loop**: adds each type's cost to two totals, weighted by `share`. `allAgent` = today's cost per ticket. `hybrid` = cost per ticket after switching the types TODO 2 picked.

### Solution

```ts
function summarize(runs: Run[]): Record<string, Summary> {
  const groups = new Map<string, Run[]>();
  for (const r of runs) groups.set(r.type, [...(groups.get(r.type) ?? []), r]); // group by type
  const out: Record<string, Summary> = {};
  for (const [type, rs] of groups) {
    out[type] = {
      share: rs.length / runs.length,                                   // this type's part of all traffic
      successRate: rs.filter((r) => r.success).length / rs.length,      // successes / runs of this type
      avgCost: rs.reduce((s, r) => s + r.costUsd, 0) / rs.length,       // total cost / runs of this type
    };
  }
  return out;
}
function choose(type: string, agent: Summary) {
  const w = workflow[type]!;
  return w.costUsd < agent.avgCost && w.successRate >= agent.successRate - 0.05 ? 'workflow' : 'agent';
}
// in the loop:
allAgent += s.share * s.avgCost;
hybrid += s.share * (pick === 'workflow' ? workflow[type]!.costUsd : s.avgCost);
```

### Walkthrough with the real numbers
- Summary (from the `console.table`):
  - `refund`: share 0.70, success 0.93, avg cost $0.04.
  - `status`: share 0.255, success 0.96, avg cost $0.04.
  - `weird`: share 0.045, success 1.0, avg cost $0.04.
- `choose` results:
  - `refund`: workflow costs $0.01 < $0.04, and 0.96 >= 0.93 - 0.05 → **workflow**.
  - `status`: workflow costs $0.01 < $0.04, and 0.97 >= 0.96 - 0.05 → **workflow**.
  - `weird`: workflow costs $0.01 < $0.04, but 0.55 < 1.0 - 0.05 → **agent**.
- Totals:
  - `allAgent` = 0.70×0.04 + 0.255×0.04 + 0.045×0.04 = **$0.040** per ticket.
  - `hybrid` = 0.70×0.01 + 0.255×0.01 + 0.045×0.04 = **$0.0113** per ticket.
  - Saving: (0.040 − 0.0113) / 0.040 ≈ **72%**.

### Model answers to the reflection questions
- **Conclusion**: hybrid costs about $0.011 per ticket vs $0.040 all-agent, roughly 72% cheaper.
- **Why**:
  - Refund and status tickets (about 95% of traffic) go to the workflow: 4× cheaper, no real loss in success.
  - Weird tickets stay with the agent: the workflow succeeds only about 55% of the time on them.
- **Q1. The data** = per task type: share of traffic, success rate and average cost, for both the agent (from the logs) and the workflow (measured offline). The workflow numbers are what justify the routing.
- **Q2. What to monitor** (weekly is a reasonable rhythm):
  - Share of traffic per type. A growing "weird" share means more tickets the workflow can't handle, so the savings shrink.
  - Success rate and cost per type. If a workflow type's success rate drops, revisit its routing.
- **Q3. Caveat**:
  - Only about 9 'weird' runs exist, so their 100% success rate is not reliable (a tiny sample).
  - The "5% weird" is what the data generator assumed, not something measured. In production, get a larger sample first.

### Per type vs per ticket (the most common confusion)
- The **decision** is made per type, once, from averages.
- At runtime each ticket still needs a **classifier** (a cheap step that labels it refund / status / weird) before it can be routed.
- The lab skips the classifier. A real one makes mistakes: a 'weird' ticket labelled 'refund' goes to the workflow and fails. Monitor misrouting too.

### Common mistakes
- Using `>` instead of `>=` or forgetting the `- 0.05` tolerance, so a type that is exactly as good is rejected.
- Forgetting to weight by `share` in TODO 3 (summing costs directly overstates the total).

**Exam takeaway:** decide with cost/reliability/quality data, per task type. Evolve in both directions (workflow ⇄ agent), and keep monitoring the share of "weird" tasks.

### Your notes (kept from your first version)

```
Decide which support tickets should use a cheap fixed workflow and which should
keep the expensive agent, based on the logged data.
Then measure how much money the mixed setup saves compared with using the
agent for everything.
- TODO 1: Groups the 200 agent runs by ticket type and computes, for each type,
how much of the traffic it is, how often it succeeded, and its average cost
- TODO 2: For each type, picks workflow if the workflow is cheaper than the
agent and its success rate is at most 5 points worse
- TODO 3: Adds up the cost per request in two scenarios. allAgent assumes every ticket uses
the agent. hybrid uses the workflow cost for the types TODO 2 picked as workflow,
ang agent cost for the rest
```

---

## 03 · Context diet

### Goal in one sentence
Shrink a conversation that is too big for its token budget by blanking out old, bulky tool results, **without** breaking the history so the API still accepts it.

### What the TODO does and why
- **`clearOldToolResults(h, keepLast)`** returns a new history where all but the last `keepLast` tool results are replaced by a tiny placeholder.
  - Old tool results are the biggest part (3000 tokens each) and the model rarely needs them again.
  - Blocks are never removed, only their content shrinks, so every `tool_use` keeps its `tool_result`.

### Solution

```ts
function clearOldToolResults(h: Message[], keepLast: number): Message[] {
  const n = h.flatMap((m) => m.blocks).filter((b) => b.kind === 'tool_result').length; // how many results exist
  let seen = 0; // how many results we have walked past so far
  return h.map((m) => ({
    ...m,
    blocks: m.blocks.map((b) => {
      if (b.kind !== 'tool_result') return b;   // text and tool_use blocks stay untouched
      const old = seen < n - keepLast;          // everything except the last `keepLast` is "old"
      seen++;
      return old ? { ...b, tokens: 20, content: '[cleared]' } : b;
    }),
  }));
}
```

### Walkthrough with the real numbers
- Before: 12 tool results × 3000 = 36,000 tokens, plus 2,260 tokens of text and `tool_use` blocks = **38,260**. The budget is 15,000.
- `keepLast = 2` keeps 2 × 3000 = 6,000 tokens and shrinks the other 10 results to 20 tokens each (200).
- After: 2,260 + 200 + 6,000 = **8,460 tokens**, under budget.

### Model answers to the questions
1. **Why does the naive delete break?** Cutting the first half of the messages can slice between an assistant message holding a `tool_use` and the user message holding its `tool_result`. One half of the pair survives alone, and the API rejects an orphan.
2. **Cache effect**:
   - Prompt caching matches the *start* of the prompt. Rewriting old messages changes the start, so the cache is thrown away from that point on and you pay full price again.
   - Built-in context editing and compaction run on purpose (e.g. at a size threshold), so that cost is paid rarely, not every turn.
3. **What was thrown away**: the details of old search results are gone for good. Save the facts you'll need later in the **memory tool** (or your own store) *before* clearing.

### Common mistakes
- Mutating `h` in place instead of returning a new history (the "original not mutated" check fails).
- Clearing by position in each message instead of counting tool results across the whole history.

**Exam takeaway:** context editing = clear stale tool results; compaction = summarize; memory = persist facts; never hand-delete messages.
