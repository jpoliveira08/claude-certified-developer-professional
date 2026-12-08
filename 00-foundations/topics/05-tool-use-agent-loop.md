# Topic 5 · Tool use and the agent loop

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Claude cannot run code or reach your systems itself. **Tool use** lets it *ask* your code to run a function (a **tool**), and your code sends back the result.
- Each tool has a `name`, a `description` (Claude reads it to decide when to use the tool) and an `input_schema` (JSON Schema, the format that describes the allowed arguments).
- The **agent loop** repeats: Claude replies with `stop_reason: "tool_use"` and one or more `tool_use` blocks (each with an `id`). Your code runs them, then sends `tool_result` blocks carrying the same `id`. This repeats until `stop_reason` is `end_turn`.
- Example: "Where is my order A-1001?" gets a `tool_use` for `order_id: 'A-1001'`. Your code finds `'shipped'`, and Claude replies "Your order has shipped."
- Common confusion: "Claude ran my function." No. Claude only asked, and it sees only the text you send back.

## How to spot it in a scenario
- Claude says it "checked" something, but no tool ran. Only your code runs tools.
- The tool is never called on a question that needs it. The description is probably vague (see S12 below). Claude picks the wrong tool or none.
- One reply contains several `tool_use` blocks. Every one needs a result, and they all go in one user message.
- The loop never ends, because a tool keeps failing. The fix needs a turn cap and an error path, not a longer prompt.

## How to solve it
1. Write each tool's `name`, `description` and `input_schema`. *Why:* the description is how Claude decides when to call the tool, and the schema tells it which arguments to send.
2. On `stop_reason: "tool_use"`, run each requested tool in your code. *Why:* only your code can reach your systems; Claude only asks.
3. Append the assistant message (with its `tool_use` blocks), then one user message with a `tool_result` per `tool_use`, matched by `id`. *Why:* the API pairs answers to requests by `id`; a missing or mismatched one is an error.
4. Cap the number of loop turns, and report failures as `tool_result` with `is_error` set. *Why:* a tool that always fails would otherwise loop forever and run up cost; an error text lets Claude explain the problem instead of guessing.
- **Rule:** tool results go back in a user message, matched by `id`. The loop ends on `end_turn`, and your code must enforce a cap.

## Worked scenario
An order bot's reply has `stop_reason: "tool_use"` with two blocks: `get_order` and `get_tracking`, both for A-1001. Your code runs both, and `get_tracking` throws an error. **Question:** what should the next request contain?
- A. Only the `get_order` result, with the failed one dropped. **Wrong:** Claude asked for two answers and gets one, so the next reply is built on a gap.
- B. One user message with two `tool_result` blocks, the failed one marked `is_error` with its error text. **Correct:** Claude says tracking is unavailable and reports the status from `get_order`, instead of inventing a tracking number.
- C. Two separate user messages, one per result. **Wrong:** the results for one reply belong in one user message.
- D. The tool's code pasted into the `system` prompt, so Claude runs it. **Wrong:** Claude cannot run code; it can only ask your code to.

## Wrong answers the exam uses
- "Claude ran the function." It asked. Your code ran it.
- "Make the tool description longer." Length is not the fix. A clear description says when to use the tool.
- "Trust Claude to end the loop." Claude ends on `end_turn`, but a failing tool can keep the loop going. Cap it in code.

## In the barbershop
- `agentLoop` in [`agent.ts`](../../barbershop/agent.ts) runs the loop. It stops at `MAX_STEPS` (6 steps) and throws `step_limit_exceeded`, so a bug cannot loop forever. Tool errors go back with `is_error`.
- Try **S11 parallel_tools**: send "Quanto custa corte e barba, e tem horário amanhã às 9h pra corte?" Look for several `tool_call` events with the same `step` in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S12 tool_description**: set `tool_desc_variant` = `vague`, then ask to book a slot. Compare the tool choice with `clear`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
