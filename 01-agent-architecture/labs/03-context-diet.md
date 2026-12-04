# Lab 01·3 · Put a long-running agent on a context diet

(~20 min, offline, optional extra)

## Big picture

- A research agent works in rounds: ask for a tool (web search), your code runs it, the result goes back.
- The API remembers nothing, so EVERY call resends the whole conversation. After 12 rounds that is about 38,000 tokens.
- Budget per call: 15,000 tokens. Over budget = slower, pricier, eventually failing.
- Most weight is old search results (about 3000 tokens each) that are no longer needed.
- "Just delete the oldest messages" can BREAK the conversation.
- Question: how do you shrink history safely? Answer: context editing, i.e. blank out old results and keep the structure.

## Key terms

| Term | Meaning |
| --- | --- |
| token | Chunk of text (about 3/4 of a word); size and cost are counted in tokens. |
| context | Everything sent to the model on one call. |
| tool_use | Block in an ASSISTANT message: "run this tool". Has an id (e.g. `t3`). |
| tool_result | Block in the next USER message with the SAME id as its tool_use. |
| pairing | Every tool_use needs its tool_result and vice versa, or the API rejects the request. |
| placeholder | Tiny stand-in (`'[cleared]'`) replacing a big result's content. |

## Data

- `history` is built for you: 1 user question, then 12 rounds of [assistant text + tool_use] and [user tool_result].
- Each block has `tokens`; `total()` sums them. Sizes are made up: text about 100, tool_use 60, tool_result 3000.

## Worked example

Three rounds, `keepLast = 1`:

```text
before:  result t1 (3000)   result t2 (3000)   result t3 (3000)
after:   result t1 (  20)   result t2 (  20)   result t3 (3000)
```

Every tool_use and tool_result is still there, so the pairing is intact.

## TODO

`clearOldToolResults(history, keepLast)` returns a NEW history (don't mutate the original):

- Count the tool_result blocks (`n`).
- Walk again; the first `n - keepLast` results become `{ ...block, tokens: 20, content: '[cleared]' }`.
- The last `keepLast` results, all text blocks and all tool_use blocks stay unchanged. Never delete a block.
- Why: shrinking sizes (not removing blocks) keeps the pairing valid.

## Done when

- All checks pass. A correct run prints about `before: 38260 tokens`, `after: 8460 tokens`.
- The last check (naive delete BREAKS pairing) should PASS: it proves the delete is broken.
- You can answer the 3 questions at the bottom (model answers in `labs/ANSWERS.md`).

## Stuck?

- Open `01-agent-architecture/README.md`, topic 4 "Context and memory".
- Compute `n` first, then keep a counter `seen`; a result is old when `seen < n - keepLast`.

```bash
node 01-agent-architecture/labs/03-context-diet.ts
```
