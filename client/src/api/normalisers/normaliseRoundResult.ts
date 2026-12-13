import { WIN, LOSS, DRAW } from 'constants/results';

import type { RoundResult } from 'types/standing';
import type { PokedataRoundResult } from 'types/pokedata';

/**
 * v3 sends match points, v2 sends letters. The app uses letters, so numbers
 * are converted and letters pass straight through. This lets the same code
 * handle live v3 data and the v2 historical snapshot.
 */
const matchPointsToResult: Record<number, RoundResult> = {
  3: WIN,
  1: DRAW,
  0: LOSS,
};

const validResults: string[] = [WIN, LOSS, DRAW];

export const normaliseRoundResult = (
  result: PokedataRoundResult | undefined,
): RoundResult | null => {
  if (typeof result === 'number') {
    return matchPointsToResult[result] ?? null;
  }

  if (typeof result === 'string' && validResults.includes(result)) {
    return result as RoundResult;
  }

  return null;
};
