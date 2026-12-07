# Style guide: how every topic README and quiz is written

Why this exists: the course assumed knowledge the reader didn't have. Terms went undefined and the closing questions had no guidance. This guide fixes that. Follow it for anything new you add.

**Reader profile:** a beginner who can read TypeScript but has never seen this scenario, this vocabulary, or the reason behind the numbers. If a sentence only makes sense to someone who already knows the answer, rewrite it.

## Rules for all text

- **Bullets, not paragraphs.** One idea per bullet. Max ~2 lines per bullet.
- **Define every term the first time it appears**, in plain words, right where it is used. Don't rely on the glossary alone.
- **Example before rule.** Show a tiny concrete case with real numbers, then state the rule.
- **Say the "why".** Every step answers "why do I need this?" and "what feeds into it / what does it feed?".
- **State assumptions out loud.** If an example simplifies reality (skips a step, fakes data), say so and say what the real world does.
- **No unexplained numbers.** If a threshold or constant appears (5 points, 0.04, 8 attempts), say where it comes from.
- **Show the expected result.** When a worked example has a number or output, show what a correct result looks like, so the reader knows they are on track.

## Topic README layout (per module)

1. **Big picture of this module** at the very top: 4-6 bullets. What problem area it covers, what judgment calls the exam asks, one running example in plain words.
2. **How the topics connect**: a short list saying what each topic teaches and why they come in this order.
3. **Topics at a glance**: a table with `#`, topic name and the exam question it answers.
4. **Topics**: each topic has *In plain words*, *Why it matters / when you'd care*, a small *Example*, and *Common confusion* when relevant. Keep the official 📖 links.
5. **Exam traps** and **Practice questions**: keep as they are. Never edit "My answer" lines.

## Quiz layout (`QUIZ.md`)

- One heading per topic, with the topic number in brackets, e.g. `## Retry storm (topic 1)`. A missed question sends the reader back to that topic.
- Each question: a scenario, one best answer, plausible distractors. The answer sits in a `<details>` block.
- Define a term the first time it appears in the quiz.

## Never change

- Quiz answers and correctness.
- Anything the learner wrote: "Your notes", "My answer", and any progress checkboxes.
