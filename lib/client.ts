import Anthropic from '@anthropic-ai/sdk';

// Reads ANTHROPIC_API_KEY from the environment (we pass it with `node --env-file=.env`).
export const client = new Anthropic();

// Labs use the cheap model by default so they cost cents, not dollars.
export const MODELS = {
  cheap: 'claude-haiku-5-5',
  mid: 'claude-sonnet-5-5',
  best: 'claude-opus-5-5',
} as const;
