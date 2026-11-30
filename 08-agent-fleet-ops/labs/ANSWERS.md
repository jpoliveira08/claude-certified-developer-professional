# Domain 8 · Answers (open AFTER you've tried the lab)

## 01 · Task split

### Goal in one sentence
Group 8 migration tasks into the fewest **waves** (batches that run in parallel) so that no two tasks in the same wave edit the same file.

### What the TODO does and why
- **`partition`**, for each task in order:
  - Look for the first wave whose claimed files don't overlap the task's files.
  - Found: add the task to that wave and claim its files.
  - Not found: open a new wave.
  - Why: two tasks in one wave run at the same time on separate branches. If they share a file, you get a merge conflict later.
- Chain: `tasks` → `partition` → waves → (real life) the orchestrator runs wave 1, merges, then runs wave 2.

### Solution

```ts
function partition(ts: Task[]): string[][] {
  const waves: { ids: string[]; files: Set<string> }[] = [];
  for (const t of ts) {
    // first wave where NONE of this task's files is already claimed
    const wave = waves.find((w) => !t.files.some((f) => w.files.has(f)));
    if (wave) { wave.ids.push(t.id); t.files.forEach((f) => wave.files.add(f)); } // join it and claim the files
    else waves.push({ ids: [t.id], files: new Set(t.files) });                   // nothing fits: new wave
  }
  return waves.map((w) => w.ids);
}
```

### Walkthrough with the real numbers
- t1 (a, b): no waves yet → wave 1 = {t1}, claimed {a, b}.
- t2 (b, c): shares `b.ts` with wave 1 → new wave 2 = {t2}, claimed {b, c}.
- t3 (d): no overlap with wave 1 → wave 1 = {t1, t3}.
- t4 (e, a): shares `a.ts` with wave 1, no overlap with wave 2 → wave 2 = {t2, t4}.
- t5 (f): fits wave 1.
- t6 (c, g): wave 1 has {a, b, d, f}, no overlap → wave 1. (It shares `c.ts` with t2, but t2 is in wave 2, which runs later. That is fine.)
- t7 (h): fits wave 1.
- t8 (g, d): wave 1 now has `g` and `d` → conflict; wave 2 has {b, c, e, a} → fits wave 2.
- Final output:
  - wave 1: t1, t3, t5, t6, t7
  - wave 2: t2, t4, t8
- Why 2 is the minimum: t1 and t2 share `b.ts`, so one wave is impossible.
- The only clashing pairs are t1-t2, t1-t4, t2-t6, t3-t8, t6-t8. t5 and t7 clash with nobody.

### Model answers to the reflection questions
1. **Why not start wave 2 at the same time?**
   - Wave-2 tasks touch files that wave-1 tasks also change (e.g. t2 and t1 both edit `b.ts`).
   - Started from the old main, they would work on stale code and conflict at merge time.
   - Started after wave 1 is merged, they begin from the updated main and see wave 1's changes.
2. **What to re-run between merges?**
   - The test suite, after each merge.
   - A clean git merge only means no overlapping lines. Branches that touch different files can still break each other (task A renames a function that task B's file calls).
3. **When is "fewest waves" the wrong goal?**
   - Example: wave 1 has 5 quick tasks and wave 2 has 1 very slow task. Total time is set by the slow one, so better balance by expected duration.
   - Also cap parallelism by rate limits, budget and how many branches a human can review.
4. **What to monitor in fleet telemetry?**
   - Success rate per task, retries or steps per task, cost per task, time per task, and the most common error messages.
   - Many agents failing the same way points to a shared cause (broken environment, bad prompt, rate limit), not many separate bugs.

### Common mistakes
- Comparing only against the previous task instead of against the whole wave's claimed files.
- Forgetting to add the task's files to the wave after joining it (later tasks then slip through and conflict).

**Exam takeaway:** isolated worktrees + disjoint tasks + ordered merges with tests after each one.

---

## 02 · Shadow review

### Goal in one sentence
Compute the AI reviewer's **precision** and **recall** from the shadow-mode log, and allow it to block merges only when the sample is big enough and precision is high enough.

### What each TODO does and why
- **TODO 1 `metrics`**: adds each column over all PRs, then divides once.
  - precision = Σ truePositives / Σ flagged ("how much of what it said was real").
  - recall = Σ caught / Σ humanIssues ("how much of what humans found it also found").
  - Why: these two numbers describe the reviewer's quality; TODO 2 needs precision.
- **TODO 2 `readyToGate`**: collects one reason per unmet condition.
  - Fewer than 50 PRs → "sample" reason. Precision below 0.9 → "precision" reason.
  - `ready` is true only when no reason was pushed.
  - Why: a list of reasons tells management what to fix. The two conditions are independent, so use two `if`s, not else-if.
- Chain: PR log → `metrics` → `readyToGate` → ready or not, with reasons.

### Solution

```ts
function metrics(prs: PR[]) {
  return {
    precision: sum(prs, 'truePositives') / sum(prs, 'flagged'),   // real comments / all comments
    recall: sum(prs, 'caught') / sum(prs, 'humanIssues'),         // issues it found / issues humans found
  };
}
function readyToGate(prs: PR[]) {
  const why: string[] = [];
  if (prs.length < 50) why.push(`sample too small: ${prs.length} PRs (need 50)`);
  if (metrics(prs).precision < 0.9) why.push(`precision ${metrics(prs).precision.toFixed(2)} < 0.90`);
  return { ready: why.length === 0, why };
}
```

### Walkthrough with the real numbers
- **Week 2** (12 PRs):
  - Totals: flagged 48, truePositives 32, humanIssues 24, caught 12.
  - precision = 32 / 48 = **0.667**. That is 16 false alarms over 12 PRs, about 1.3 per PR.
  - recall = 12 / 24 = **0.5**.
  - Gate: 12 < 50 (sample) and 0.67 < 0.90 (precision) → **not ready, 2 reasons**.
- **Week 10** (60 PRs):
  - Totals: flagged 180, truePositives 174, humanIssues 120, caught 90.
  - precision = 174 / 180 = **0.967**. Only 6 false alarms over 60 PRs, 0.1 per PR.
  - recall = 90 / 120 = **0.75**.
  - Gate: 60 >= 50 and 0.967 >= 0.9 → **ready**.

### Model answers to the reflection questions
1. **Does 75% recall mean the AI replaces human review?**
   - No. It misses 30 of the 120 issues humans found (a quarter).
   - Gating only means the AI's comments must be addressed before merge. It adds a check.
   - Humans still approve the PR, own the missed issues, and are accountable for what ships.
2. **Why precision first?**
   - A miss leaves things as they are today (humans still review). A false alarm that blocks a merge is a new cost.
   - A low-precision blocker stalls developers on non-issues. They learn to ignore it, argue with it or bypass it, and the real protection is lost.
3. **What to watch after enabling the gate?**
   - Keep measuring precision and recall against human review, plus how often developers override or dismiss the AI.
   - Re-check after a model or prompt change and when the codebase changes character (new language, new service). These cause drift.

### Common mistakes
- Averaging per-PR ratios instead of summing first. PRs with more comments should count more.
- Using else-if, so week 2 shows one reason instead of two.
- Mixing up the denominators: precision divides by `flagged`, recall by `humanIssues`.

**Exam takeaway:** shadow mode → measure against human review → calibrate → gate on precision; humans remain accountable.

---

## 03 · Unattended limits

### Goal in one sentence
Wrap an agent in a runner that stops it at a step or cost limit, reports every step, and escalates to a human instead of looping or overspending.

### What the TODO does and why
- **`runUnattended`**: loops step by step.
  - Before each step: if `step > maxSteps` or `costUsd >= maxCostUsd`, notify `ESCALATE: ...` and stop.
  - Run the step, add its cost, notify `step N: ...`.
  - If the step is done, notify `DONE: ...` and stop.
  - Why: nobody is watching, so the runner (outside the agent) must bound the run and make it visible.
- The report's `steps` counts steps actually executed, not the loop counter.

### Solution

```ts
function runUnattended(agent: Agent, limits: Limits, notify: (m: string) => void): Report {
  let steps = 0, costUsd = 0;
  for (let step = 1; ; step++) {
    // limits are checked BEFORE running the step
    if (step > limits.maxSteps) { notify(`ESCALATE: step limit reached after ${steps} steps`); return { status: 'escalated', steps, costUsd }; }
    if (costUsd >= limits.maxCostUsd) { notify(`ESCALATE: budget exhausted ($${costUsd.toFixed(2)})`); return { status: 'escalated', steps, costUsd }; }
    const r = agent(step); steps++; costUsd += r.costUsd;
    notify(`step ${step}: ${r.summary}`);
    // `done` is checked AFTER the step ran
    if (r.done) { notify(`DONE: ${r.summary}`); return { status: 'done', steps, costUsd }; }
  }
}
```

### Walkthrough with the real numbers
- Limits: 10 steps, $1.00.
- **Healthy agent** (`finishesIn3`, $0.10 per step): steps 1 and 2 say "investigating"; step 3 says "fix PR opened" and done → `done`, 3 steps, $0.30.
- **Looping agent** ($0.01 per step, never done): steps 1-10 run (total $0.10). Step 11 fails `11 > 10` → `ESCALATE: step limit reached after 10 steps`; `escalated`, 10 steps, $0.10.
  - The scenario's 4,000-step night would have cost 4,000 × $0.01 = $40.
- **Expensive agent** ($0.60 per step):
  - Step 1: $0.00 < $1.00, runs → $0.60.
  - Step 2: $0.60 < $1.00, runs → $1.20.
  - Step 3: $1.20 >= $1.00 → `ESCALATE: budget exhausted ($1.20)`; `escalated`, 2 steps, $1.20.
  - It overshot by $0.20 because cost is only known after a step runs, so the overshoot is at most one step.

### Model answers to the reflection questions
1. **Making the budget hard?**
   - Estimate the next step's cost before running it (e.g. the largest recent step, or max tokens × price).
   - Stop if `costUsd + estimate > maxCostUsd`.
   - Also set a hard spending cap at the account or API-key level as a backstop.
2. **Where does ESCALATE go at 3 a.m., and what does it contain?**
   - A channel that wakes someone: pager, Slack alert, or an urgent ticket assigned to the owner.
   - Content: what it was doing, why it stopped (step limit or budget), links to the branch, checkpoint and logs, and a suggested next step.
   - Goal: the human continues without redoing the work.
3. **A step hangs forever?**
   - The limit checks only run between steps, so a hung step is never noticed.
   - Add a timeout per step and an overall wall-clock limit; on timeout, escalate.
4. **Which permissions?**
   - Least privilege: only the tools and folders this job needs (read the repo, run tests, push a branch, open a PR).
   - No merging to main, no deleting, no production access. Run in a sandbox. See folder 07 for tool policies.

### Common mistakes
- Checking limits after the step, so the agent runs one extra step.
- Reporting the loop counter `step` instead of `steps` (they differ when you escalate).

**Exam takeaway:** unattended = bounded (steps, cost, time), checkpointed, observable, scoped in permissions, and escalating to a human.
