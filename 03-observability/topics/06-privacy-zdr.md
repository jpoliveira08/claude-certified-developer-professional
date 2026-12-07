# Topic 6 · Privacy and zero data retention (ZDR)

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **ZDR** (zero data retention) means the customer's data may not be stored. Under ZDR, do not log prompts or completions (the model's answer text).
- Log **metadata** instead: ids, token counts, latency, tool names, and **hashes** (a fixed fingerprint of the content, so you can match records without keeping the text). Metadata is usually enough to debug.
- Make content capture a config flag that is **off** by default.
- Common confusion: logging full prompts is the classic trap when the scenario mentions ZDR or regulated data.

## In the barbershop
- Look at `logEvent` in [db.ts](../../barbershop/db.ts): event payloads pass through `maskPhones`, but the `messages` table keeps the full chat text, which a ZDR setup would not keep.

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
