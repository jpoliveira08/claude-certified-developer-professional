/**
 * LAB 02.1: Classify failures before retrying.
 * Instructions, terms and worked example: 01-classify-failures.md
 * Run: node 02-production-integration/labs/01-classify-failures.ts
 */

export type Outcome =
  | { kind: 'http_error'; status: number }
  | {
      kind: 'message';
      stopReason:
        | 'end_turn'
        | 'max_tokens'
        | 'stop_sequence'
        | 'tool_use'
        | 'pause_turn'
        | 'refusal'
        | 'model_context_window_exceeded';
    };

export type Action =
  /** Done, use the answer. */
  | 'accept'
  /** Execute the tool calls and continue the loop. */
  | 'run_tools'
  /** Send the response back so the model can continue (a server tool paused). */
  | 'continue_turn'
  /** Transient: retry with exponential backoff + jitter. */
  | 'retry_backoff'
  /** Truncated: increase the output budget (don't blind-retry). */
  | 'raise_max_tokens'
  /** Too much context: shrink it first. */
  | 'compact_context'
  /** Refusal: hand to safety handling, never blind-retry. */
  | 'safety_path'
  /** Client error: retrying can't help. */
  | 'fail_fast';

const RATE_LIMIT_STATUS = 429;
const FIRST_SERVER_ERROR_STATUS = 500;

function isTransientStatus(status: number): boolean {
  return status === RATE_LIMIT_STATUS || status >= FIRST_SERVER_ERROR_STATUS;
}

function decideForHttpError(status: number): Action {
  if (isTransientStatus(status)) {
    return 'retry_backoff';
  }

  return 'fail_fast';
}

export function decide(outcome: Outcome): Action {
  /**
   * TODO 1: map the outcome to an Action (a different cure per failure).
   * http_error: 429 or >= 500 -> 'retry_backoff'; any other status -> 'fail_fast'.
   * message: end_turn/stop_sequence -> 'accept'; tool_use -> 'run_tools'; pause_turn -> 'continue_turn';
   * max_tokens -> 'raise_max_tokens'; refusal -> 'safety_path'; model_context_window_exceeded -> 'compact_context'.
   */
  if (outcome.kind === 'http_error') {
    return decideForHttpError(outcome.status);
  }

  switch (outcome.stopReason) {
    case 'end_turn':
    case 'stop_sequence':
      return 'accept';
    case 'tool_use':
      return 'run_tools';
    case 'pause_turn':
      return 'continue_turn';
    case 'max_tokens':
      return 'raise_max_tokens';
    case 'refusal':
      return 'safety_path';
    case 'model_context_window_exceeded':
      return 'compact_context';
  }
}

export function backoffMs(attempt: number, baseMs = 500, capMs = 30_000): number {
  /**
   * TODO 2: exponential backoff with jitter.
   * ceiling = min(capMs, baseMs * 2 ** attempt); return Math.random() * ceiling.
   */
  const ceiling = Math.min(capMs, baseMs * 2 ** attempt);

  return Math.random() * ceiling;
}

/** ---- tests (don't edit) ---- */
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

function verdict(passed: boolean): string {
  if (passed) {
    return 'PASS';
  }

  return 'FAIL';
}

function runDecideCases(): number {
  let failedCount = 0;

  for (const [input, expected] of cases) {
    const got = decide(input);
    const passed = got === expected;

    if (!passed) {
      failedCount++;
    }

    console.log(`${verdict(passed)} ${JSON.stringify(input)} -> ${got} (expected ${expected})`);
  }

  return failedCount;
}

function runBackoffCases(): number {
  let failedCount = 0;

  for (const attempt of [0, 3, 10]) {
    const waitMs = backoffMs(attempt);
    const passed = waitMs >= 0 && waitMs <= 30_000;

    if (!passed) {
      failedCount++;
    }

    console.log(`${verdict(passed)} backoffMs(${attempt}) = ${Math.round(waitMs)}`);
  }

  return failedCount;
}

const failed = runDecideCases() + runBackoffCases();

if (failed) {
  process.exit(1);
}

process.exit(0);

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. Why add the random part (jitter) when many clients fail at the same moment?
 *
 * A: Let's suppose for some reason the endpoint goes down, and when it's up again all clients would send the request
 * causing an overload
 *
 * 2. Why is `max_tokens` NOT simply retried as-is, and why is `refusal` never retried?
 *
 * A: Because if we reply with the same message same context windows, we'll get the same result, so we need
 * increase the context window limit or when that happens leads the agent to a different path
 *
 * 3. `tool_use` and `end_turn` are in a function about failures. Are they failures?
 *
 * A: No, they are not failures, they're normal stop reason and our
 * decide() function covers every outcome, good or bad
 *
 * 4. Why cap the wait at 30 seconds (capMs)?
 *
 * without the cap the waiting would double forever, so we could after 5 consecutives failures stop calling for 30s
 *
 * Stretch: a tiny circuit breaker: after 5 consecutive failures stop calling for 30s, then allow one trial call.
 * Reference: https://martinfowler.com/bliki/CircuitBreaker.html
 */
