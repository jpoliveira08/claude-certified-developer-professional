/**
 * LAB 05·4: An eval suite that always passes.
 * Instructions, terms and worked example: 04-saturation.md
 * Run: node 05-evaluation/labs/04-saturation.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Item = {
  id: number;
  /** history[release] = did it pass in that release (6 releases). */
  history: boolean[];
};

const ALWAYS_PASSING_BELOW_ID = 34;
const FLIPPING_BELOW_ID = 38;

function simulateHistory(id: number): boolean[] {
  return Array.from({ length: 6 }, (_, release) => {
    if (id < ALWAYS_PASSING_BELOW_ID) {
      return true;
    }

    if (id < FLIPPING_BELOW_ID) {
      return (id + release) % 3 !== 0;
    }

    return false;
  });
}

/** Generated (don't edit): items 0-33 always pass, 34-37 flip around, 38-39 always fail. */
const items: Item[] = Array.from({ length: 40 }, (_, id) => {
  return {
    id,
    history: simulateHistory(id),
  };
});

function neverFailed(candidates: Item[]): Item[] {
  /**
   * TODO 1: keep items where every entry of history is true (Array.every).
   */
  return [];
}

function alwaysFailed(candidates: Item[]): Item[] {
  /**
   * TODO 2: keep items where every entry of history is false.
   */
  return [];
}

function informative(candidates: Item[]): Item[] {
  /**
   * TODO 3: keep items with some true AND some false (Array.some).
   */
  return [];
}

const saturatedItems = neverFailed(items);
console.log({
  total: items.length,
  neverFailed: saturatedItems.length,
  alwaysFailed: alwaysFailed(items).length,
  informative: informative(items).length,
  saturation: `${((100 * saturatedItems.length) / items.length).toFixed(0)}%`,
});

check('34 items never failed', saturatedItems.length === 34);
check('2 items always failed', alwaysFailed(items).length === 2);
check('4 items carry the signal', informative(items).length === 4);
finish();

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. Only 10% of the suite (4 of 40) can detect a change. What do you add? Where do NEW test cases come from?
 *
 * 2. The 2 always-failing items: bug in the suite or bug in the product? How do you find out?
 *
 * 3. "Contamination": if the failing examples get pasted into your prompt as few-shot examples,
 *    what happens to the suite?
 */
