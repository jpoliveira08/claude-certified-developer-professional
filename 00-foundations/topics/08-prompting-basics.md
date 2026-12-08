# Topic 8 · Prompting basics

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A **prompt** is the instructions and content you send. Vague prompts get vague answers.
- Say three things: the exact **task**, the **audience**, and the **output format**. Give 2-3 **examples** (a sample input with the output you want) when the format matters.
- Put long documents first and your question last. Wrap inputs in **tags** (labels such as `<document>...</document>`) so instructions are not mixed up with data.
- The **system prompt** holds standing rules and the role and applies to every turn. The **user message** holds this turn's task. Never put secrets in either.
- Example: "Summarize this." becomes "Summarize the ticket below in 2 sentences for a support manager. Output plain text.", with the ticket inside `<ticket>` tags.

## How to spot it in a scenario
- Replies vary in length, format or audience between runs. The prompt names none of these, so the model guesses.
- Instructions and document text get mixed up. The document has no tags, or the question comes before a long document.
- A password or key is written into the system prompt or the user message. That is a secret-handling bug, not a prompt problem.
- The team wants a "stronger" system prompt (more capitals, "you MUST"). Check first whether the prompt lacks the task, format or data.

## How to solve it
1. Name the task, the audience and the output format in the user message. *Why:* each missing piece is something the model has to guess.
2. Put standing rules (role, tone, limits) in `system`, and this turn's content in the user message. *Why:* the system prompt applies to every turn; the user message is per turn.
3. Wrap each document in tags, and put the question after it. *Why:* tags show where data starts and ends; Anthropic's prompting guidance suggests long documents first and the question last.
4. Add 2-3 examples when the format matters. *Why:* an example shows the exact shape faster than a long description.
- **Rule:** if the answer is wrong in format or focus, the prompt is missing a piece. If the answer is wrong in fact, wording alone will not fix it (topics 9 and 10).

## Worked scenario
A billing team's bot must write a 2-sentence summary for a finance manager. The prompt is "Summarize the invoice." followed by the invoice text. Replies range from one word to a full page. **Question:** what is the best change?
- A. Add "You must always be brief!!!" to the system prompt. **Wrong:** shouting adds no missing information; the prompt still names no format or audience.
- B. Name the audience and the 2-sentence format, put the invoice in `<invoice>` tags, and add one example summary. **Correct:** replies become 2 sentences each time, written for a finance manager.
- C. Raise `max_tokens` to 4,000. **Wrong:** a bigger cap does not tell the model to be short.
- D. Move the invoice into the system prompt so it is kept apart. **Wrong:** the rules and the data now share the standing block, and the task is still unclear.

## Wrong answers the exam uses
- "A stronger system prompt." Tone does not add the missing task, format or data.
- "Put the key in the prompt so Claude can use it." Secrets never belong in prompts; the model does not need them.
- "A longer prompt is always better." Only the missing pieces matter.

## In the barbershop
- Read the three `system` blocks built in `runAgentTurn` in [`agent.ts`](../../barbershop/agent.ts): the standing rules, the services list, then the per-customer block last. The last block changes for each customer, so the blocks before it stay the same.

## Check yourself
**Q1.** A developer puts a database password in the system prompt "so Claude can use it." What is the best advice?
A. Keep it in the system prompt, since system prompts are private
B. Move it to the user message, which is safer than the system prompt
C. Wrap it in tags so it is clearly separate from the instructions
D. Keep secrets out of both the system prompt and the user message

**Q2.** Which prompt is best for a support manager who wants a short summary of a ticket?
A. "Summarize the ticket below in 2 sentences for a support manager. Output plain text.", followed by the ticket in `<ticket>` tags
B. "Summarize this."
C. "Make it good," followed by the ticket
D. "Write a two-page essay about the ticket," followed by the ticket

**Q3.** A long report is placed after the question, and the answers mix up instructions with document text. What change is best?
A. Make the question longer and repeat it at the end
B. Put the long document first, wrap it in tags, and put the question last
C. Remove all tags to keep the input simpler
D. Move the document into the system prompt to keep it apart
