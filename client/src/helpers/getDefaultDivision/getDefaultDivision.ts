import { orderedDivisions } from 'constants/divisions';

import type { Division } from 'types/divisions';
import type { DivisionMap } from 'types/tournament';

/**
 * The division to show when the url doesn't name one: masters, or the first
 * division with players for events without masters (e.g. pokedata v3's
 * juniors & seniors events). Player counts can be numbers or strings.
 */
export const getDefaultDivision = (
  players: DivisionMap<string | number>,
): Division => {
  const withPlayers = (orderedDivisions as Division[]).filter(
    division => Number(players[division]) > 0,
  );
  return withPlayers[0] ?? 'masters';
};
