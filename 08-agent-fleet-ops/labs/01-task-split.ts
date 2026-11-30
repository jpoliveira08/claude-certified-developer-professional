// LAB 08·1 · Split a big migration so parallel agents don't collide.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Your team must migrate a codebase. The work is already cut into 8 small TASKS (t1..t8). Each task edits a known
//   list of files. Doing them one after another with one agent is slow.
// - So you FAN OUT: an orchestrator (a script or a lead agent on your machine or a CI runner) starts several coding
//   agents at once. Each agent is a separate Claude Code process working on ONE task.
// - Each agent gets its own GIT WORKTREE: a separate folder with its own branch, but sharing the same repo history.
//     Why: if all agents wrote into ONE folder, they would overwrite each other's files and break each other's test runs.
// - Worktrees stop agents from clobbering each other LIVE. They do NOT stop a MERGE CONFLICT later:
//     if agent A (branch a) and agent B (branch b) both edited b.ts, git cannot combine them automatically.
// - So the rule is: tasks that touch the SAME file must not run at the same time. Run them in different WAVES.
// - The question this lab answers: what is the smallest number of waves so that no two tasks in a wave share a file?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - task          : one unit of migration work given to one agent, e.g. "t1 edits a.ts and b.ts".
// - fan-out       : splitting one big job into independent pieces and running them in parallel.
// - git worktree  : an extra checkout of the same repo in a new folder on its own branch (`git worktree add ../wt-a -b agent-a`).
// - branch / merge: a branch is one line of changes. Merging brings a branch's changes into main.
// - merge conflict: two branches changed the same lines/file, so git cannot decide whose change wins; a person must.
// - disjoint      : sharing nothing. "Disjoint files" means no file appears in both tasks.
// - wave          : a batch of tasks that run at the same time. Wave 2 starts only after wave 1 is MERGED into main.
// - greedy        : a simple strategy: take items in order and put each in the first place it fits. Easy, not always optimal.
// - orchestrator  : whatever starts the agents, hands out tasks, and merges results.
//
// ═══ 3. THE DATA (and what this lab skips on purpose) ═════════════════════════════════════════════════════════════
// - `tasks`: 8 tasks, each with an `id` and the list of `files` it will edit. Fake data.
// - Which tasks clash (share a file)? Only these 5 pairs:
//     t1-t2 (b.ts)   t1-t4 (a.ts)   t2-t6 (c.ts)   t3-t8 (d.ts)   t6-t8 (g.ts).   t5 and t7 clash with nobody.
// - t1 and t2 clash, so they can never be in the same wave. That means ONE wave is impossible: the minimum is 2.
// - ASSUMPTION: this lab knows each task's file list in advance. In real life you would derive it (a planning agent,
//   or an import/dependency analysis). It also only sees SAME-FILE overlap. Two tasks on different files can still
//   break each other (task A renames a function that task B's file calls). That is why you re-run tests after merging.
//
// ═══ 4. WORKED EXAMPLE (tiny) ═════════════════════════════════════════════════════════════════════════════════════
// Three tasks:  A edits [x.ts]   B edits [x.ts, y.ts]   C edits [z.ts]
//   A: no waves yet                           -> start wave 1 = {A}, files so far {x}
//   B: shares x.ts with wave 1                -> doesn't fit. No other wave -> start wave 2 = {B}, files {x, y}
//   C: wave 1 files {x} don't overlap [z]     -> fits the FIRST wave that works -> wave 1 = {A, C}, files {x, z}
// Result: wave 1 = A, C (run in parallel)  then  wave 2 = B (after wave 1 is merged).
//
// ═══ 5. YOUR TODO ═════════════════════════════════════════════════════════════════════════════════════════════════
//   partition(tasks)   input: the 8 tasks in order.   output: string[][]  e.g. [['t1','t3'], ['t2']]  (one array per wave)
//   - loop over the tasks in order; for each one find the FIRST wave with no file in common
//   - found  -> add the task id to that wave and add its files to the wave's file set
//   - none   -> open a new wave for it
//   WHY: a wave's `files` set remembers every file already "claimed" in that wave, so the overlap test is one lookup.
//   WHAT USES IT: the checks below, and in real life the orchestrator that launches wave 1, merges, then wave 2.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 3 checks print PASS (each task appears exactly once, no file shared inside a wave, exactly 2 waves).
// - A correct run prints:  wave 1: t1, t3, t5, t6, t7   and   wave 2: t2, t4, t8.
// - You answered the REFLECTION questions at the bottom (model answers in labs/ANSWERS.md).
// - Before you code: the starter prints nothing for the waves and 2 checks FAIL. That is expected.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 08-agent-fleet-ops/README.md → topic 1 "Parallel agents for engineering tasks".
// Hint ladder: 1) inside the loop, use `waves.find(...)` to look for a wave that fits.
//              2) "fits" means NONE of t.files is in wave.files:  !t.files.some((f) => w.files.has(f)).
//              3) if find() gives undefined, push a new { ids: [t.id], files: new Set(t.files) } onto `waves`.
// Hands-on follow-up (10 min, real git): see the README's "Hands-on checks".
// Run: node 08-agent-fleet-ops/labs/01-task-split.ts
import { check, finish } from '../../lib/sim.ts';

type Task = { id: string; files: string[] };

const tasks: Task[] = [
  { id: 't1', files: ['a.ts', 'b.ts'] },
  { id: 't2', files: ['b.ts', 'c.ts'] },
  { id: 't3', files: ['d.ts'] },
  { id: 't4', files: ['e.ts', 'a.ts'] },
  { id: 't5', files: ['f.ts'] },
  { id: 't6', files: ['c.ts', 'g.ts'] },
  { id: 't7', files: ['h.ts'] },
  { id: 't8', files: ['g.ts', 'd.ts'] },
];

function partition(ts: Task[]): string[][] {
  const waves: { ids: string[]; files: Set<string> }[] = [];
  for (const t of ts) {
    // TODO: place task `t` into a wave.   (input: one task; effect: `waves` grows or one wave gets bigger)
    //   WHY: two tasks in the same wave run in parallel on different branches, so they must not edit the same file.
    //   Step 1: look for the FIRST wave whose `files` set contains NONE of t.files:
    //             `waves.find((wave) => !t.files.some((f) => wave.files.has(f)))`
    //   Step 2a, a wave was found: push t.id into wave.ids and add every file of t into wave.files.
    //             (adding the files "claims" them, so the next task sees them as taken)
    //   Step 2b, nothing found:    push a new wave { ids: [t.id], files: new Set(t.files) } onto `waves`.
    //   Example: wave 1 has files {a.ts, b.ts}. Task t2 edits [b.ts, c.ts] -> b.ts is shared -> t2 doesn't fit wave 1.
    //   Example: wave 1 has files {a.ts, b.ts}. Task t3 edits [d.ts]       -> no overlap -> t3 joins wave 1.
  }
  return waves.map((w) => w.ids);
}

const waves = partition(tasks);
console.log(waves.map((w, i) => `wave ${i + 1}: ${w.join(', ')}`).join('\n'));

const filesOf = (id: string) => tasks.find((t) => t.id === id)!.files;
const noConflicts = waves.every((w) => {
  const seen = new Set<string>();
  return w.every((id) => filesOf(id).every((f) => (seen.has(f) ? false : (seen.add(f), true))));
});
check('every task is scheduled exactly once', waves.flat().sort().join() === tasks.map((t) => t.id).sort().join());
check('no two tasks in a wave share a file', noConflicts);
check('2 waves are enough (t1 and t2 conflict, so 1 is impossible)', waves.length === 2, `(got ${waves.length})`);
finish();

// ═══ REFLECTION (write your answers as bullets; model answers are in labs/ANSWERS.md) ═══
// 1. Wave 2 must start AFTER wave 1 is merged, from the updated main. Why not start it at the same time?
//    Good answer: says what wave-2 agents would be missing or clash with (stale code, conflicts) and when conflicts show up.
//
// 2. After merging each branch, what must you re-run before the next merge?
//    Good answer: names the check (tests) and explains why a clean git merge does not prove the code still works.
//
// 3. Greedy isn't always optimal. When is "fewest waves" the wrong goal?
//    Good answer: gives a concrete case (e.g. one wave has 5 quick tasks and the other 1 very slow one) and one limit
//    besides conflicts (rate limits, budget).
//
// 4. What would you monitor in fleet telemetry to notice that several agents stalled the same way?
//    Good answer: lists 2-3 metrics (success rate, retries/steps, cost per task, common error text) and says what
//    "many agents failing the same way" suggests (a shared cause, not 8 separate bugs).
