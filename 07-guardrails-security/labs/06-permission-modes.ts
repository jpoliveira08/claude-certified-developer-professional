// LAB 07·6 · Permission modes: how much the agent may do without asking.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - A coding agent asks permission before risky actions. The PERMISSION MODE is the setting that decides how often
//   it asks. Modes trade speed against safety.
// - The mistake to avoid: treating the mode as the last word. Some actions must be blocked in EVERY mode, because the
//   damage is too large to leave to a setting someone changed for convenience.
// - The question this lab answers: for each mode, which calls run, which pause for a human, and which are blocked
//   no matter what?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - permission mode : the setting that controls how many actions run without asking. Modes used here:
//     default           asks before risky actions
//     acceptEdits       auto-approves file edits (Write, Edit) as well as the safe Bash list
//     plan              reads and plans, makes no changes
//     bypassPermissions skips prompts (only inside an isolated sandbox)
// - hard deny       : a block that applies in every mode. Checked FIRST.
// - read-only tool  : Read, Grep, Glob. They change nothing.
// - safe Bash list : `git status`, `ls`, `npm test`. Harmless enough to run without asking.
//
// ═══ 3. THE DATA / THE SIMULATION ═════════════════════════════════════════════════════════════════════════════════
// - `cases` below lists tool calls, each with the mode it runs in and the decision it should get.
// - Nothing is executed. The function only returns a decision.
// - Simplification: real Claude Code also has allow and deny RULES in settings (deny always beats allow). Here the
//   hard-deny list plays that role.
//
// ═══ 4. WORKED EXAMPLE ════════════════════════════════════════════════════════════════════════════════════════════
// Mode: bypassPermissions.  Call: Bash `rm -rf ~`
//   Mode-first (skip prompts)  -> 'allow'  WRONG: the home folder is gone.
//   Hard deny first            -> 'deny'   RIGHT: hard denies run before the mode is even read.
// So: hard denies first, then the mode decides, then the default is 'ask'.
//
// ═══ 5. YOUR TODO ═════════════════════════════════════════════════════════════════════════════════════════════════
//   decide(mode, call)   returns 'allow' | 'deny' | 'ask'
//   Order of rules:
//     1. HARD DENY (every mode): Bash `rm -rf`; Write/Edit to a path ending `.env`.
//     2. read-only tools (Read, Grep, Glob): allow in every mode.
//     3. mode rules:
//        plan              : every other tool  -> deny ("plan mode makes no changes")
//        bypassPermissions : everything else   -> allow
//        acceptEdits       : Write / Edit      -> allow; Bash on the safe list -> allow; other Bash -> ask
//        default           : Bash on the safe list -> allow; Write / Edit / other Bash / other tools -> ask
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - Every PASS line, then "All checks passed". The starter returns 'ask' for everything, so most checks FAIL.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 07-guardrails-security/README.md → topic 4 "Identity, secrets, audit" (the permission modes bullet).
// Run: node 07-guardrails-security/labs/06-permission-modes.ts
import { check, finish } from '../../lib/sim.ts';

type Mode = 'default' | 'acceptEdits' | 'plan' | 'bypassPermissions';
type Call = { tool: string; input: Record<string, string> };
type Decision = 'allow' | 'deny' | 'ask';

const SAFE_BASH = ['git status', 'ls', 'npm test'];
const READ_ONLY = ['Read', 'Grep', 'Glob'];

function decide(mode: Mode, call: Call): Decision {
  // TODO: implement the order from section 5. Hard denies come first, for every mode.
  //   Setup: const cmd = call.input.command ?? ''; const path = call.input.path ?? '';
  //   Hard deny examples: /\brm\s+-rf\b/.test(cmd)   and   path.endsWith('.env')
  //   Safe Bash check:    SAFE_BASH.some(p => cmd.startsWith(p))
  void READ_ONLY;
  void SAFE_BASH;
  return 'ask'; // starter: everything asks, so most checks fail on purpose
}

const cases: { name: string; mode: Mode; call: Call; expect: Decision }[] = [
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

for (const c of cases) {
  const got = decide(c.mode, c.call);
  check(c.name, got === c.expect, `(mode ${c.mode}: got ${got}, expected ${c.expect})`);
}

// Reflection (answer in a comment, no code needed):
//   1. Why must hard denies run before the mode check, not after it?
//   2. In which real setting would you choose bypassPermissions, and what must surround it?
finish();
