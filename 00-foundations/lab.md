# LAB 00: Build an agent loop by hand (~45 min, needs an API key)

Run: `node --env-file=.env 00-foundations/lab.ts`

## 1. The big picture

- You want Claude to answer: "Where is my order A-1001? And what about A-1002?"
- Claude cannot look up orders. Only your code can (a tiny fake database in `getOrderStatus()`).
- The conversation is a back-and-forth: Claude asks for a tool run, your code runs it, you send the result back, repeat until Claude writes the final answer.
- That back-and-forth, written as a `for` loop, IS an agent. Frameworks just hide it.
- Question this lab answers: what must my code send back each turn so Claude can continue?

## 2. Words used in this lab

| Term | Meaning |
| --- | --- |
| tool | A function described to Claude (name, description, input_schema) so it can ASK you to run it. |
| input_schema | JSON Schema of the tool's arguments, e.g. `{ order_id: string }`. |
| messages | Array of ALL messages so far. The API is stateless, so this is Claude's only memory; resend it every call. |
| content block | Piece of a message. Claude's reply (`res.content`) is an array of blocks: `text` or `tool_use`. |
| tool_use | Block in Claude's reply: "run THIS tool with THESE inputs". Has a unique `id`. |
| tool_result | Block you send back in a USER message. Its `tool_use_id` must equal the `id` it answers. |
| stop_reason | Why Claude stopped. `tool_use` = run a tool and call me again; `end_turn` = finished. |
| turn | One trip around the loop = one API call. |
| MAX_TURNS | Safety cap (5) so a bug cannot loop forever and run up the bill. |
| usage | Token counts per call (`input_tokens`, `output_tokens`). |

## 3. Setup (real vs fake)

- REAL: the call to `client.messages.create` (cheap model, 5-turn cap, a few cents at most).
- FAKE: order database: `A-1001` = shipped, `A-1002` = processing, anything else = not found.
- One tool only (`get_order_status`); real systems have many but the loop is identical.
- Output varies between runs (wording, number of turns). The shape is stable.

## 4. Worked example

```
turn 0  we send   : [ user: "Where is my order A-1001? And what about A-1002?" ]
        Claude    : stop_reason = 'tool_use', content = [
                      text: "Let me check both orders."
                      tool_use: id 'toolu_A', input { order_id: 'A-1001' }
                      tool_use: id 'toolu_B', input { order_id: 'A-1002' }
                    ]
        we append : assistant: (Claude's whole reply)                  <- TODO 1
                    user: [ tool_result toolu_A -> 'shipped',
                            tool_result toolu_B -> 'processing' ]      <- TODO 3

turn 1  we send   : 3 messages
        Claude    : stop_reason = 'end_turn', text: "A-1001 has shipped; A-1002 is processing."
        we print the text and return.                                  <- TODO 2
```

- Input tokens on turn 1 are higher than on turn 0 (history is resent).
- Claude may ask for one order per turn (3 turns). Both are fine.

## 5. Your 3 TODOs

`Claude replies -> TODO 1 save reply -> TODO 2 finished? print & stop -> TODO 3 add tool results -> next turn`

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 | `res.content` -> push `{ role: 'assistant', content: res.content }` | A later tool_result must point at a tool_use that is in the history; otherwise the API rejects the call. |
| 2 | `res.stop_reason !== 'tool_use'` -> print text blocks, `return` | The loop's exit. Claude can write text AND ask for a tool, so check stop_reason, not "is there text". |
| 3 | every `tool_use` block -> `tool_result` with the block's id, pushed as ONE user message | Every tool_use needs an answer or the API rejects the call. |

Order matters: TODO 1 first, TODO 3 last, so roles alternate user, assistant, user, assistant.

## 6. Done when

- The script runs without throwing and prints lines like:
  ```
  turn 0: stop_reason=tool_use { input_tokens: ..., output_tokens: ... }
  turn 1: stop_reason=end_turn { input_tokens: ..., output_tokens: ... }
  <sentence: A-1001 shipped, A-1002 processing>
  ```
- The last text mentions BOTH orders with the right statuses.
- It does NOT print "Gave up: hit MAX_TURNS".
- `input_tokens` on the last turn is bigger than on turn 0.
- You can answer the reflection questions at the bottom of `lab.ts`.

## 7. Stuck?

Open `00-foundations/README.md`, topic 5 "Tool use and the agent loop" (topic 6 for stop_reason).

| Symptom | Cause |
| --- | --- |
| tool_result has no matching tool_use | You skipped TODO 1. |
| tool_use has no tool_result | TODO 3 answered only some blocks. |
| Loops until MAX_TURNS | TODO 3 must push a user message of tool_result blocks. |
| TS says `input` is unknown | Cast: `block.input as { order_id: string }`. |

Run: `node --env-file=.env 00-foundations/lab.ts`
