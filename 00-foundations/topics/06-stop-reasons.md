# Topic 6 · Stop reasons

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- `stop_reason` says **why** Claude stopped writing, and your code must branch on it. The agent loop (topic 5) reads it to decide whether to loop again, finish, or handle a problem.
- `end_turn`: finished, so use the answer. `tool_use`: run the tool, send a `tool_result`, and call again.
- `max_tokens`: your output cap cut the answer off. Raise the cap or ask for shorter output; don't blindly retry. `refusal`: the model declined, so handle it as a safety case.
- Example: a JSON report is cut off with `max_tokens`. The cap you set was too low, and retrying the same request cuts off at the same place.
- Common confusion: `max_tokens` is *your* output cap, not the model's context window limit.

## In the barbershop
- Try **S03 max_tokens_cut**: set `max_tokens=40` and `max_tokens_policy=send`, then ask for a detailed service list. The cut-off text reaches the customer. Switch to `retry` and compare the second call in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
