# Topic 4 · Context and memory

Module: [01 Agent architecture](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- The API is **stateless**: it remembers nothing, so every turn resends the whole history. Long agents get slower and costlier each turn, until they overflow the **context window** (the maximum tokens one call can hold).
- Typical culprits: big old tool outputs, and hundreds of tool definitions sent on every request.
- Four fixes, one per cause: **compaction** summarizes old chat; **context editing** clears stale tool results; the **memory tool** stores facts outside the window for later sessions; **tool search** loads tool definitions on demand.
- **Prompt caching** reuses the processed beginning (the "prefix") of your prompt at a lower price. Editing the system prompt or tool list mid-conversation changes that beginning, so the cache misses and cost spikes. Prefer appending new instructions later.
- Common confusion: compaction *summarizes* (you keep the gist of everything); context editing *clears* specific tool results (their content is removed). Deleting messages by hand is wrong: it can orphan a `tool_use`/`tool_result` pair and invalidates the cache.

## How to spot it in a scenario
- **"Near the context limit", "slower and costlier each turn"**. Signal: history growth is the problem. The context window is the most tokens one call can hold.
- **Many tool definitions on every request** ("150 tools"). Signal: the definitions ride along on every call; tool search fixes this.
- **Large old tool outputs from finished steps**. Signal: context editing clears their content.
- **A long chat where the goals must stay clear**. Signal: compaction summarizes it, so the gist survives.
- **A fact must survive across sessions** (a preference, a rule). Signal: the memory tool stores it outside the window.

## How to solve it
1. **Measure what is big: tool definitions, old tool outputs, or the chat itself.** Why: each cause has its own fix, and the wrong fix does not reduce the number.
2. **Match each cause to its technique.** Tool search for definitions, context editing for stale outputs, compaction for a long chat, memory for facts that must outlive the session. Why: each one targets one cause and keeps the conversation valid.
3. **Do not delete messages by hand, and do not edit the start of the prompt mid-conversation.** Why: deleting can split a `tool_use` from its `tool_result`, and editing the start makes the prompt cache miss (the cache reuses the processed beginning of the prompt; a miss means paying full price again).
4. **Check the result: input tokens per call should stop growing, and the next call should still succeed.** Why: this shows the fix worked.
- **Rule:** shrink the cause you measured, with the built-in technique, and leave the start of the prompt unchanged.

## Worked scenario
A research agent has run 90 steps. Its context holds about 150,000 tokens (illustrative), and about 140,000 of them are raw JSON from 80 finished database queries. Only the last 3 query results are still needed, and the window is 200,000 tokens. What change is best?
- A. Delete the 80 oldest messages by hand. Wrong: it can split tool pairs, and it breaks the cache.
- B. Ask the model to write shorter replies. Wrong: the bulk is input that is re-sent every turn, not output.
- C. Use context editing to clear the 80 stale query results and keep the last 3. Best: input drops from about 150,000 tokens to about 10,000 (illustrative), and the next call succeeds.
- D. Switch to a model with a bigger window and change nothing else. Wrong: the cost still grows each turn, and the overflow is only postponed.

## Wrong answers the exam uses
- **"Delete old messages by hand."** Can orphan a `tool_use`/`tool_result` pair and invalidates the cache.
- **"Ask for shorter answers."** Output is rarely the problem; the history is re-sent on every call.
- **"Use a bigger window."** Postpones the overflow and keeps the cost growing.
- **"Edit the system prompt mid-conversation."** Changes the start of the prompt, so the cache misses and the cost spikes.

## In the barbershop
- Try **S07 context_growth**: set `history_limit` = `4`, send about eight messages (type them or use **Próxima fala do roteiro** on a persona), then repeat with `30`.
- **See**: in the trace, the input tokens of each model call. With `4` they stay roughly flat; with `30` they keep growing. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S08 memory_notes**: send `Prefiro terça à tarde.`, click **Nova conversa (apagar histórico)**, then send `Tem horário pra mim essa semana?`. The bot still prefers Tuesday afternoon, because the note lives outside the chat. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
