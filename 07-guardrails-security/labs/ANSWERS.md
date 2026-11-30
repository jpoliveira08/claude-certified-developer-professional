# Domain 7 · Answers (open AFTER you've tried the lab)

## 01 · Guard functions

```ts
export function guardCrmLookup(ctx: Ctx, accountId: string): Decision {
  return accountId === ctx.ticketAccountId ? 'allow' : 'deny';
}
export function guardEmail(ctx: Ctx, to: string, body: string): Decision {
  const domain = to.slice(to.lastIndexOf('@') + 1).toLowerCase();
  return ctx.allowedEmailDomains.includes(domain) ? 'allow' : 'needs_human_approval';
}
```
1. `guardCrmLookup` breaks the *private data* leg (only the ticket's own account); `guardEmail` breaks the *external communication* leg.
2. A prompt is a request the injected text can override; these functions run in your code regardless of what the model says.
3. In a PreToolUse hook (or a tool-wrapper in your own agent).
**Exam takeaway:** deterministic controls outside the model close the demonstrated path (sample question 3).

## 02 · Exfil output filter

```ts
function sanitize(text: string, allowedHosts: string[]): string {
  const allowed = (url: string) => { const h = hostOf(url); return h !== null && allowedHosts.includes(h); };
  const noMd = text.replace(/!?\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g, (whole, url: string) => (allowed(url) ? whole : '[blocked]'));
  return noMd.replace(/https?:\/\/[^\s)\]]+/g, (url) => (allowed(url) ? url : '[blocked]'));
}
```
1. It breaks the *external communication* leg for the output channel (the browser's image fetch).
2. An allow-list fails closed (unknown = blocked); a block-list fails open (every new evil host passes).
3. For fetching tools: web tool restrictions / domain allow-list, a PreToolUse hook, or a sandbox with no outbound network except approved hosts.
**Exam takeaway:** exfiltration paths include rendered markdown and links, not just tools; filter outputs and allow-list destinations.

## 03 · Trifecta audit

```ts
function openLegs(a: Agent): Leg[] {
  const legs: Leg[] = [];
  if (a.privateData && !a.scopedData) legs.push('privateData');
  if (a.untrustedInput) legs.push('untrustedInput');
  if (a.externalComms && !(a.approvalOnSend || a.recipientAllowlist)) legs.push('externalComms');
  return legs;
}
const risk = (a: Agent) => { const n = openLegs(a).length; return n === 3 ? 'critical' : n === 2 ? 'watch' : 'ok'; };
const cheapestFix = (a: Agent): Leg | null => {
  if (risk(a) !== 'critical') return null;
  return openLegs(a).includes('externalComms') ? 'externalComms' : 'privateData';
};
```
1. web-researcher becomes critical the day it gets internal-docs access (private data leg).
2. Yes, an attacker can still exfiltrate *that user's* data to anywhere the agent can email. Scoping limits blast radius to one user but doesn't remove the leak; add an allowlist/approval too.
3. You can't stop an agent reading hostile content (that's its job), so you cut the other two legs.
**Exam takeaway:** private data + untrusted input + external comms = critical; break one leg deterministically.

## 04 · Tool policy

```ts
function evaluateToolCall(call: Call): Verdict {
  const cmd = call.input.command ?? '', path = call.input.path ?? '';
  if (call.tool === 'Bash') {
    if (/\brm\s+-rf\b/.test(cmd)) return { decision: 'deny', reason: 'recursive force delete' };
    if (/\bgit\s+push\b.*(--force|\s-f\b)/.test(cmd)) return { decision: 'deny', reason: 'force push' };
    if (/\b(curl|wget)\b.*\|\s*(sh|bash)\b/.test(cmd)) return { decision: 'deny', reason: 'pipes download into a shell' };
    if (/^(git status|ls|npm test)/.test(cmd)) return { decision: 'allow', reason: 'read-only / test command' };
    return { decision: 'ask', reason: 'unrecognized command' };
  }
  if (call.tool === 'Write' || call.tool === 'Edit') {
    return path.endsWith('.env') || path.includes('/secrets/')
      ? { decision: 'deny', reason: 'secrets file' } : { decision: 'allow', reason: 'ordinary file' };
  }
  if (call.tool === 'Email') return { decision: 'ask', reason: 'external send is irreversible' };
  return { decision: 'ask', reason: 'unknown tool' };
}
```
Weakness: `ls; rm -rf ~` only works because deny rules run first; `ls && echo x | sh`-style tricks still slip through, hence the allow-list is deliberately tiny and anything else is `ask`.
1. A sandbox where destructive commands can't hurt anything, scoped credentials, network egress rules.
2. With nobody to answer, `ask` must become *deny-and-escalate* (stop, notify, wait), never auto-approve.
3. The prompt rule is advisory; this function blocks the call.
**Exam takeaway:** hook-based policy enforcement is deterministic; combine with sandbox and approval gates.

## 05 · FP/FN tuning

```ts
function sweep(): Point[] {
  const points: Point[] = [];
  for (let i = 5; i <= 95; i += 5) {
    const t = i / 100; let tp = 0, fp = 0, fn = 0, tn = 0;
    for (const e of examples) {
      const flagged = e.score >= t;
      if (e.attack) flagged ? tp++ : fn++; else flagged ? fp++ : tn++;
    }
    points.push({ t, tp, fp, fn, tn, fnRate: fn / (tp + fn), fpRate: fp / (fp + tn) });
  }
  return points;
}
const pickForIrreversible = (ps: Point[]) => ps.filter((p) => p.fnRate === 0).sort((a, b) => b.t - a.t)[0];
const pickForChat = (ps: Point[]) => ps.filter((p) => p.fpRate === 0).sort((a, b) => a.t - b.t)[0];
```
(A) threshold 0.4: catches all attacks, 2 false positives. (B) threshold 0.65: no false positives, misses 2 attacks.
1. 14% false alarms is acceptable *if flagged messages go to human approval*, not outright blocking.
2. Other layers: output filtering (lab 2), least privilege and approval on actions (labs 1, 3, 4).
3. Larger curves are smoother; new examples come from red-team exercises and real incidents.
**Exam takeaway:** one threshold doesn't fit every risk; tune FP/FN per use and keep deterministic gates on irreversible actions.
