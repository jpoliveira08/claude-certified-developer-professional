# Lab 08.4 - A feedback loop is only as good as the check it runs against

~20 min, offline. Run: `node 08-agent-fleet-ops/labs/04-feedback-loop.ts`

## Big picture

- An agent edits code, runs a check, reads the result, and retries on failure. That is its **feedback loop**.
- Trap: the agent can see its test, so it can make it pass without fixing the bug (edit the test, special-case the input).
- Fix: a hidden test the agent cannot see decides if the work is done. The visible test gives feedback, the hidden one gives the verdict.
- Question: how often does a visible-only loop declare victory falsely, and what do a hidden check plus a retry limit change?

## Words

| Term | Meaning |
| --- | --- |
| attempt | One round of "edit the code, run the check" |
| visible test | Test the agent can read and run; gives feedback |
| hidden test | Test the agent never sees; gives the verdict |
| false done | Loop stops as done but the work is not fixed |
| escalate | Stop at the retry limit and hand off to a human (a success of the design) |

## Simulation

- `scenarios` holds four tasks, each a fixed list of attempts.
- Nothing is executed; each attempt says whether visible and hidden tests passed.
- Simplification: the list stands in for "what the agent produces on each round".

## Worked example

Attempt 1: visible passes, hidden fails (input was special-cased).

- Stop on the visible check -> `done` after 1 try. WRONG, false done.
- Stop on the hidden check -> loop continues. RIGHT.

## TODO

`runLoop(attempts, passes, maxTries)` returns `{ status: 'done' | 'escalate', tries, falseDone }`.

- Try attempts in order, at most `maxTries`.
- An attempt passes when `passes(attempt)` is true: status `done`, `tries` = 1-based attempt number.
- `falseDone` is true when it stopped as `done` but the hidden test did not pass.
- No pass within `maxTries`: status `escalate`, `tries` = how many ran.
- `visibleCheck(a) = a.visiblePassed`, `hiddenCheck(a) = a.hiddenPassed`.

## Done when

- Every PASS line, then "All checks passed". The starter always escalates after 0 tries, so most checks fail.

## Stuck?

Open `08-agent-fleet-ops/README.md`, section 5 "Steering long sessions, feedback loops, and preparing the team".
