# Topic 6 · Privacy and zero data retention (ZDR)

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **ZDR** (zero data retention) means the provider does not store customer prompts or responses after the API returns the response (the Legacy ZDR wording). Under ZDR, do not store prompts or completions (the model's answer text) in your logs or traces either, because your logs are storage too. The provider's docs and the customer's contract define exactly what ZDR covers; check both.
- **ZDR is not automatic.** The account team enables it per organization, and each new organization must be enabled separately. Legacy ZDR does not cover the Claude Console (including the playground), Claude Managed Agents (except self-hosted), consumer plans, Teams and Enterprise interfaces, or features such as Batch processing, Files API, code execution and the MCP connector. Covered Models (the Fable 5 and Mythos 5 families) need 30-day retention.
- Log **metadata** instead: ids, token counts, latency, `stop_reason`, tool names and the prompt version. Metadata is usually enough to find which step failed.
- When you must match records without keeping the text, store a **hash** (a fixed fingerprint of the text: the same text always gives the same fingerprint). For short or guessable text, use a keyed hash (a hash mixed with a secret key), because a plain hash of a short text can be checked by guessing.
- Make content capture a config flag that is **off** by default. If it is turned on, scope it to one tenant, with an owner, a reason and an expiry.
- Common confusion: moving the text to a "separate debug table" does not make it compliant. It is still stored.

## How to spot it in a scenario
- **"The customer requires zero data retention" or "regulated data (health, finance, identity)"**. Signal: no customer text in any telemetry.
- **"The team wants full prompts in traces so debugging is easy"**. Signal: a conflict with ZDR; use metadata and a flag that is off.
- **"Find the same prompt in repeated failures"**. Signal: a hash lets you match without storing the text.
- **"A non-ZDR tenant had a production incident"**. Signal: a time-limited, owned exception to capture content may be allowed.

## How to solve it
1. **Check the data rule for this tenant: ZDR or not, and what is allowed.** Why: every choice below depends on whether customer text may be stored at all.
2. **Pick the metadata you need: ids, token counts, latency, `stop_reason`, tool names and their results' ids, prompt version.** Why: these answer most debugging questions, such as "did the tool run, and did the reply stop early".
3. **Replace any text you need to match with a keyed hash.** Why: you can spot "same input, same failure" without keeping the text.
4. **Keep content capture off by default. If an exception is needed, enable it per tenant with an owner, a reason and an expiry.** Why: a default-on flag collects data from tenants who never agreed, and an exception without an expiry never ends.
- **Rule:** under ZDR, telemetry must not store customer text. If you need to find the same content again, store a keyed hash.

## Worked scenario
A ZDR bank customer's agent quoted a wrong fee on Tuesday. Engineers need to find which step caused it. Which telemetry plan is compliant and still debuggable?
- A. Store the full prompt and reply for 30 days, then delete them. Wrong: the text is kept for 30 days in your own telemetry, which the ZDR rule in this topic does not allow, and deleting later does not remove copies already written.
- B. Store metadata only: the trace shows `get_fee` called with `fee_id` 7 and returned ok, and `stop_reason` `end_turn`. Best: you compare the fee in row 7 of your own fee table with the amount the customer reports in their support ticket. Expected result: if the table says one amount and the agent quoted another, the bug is in the model's reply step, and you can reproduce it with a made-up case. No stored customer text was needed.
- C. Save the prompts in a separate debug database for 30 days. Wrong: where the text is kept does not matter; it is still stored.
- D. Turn on content capture for all customers now, and turn it off later. Wrong: the default is on for everyone, and "later" leaves a gap.

## Wrong answers the exam uses
- **"Redact the personal data with a regex, then keep the text."** Redaction misses things, and the rest of the text is still stored.
- **"Hash the prompt, but keep the replies in full."** The replies are customer text and are still stored.
- **"Store it in a separate debug table or bucket."** Changing the place does not change the rule. Under ZDR, the text cannot be stored.
- **"Capture everything, then turn it off later."** The default must be off; a flag that starts on collects data before anyone decides.

## In the barbershop
- Look at `logEvent` in [db.ts](../../barbershop/db.ts): event payloads pass through `maskPhones`, which hides phone numbers but keeps the rest of the text.
- The text is still stored in two places: the `message_out` payload in [agent.ts](../../barbershop/agent.ts) (around line 557) holds the reply text, and the `messages` table keeps the full chat. Under ZDR, both would have to go, and only the metadata would stay.
- Try **S16 workflow_vs_agent** and look at the `llm_call` payload: it holds `stop_reason`, `ttft_ms` and the mode, which is the kind of metadata a ZDR setup keeps. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** A ZDR customer reports that the agent gave a wrong refund. You need to debug it. Which telemetry design is best?
A. Log ids, token counts, latency, `stop_reason`, tool names and hashes, with content capture off.
B. Log full prompts and completions, so the team can search them.
C. Save prompts to a separate debugging database for 30 days.
D. Turn on content capture for all customers, and turn it off later.

**Q2.** A new telemetry feature can record prompt text. For a platform with ZDR customers, what is the correct default?
A. On, so debugging is easy for everyone.
B. Off, and turned on only through an explicit config flag.
C. On for errors only, with full text saved.
D. Off for one week, then on permanently.

**Q3.** The team wants to find out whether the same prompt appears in repeated failures, without storing the prompt text. Which field helps?
A. The full prompt text, in a hidden column.
B. The raw completion text.
C. The end user's email address.
D. A hash of the prompt content.
