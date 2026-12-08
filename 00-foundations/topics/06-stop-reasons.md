# Topic 6 · Stop reasons

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- `stop_reason` says **why** Claude stopped writing. Your code must branch on it, because the agent loop (topic 5) depends on it.
- `end_turn`: Claude finished, so use the answer.
- `tool_use`: Claude wants a tool run. Run it, send a `tool_result`, and call again.
- `max_tokens`: your output cap (`max_tokens`) cut the reply off. Do not use the partial text. Raise the cap, continue the reply, or ask for a shorter output. Retrying with the same cap does not change the limit.
- `refusal`: the model declined. Read `stop_details`, then retry on a fallback model. On Haiku 5.5 the fallback is client-side, since there is no server-side fallback.
- Common confusion: `max_tokens` is *your* output cap for one reply, not the model's context window.

## How to spot it in a scenario
- The scenario quotes `stop_reason: "max_tokens"`, or says the answer "stops mid-sentence" or the JSON is "cut off." The cap is the cause.
- The model asked for a tool, but the code treats the reply as final. The `tool_use` branch is missing.
- The model declined and the team wants to retry until it passes. A refusal is not fixed by retrying.
- The team's fix is "lower the temperature so it is shorter." Temperature controls randomness, not length (topic 10).

## How to solve it
1. Read `stop_reason` on every reply before using it. *Why:* it decides the next action; without it, partial output is treated as complete.
2. Branch: `end_turn` means use the answer; `tool_use` means run tools and loop (topic 5); `max_tokens` means fix the budget and do not use partial output; `refusal` means read `stop_details` and use a fallback model. *Why:* each value needs a different action.
3. For `max_tokens`, compare the cap with the length the task needs, then raise the cap or split the work. *Why:* the same cap still limits the reply.
4. Log `stop_reason` per call. *Why:* a rising share of `max_tokens` shows a prompt or cap problem before users report it.
- **Rule:** check `stop_reason` before using a reply. Each value has its own action, and a plain retry is not the action for `max_tokens` or `refusal`.

## Worked scenario
A nightly job asks Claude for a JSON summary of 300 orders. Last night the reply stopped in the middle of the array with `stop_reason: "max_tokens"`, and the job saved it anyway. **Question:** what is the best fix?
- A. Retry the same request at night, since the cut-off is random. **Wrong:** the same cap still limits the reply, so a retry does not fix it.
- B. Parse the partial JSON with a regex and save what parses. **Wrong:** orders are silently lost.
- C. Raise the output cap for this job, or ask for one summary per 100 orders, and reject any reply whose `stop_reason` is not `end_turn`. **Correct:** the job now stores all 300 orders and never saves a cut reply.
- D. Switch to another model when it happens. **Wrong:** the same cap still limits any model's reply; the cap is the cause.

## Wrong answers the exam uses
- "Retry until it works." A cap-limited reply still stops at the same cap.
- "Turn on streaming, which stops the cut-off." Streaming changes how you receive the reply (topic 7), not how long it can be.
- "`max_tokens` is the context window." It is one reply's output cap; the context window is the limit on input plus reply.

## In the barbershop
- Try **S03 max_tokens_cut**: set `max_tokens` = `40` and `max_tokens_policy` = `send`, then ask for a detailed service list. The cut-off text reaches the customer. Switch to `retry` and compare the second call in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- `replyWithCap` in [`agent.ts`](../../barbershop/agent.ts) is the code for this: on `max_tokens` with the `retry` policy, it asks once more with a bigger cap (four times the setting, at least 1024). A cut reply is retried once, not in a loop.

## Check yourself
**Q1.** A nightly job asks for a long JSON report. The `stop_reason` is `max_tokens`, and the job retries the same request. What is the best fix?
A. Retry the same request, since the cut-off is random
B. Raise the output cap, or ask for a shorter report
C. Lower the temperature so the report comes out shorter
D. Switch to streaming, which stops the cut-off

**Q2.** Claude's reply has `stop_reason: "tool_use"`. What should your code do?
A. Show the reply to the user as the final answer
B. Treat it as a safety refusal and end the conversation
C. Run the requested tool, send a `tool_result`, and call the API again
D. Retry the request with a higher `max_tokens`

**Q3.** A request returns `stop_reason: "refusal"`. Which handling follows the topic?
A. Retry the same request until it gets through
B. Lower the temperature and retry
C. Raise `max_tokens` and retry
D. Handle it as a safety case, and do not retry the same thing
