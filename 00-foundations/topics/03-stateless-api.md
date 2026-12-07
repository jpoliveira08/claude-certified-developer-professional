# Topic 3 · The Messages API is stateless

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Stateless** means the server remembers nothing between calls. To continue a conversation, your code resends the *entire* history (every earlier user and assistant message) each time.
- Roles alternate `user` and `assistant`. The `system` prompt is sent separately from `messages`.
- Because the request grows every turn, cost and latency grow too, until you hit the context window (topic 4).
- Example: if turn 2 sends only `[user: "What's my name?"]`, Claude has no idea. You must send Ana's first message, Claude's reply, and the new question.
- Common confusion: "Doesn't Claude remember me?" Only because your code put the old messages back in. The history array is the memory.

## In the barbershop
- Try **S08 memory_notes**: say "prefiro terça à tarde", reset the history, then ask about Tuesday. Look for the `save_note` call in `/obs`: the note comes back even after the reset. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
