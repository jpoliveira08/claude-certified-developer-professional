// USD per 1 million tokens.
// TODO (you): open https://platform.claude.com/docs/en/about-claude/pricing and fill these in.
// Leaving them as 0 on purpose: prices change, so copy them from the source yourself.
// cacheWrite = price of tokens written to the prompt cache, cacheRead = price of tokens read from it.
export const PRICES: Record<string, { in: number; out: number; cacheWrite: number; cacheRead: number }> = {
  'claude-haiku-5-5': { in: 0, out: 0, cacheWrite: 0, cacheRead: 0 },
  'claude-sonnet-5-5': { in: 0, out: 0, cacheWrite: 0, cacheRead: 0 },
  'claude-opus-5-5': { in: 0, out: 0, cacheWrite: 0, cacheRead: 0 },
};

export type Tokens = {
  input: number; // regular (uncached) input tokens
  output: number;
  cacheWrite: number;
  cacheRead: number;
};

export function costUsd(model: string, t: Tokens): number {
  const p = PRICES[model];
  if (!p) throw new Error(`No price for model ${model}`);
  return (t.input * p.in + t.output * p.out + t.cacheWrite * p.cacheWrite + t.cacheRead * p.cacheRead) / 1_000_000;
}
