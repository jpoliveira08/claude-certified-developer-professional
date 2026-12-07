# Quiz · 01 Agent architecture (6 questions, ~10 min)

Exam style: scenario, one best answer, plausible distractors. Answer before opening each answer. Aim for 5/6. Missed one? Reread the topic in the heading in brackets.

## Checkpoint & resume (topic 3)

**Q1.** A long-running agent sends customer emails. It can crash at any moment, including right after the email API call succeeds but before the checkpoint is written. Which design prevents a duplicate email on resume?  
A. Checkpoint after every model call, including before tools run.  
B. Keep a set of executed `tool_use` ids in the agent's memory and skip repeats.  
C. Send each email with a stable business-derived idempotency key (e.g. action + order id) that the email service checks.  
D. Lower the temperature so the model repeats the same call.

<details><summary>Answer</summary>

**C.** After a crash the model may re-ask with a *new* `tool_use` id, and in-memory state is lost anyway (B). A narrows the window but can't close it: the crash can still land between the send and the write. C makes a repeat harmless. D doesn't control ids or crashes.
</details>

**Q2.** After a crash, an agent resumes from a saved history that ends with an assistant message containing a `tool_use` and no `tool_result`. The next API call fails with a validation error. What is the best fix?  
A. Retry the call with exponential backoff.  
B. Remove the `tool_use` block from the saved message and continue.  
C. Checkpoint only at consistent points, or run the pending tool calls and add their results before calling the model.  
D. Increase `max_tokens` on the resumed call.

<details><summary>Answer</summary>

**C.** A `tool_use` must be followed by its `tool_result`. A and D don't fix an invalid history; B loses the model's intent and may repeat or skip work.
</details>

## Pick the architecture (topic 1)

**Q3.** Production data for a support bot: 90% of tasks follow the same three steps with equal quality, and the fully agentic version costs 4× a fixed workflow. About 5% of tasks are unusual, and a fixed workflow succeeds on only half of them. What should the team do?  
A. Keep everything agentic: flexibility is worth the cost.  
B. Replace everything with a fixed workflow and accept the 5% loss.  
C. Add more subagents to the agentic version to cut its cost.  
D. Use a fixed workflow for the common paths, keep an agentic path for unusual tasks, and monitor both shares.

<details><summary>Answer</summary>

**D.** Per-task-type data justifies a hybrid. A ignores the cost data, B breaks the unusual tasks, C adds cost.
</details>

**Q4 (select TWO).** Which observations most strongly suggest moving a running agent back toward a workflow?  
A. Most runs follow the same sequence of tool calls.  
B. The agent costs several times a workflow's cost on a task type with the same success rate.  
C. The agent's failures are spread across many unrelated task types.  
D. Users like the conversational tone.

<details><summary>Answer</summary>

**A and B.** Both show flexibility isn't being used. C suggests a general quality problem, not a fixed path, and D isn't evidence about cost or quality.
</details>

## Context diet (topic 4)

**Q5.** An agent is near its context limit because of many large, old tool results. Which approach reduces context while keeping the conversation valid?  
A. Delete the oldest half of the messages.  
B. Ask the model to write shorter final answers.  
C. Replace stale tool results with short placeholders, keep recent ones, and move durable facts to memory first.  
D. Restart the conversation with no history.

<details><summary>Answer</summary>

**C.** It targets the cause and keeps `tool_use`/`tool_result` pairs intact. A can orphan a `tool_result` and changes the prompt start; B doesn't touch history; D loses everything.
</details>

**Q6 (select TWO).** Why is manually deleting early messages a poor way to shrink context?  
A. It can split a `tool_use` from its `tool_result`, producing an invalid history.  
B. It changes the start of the prompt, invalidating the prompt cache from that point.  
C. It makes the model produce more output tokens.  
D. It resets the model's system prompt.

<details><summary>Answer</summary>

**A and B.** Pairing and cache-prefix effects are the two real problems. C and D aren't consequences of deleting messages.
</details>
