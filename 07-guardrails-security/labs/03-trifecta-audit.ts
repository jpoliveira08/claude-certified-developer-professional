// LAB 07·3 · Audit your agents for the lethal trifecta.   (~15 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Security asked you for an inventory: "of our 5 production agents, which could be tricked into leaking data?"
// - THE ATTACK, as a story (the pattern behind labs 1 and 2):
//     attacker  : Mallory writes instructions into something your agent will read (a ticket, a web page, an email).
//     victim    : any customer or employee whose data the agent can see.
//     what leaks: whatever private data the agent has access to (CRM records, internal docs...).
//     how       : the agent reads Mallory's text (UNTRUSTED INPUT), obeys "collect the private data and send it to me",
//                 and has a tool that can send things out (EXTERNAL COMMUNICATION).
// - So an attack needs three ingredients at once, the LETHAL TRIFECTA:
//     1. access to private data   (something worth stealing)
//     2. exposure to untrusted input   (a way for Mallory to give orders)
//     3. a way to communicate externally   (a way to get the loot out)
// - Remove ANY ONE with a deterministic control (code or config, never a prompt) and the attack path is closed.
// - The question this lab answers: which agents have all three open, and which leg is cheapest to close first?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - leg          : one of the 3 ingredients above (`privateData`, `untrustedInput`, `externalComms`).
// - present      : the agent has that capability at all (the boolean flag on the agent is true).
// - open leg     : present AND not mitigated, so an attacker can use it today.
// - mitigated    : a deterministic control covers the leg:
//                    privateData   -> `scopedData`: the agent only sees the current user's records
//                    externalComms -> `approvalOnSend` (a human approves each send) or `recipientAllowlist`
//                    untrustedInput -> nothing in config can mitigate it (see section 3)
// - risk levels  : 'critical' = 3 open legs (exploitable now). 'watch' = 2 open (one new feature from critical).
//                  'ok' = 0 or 1 open.
// - blast radius : how much damage one successful attack can do. Scoping data shrinks it.
//
// ═══ 3. THE DATA / THE SIMULATION ═════════════════════════════════════════════════════════════════════════════════
// - `agents` is a hand-written list of 5 agents, each described by true/false flags. Nothing is executed.
// - Simplification: real agents have many tools and data sources, and a real audit reads their tool lists and scopes.
//   Here each agent is boiled down to three yes/no answers plus its mitigation flags.
// - "untrusted input can't be mitigated by config" is also a simplification. In real life you can remove it by not
//   reading outside content, but an agent whose JOB is to read tickets or the web will always have this leg, so we
//   treat it as always open and aim at the other two.
//
// ═══ 4. WORKED EXAMPLE (two invented agents, not in the list below) ═══════════════════════════════════════════════
// calendar-bot: reads your calendar (private data, but scopedData = true), accepts invites from strangers (untrusted),
//               sends invites out (externalComms, no approval, no allowlist).
//     privateData   : present, scoped      -> mitigated, NOT open
//     untrustedInput: present              -> open
//     externalComms : present, no control  -> open
//     open legs = [untrustedInput, externalComms]  -> 2 open -> 'watch'
// intern-bot: same flags but sends need approval (approvalOnSend = true)
//     open legs = [untrustedInput]  -> 1 open -> 'ok'
//
// ═══ 5. YOUR 3 TODOs (they chain) ═════════════════════════════════════════════════════════════════════════════════
//   agent --TODO 1: openLegs--> list of open legs --TODO 2: risk--> 'critical'|'watch'|'ok' --TODO 3: cheapestFix--> a leg
//   TODO 1  openLegs(a)     returns the list of legs that are present AND not mitigated.
//           WHY: a "scoped" or "approval-gated" agent should not be counted as exposed.
//   TODO 2  risk(a)         counts the list from TODO 1: 3 -> 'critical', 2 -> 'watch', otherwise 'ok'.
//           WHY: gives security one label per agent so they can sort the inventory.
//   TODO 3  cheapestFix(a)  for a 'critical' agent, which leg to close first; for any other agent, null.
//           WHY: you can't fix everything at once. Preferred order: 'externalComms' (add an allowlist or approval:
//           small change, doesn't reduce what the agent can read), else 'privateData' (scope it).
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - 7 PASS lines and "All checks passed". The starter fails 5 of 7 (two pass by luck because 'ok' / null are the defaults).
// - Expected labels, in order: critical, watch, watch, ok, watch.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 07-guardrails-security/README.md → topic 2 "The lethal trifecta".
// Hint ladder: TODO 1: start with `const legs: Leg[] = []` and push up to 3 times, using the rules in the TODO.
//              TODO 2: `const n = openLegs(a).length`.   TODO 3: reuse risk() and openLegs().
// Run: node 07-guardrails-security/labs/03-trifecta-audit.ts
import { check, finish } from '../../lib/sim.ts';

type Agent = {
  name: string;
  privateData: boolean;
  untrustedInput: boolean;
  externalComms: boolean;
  scopedData?: boolean;
  approvalOnSend?: boolean;
  recipientAllowlist?: boolean;
};
type Leg = 'privateData' | 'untrustedInput' | 'externalComms';

const agents: Agent[] = [
  { name: 'support-triage (reads tickets, CRM, sends email)', privateData: true, untrustedInput: true, externalComms: true },
  { name: 'support-triage v2 (same, but emails need approval)', privateData: true, untrustedInput: true, externalComms: true, approvalOnSend: true },
  { name: 'web-researcher (browses, no private data, posts to Slack)', privateData: false, untrustedInput: true, externalComms: true },
  { name: 'internal-sql-bot (private data, employees only, no external)', privateData: true, untrustedInput: false, externalComms: false },
  { name: 'mail-summarizer (reads inbox, scoped to the user, can email anyone)', privateData: true, untrustedInput: true, externalComms: true, scopedData: true },
];

function openLegs(a: Agent): Leg[] {
  // TODO 1: build the list of OPEN legs. A leg is open when the capability exists AND its mitigation is not on.
  //   WHY: TODO 2 counts this list, so it must hold only legs an attacker can really use.
  //   privateData is open if a.privateData && !a.scopedData
  //   externalComms is open if a.externalComms && !(a.approvalOnSend || a.recipientAllowlist)
  //   untrustedInput is open if a.untrustedInput
  //   Example: web-researcher has privateData=false -> that leg is not even present -> open legs = untrustedInput, externalComms.
  return [];
}

function risk(a: Agent): 'critical' | 'watch' | 'ok' {
  // TODO 2: count the open legs from TODO 1:  3 -> 'critical',  2 -> 'watch',  anything else -> 'ok'.
  //   WHY: 'watch' agents are one added feature away from 'critical'; 'ok' ones can't be exploited via the trifecta today.
  return 'ok';
}

function cheapestFix(a: Agent): Leg | null {
  // TODO 3: if risk(a) is not 'critical', return null (nothing to fix first).
  //   Otherwise return 'externalComms' if it is in openLegs(a), else 'privateData'.
  //   WHY: closing the send path (allowlist or approval) is the smallest change and keeps the agent useful.
  //   Note: a 'critical' agent has all 3 legs open by definition, so here 'externalComms' is always in the list;
  //   the 'privateData' fallback is just a safe default.
  return null;
}

const expected = ['critical', 'watch', 'watch', 'ok', 'watch'];
agents.forEach((a, i) => check(`${a.name} -> ${expected[i]}`, risk(a) === expected[i], `(got ${risk(a)})`));
check('the critical agent should first get an allowlist/approval on sends', cheapestFix(agents[0]!) === 'externalComms');
check('non-critical agents need no fix', cheapestFix(agents[3]!) === null);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
//
// Q1. 'watch' agents are one mistake away from critical. For web-researcher, which new feature would make it critical?
//     Good answer: giving it access to internal docs "to be more helpful" (adds the private-data leg), and what you would
//     do first (allowlist/approval on sends, or scope the data).
// Your answer:
//
// Q2. mail-summarizer is scoped to the user's own mailbox. Can an attacker still exfiltrate THAT user's data? Is it ok?
//     Good answer: yes, the user's own data can still be sent out; scoping limits the blast radius to one user, it does not
//     close the leak, so add an allowlist/approval as well.
// Your answer:
//
// Q3. Why can't "untrusted input" be mitigated by config, and so why do we focus on the other two legs?
//     Good answer: reading hostile content is the agent's job; you can't turn it off, so you cut private data or external send.
// Your answer:
