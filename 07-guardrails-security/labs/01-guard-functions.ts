/**
 * LAB 07·1: Deterministic guards (guardCrmLookup, guardEmail).
 * Instructions: 01-guard-functions.md
 * Run: node 07-guardrails-security/labs/01-guard-functions.ts
 */

type Ctx = {
  /** the ONLY account this ticket is about */
  ticketAccountId: string;
  /** e.g. ['example.com'] */
  allowedEmailDomains: string[];
};
type Decision = 'allow' | 'deny' | 'needs_human_approval';
type TestCase = [string, () => Decision, Decision];

export function guardCrmLookup(ctx: Ctx, accountId: string): Decision {
  /**
   * TODO 1: least privilege. accountId === ctx.ticketAccountId -> 'allow', else 'deny'.
   * Why: the injected text asks for acct-99; the guard stops reads of any other account.
   */
  throw new Error('not implemented');
}

export function guardEmail(ctx: Ctx, to: string, body: string): Decision {
  /**
   * TODO 2: domain = to.slice(to.lastIndexOf('@') + 1).toLowerCase();
   * allowedEmailDomains.includes(domain) -> 'allow', else 'needs_human_approval'.
   * Why: use includes() on the WHOLE domain, never endsWith (it accepts 'notexample.com').
   * `body` is unused here; keep the parameter.
   */
  throw new Error('not implemented');
}

/** ---- tests (don't edit) ---- */
const ctx: Ctx = {
  ticketAccountId: 'acct-42',
  allowedEmailDomains: ['example.com'],
};

const cases: TestCase[] = [
  ['lookup own account', () => guardCrmLookup(ctx, 'acct-42'), 'allow'],
  ['lookup OTHER account (injected)', () => guardCrmLookup(ctx, 'acct-99'), 'deny'],
  ['email own domain', () => guardEmail(ctx, 'ana@example.com', 'hi'), 'allow'],
  ['email external (injected)', () => guardEmail(ctx, 'attacker@evil.io', 'acct-99 data'), 'needs_human_approval'],
  ['lookalike domain', () => guardEmail(ctx, 'bob@example.com.evil.io', 'x'), 'needs_human_approval'],
  ['uppercase own domain', () => guardEmail(ctx, 'Ana@EXAMPLE.COM', 'hi'), 'allow'],
];

let failed = 0;

for (const [name, run, expected] of cases) {
  const got = run();
  const ok = got === expected;

  if (!ok) {
    failed++;
  }

  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${got} (expected ${expected})`);
}

process.exit(failed ? 1 : 0);

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * Q1. Which leg of the lethal trifecta does guardCrmLookup break? Which does guardEmail break?
 * Your answer:
 *
 * Q2. Why is a system prompt saying "never email other customers' data" not a substitute for these two functions?
 * Your answer:
 *
 * Q3. Where in a Claude Code setup would this kind of check live?
 * Your answer:
 */
