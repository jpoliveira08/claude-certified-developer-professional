# Style guide: how every lab, README and answer file is written

Why this exists: the first version of the course assumed knowledge the reader didn't have. Labs said *what* to code but not *why*, terms went undefined, and the closing questions had no guidance. This guide fixes that. Follow it for anything new you add.

**Reader profile:** a beginner who can read TypeScript but has never seen this scenario, this vocabulary, or the reason behind the numbers. If a sentence only makes sense to someone who already knows the answer, rewrite it.

## Rules for all text

- **Bullets, not paragraphs.** One idea per bullet. Max ~2 lines per bullet.
- **Define every term the first time it appears**, in plain words, right where it is used. Don't rely on the glossary alone.
- **Example before rule.** Show a tiny concrete case with real numbers, then state the rule.
- **Say the "why".** Every step answers "why do I need this?" and "what feeds into it / what does it feed?".
- **State assumptions out loud.** If the lab simplifies reality (skips a step, fakes data), say so and say what the real world does.
- **No unexplained numbers.** If a threshold or constant appears (5 points, 0.04, 8 attempts), say where it comes from.
- **Never leave the reader guessing whether they are on track.** Show roughly what a correct run prints.

## Lab file layout (the comment block at the top of each `.ts`)

Use these numbered sections, in this order. Skip a section only if it truly doesn't apply.

1. **THE BIG PICTURE**: the real-world situation in 3-5 bullets. Who has what problem, what decision is being made, why it matters. End with the one question the lab answers.
2. **WORDS USED IN THIS LAB**: every domain term and variable name that a beginner might not know, one line each.
3. **THE DATA / THE SIMULATION**: what the fake data or simulator represents, what each field means, where numbers come from, and what the lab deliberately skips or assumes.
4. **WORKED EXAMPLE**: a tiny hand-computed example with round numbers that shows the idea the TODOs implement.
5. **YOUR TODOs**: for each TODO: *what it does in plain words*, *input → output*, *why it's needed*, *what uses its result*. Then one line showing how the TODOs chain together.
6. **DONE WHEN**: the checks that must pass, plus what a correct run roughly prints.
7. **STUCK?**: the README topic to open (as before), plus a hint ladder if the lab is tricky.

Inside the code:

- Every `// TODO n:` comment in the body says what to do **and why**, and gives the formula in plain words. Keep the function signatures, data, `check(...)` lines and expected numbers exactly as they are.
- At the bottom, replace vague "Questions" with **numbered reflection questions**. Each has a one-line hint about what a good answer contains. Say that a model answer is in `labs/ANSWERS.md`.

## `labs/ANSWERS.md` layout (per lab)

1. **Goal in one sentence** (plain words).
2. **What each TODO does and why** (one bullet each).
3. **Solution** code, with short comments on the non-obvious lines.
4. **Walkthrough** with the real numbers the lab prints (bullets: "x was computed as…, so…").
5. **Model answers** to the lab's reflection questions, as bullets (not a paragraph).
6. **Common mistakes** (1-3 bullets) when there are obvious traps.
7. **Exam takeaway** (1-2 bullets).

## `README.md` layout (per module)

1. **Big picture of this module** at the very top: 4-6 bullets. What problem area it covers, what judgment calls the exam asks, one running example in plain words.
2. **How the labs connect**: a short list saying what each lab teaches and why they come in this order.
3. The lab table (unchanged).
4. **Reference topics**: each topic has *In plain words*, *Why it matters / when you'd care*, a small *Example*, and *Common confusion* when relevant. Keep the official 📖 links.
5. **Exam traps** and **Practice questions**: keep as they are. Never edit "My answer" lines.

## Never change

- Executable code behavior: function signatures, simulated data, seeds, `check(...)` conditions, expected numbers.
- Anything the learner wrote: their solution code inside labs, "Your notes", "My answer", `checkpoint.json`.
- Quiz answers and correctness. In `QUIZ.md` you may only define a term the first time it appears.
