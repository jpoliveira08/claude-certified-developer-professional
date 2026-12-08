# Topic 9 · Structured outputs

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Asking for JSON in plain words usually works, but not always. A stray "Sure! Here's the JSON..." line breaks the parser.
- **Structured outputs** give a strong guarantee of the shape ("in most cases," per the docs). You give a **JSON Schema** (the allowed fields, their types, and which are required), and the reply is constrained to match it. A reply cut off at `max_tokens` or a refusal can still be incomplete (topic 6).
- Use them for extraction, and for passing data between pipeline steps, where a parse error would break the next step.
- Example: with the schema `{ "category": "refund" | "status", "urgent": boolean }`, the reply looks like `{"category":"refund","urgent":true}`, never a sentence before it.
- Common confusion: the schema governs the *shape*, not whether the *content* is true. A well-formed answer can still be wrong.

## How to spot it in a scenario
- A downstream step "crashes on a parse error" or "fails when a field is missing." The fix is a schema, not a better wording.
- The team parses the reply with string search or regex. That is fragile, and a schema removes the need.
- The next step expects fixed fields and fixed values, such as currency codes. Those are schema facts: required fields and allowed values.
- The reply is well-formed but the value is wrong. A schema does not check truth; this needs a separate check (topic 10 and later modules).

## How to solve it
1. Decide what the next step needs: field names, types, which are required. *Why:* the schema is written from the consumer's needs, not from what the model feels like writing.
2. Write a JSON Schema for those fields, with fixed choices as an `enum` (a list of allowed values). *Why:* an `enum` stops the model from inventing a value such as "refundish." Enum casing is not guaranteed, so normalize values before comparing them.
3. Use structured outputs so the reply is forced to match the schema. *Why:* the reply is constrained to the schema, so parse errors and missing fields should be rare, though the docs say "in most cases."
4. Check the values separately, for example on a sample reviewed by a person. *Why:* the shape is guaranteed in most cases (the docs list exceptions such as refusals and `max_tokens` cut-offs); the truth is not.
- **Rule:** structured outputs solve parse and shape problems. A wrong value needs a prompt fix, better data, or a check.

## Worked scenario
A pipeline reads supplier invoices and sends `total`, `due_date` and `currency` to a payment step. The payment step crashes when a field is missing or a date is written in words. **Question:** what is the best change?
- A. Ask in plain words for "valid JSON with those three fields," and retry on parse errors. **Wrong:** the plain request has no guarantee, so crashes can still happen.
- B. Define a JSON Schema with `total` (number), `due_date` (string) and `currency` (an `enum` of allowed codes), all required, and use structured outputs. **Correct:** replies are constrained to the schema, so parse errors and missing fields should be rare. A wrong `total` is still possible, and needs a check.
- C. Ask for a longer answer so the JSON is complete. **Wrong:** length is not shape; a cut-off reply is a `max_tokens` issue (topic 6).
- D. Use a bigger model. **Wrong:** a bigger model does not guarantee the shape; the schema does.

## Wrong answers the exam uses
- "Retry until the JSON parses." A retry can fail again, and it does nothing for wrong values.
- "The schema proves the answer is right." It proves the shape only.
- "Ask for a longer answer." Length does not fix a missing field.

## In the barbershop
- Try **S13 tool_input_validation**: set `strict_tools` = `0`, then book with a bad datetime. Look for the server's `tool_result` error and see the model recover. The server checks inputs even when `strict_tools` is off. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S16 workflow_vs_agent**: set `mode` = `workflow` and send a booking. `workflowReply` in [`agent.ts`](../../barbershop/agent.ts) first asks for a JSON-schema extraction (`service`, `date`, `time`), then code runs the booking. In `/obs`, the trace shows that extract step and no tool loop. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** An email pipeline extracts fields and hands them to a billing step that crashes on any parse error. Which approach is best?
A. Use structured outputs with a JSON Schema for the extraction step
B. Ask in plain words for JSON and hope it parses
C. Raise the temperature so the JSON comes out more careful
D. Ask for a longer answer so the JSON is always complete

**Q2.** A structured output returns `{"category":"refund","urgent":false}` for a ticket that is in fact urgent. What does this show?
A. The schema is broken, so the reply could not parse
B. The shape is valid, but the content is wrong; a valid schema does not check truth
C. Structured outputs are unreliable and should be dropped
D. The model ignored the system prompt and the schema

**Q3.** Which statement about structured outputs is correct?
A. They make every answer factually correct
B. They work only when the schema is written in plain English
C. They guarantee the reply matches the JSON Schema shape
D. They replace the need for a prompt
