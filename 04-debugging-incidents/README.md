# 04 · Advanced Debugging and Incident Response (10%, Day 10, ~1.5 h)

> **Lab-first.** Do the labs in order. Each is a small, self-contained scenario. Try it before reading anything; open a topic below only when you're stuck (each lab names which one). Afterwards compare with [labs/ANSWERS.md](labs/ANSWERS.md). When the labs are done, take the **[quiz](QUIZ.md)** (7 exam-style questions) to check what stuck.

## Big picture of this module

- **The area**: something built on Claude gave a wrong answer, failed randomly, or broke production. How do you find out *why*, and what do you do while users are affected?
- **What the exam asks you**: "given this symptom, what is the best FIRST action?" Three judgment calls come up again and again:
  - Wrong answer → where did the problem *start* (data, tool, harness or model)? Don't jump to "rewrite the prompt".
  - Sometimes fails → is it a real problem or bad luck? Measure a rate, not one example.
  - Production incident → mitigate first (roll back / pin), diagnose second, then add a test and an alert so it can't repeat.
- **Running example** (used in the topics below): an assistant answers a refund question with "14 days" when the real policy is 30 days.
  - Maybe the policy page was never indexed. Maybe a tool timed out. Maybe your code cut the text. Maybe the model misread it.
  - Each cause needs a different fix, and only one of them is "the model".

## How the labs connect

- **Lab 1 (who broke it)**: look at ONE wrong answer and find which stage caused it → topic 1.
- **Lab 2 (flaky failure rate)**: the failure is only *sometimes*. Learn to measure a failure rate and tell real from luck → topic 2.
- **Lab 3 (incident timeline)**: it is happening in production now. Find when it started, what changed, mitigate, and add the alert → topic 3.
- Order: *one case* (1) → *many cases and probabilities* (2) → *a live incident that uses both* (3).
- All three labs are offline, use fake seeded data, and start as failing starters you complete.

| # | Lab | Time | Needs | Stuck? open |
|---|---|---|---|---|
| 1 | [Four wrong answers, four culprits](labs/01-who-broke-it.ts) | ~25 min | nothing (offline) | topic 1 below |
| 2 | ['It failed once' proves nothing: measure a rate](labs/02-flaky-failure-rate.ts) | ~20 min | nothing (offline) | topic 2 below |
| 3 | [Incident: find the change, mitigate, add the alert](labs/03-incident-timeline.ts) | ~25 min | nothing (offline) | topic 3 below |

Each topic is explained here; 📖 links are optional. Unknown word? [../glossary.md](../glossary.md).

---

**Reference topics.** Open one only when a lab sends you here.

## 1. Find where the problem originates

Four suspects; check them in this order (cheapest first):
1. **Data/retrieval**: was the right information even in the context?
2. **Tools**: did a tool return wrong, empty or truncated output, or time out? Did its schema/description mislead the model?
3. **Harness** (your code around the model): truncation, mishandled history, lost messages, wrong prompt version deployed, a summary that dropped key detail.
4. **Model output**: only blame the model when what it *received* was correct and complete.

Always inspect exactly what the failing component received and returned (the inputs at the failing step), not just the final answer.

**In plain words**
- An answer travels through stages: find data → call tools → your code (the **harness**) prepares the text → the model answers.
- A mistake at an early stage shows up as a wrong final answer, which *looks* like the model's fault.
- So debugging = find the FIRST stage where something went wrong.
- **Harness** = all the code you wrote around the model (builds the prompt, truncates, keeps history).

**Why it matters / when you'd care**
- Each culprit has a different fix. A prompt rewrite only helps if the model *saw* the right fact and still misused it.
- Check cheapest evidence first, and in an order where earlier causes explain later symptoms (a failed tool also means missing data).
- Lab 1's code tests an explicit tool error *first*: a failed tool also leaves data missing, so the tool is the earlier, more specific cause.

**Example**
- Wrong answer: "no stated expiry date". The worker's report has the date, but the model's input ends at 200 characters.
  - The model never saw the date, so it is a harness bug (truncation), not a model bug. Fix: raise the limit or summarize properly.

**Common confusion**
- "The model hallucinated" is often really "the model had no data, so it improvised". Check what it received before blaming it.
- Logging only the original inputs isn't enough: log what the model actually received after your code changed it.

📖 https://platform.claude.com/docs/en/agents-and-tools/tool-use/troubleshooting-tool-use · https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues

## 2. Non-deterministic and multi-step failures

- **Non-deterministic**: the same input can give different outputs. Replay the saved inputs many times and measure a *failure rate* (e.g., 8%); compare with/without the suspected change. One failure proves little.
- **Multi-turn / multi-agent**: the symptom often appears many steps after the cause. Walk the trace *backwards* to the first wrong step.
- **Refusals** are a failure class with their own handling: don't retry blindly; check whether the input legitimately triggered it.

**In plain words**
- **Non-deterministic** = same input, possibly different output each run. So "it failed once" might be bad luck.
- A **failure rate** is failures ÷ runs. 5 failures in 500 runs = 1%.
- **Standard error** = how far off a measured rate could be by luck alone. Fewer runs → bigger uncertainty.

**Why it matters / when you'd care**
- You changed a prompt or the provider moved a model alias. Did failures really go up, or did you get unlucky?
- You can only answer with enough runs, the same inputs, and only one thing changed.

**Example**
- Old config 1% failures, new 8%. In 20 runs each, you may see 1 failure for both and think they are equal.
- In 500 runs each, you see about 5 vs 46, and the gap is clearly real (Lab 2 prints exactly this).
- Rough rule: the smaller the gap and the rarer the failures, the more runs you need (hundreds, sometimes thousands).

**Multi-step failures**
- The symptom often appears many steps after the cause, so walk the trace *backwards* to the first wrong step.

**Common confusion**
- "0 failures in 20 runs" does not mean "never fails": a 1% failure rate gives 0 failures in 20 runs about 82% of the time.

📖 https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback · https://platform.claude.com/docs/en/managed-agents/secure-deployment-monitoring

## 3. Incident response loop

1. **Triage**: how many users, since when, what changed (deploy? prompt? model version? provider incident?). Check the change log first.
2. **Mitigate first, diagnose after**: roll back the prompt/model, switch to fallback, flip a feature flag. Stop the bleeding before finding root cause.
3. **Communicate**: status update with impact and ETA.
4. **Postmortem** (blameless: about systems, not people): timeline, root cause, what detection missed.
5. **Close the loop**: turn the incident into (a) a **regression eval case**, (b) a **monitor/alert** that would have caught it, (c) the fix. Without those, it repeats.

**In plain words**
- An **incident** is a problem affecting users right now. The loop keeps you calm and in the right order.
- **Mitigate** = stop the harm fast (roll back, pin a version, fall back, flip a flag). It does not need the root cause.
- **Blameless postmortem** = a write-up about what in the system allowed this, not who made the mistake.
- **Regression eval** = a saved test that fails if this exact problem returns. **Alert** = an automatic notification when a metric looks abnormal.

**Why it matters / when you'd care**
- The most common wrong move is investigating while users keep suffering.
- The second is ending the postmortem with "be more careful", which changes nothing and can't be tested.

**Example**
- 13:10 error rate jumps from about 1% to about 8%. The change log shows the model alias moved at 13:05.
  - Triage: the most recent change before the jump is the prime suspect.
  - Mitigate: pin the previous model version. Then investigate with traces and evals.
  - Close the loop: add a regression eval, and an alert (baseline mean + 3 standard deviations; Lab 3 computes about 1.23%) that would have fired about 5 minutes after the change.

**Common confusion**
- Alerting on a 24-hour average hides short incidents: 8% for 30 minutes moves a daily average only from 1% to about 1.15%. Use a short window.
- A model *alias* can move without anyone deciding. Pin an exact version and migrate on purpose.

📖 https://sre.google/sre-book/postmortem-culture/

## Exam traps

- Jumping to "rewrite the prompt" or "upgrade the model" before checking what the model actually received.
- Root-causing before mitigating while users are still affected.
- Postmortem actions that are only "be more careful" (not testable, not automated).
- Treating one failed trace as proof; ignoring that the failure is probabilistic.

## Paper exercises (30 min, write answers in a scratch file)

1. Your agent starts producing malformed tool arguments in ~8% of calls the day after a model alias moved to a new version. Write your first 4 actions in order.
2. A supervisor agent's final report is wrong, but the worker's output (in the trace) is right. List 3 places the error could have entered, and what you'd inspect for each.
3. Write a 5-line postmortem for exercise 1 including the regression eval and the alert you'd add.

## Practice questions

**Q1.** After a model version update, 8% of tool calls have malformed arguments and users are affected. What's the best FIRST action?
A. Rewrite every prompt. B. Roll back / pin the previous model version to mitigate, then investigate with traces. C. Wait to see if it self-corrects. D. Increase max_tokens.

**Q2.** A worker agent returned the right answer, but the supervisor's final answer is wrong. What do you check first?
A. Replace the supervisor model. B. Exactly what the supervisor received for that step (the harness may have truncated or reformatted the worker output). C. Lower temperature. D. Add another worker.

**Q3.** Which postmortem outcome is the most valuable?
A. Naming who deployed the change. B. A regression eval case, a new alert that would have detected it, and the fix. C. A reminder to be careful. D. Freezing all deploys for a month.

<details><summary>Answers</summary>

**Q1: B.** Mitigate first, investigate second. Pinned versions make rollback possible.
**Q2: B.** Inspect inputs at the failing step; harness truncation is a classic cause.
**Q3: B.** Testable, automated follow-ups prevent recurrence.
</details>
