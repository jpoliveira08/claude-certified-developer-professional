# Topic 5 · Tool use and the agent loop

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Claude can't run code or reach your systems itself. **Tool use** lets it *ask* your code to run a function (a **tool**), and your code sends back the result.
- Each tool has a `name`, a `description` (Claude reads it to decide when to use the tool) and an `input_schema` (JSON Schema for the arguments).
- The **agent loop** repeats: Claude asks for a tool (`tool_use`), your code runs it, you return a `tool_result` with the same `tool_use_id`, until Claude answers.
- Example: "Where is my order A-1001?" gets a `tool_use` for `order_id: 'A-1001'`; your code finds `'shipped'`; Claude replies "Your order has shipped".
- Common confusion: "Claude ran my function." No. Claude only asked, and it sees only the text you send back.

## In the barbershop
- Try **S11 parallel_tools**: send "quanto custa corte e barba, e tem horário amanhã às 9h pra corte?". Look for several `tool_call` events in one step in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S12 tool_description**: set `tool_desc_variant=vague`, then ask to book a slot. Compare the tool choice with `clear`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** An agent loop keeps running because a tool returns errors on every call. What is the best safeguard?
A. Cap the number of loop turns so a bug cannot run up costs
B. Trust Claude to stop, since it always ends the loop on its own
C. Put the tool's code inside the system prompt so Claude runs it
D. Make the tool description longer so Claude stops calling it

**Q2.** A user asks a question that clearly needs a tool, but Claude never calls it. Which cause does the topic point to?
A. Claude cannot read tool definitions at all
B. The tool's description is vague, so Claude picks the wrong tool or none
C. Tool results must be sent before the tool is defined
D. Claude ran the function silently and did not report it

**Q3.** Claude's reply contains three `tool_use` blocks. How should your code answer?
A. Send a `tool_result` for the first block and ignore the other two
B. Send three separate user messages, one `tool_result` each
C. Run all three, then send all three `tool_result` blocks in one user message
D. Send only the answer text, with no `tool_result` blocks
