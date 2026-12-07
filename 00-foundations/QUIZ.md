# Quiz · 00 Foundations (3 questions, ~5 min)

Exam style: scenario, one best answer, plausible distractors. Answer before opening each answer. Aim for all 3; if you miss one, reread the topic named in its question label.

**Words used below** (defined once here, so you don't have to guess)
- **`stop_reason`**: a field in Claude's reply saying *why* it stopped (`end_turn` = finished, `tool_use` = wants a tool run, `max_tokens` = hit your output cap).
- **`tool_use` / `tool_result`**: Claude's request to run a tool, and the answer your code sends back. The answer must carry the same id as the request.
- **assistant message / user message**: the two roles in the history. Claude's replies are `assistant`; yours (including tool results) are `user`.
- **`system` prompt**: standing instructions sent separately from the conversation messages.
- **`max_tokens`**: the cap *you* set on the length of Claude's reply.
- **Stateless**: the server remembers nothing between calls, so you resend the whole history each time.
- **Input tokens**: the text you send (history included). More history = more input tokens = higher cost.

**Q1 · Topic 5 (the loop).** An agent loop receives `stop_reason: "tool_use"`, runs the tool, then calls the API again with the original messages plus a new user message containing only the `tool_result`. The API returns a validation error mentioning the `tool_use_id`. What is the most likely cause?  
A. The `system` prompt was not resent, so the tool definition is unknown.  
B. The `tool_result` is in a `user` message but should be in an `assistant` message.  
C. The assistant message containing the `tool_use` block was not appended before the `tool_result`.  
D. `max_tokens` is too low for the second call.

<details><summary>Answer</summary>

**C.** The API is stateless and a `tool_result` must answer a `tool_use` that appears earlier in the history. B is wrong because tool results go in `user` messages. A and D don't produce an id-matching error.
</details>

**Q2 · Topic 6 (stop reasons).** An agent asks Claude for a JSON report. Sometimes the JSON is cut off mid-object and parsing fails, and the response shows `stop_reason: "max_tokens"`. What is the best handling?  
A. Retry the identical request until the JSON is complete.  
B. Treat it as success and repair the JSON with a regex.  
C. Fall back to a different model whenever this happens.  
D. Treat `max_tokens` as its own case: raise the output budget or ask for a shorter report, and never parse the partial output.

<details><summary>Answer</summary>

**D.** Your own cap truncated the answer. An identical retry reproduces it (A), repairing partial JSON hides data loss (B), and another model has the same cap (C).
</details>

**Q3 · Topics 3-4 (memory + cost).** A chat feature "forgets" the user's name between messages, and logs show each call carries only the latest user message. Finance also notes that once history IS sent, cost per turn keeps growing. What explains both?  
A. Streaming drops earlier turns from the model's memory.  
B. The Messages API is stateless, so history must be resent every call and input tokens grow each turn.  
C. The `system` prompt is overwritten on every call.  
D. The model summarizes old turns on its own, which costs extra tokens.

<details><summary>Answer</summary>

**B.** Nothing is kept server-side between calls; the history is the memory, and resending it is why later turns cost more (the root of the context and caching topics later on).
</details>
