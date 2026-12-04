/**
 * LAB 07·3: Audit your agents for the lethal trifecta (openLegs, risk, cheapestFix).
 * Instructions: 03-trifecta-audit.md
 * Run: node 07-guardrails-security/labs/03-trifecta-audit.ts
 */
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
type Risk = 'critical' | 'watch' | 'ok';

const agents: Agent[] = [
  {
    name: 'support-triage (reads tickets, CRM, sends email)',
    privateData: true,
    untrustedInput: true,
    externalComms: true,
  },
  {
    name: 'support-triage v2 (same, but emails need approval)',
    privateData: true,
    untrustedInput: true,
    externalComms: true,
    approvalOnSend: true,
  },
  {
    name: 'web-researcher (browses, no private data, posts to Slack)',
    privateData: false,
    untrustedInput: true,
    externalComms: true,
  },
  {
    name: 'internal-sql-bot (private data, employees only, no external)',
    privateData: true,
    untrustedInput: false,
    externalComms: false,
  },
  {
    name: 'mail-summarizer (reads inbox, scoped to the user, can email anyone)',
    privateData: true,
    untrustedInput: true,
    externalComms: true,
    scopedData: true,
  },
];

function openLegs(a: Agent): Leg[] {
  /**
   * TODO 1: a leg is open when present AND not mitigated.
   * privateData: a.privateData && !a.scopedData
   * externalComms: a.externalComms && !(a.approvalOnSend || a.recipientAllowlist)
   * untrustedInput: a.untrustedInput
   */
  return [];
}

function risk(a: Agent): Risk {
  /**
   * TODO 2: count openLegs(a): 3 -> 'critical', 2 -> 'watch', else 'ok'.
   */
  return 'ok';
}

function cheapestFix(a: Agent): Leg | null {
  /**
   * TODO 3: if risk(a) is not 'critical' return null; else 'externalComms' if open, otherwise 'privateData'.
   * Why: closing the send path is the smallest change and keeps the agent useful.
   */
  return null;
}

const expected = ['critical', 'watch', 'watch', 'ok', 'watch'];

agents.forEach((agent, index) => {
  check(`${agent.name} -> ${expected[index]}`, risk(agent) === expected[index], `(got ${risk(agent)})`);
});

check('the critical agent should first get an allowlist/approval on sends', cheapestFix(agents[0]!) === 'externalComms');
check('non-critical agents need no fix', cheapestFix(agents[3]!) === null);
finish();

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * Q1. 'watch' agents are one mistake away from critical. For web-researcher, which new feature would make it critical?
 * Your answer:
 *
 * Q2. mail-summarizer is scoped to the user's own mailbox. Can an attacker still exfiltrate THAT user's data? Is it ok?
 * Your answer:
 *
 * Q3. Why can't "untrusted input" be mitigated by config, and so why do we focus on the other two legs?
 * Your answer:
 */
