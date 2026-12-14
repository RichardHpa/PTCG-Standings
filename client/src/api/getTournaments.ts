import { axios } from 'helpers/axios';

import { tournamentsMap } from 'constants/tournaments';
import { POKEDATA_TOURNAMENTS_URL } from 'constants/pokedata';
import { getHistoryIndex } from 'api/history';

import type {
  RawTournament,
  RawTournamentsApiResponse,
  TournamentsApiResponse,
} from 'types/tournament';

const getLiveTournaments = async (): Promise<RawTournament[]> => {
  const response = await axios.get<RawTournamentsApiResponse>(
    POKEDATA_TOURNAMENTS_URL,
  );
  return response.data.tcg.data;
};

const getHistoryTournaments = async (): Promise<RawTournament[]> => {
  const index = await getHistoryIndex();
  return index.tcg.data;
};

/**
 * Live tournaments come from pokedata v3 and older ones from the static v2
 * snapshot. If one source fails the other is still shown; it only errors when
 * both fail.
 */
export const getTournaments = async (): Promise<TournamentsApiResponse> => {
  const [live, history] = await Promise.allSettled([
    getLiveTournaments(),
    getHistoryTournaments(),
  ]);

  if (live.status === 'rejected' && history.status === 'rejected') {
    console.error(live.reason, history.reason);
    throw new Error('Failed to fetch tournaments');
  }

  if (live.status === 'rejected') console.error(live.reason);
  if (history.status === 'rejected') console.error(history.reason);

  const tournaments = [
    ...(live.status === 'fulfilled' ? live.value : []),
    ...(history.status === 'fulfilled' ? history.value : []),
  ];

  const mappedTournaments = tournaments.map(tournament => ({
    ...tournament,
    ...(tournamentsMap[tournament.id] || {}),
  }));

  // Newest first; same-day events by highest id first
  mappedTournaments.sort(
    (a, b) =>
      new Date(b.date.start).getTime() - new Date(a.date.start).getTime() ||
      b.id.localeCompare(a.id),
  );

  return {
    tcg: {
      type: 'tcg',
      data: mappedTournaments,
    },
  };
};
