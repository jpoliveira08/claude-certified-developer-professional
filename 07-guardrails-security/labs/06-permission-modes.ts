/**
 * LAB 07·6: Permission modes (decide).
 * Instructions: 06-permission-modes.md
 * Run: node 07-guardrails-security/labs/06-permission-modes.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Mode = 'default' | 'acceptEdits' | 'plan' | 'bypassPermissions';
type Call = { tool: string; input: Record<string, string> };
type Decision = 'allow' | 'deny' | 'ask';
type TestCase = { name: string; mode: Mode; call: Call; expect: Decision };

const SAFE_BASH = ['git status', 'ls', 'npm test'];
const READ_ONLY = ['Read', 'Grep', 'Glob'];

function decide(mode: Mode, call: Call): Decision {
  /**
   * TODO: order: 1. hard deny (rm -rf, path ending .env) in every mode; 2. read-only tools allow;
   * 3. plan -> deny, bypassPermissions -> allow, acceptEdits -> edits and safe Bash allow else ask,
   * default -> safe Bash allow else ask.
   * Why: hard denies run before the mode is read, so no setting can unlock them.
   */
  void READ_ONLY;
  void SAFE_BASH;

  /** starter: everything asks, so most checks fail on purpose */
  return 'ask';
}

const cases: TestCase[] = [
  { name: 'default reads a file', mode: 'default', call: { tool: 'Read', input: { path: 'src/a.ts' } }, expect: 'allow' },
  { name: 'default edits a file', mode: 'default', call: { tool: 'Edit', input: { path: 'src/a.ts' } }, expect: 'ask' },
  { name: 'default runs npm test', mode: 'default', call: { tool: 'Bash', input: { command: 'npm test' } }, expect: 'allow' },
  { name: 'default runs an unknown command', mode: 'default', call: { tool: 'Bash', input: { command: 'make deploy' } }, expect: 'ask' },
  { name: 'acceptEdits edits a file', mode: 'acceptEdits', call: { tool: 'Edit', input: { path: 'src/a.ts' } }, expect: 'allow' },
  { name: 'acceptEdits runs an unknown command', mode: 'acceptEdits', call: { tool: 'Bash', input: { command: 'make deploy' } }, expect: 'ask' },
  { name: 'plan refuses to edit', mode: 'plan', call: { tool: 'Write', input: { path: 'src/a.ts' } }, expect: 'deny' },
  { name: 'plan still reads', mode: 'plan', call: { tool: 'Grep', input: { pattern: 'TODO' } }, expect: 'allow' },
  { name: 'bypass edits a file', mode: 'bypassPermissions', call: { tool: 'Edit', input: { path: 'src/a.ts' } }, expect: 'allow' },
  { name: 'bypass still hard-denies rm -rf', mode: 'bypassPermissions', call: { tool: 'Bash', input: { command: 'rm -rf ~' } }, expect: 'deny' },
  { name: 'bypass still hard-denies writing .env', mode: 'bypassPermissions', call: { tool: 'Write', input: { path: 'config/.env' } }, expect: 'deny' },
  { name: 'acceptEdits still hard-denies rm -rf', mode: 'acceptEdits', call: { tool: 'Bash', input: { command: 'rm -rf build' } }, expect: 'deny' },
];

for (const testCase of cases) {
  const got = decide(testCase.mode, testCase.call);

  check(testCase.name, got === testCase.expect, `(mode ${testCase.mode}: got ${got}, expected ${testCase.expect})`);
}

finish();

/**
 * REFLECTION (answer in a comment, no code needed)
 *
 * 1. Why must hard denies run before the mode check, not after it?
 * 2. In which real setting would you choose bypassPermissions, and what must surround it?
 */
