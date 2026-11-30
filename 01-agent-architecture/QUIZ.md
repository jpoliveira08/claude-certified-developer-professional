# Quiz · 01 Agent architecture (6 questions, ~10 min)

Answer before opening each answer. Aim for 5/6. Missed one? Redo the lab it names, then the README topic.

## Lab 01 · Checkpoint & resume

**Q1.** A long-running agent sends customer emails. It can crash at any moment, including right after the email API call succeeds but before the checkpoint is written. Which design prevents a duplicate email on resume?
A. Save the checkpoint only once, at the very end of the run.
B. Send every email with a stable idempotency key (e.g. a business key like action + order id) that the email service checks.
C. Lower the temperature so the model repeats itself exactly.
D. Run two copies of the agent and use whichever finishes first.

<details><summary>Answer</summary>

**B.** After a crash the model may re-ask with a *new* `tool_use` id, so a key kept only in your own memory is lost. A key the receiving service checks makes a repeated call harmless. A loses all progress, C doesn't control ids or crashes, D doubles the side effects.
</details>

**Q2.** After a crash, an agent resumes from a saved history that ends with an assistant message containing a `tool_use`, and no `tool_result`. The next API call fails with a validation error. What is the best fix?
A. Checkpoint only at consistent points (after a tool_use's result is added), or run the pending tool calls and add their results before calling the model.
B. Increase `max_tokens`.
C. Remove the `tool_use` block from the saved message.
D. Retry the call with exponential backoff.

<details><summary>Answer</summary>

**A.** A `tool_use` must be followed by its `tool_result`. Checkpointing on consistent boundaries (or completing pending calls first) keeps the history valid. B/D don't fix an invalid history; C loses the model's intent and still diverges from what it was told.
</details>

## Lab 02 · Pick the architecture

**Q3.** Production data for a support bot: 90% of tasks follow the same three steps with equal quality, and the fully agentic version costs 4× a fixed workflow. 5% of tasks are unusual, and a fixed workflow succeeds on only about half of them. What should the team do?
A. Keep everything agentic: flexibility is always worth the cost.
B. Replace everything with a fixed workflow.
C. Use a fixed workflow for the common paths and keep an agentic path for the unusual tasks, then keep monitoring both shares.
D. Add more subagents to the agentic version to reduce its cost.

<details><summary>Answer</summary>

**C.** Per-task-type data justifies a hybrid: cheap and predictable where paths are fixed, agentic where flexibility pays. A ignores cost data, B breaks the unusual tasks, D adds cost.
</details>

**Q4 (select TWO).** Which observations most strongly suggest moving a running agent back toward a workflow?
A. Most runs follow the same sequence of tool calls.
B. The agent costs several times a workflow's cost on a task type with the same success rate.
C. Users enjoy the conversational tone.
D. The team wants to try a newer framework.

<details><summary>Answer</summary>

**A and B.** Both are production cost/reliability data showing flexibility isn't being used. C and D aren't evidence about cost or quality.
</details>

## Lab 03 · Context diet

**Q5.** An agent is near its context limit because of many large, old tool results. Which approach reduces context while keeping the conversation valid?
A. Delete the oldest half of the messages.
B. Context editing: replace stale tool results with short placeholders, keep recent ones, and move durable facts to memory first.
C. Shorten the final answer.
D. Restart the conversation with no history.

<details><summary>Answer</summary>

**B.** It targets the cause (stale tool output) and keeps `tool_use`/`tool_result` pairs intact. A can orphan a `tool_result` (invalid) and rewrites the prompt start; C doesn't touch the history; D loses everything.
</details>

**Q6 (select TWO).** Why is manually deleting early messages a poor way to shrink context?
A. It can split a `tool_use` from its `tool_result`, producing an invalid history.
B. It changes the start of the prompt, which invalidates the prompt cache from that point.
C. It always makes the model refuse.
D. It increases the number of output tokens.

<details><summary>Answer</summary>

**A and B.** Pairing and cache-prefix effects are the two real problems. C and D aren't consequences of deleting messages.
</details>
