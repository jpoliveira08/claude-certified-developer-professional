# Lab 08.1 - Split a big migration so parallel agents don't collide

~20 min, offline. Run: `node 08-agent-fleet-ops/labs/01-task-split.ts`

## Big picture

- A migration is cut into 8 small tasks (`t1`..`t8`). Each task edits a known list of files.
- You **fan out**: an orchestrator starts several coding agents at once, one task each.
- Each agent gets its own **git worktree** (a separate folder and branch sharing the repo history), so agents never overwrite each other live.
- Worktrees do **not** prevent a later **merge conflict**: if two branches edit `b.ts`, git cannot combine them.
- Rule: tasks that touch the same file must run in different **waves**.
- Question: what is the smallest number of waves so no two tasks in a wave share a file?

## Words

| Term | Meaning |
| --- | --- |
| task | One unit of migration work for one agent |
| fan-out | Splitting a job into independent pieces run in parallel |
| git worktree | Extra checkout of the repo on its own branch |
| merge conflict | Two branches changed the same file, a person must decide |
| wave | Tasks running at the same time; wave 2 starts after wave 1 is merged |
| greedy | Put each item in the first place it fits; easy, not always optimal |
| orchestrator | Whatever starts agents, hands out tasks and merges results |

## Data

- `tasks`: 8 fake tasks, each with `id` and `files`.
- Clashing pairs: t1-t2 (b.ts), t1-t4 (a.ts), t2-t6 (c.ts), t3-t8 (d.ts), t6-t8 (g.ts). t5 and t7 clash with nobody.
- t1 and t2 clash, so one wave is impossible: the minimum is 2.
- Assumption: file lists are known in advance. Real life derives them (planning agent, dependency analysis).
- Only same-file overlap is seen. Different files can still break each other (a rename), so re-run tests after merging.

## Worked example

Tasks: A edits `[x.ts]`, B edits `[x.ts, y.ts]`, C edits `[z.ts]`.

```text
A: no waves yet         -> wave 1 = {A}, files {x}
B: shares x.ts          -> new wave 2 = {B}, files {x, y}
C: no overlap with {x}  -> first wave that fits: wave 1 = {A, C}
```

Result: wave 1 = A, C (parallel), then wave 2 = B.

## TODO

`partition(tasks)`: input the 8 tasks in order, output `string[][]` such as `[['t1','t3'], ['t2']]`.

- For each task find the first wave with no file in common.
- Found: add the id to that wave and add its files to the wave's file set.
- None: open a new wave.
- Why: the wave's `files` set remembers claimed files, so the overlap test is one lookup.
- Used by: the checks, and in real life the orchestrator (wave 1, merge, wave 2).

## Done when

- All 3 checks print PASS.
- A correct run prints `wave 1: t1, t3, t5, t6, t7` and `wave 2: t2, t4, t8`.
- Before coding: no waves print and 2 checks fail.
- Reflection questions answered (model answers in `labs/ANSWERS.md`).

## Stuck?

Open `08-agent-fleet-ops/README.md`, topic 1 "Parallel agents for engineering tasks".

1. Use `waves.find(...)` inside the loop.
2. "Fits" means `!task.files.some((file) => wave.files.has(file))`.
3. If `find()` gives `undefined`, push `{ ids: [task.id], files: new Set(task.files) }`.

Hands-on follow-up (10 min, real git): see the README's "Hands-on checks".
