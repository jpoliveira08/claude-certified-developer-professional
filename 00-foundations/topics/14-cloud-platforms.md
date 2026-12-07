# Topic 14 · First-party vs cloud platforms

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Claude is sold directly by Anthropic (the **first-party** API) and also through **Amazon Bedrock**, **Google Cloud** and **Microsoft Foundry**.
- The models are the same, but not every feature is on every platform. **Beta** features (still being tested) are the most likely to be missing.
- Setup differs too: auth and model names can change from platform to platform.
- Example: a primary on the first-party API uses a beta feature. A cloud fallback may lack it, so the fallback must work without it.

## In the barbershop
- The barbershop calls only the first-party API: `new Anthropic()` in [`agent.ts`](../../barbershop/agent.ts) reads `ANTHROPIC_API_KEY`, and the model name is `MODEL` in [`config.ts`](../../barbershop/config.ts).

## Check yourself
**Q1.** A team's primary uses the first-party API with a beta feature. It wants a cloud fallback. What must the fallback do?
A. Use the same beta feature, since the models are the same
B. Work without that beta feature, since not every feature is on every platform
C. Be skipped, since fallbacks cannot run on cloud platforms
D. Use the first-party model names unchanged, since they match everywhere

**Q2.** Which statement about where Claude is sold is correct?
A. Claude is only sold through Anthropic's first-party API
B. Bedrock, Google Cloud and Microsoft Foundry offer different models from the first-party API
C. Claude is sold first-party and also through Amazon Bedrock, Google Cloud and Microsoft Foundry
D. Cloud platforms and the first-party API always have identical feature sets

**Q3.** A team moves working code from the first-party API to Amazon Bedrock. What change is most likely needed?
A. Nothing, since the same models work with the same settings
B. Only the prompt text, since the API is the same
C. Replace the Messages API with Claude Managed Agents
D. Update auth and model names, and check that any beta feature in use exists there
