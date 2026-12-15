import { orderedDivisions } from 'constants/divisions';

import { normaliseDivision } from './normaliseDivision';

import type { PokedataTournamentResponse } from 'types/pokedata';
import type { TournamentApiResponse } from 'types/tournament';

const divisionOrder = (division: string) => {
  const index = orderedDivisions.indexOf(division);
  return index === -1 ? orderedDivisions.length : index;
};

/**
 * Converts a pokedata tournament response (v3, or the v2 snapshot) into the
 * shape the app uses. Divisions are put in the app's display order because
 * v3 returns juniors first.
 */
export const normaliseTournamentResponse = (
  response: PokedataTournamentResponse,
): TournamentApiResponse => {
  const divisions = [...(response.tournament_data ?? [])].sort(
    (a, b) => divisionOrder(a.division) - divisionOrder(b.division),
  );

  return {
    type: response.type,
    tournament: response.tournament,
    tournament_data: divisions.map(normaliseDivision),
  };
};
