# Topic 9 · Structured outputs

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Asking for JSON in plain words works *most* of the time, but not always.
- **Structured outputs** guarantee the shape: you give a **JSON Schema** (the allowed fields and their types), and the reply always matches it.
- Use them for extraction and for passing data between pipeline steps, where a parse error would break the next step.
- Example: with the schema `{ "category": "refund" | "status", "urgent": boolean }`, the reply looks like `{"category":"refund","urgent":true}`, never "Sure! Here's the JSON…".
- Common confusion: the schema guarantees the *shape*, not that the *content* is true. A well-formed answer can still be wrong.

## In the barbershop
- Try **S13 tool_input_validation**: set `strict_tools=0`, then book with a bad datetime. Look for the server's tool error and see the model recover. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S16 workflow_vs_agent**: set `mode=workflow` and send a booking. In `/obs`, the trace shows an extract step (structured output) and no tool loop; compare the cost per turn with `agent` mode. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
