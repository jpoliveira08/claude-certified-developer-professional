// LAB 02·1 · Classify failures before retrying.   (~20 min, offline, no API key needed)
//
// ═══ 1. THE BIG PICTURE ════════════════════════════════════════════════════════════════════════════════════════════
// - Your app calls Claude's API all day. Calls can go wrong in MANY different ways, and each way needs a different reaction.
// - Two families of "wrong":
//     (a) the HTTP request itself fails      -> you get a status code (429, 400, ...) and no answer at all
//     (b) the request works (200 OK), but the model stopped for a special reason -> that reason is called `stop_reason`
// - A naive team writes ONE rule: "if it is not a clean success, retry". That is wrong in two ways:
//     - retrying cannot fix some problems: a 400 stays a 400, and a refusal comes back as the same refusal at double the cost
//     - some "problems" are not failures at all: `tool_use` just means "run the tool I asked for, then continue"
// - In this lab you write two small functions:
//     decide()    looks at ONE outcome and returns the right next ACTION
//     backoffMs() says HOW LONG to wait before a retry
// - The question this lab answers: "for this outcome, do I accept, retry, fix something, or give up?"
//   (Exam phrase: "branch on the stop condition", i.e. never use one undifferentiated retry path.)
//
// ═══ 2. WORDS USED IN THIS LAB ═════════════════════════════════════════════════════════════════════════════════════
// - HTTP status code : a number the server returns with every response. 2xx = OK, 4xx = YOUR request is wrong,
//                      5xx = the SERVER had a problem (often temporary).
// - 429              : "too many requests", you hit a rate limit. Temporary: waiting fixes it.
// - 529              : Anthropic's "overloaded" status. It is >= 500, so it counts as a temporary server problem.
// - 400 / 401 / 403  : bad request / bad credentials / not allowed. Sending the same thing again gives the same error.
// - stop_reason      : on a successful call, WHY the model stopped writing. The values used in this lab:
//     end_turn                        the model finished its answer normally
//     stop_sequence                   it hit a custom stop string that you configured (also a normal finish)
//     tool_use                        it wants you to run a tool; send the result back and continue the loop
//     pause_turn                      a server-side tool (e.g. web search) paused a long turn; send the reply back to continue
//     max_tokens                      the answer was cut off because it hit the output limit YOU set (truncated)
//     refusal                         the model declined to answer (safety-related)
//     model_context_window_exceeded   the conversation/answer filled the model's whole context window
// - Outcome          : what came back from one call. A union: either { kind: 'http_error', status } or { kind: 'message', stopReason }.
// - Action           : what YOUR code should do next. The 8 allowed values are listed next to `type Action` below.
// - transient        : temporary. It may go away by itself, so retrying later is sensible.
// - retry            : send the same request again.
// - exponential backoff : wait longer after each failed attempt (doubling), so a struggling server gets breathing room.
// - jitter           : a random amount added to the wait, so that many clients do NOT all retry at the same instant.
// - attempt          : how many tries have already failed. It starts at 0 (the first retry is attempt 0).
// - baseMs / capMs   : the first wait is about baseMs (500 ms); the wait never exceeds capMs (30,000 ms = 30 s). Both are lab picks.
// - ceiling          : the largest wait allowed for this attempt = min(capMs, baseMs * 2^attempt).
//
// ═══ 3. THE DATA / THE SIMULATION ══════════════════════════════════════════════════════════════════════════════════
// - There is no simulator and no real API call. The `cases` list at the bottom is a table of (Outcome, expected Action).
// - decide() is a pure function: same input, same output. The tests just feed it 11 outcomes and compare.
// - backoffMs() uses Math.random(), so the numbers it prints change on every run (the test only checks 0 <= ms <= 30,000).
// - Deliberately skipped / simplified:
//     - the real API has more status codes than these (404, 413, ...). The lab rule is: anything not 429 and not >= 500 is "fail_fast".
//     - real code would also honor the `retry-after` header on a 429 (lab 02 comes back to this) and give up after N attempts.
//     - the stretch goal at the bottom (circuit breaker) is optional and not tested.
//
// ═══ 4. WORKED EXAMPLE ═════════════════════════════════════════════════════════════════════════════════════════════
// decide():
//     { kind: 'http_error', status: 429 }               -> 'retry_backoff'   (temporary, wait and retry)
//     { kind: 'http_error', status: 400 }               -> 'fail_fast'       (your request is wrong; retry is pointless)
//     { kind: 'message', stopReason: 'refusal' }        -> 'safety_path'     (hand to safety handling; same refusal on retry)
//     { kind: 'message', stopReason: 'tool_use' }       -> 'run_tools'       (not a failure at all)
// backoffMs() with baseMs = 500 and capMs = 30,000. The ceiling doubles each attempt until it hits the cap:
//     attempt 0 -> ceiling   500 ms        attempt 3 -> ceiling  4,000 ms
//     attempt 1 -> ceiling 1,000 ms        attempt 6 -> ceiling 30,000 ms (500 * 64 = 32,000 is capped to 30,000)
//     attempt 2 -> ceiling 2,000 ms        attempt 10 -> ceiling 30,000 ms (without the cap it would be 512,000 ms = 8.5 minutes)
// The actual wait is a random number between 0 and the ceiling, e.g. attempt 3 might wait 1,732 ms or 3,950 ms.
//
// ═══ 5. YOUR 2 TODOs ═══════════════════════════════════════════════════════════════════════════════════════════════
//   outcome --TODO 1 decide()--> an Action --(if 'retry_backoff')--> TODO 2 backoffMs(attempt) --> how long to sleep
//
//   TODO 1  decide(o)      Look at the outcome and pick one of the 8 Actions (rules are listed inside the function).
//                          input : an Outcome        output: an Action
//                          WHY: different failures need different cures; one blanket retry wastes money or can never work.
//                          USED BY: your retry loop. It calls decide() after every call and does what the Action says.
//   TODO 2  backoffMs(n)   Return a random wait, between 0 and the ceiling for attempt n.
//                          input : attempt number    output: milliseconds to wait
//                          WHY: waiting longer each time protects the server; the random part stops thousands of clients that
//                               failed at the same moment from all coming back at the same moment (a "thundering herd").
//                          USED BY: only when decide() said 'retry_backoff'.
//
// ═══ 6. DONE WHEN ══════════════════════════════════════════════════════════════════════════════════════════════════
// - Every line prints PASS: 11 lines for the decide() cases, then 3 lines `PASS backoffMs(0) = ...`, `(3)`, `(10)`.
// - The backoffMs numbers differ on every run. Roughly: backoffMs(0) is somewhere in 0..500, (3) in 0..4000, (10) in 0..30000.
// - Before you implement anything, the script crashes with "not implemented". That is the expected starting state.
// - You answered the REFLECTION questions at the bottom.
//
// ═══ 7. STUCK? ═════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 02-production-integration/README.md -> topic 1 "Reliability: classify the failure before reacting" (it has the table).
// Hint ladder: TODO 1: write the http_error branch first (two outcomes only), then a `switch (o.stopReason)` for the rest.
//              TODO 2: compute `ceiling` on its own line first, then multiply by Math.random().
// Concept docs: stop reasons https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
//               HTTP errors https://platform.claude.com/docs/en/api/errors
//               backoff + jitter https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
// Run: node 02-production-integration/labs/01-classify-failures.ts

export type Outcome =
  | { kind: 'http_error'; status: number }
  | {
      kind: 'message';
      stopReason: 'end_turn' | 'max_tokens' | 'stop_sequence' | 'tool_use' | 'pause_turn' | 'refusal' | 'model_context_window_exceeded';
    };

export type Action =
  | 'accept' //            done, use the answer
  | 'run_tools' //         execute the tool calls and continue the loop
  | 'continue_turn' //     send the response back so the model can continue (a server tool paused)
  | 'retry_backoff' //     transient: retry with exponential backoff + jitter
  | 'raise_max_tokens' //  truncated: increase the output budget (don't blind-retry)
  | 'compact_context' //   too much context: shrink it first
  | 'safety_path' //       refusal: hand to safety handling, never blind-retry
  | 'fail_fast'; //        client error: retrying can't help

export function decide(outcome: Outcome): Action {
  // TODO 1: return the right Action for this outcome. Think of it as a lookup table with two halves.
  //   WHY: a refusal, a truncation and a rate limit each need a DIFFERENT reaction; this function is where you tell them apart.
  //   Start with `if (o.kind === 'http_error') { ... }` (uses o.status), then handle the message case (uses o.stopReason).
  //   Plain-words rule for http errors: "temporary" (429 or any status >= 500, which includes 529) -> retry; everything else -> give up.
  //     http_error: 429, or any status >= 500 (includes 529 "overloaded")  -> 'retry_backoff'
  //                 any other status (400, 401, 403, ...)                    -> 'fail_fast'
  //     message:    end_turn, stop_sequence               -> 'accept'
  //                 tool_use                              -> 'run_tools'
  //                 pause_turn                            -> 'continue_turn'
  //                 max_tokens                            -> 'raise_max_tokens'
  //                 refusal                               -> 'safety_path'
  //                 model_context_window_exceeded         -> 'compact_context'
  //   Why: see the table in 02-production-integration/README.md, topic 1.
  //   Done when: every line below prints PASS.
  if (outcome.kind === 'http_error') {
    return outcome.status === 429 || outcome.status >= 500 ? 'retry_backoff' : 'fail_fast';
  }

  switch (outcome.stopReason) {
    case 'end_turn': case 'stop_sequence': return 'accept';
    case 'tool_use': return 'run_tools';
    case 'pause_turn': return 'continue_turn';
    case 'max_tokens': return 'raise_max_tokens';
    case 'refusal': return 'safety_path';
    case 'model_context_window_exceeded': return 'compact_context';
  }
}

export function backoffMs(attempt: number, baseMs = 500, capMs = 30_000): number {
  // TODO 2: exponential backoff with jitter. This is the "how long to wait" companion of TODO 1's 'retry_backoff'.
  //   WHY: doubling the wait gives a struggling server time to recover; the random part spreads clients out in time.
  //   Step 1: ceiling = Math.min(capMs, baseMs * 2 ** attempt)    e.g. attempt 3 -> min(30000, 500 * 8) = 4000
  //   Step 2: return Math.random() * ceiling      (a random wait between 0 and the ceiling, e.g. 1732 ms)
  //   Done when: the three backoffMs lines print PASS.
  //   Answer in a comment: why add the random part when many clients fail at the same moment? (REFLECTION question 1 below)
  return Math.random() * Math.min(capMs, baseMs * 2 ** attempt);
}

// ---- tests (don't edit) ----
const cases: [Outcome, Action][] = [
  [{ kind: 'http_error', status: 429 }, 'retry_backoff'],
  [{ kind: 'http_error', status: 529 }, 'retry_backoff'],
  [{ kind: 'http_error', status: 500 }, 'retry_backoff'],
  [{ kind: 'http_error', status: 400 }, 'fail_fast'],
  [{ kind: 'http_error', status: 401 }, 'fail_fast'],
  [{ kind: 'message', stopReason: 'end_turn' }, 'accept'],
  [{ kind: 'message', stopReason: 'tool_use' }, 'run_tools'],
  [{ kind: 'message', stopReason: 'pause_turn' }, 'continue_turn'],
  [{ kind: 'message', stopReason: 'max_tokens' }, 'raise_max_tokens'],
  [{ kind: 'message', stopReason: 'refusal' }, 'safety_path'],
  [{ kind: 'message', stopReason: 'model_context_window_exceeded' }, 'compact_context'],
];

let failed = 0;
for (const [input, expected] of cases) {
  const got = decide(input);
  const ok = got === expected;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${JSON.stringify(input)} -> ${got} (expected ${expected})`);
}
for (const attempt of [0, 3, 10]) {
  const ms = backoffMs(attempt);
  const ok = ms >= 0 && ms <= 30_000;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} backoffMs(${attempt}) = ${Math.round(ms)}`);
}
process.exit(failed ? 1 : 0);

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. Why add the random part (jitter) when many clients fail at the same moment?
//    Good answer contains: without it all clients wait the SAME time and come back together, colliding again (a "herd").
// A: Let's suppose for some reason the endpoint goes down, and when it's up again all clients would send the request
// causing an overload

// 2. Why is `max_tokens` NOT simply retried as-is, and why is `refusal` never retried?
//    Good answer contains: the same request gives the same truncation / the same refusal; the fix is a different request
//    (bigger output budget) or a different path (safety handling), and a blind retry only doubles the cost.
// A: Because if we reply with the same message same context windows, we'll get the same result, so we need 
// increase the context window limit or when that happens leads the agent to a different path

// 3. `tool_use` and `end_turn` are in a function about failures. Are they failures?
  //  Good answer contains: no, they are normal stop reasons; decide() classifies EVERY outcome so the caller has one place to branch.
// A: No, they are not failures, they're normal stop reason and our 
// decide() function covers every outcome, good or bad

// 4. Why cap the wait at 30 seconds (capMs)?
//    Good answer contains: without a cap the wait doubles forever (attempt 10 = 512 s, about 8.5 minutes), which is useless to a user.
// without the cap the waiting would double forever, so we could after 5 consecutives failures stop calling for 30s

// Stretch: a tiny circuit breaker: after 5 consecutive failures stop calling for 30s, then allow one trial call.
// Reference: https://martinfowler.com/bliki/CircuitBreaker.html
