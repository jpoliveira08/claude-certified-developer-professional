# Quiz · 00 Foundations (3 questions, ~5 min)

Answer before opening each answer. Aim for all 3; if you miss one, redo the part of [lab.ts](lab.ts) it points to.

**Words used below** (defined once here, so you don't have to guess)
- **`stop_reason`**: a field in Claude's reply saying *why* it stopped (`end_turn` = finished, `tool_use` = wants a tool run, `max_tokens` = hit your output cap).
- **`tool_use` / `tool_result`**: Claude's request to run a tool, and the answer your code sends back. The answer must carry the same id as the request.
- **assistant message / user message**: the two roles in the history. Claude's replies are `assistant`; yours (including tool results) are `user`.
- **`system` prompt**: standing instructions sent separately from the conversation messages.
- **`max_tokens`**: the cap *you* set on the length of Claude's reply.
- **Stateless**: the server remembers nothing between calls, so you resend the whole history each time.
- **Input tokens**: the text you send (history included). More history = more input tokens = higher cost.

**Q1 · Lab 00 (the loop).** A developer's agent loop gets `stop_reason: "tool_use"`, runs the tool, then calls the API again with the original messages plus a new user message containing only the `tool_result`. The API returns a validation error. What is missing?
A. A `system` prompt describing the tool again.
B. Claude's previous assistant message (with its `tool_use` block) before the `tool_result`.
C. A higher `max_tokens`.
D. A new API key for the second request.

<details><summary>Answer</summary>

**B.** The API is stateless and a `tool_result` must answer a `tool_use` that appears earlier in the history, so the assistant message that contains it has to be sent back first. A, C and D have nothing to do with the error.
</details>

**Q2 · Lab 00 (stop reasons).** Your agent asks Claude to return a JSON report. Sometimes the JSON is cut off mid-object and parsing fails. The response shows `stop_reason: "max_tokens"`. What is the best handling?
A. Retry the identical request until the JSON is complete.
B. Treat it as success and try to repair the JSON with a regex.
C. Raise the output budget (or ask for a shorter report) and handle `max_tokens` as its own case.
D. Switch to a different model on every `max_tokens`.

<details><summary>Answer</summary>

**C.** `max_tokens` means *your* cap truncated the answer. An identical retry reproduces the truncation and wastes tokens (A); repairing partial JSON hides data loss (B); another model has the same cap problem (D).
</details>

**Q3 · Lab 00 (memory + cost).** Users of a chat feature say it "forgets" their name between messages. Logs show each API call contains only the latest user message. Separately, finance notes that when the history IS sent, cost grows each turn. Which statement explains both?
A. The Messages API is stateless: you must resend the history, so input tokens (and cost) grow with every turn.
B. The model has a bug that deletes names.
C. Streaming causes memory loss.
D. Tool use is disabled for these users.

<details><summary>Answer</summary>

**A.** Nothing is kept server-side between calls; the history *is* the memory, and resending it is what makes later turns costlier (the root of the context and caching topics in Domains 1 and 6).
</details>
