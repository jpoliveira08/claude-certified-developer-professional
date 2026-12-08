# Topic 3 · The Messages API is stateless

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Stateless** means the server remembers nothing between calls. Each request stands alone.
- To continue a conversation, your code resends the *entire* history (every earlier `user` and `assistant` message) on each call.
- The `system` prompt is sent separately from `messages`. Roles alternate between the customer's side (`user`) and Claude's side (`assistant`).
- Because the request grows every turn, cost and latency grow too, until you hit the context window (topic 4).
- Common confusion: "Doesn't Claude remember me?" Only because your code put the old messages back in. The history array is the memory.

## How to spot it in a scenario
- "The bot forgets what the user said earlier" and the logs show only the newest message being sent. The fix is in your code: resend the history.
- "Each turn costs more and is slower than the one before." The history is growing and being resent each time.
- "Continue the chat using the ID from the first call." The standard Messages API has no conversation ID. Products that keep sessions (such as Managed Agents) do so by design, so check which product the scenario uses.
- "Claude remembers from last week." Only if your code stored facts and sent them again, or built a memory feature.

## How to solve it
1. Find where the conversation lives on your side (a database or an in-memory list). *Why:* that list is the only memory the model will ever have.
2. Append every user message and every assistant reply, in order. *Why:* the model reads the history in order, so a missing turn is a turn it cannot see.
3. Send the whole list, plus `system`, on every call. *Why:* each call starts fresh on the server side.
4. Track the input tokens per call. *Why:* resent history is billed again each turn (topic 4), so you decide how much history to keep.
- **Rule:** if the scenario says the bot "forgets," the fix is in your code: resend the history, or store facts outside it. Never assume the server knows.

## Worked scenario
A dentist's booking bot. In turn 1 the patient says "I'm Ana." In turn 3 the bot asks "What's your name?" The code sends only the newest message each time. **Question:** what is the best fix?
- A. Raise `max_tokens` so the model keeps more in mind. **Wrong:** `max_tokens` caps the reply, and the model sees only what you send.
- B. Store the chat on the server and send only a conversation ID. **Wrong:** the standard Messages API has no such ID.
- C. Resend all earlier user and assistant messages on each call. **Correct:** the turn 3 request now has 5 messages (user, assistant, user, assistant, user), and the reply uses "Ana."
- D. Wait for a model update that adds memory. **Wrong:** the stateless design does not change; the fix is in the code.

## Wrong answers the exam uses
- "Wait for or enable a memory feature." Unless you built one, nothing stores the conversation for you.
- "Pass the first call's ID." The standard API has none. Check which product the scenario describes.
- "Raise `max_tokens`." It limits the reply's length. It does not give the model memory.

## In the barbershop
- `historyForModel` in [`agent.ts`](../../barbershop/agent.ts) rebuilds the history from the database on every turn, cut to `history_limit` (default 30). Each call therefore resends that history.
- Try **S08 memory_notes**: say "prefiro terça à tarde," reset the history, then ask about Tuesday. Look for the `save_note` call in `/obs`: the note comes back after the reset, because it lives outside the history. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** A chatbot ignores what the user said in turn 1. The developer sends only the newest user message on each call. What is the best fix?
A. Wait for a model update that adds memory
B. Raise `max_tokens` so Claude keeps more in mind
C. Resend the full history of earlier messages with each call
D. Store the conversation on Anthropic's server by ID so Claude recalls it

**Q2.** A team sees each turn of a chat cost more and take longer than the one before. What explains it?
A. The server slows down as the user talks more
B. Claude keeps a growing memory of each user, which is billed
C. The API charges extra for every turn after the first
D. Each request resends the whole history, so it grows every turn

**Q3.** Using the standard Messages API, which statement is correct?
A. Each request must include every earlier message you want Claude to consider
B. The server keeps the last ten turns automatically for each conversation
C. The `system` prompt must be the last item in `messages`
D. The ID from the first call lets later calls skip the history
