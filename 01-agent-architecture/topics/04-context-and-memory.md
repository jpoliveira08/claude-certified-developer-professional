# Topic 4 · Context and memory

Module: [01 Agent architecture](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- The API is **stateless**: it remembers nothing, so every turn resends the whole history. Long agents get slower and costlier each turn, until they overflow the **context window** (the maximum tokens one call can hold).
- Typical culprits: big old tool outputs, and hundreds of tool definitions sent on every request.
- Four fixes, one per cause: **compaction** summarizes old chat; **context editing** clears stale tool results; the **memory tool** stores facts outside the window for later sessions; **tool search** loads tool definitions on demand.
- **Prompt caching** reuses the processed beginning (the "prefix") of your prompt at a lower price. Editing the system prompt or tool list mid-conversation changes that beginning, so the cache misses and cost spikes. Prefer appending new instructions later.
- Common confusion: compaction *summarizes* (you keep the gist of everything); context editing *clears* specific items (you keep the structure but lose their content). Deleting messages by hand is wrong: it can orphan a `tool_use`/`tool_result` pair and invalidates the cache.

## In the barbershop
- Try **S07 context_growth**: send about 10 messages with `history_limit=4`, then with `30`, and watch input tokens per call in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S08 memory_notes**: say "prefiro terça à tarde", reset the history, then ask about Tuesday. The bot still knows, because the note lives outside the chat. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself

**Q1.** An agent's conversation is near the context limit. Most of the history is old tool outputs from finished steps, and the rest is a long chat where the user's goals must stay clear. Which approach is best?
A. Use context editing to clear the stale tool results, and compaction to summarize the older chat.
B. Delete the first half of the messages by hand so the tool pairs stay short.
C. Store the whole history in the memory tool and resend it in full on every turn.
D. Shorten the system prompt, since it is the main cause of growth.

**Q2.** The team wants to add 150 tools to an agent. Every request would then carry all 150 definitions, and cost rises. Which design is best?
A. Put all 150 definitions in the system prompt so the model sees them in one place.
B. Use tool search so only the definitions needed for the current step are loaded.
C. Store the 150 tool definitions in the memory tool and read them back into every request.
D. Add each tool to the list mid-conversation, when the model first needs it, so the request stays small.

**Q3.** An agent finished a long task. Its context holds a two-day-old chat and many finished tool outputs. Later sessions must remember the user's preferred refund currency, and the team wants to keep prompt cache hits. Which approach is best?
A. Keep the currency in the first line of the system prompt and edit that line whenever it changes.
B. Summarize the whole conversation into the system prompt on every turn.
C. Save the preference with the memory tool, and append new instructions later rather than editing the system prompt.
D. Delete old messages by hand to make room for the preference.
