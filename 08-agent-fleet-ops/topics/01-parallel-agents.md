# Topic 1 · Parallel agents for engineering tasks

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Fan-out**: split a big job (such as migrating 200 files) into independent pieces and run one agent per piece in parallel.
- **Git worktree**: a second working folder of the same repo on its own branch. One per agent stops agents from overwriting each other's files or tests.
- **Decomposition**: give each task disjoint files, so no file sits in two tasks. Overlap shows up as merge conflicts.
- **Merge strategy**: merge branches one at a time and rerun the tests after each merge.
- Example: tasks A (x.ts), B (x.ts and y.ts), C (z.ts). A and C run in wave 1; B waits for wave 2, after wave 1 is merged.
- **Common confusion**: "no git conflict" does not mean "works". A renamed function in one task can break a call in another file; only tests catch that.

## In the barbershop
- `enqueueTurn` in [agent.ts](../../barbershop/agent.ts) queues each chat's turns and runs them one after another, so two replies never race on the same chat.

## Check yourself
**Q1.** Ten agents edit the same working directory in parallel and keep clobbering each other's files. What is the best fix?
A. Use a bigger model, since stronger agents collide less.
B. Give each agent its own git worktree and branch on disjoint tasks, then merge one at a time with tests.
C. Tell each agent in its prompt not to touch the other agents' files.
D. Run the agents one after another for the rest of the project.

**Q2.** Two agents work on different files in separate worktrees. Agent A renames a function in x.ts, and agent B's y.ts still calls the old name. Both branches merge with no git conflict. What is the right lesson?
A. The merge was safe, because git reported no conflict.
B. Worktrees would have blocked the rename from reaching y.ts, so use them more.
C. "No git conflict" does not mean the result works; rerun the tests after each merge.
D. Ask each agent for a summary of its changes, since the summary shows broken calls.

**Q3.** A 200-file migration is split into tasks A (edits x.ts), B (edits x.ts and y.ts), and C (edits z.ts). Which schedule is correct?
A. Run A, B and C together, then merge them in any order.
B. Run B first alone, then A and C, because B touches the most files.
C. Run all three in one shared checkout, so the tests see every change at once.
D. Run A and C together first; start B only after they are merged and tested.
