import { axios } from 'helpers/axios';

import { tournamentsMap } from 'constants/tournaments';
import { POKEDATA_TOURNAMENT_URL } from 'constants/pokedata';
import { normaliseTournamentResponse } from 'api/normalisers';
import { getHistoryTournament, isHistoryTournament } from 'api/history';
import { resolveDecklists } from 'api/cards';

import type { TournamentApiResponse } from 'types/tournament';
import type { PokedataTournamentResponse } from 'types/pokedata';

const getLiveTournament = async (
  tournamentId: string,
): Promise<PokedataTournamentResponse> => {
  const response = await axios.get<PokedataTournamentResponse | []>(
    `${POKEDATA_TOURNAMENT_URL}/${tournamentId}`,
  );

  // v3 returns an empty array for an unknown tournament id
  if (Array.isArray(response.data) || !response.data?.tournament) {
    throw new Error(`Tournament ${tournamentId} not found`);
  }

  return response.data;
};

const isHistory = async (tournamentId: string) => {
  try {
    return await isHistoryTournament(tournamentId);
  } catch (error) {
    // If the snapshot index can't load, still try the live API
    console.error(error);
    return false;
  }
};

export const getTournament = async (
  tournamentId: string,
): Promise<TournamentApiResponse> => {
  try {
    const raw = (await isHistory(tournamentId))
      ? await getHistoryTournament(tournamentId)
      : await getLiveTournament(tournamentId);

    const data = await resolveDecklists(normaliseTournamentResponse(raw));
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
