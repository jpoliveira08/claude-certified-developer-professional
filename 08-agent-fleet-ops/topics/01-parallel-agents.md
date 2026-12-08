# Topic 1 · Parallel agents for engineering tasks

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Fan-out**: split a big job (such as migrating 200 files) into independent pieces and run one agent per piece at the same time.
- **Git worktree**: an extra folder of the same repo, on its own branch. One per agent means no agent overwrites another's files or half-run tests.
- **Disjoint tasks**: each task owns its own files, so no file sits in two tasks. Overlap shows up later as a **merge conflict** (git refuses to combine two edits to the same lines).
- **Ordered merge**: merge the branches one at a time and rerun the tests after each merge, because parallel changes can break each other without any conflict.
- Example: tasks A (x.ts), B (x.ts and y.ts), C (z.ts). A and C run together in **wave 1** (a batch of tasks run at once); B waits for **wave 2**, which starts after wave 1 is merged and tested.
- **Common confusion**: "no git conflict" does not mean "works". A function renamed in one task can break a call in another file; only tests catch that.

## How to spot it in a scenario
- "Ten agents in the same folder" or "same checkout": one shared working directory means agents overwrite each other's files and test runs. The fix is isolation: one worktree per agent.
- "Two tasks both edit the shared utility file": the file sets overlap, so the merge will conflict. The fix is to re-split the tasks so each file has one owner, or to run the overlapping task in a later wave.
- "All branches merged cleanly, but the build fails" or "a function was renamed in one branch": a clean merge is not proof of working code. The fix is to run the tests after each merge.
- "Run everything at once to finish faster": parallel is right only for independent pieces. Tasks that depend on each other go in later waves.

## How to solve it
1. List each task and the files it edits. Why: the file list tells you which tasks can run together. Without it you cannot know whether two agents will collide.
2. Check the lists for overlap. A file in two tasks means those tasks go in different waves, or they become one task. Why: two agents editing the same file is the root of merge conflicts.
3. Give each agent its own worktree and branch. Why: this stops live clobbering while the agents run. It does not stop merge conflicts; step 2 does that.
4. Merge one branch at a time into main, running the full test suite after each merge. Why: a clean merge can still break code from another branch, and testing after each merge shows which merge caused it.
5. Rule that picks the answer: the best option gives each agent its own worktree and branch, uses tasks with disjoint files, and merges in order with tests. Options that only add a prompt rule, use a bigger model, or give up parallelism for good are wrong.

## Worked scenario
A team moves 60 files from an old date library to a new one. Four agents start at once in the same checkout. Two of them edit `utils/date.ts`, and their test runs fail at random because another agent's half-finished edit is already on disk. What is the best fix?
- A. Add "only edit your own files" to each prompt. Wrong: a prompt is a request, not isolation. The agents still share one folder, so the half-written edits still leak into each other's test runs.
- B. Give each agent its own worktree and branch, put the two `date.ts` tasks in different waves, and merge one at a time with tests after each merge. Correct: each agent works in its own copy, so no one sees another's unfinished edits, and the shared file is handled by order. Expected result: each branch passes its tests alone, and the tests still pass after each merge into main.
- C. Run the four agents one after another. Wrong as the best choice: it removes the collisions but also the parallelism the team wanted. Waves keep both.
- D. Use a larger model. Wrong: a bigger model still shares the folder, and a stronger agent cannot stop another agent's edit from changing the files under it.

## Wrong answers the exam uses
- "A stronger or bigger model": the collision comes from the shared folder, not from the model's intelligence.
- "Tell the agents in the prompt to stay in their own files": a prompt is a request, not isolation. An agent can still write to any file it can reach.
- "No merge conflict, so it is safe": tests must pass after each merge; clean merges can still break calls.
- "Run them one at a time forever": it avoids collisions but throws away the parallelism the split was meant to buy. Use waves instead.

## In the barbershop
- `enqueueTurn` in [agent.ts](../../barbershop/agent.ts) queues each chat's turns and runs them one after another, so two replies in the same chat never race. Different chats still run independently.
- See S09 concurrent_messages in [SCENARIOS](../../barbershop/SCENARIOS.md): a burst of three messages shows three traces, and no two overlap.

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
