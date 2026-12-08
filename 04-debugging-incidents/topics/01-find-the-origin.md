# Topic 1 · Find where the problem originates

Module: [04 Debugging and incidents](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A wrong answer passes through stages: **retrieval** (fetching documents), **tools**, the **prompt** your code builds, the **model**, and your **parsing** of its reply. Each stage feeds the next, so an early break shows up as a late, wrong answer.
- The **harness** is all the code you wrote around the model. It builds the prompt, **truncates** (cuts text short) and keeps the history.
- Blame the model only when it received correct, complete input and your code read its reply correctly.
- Example: a refund answer says "14 days", but the policy is 30. The worker report has the date, but the model input stops at 200 characters, so the harness truncated it.
- Common confusion: "the model hallucinated" often means it had no data and improvised. Log what the model actually received, after your code changed it.

## How to spot it in a scenario
- **The answer is wrong, but the question's facts were correct.** Signal: the error entered somewhere between input and output. Look at the stages in order, not at the prompt wording.
- **A tool timed out, errored, or returned an empty list.** Signal: the data never reached the model. The tool is the origin, even though the model gave the final wrong answer.
- **A worker's output has the right fact, but the supervisor's report does not.** Signal: the fact was lost between two steps, usually in the harness that copies or summarizes text.
- **A limit or summary is mentioned** ("last 4 messages", "summarized before each call"). Signal: the harness may have cut the fact before the model saw it.
- **The fix offered is "rewrite the prompt" or "use a bigger model".** Signal: a distractor unless the trace shows the model had the right input.

## How to solve it
1. **Retrieval: were the right documents fetched?** Open what the search step returned for this question. Why: if the source fact was never retrieved, no later stage can recover it.
2. **Tools: did each tool return complete, correct data?** Look for errors, timeouts, empty lists or cut-off output. Why: a tool error is the most specific cause, and it explains missing data.
3. **Prompt: what did the model actually receive?** Read the final prompt after your code built it, with the history. Why: truncation, lost history or the wrong prompt version show up only here.
4. **Model: only now.** If steps 1 to 3 gave correct and complete input, the model is the suspect. Why: a prompt rewrite or model change helps only when the fact was present.
5. **Parsing: did your code read the reply correctly?** Compare the raw reply with what the user saw. Why: a correct reply shown wrongly is a code bug, which no prompt change fixes.
- **Rule:** the first stage whose output is wrong is the origin. Fix that stage, not the later ones.

## Worked scenario
A travel-insurance bot answers "Can I cancel for a full refund after 20 days?" with "No, cancellations are allowed only within 14 days." The policy page says 30 days. The trace shows the search step returned three shipping FAQs and no copy of the policy page.

Question: what is the best first fix?
- A. Lower the temperature so the model guesses less. Wrong: sampling settings cannot add a fact the model never received.
- B. Add "never guess, quote the policy" to the system prompt. Wrong: the policy text never reached the prompt, so there is nothing to quote.
- C. Re-index the policy page, rerun the question, and check that the policy text is in the retrieved results and the reply says 30 days. Best: the origin is retrieval, and the expected result is the 30-day answer.
- D. Switch to a larger model. Wrong: a bigger model with no policy text still guesses.

## Wrong answers the exam uses
- **"Rewrite the system prompt."** Tempting, because the wrong answer is visible there and it is the easiest file to edit. It fails when the fact is absent from the input.
- **"Use a bigger model."** Tempting, because the model "hallucinated". It fails when the input was missing or cut, since a bigger model guesses too.
- **"Lower the temperature" or "raise max_tokens".** Tempting as generic knobs. They do not add missing facts or repair a broken tool.

## In the barbershop
- Open `/obs`, the *trace* tab, and paste a trace id. A `tool_result` span shows `ok` and `error`. S13 (tool_input_validation) produces a `tool_result` with `ok: false`, so you can see a tool error without reading the model. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- The `llm_call` span logs token counts and settings, not the full prompt text. To check the input, read `historyForModel()` in [agent.ts](../../barbershop/agent.ts): it sends only the last `history_limit` messages. S07 with `history_limit` = 4 should hide an early fact from the model (read from the code, not run live).
- Parsing: in workflow mode (S16), `workflowReply` in agent.ts reads the extraction reply with `JSON.parse`. An empty reply becomes `{}`, so the missing fields look like "not requested".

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
