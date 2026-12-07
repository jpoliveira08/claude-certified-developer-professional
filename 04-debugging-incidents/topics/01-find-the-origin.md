# Topic 1 · Find where the problem originates

Module: [04 Debugging and incidents](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Wrong answers can start at four stages, checked cheapest first: **data/retrieval** (fetching the right documents into context), **tools**, **harness**, then **model output**.
- The **harness** is all the code you wrote around the model: it builds the prompt, **truncates** (cuts text short), and keeps history.
- Blame the model only when it received correct and complete input.
- Example: a refund answer says "14 days", but the policy is 30. The worker report has the date, yet the model input stops at 200 characters, so the harness truncated it.
- Common confusion: "the model hallucinated" often means it had no data and improvised. Log what the model actually received after your code changed it, not only the original inputs.

## In the barbershop
- Open the trace view in `/obs` and check each step's tool results before you blame the model.
- The cut-off happens in `historyForModel()` in [agent.ts](../../barbershop/agent.ts): it decides which past messages the model sees.

## Check yourself
**Q1.** Customers are told the refund window is 14 days (policy: 30). The trace shows the policy-lookup tool returned a timeout error, and the model then answered from memory. What is the best FIRST action?
A. Inspect the tool result: the explicit timeout is the earliest, most specific cause of the missing data.
B. Rewrite the system prompt to state the 30-day policy explicitly.
C. Upgrade to a larger model, since the model clearly hallucinated.
D. Raise max_tokens so the model has room to check the policy.

**Q2.** Your code summarizes the conversation before each model call. The summary drops the customer's order date, and the model's wrong answer depends on that date. Which stage caused the wrong answer?
A. Model output, since the model should have asked for the date.
B. Tools, since a tool may have returned the wrong order.
C. Harness, since your code changed the context before the model saw it.
D. Data/retrieval, since the order was never indexed.

**Q3.** The trace shows the model received the full 30-day policy text and still answered 14 days. Tool outputs, retrieval results and harness logs all look correct. What is the best next step?
A. Keep checking tools, since they cause most wrong answers.
B. Assume the harness truncated the prompt, even though the logged prompt has the full text.
C. Add more documents to the context, since retrieval must be incomplete.
D. Treat the model as the suspect now, since its input was correct and complete; then fix the prompt or test another model.
