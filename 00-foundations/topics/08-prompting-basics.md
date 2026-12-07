# Topic 8 · Prompting basics

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A **prompt** is the instructions you give. Say the exact task, who it is for, and the output format; vague prompts get vague answers.
- Give 2-3 **examples** when the output format matters.
- Put long documents first and your question last. Wrap inputs in tags such as `<document>…</document>` so instructions are not confused with data.
- The **system prompt** holds standing rules and role; the **user message** holds this turn's task. Never put secrets in either.
- Example: "Summarize this." becomes "Summarize the ticket below in 2 sentences for a support manager. Output plain text.", followed by the ticket inside `<ticket>` tags.

## In the barbershop
- Read the three `system` blocks built in `runAgentTurn` in [`agent.ts`](../../barbershop/agent.ts): standing rules first, the per-customer block last.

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
