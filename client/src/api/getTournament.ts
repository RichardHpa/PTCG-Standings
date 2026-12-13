import { axios } from 'helpers/axios';

import { tournamentsMap } from 'constants/tournaments';
import { POKEDATA_TOURNAMENT_URL } from 'constants/pokedata';
import { normaliseTournamentResponse } from 'api/normalisers';

import type { TournamentApiResponse } from 'types/tournament';
import type { PokedataTournamentResponse } from 'types/pokedata';

export const getTournament = async (
  tournamentId: string,
): Promise<TournamentApiResponse> => {
  try {
    const response = await axios.get<PokedataTournamentResponse | []>(
      `${POKEDATA_TOURNAMENT_URL}/${tournamentId}`,
    );

    // v3 returns an empty array for an unknown tournament id
    if (Array.isArray(response.data) || !response.data?.tournament) {
      throw new Error(`Tournament ${tournamentId} not found`);
    }

    const data = normaliseTournamentResponse(response.data);
    const localData = tournamentsMap[tournamentId] || {};

    return {
      ...data,
      tournament: {
        ...data.tournament,
        ...localData,
      },
    };
  } catch (error) {
    console.error(error);
    throw new Error(`Failed to fetch tournament with id: ${tournamentId}`);
  }
};
