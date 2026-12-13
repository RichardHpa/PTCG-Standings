import { axios } from 'helpers/axios';

import { tournamentsMap } from 'constants/tournaments';
import { POKEDATA_TOURNAMENTS_URL } from 'constants/pokedata';

import type { TournamentsApiResponse } from 'types/tournament';

export const getTournaments = async (): Promise<TournamentsApiResponse> => {
  try {
    const response = await axios.get<TournamentsApiResponse>(
      POKEDATA_TOURNAMENTS_URL,
    );

    const tournaments = response.data.tcg.data;
    const reversedTournaments = tournaments.reverse();

    const mappedTournaments = reversedTournaments.map(tournament => {
      const localData = tournamentsMap[tournament.id] || {};
      return {
        ...tournament,
        ...localData,
      };
    });

    mappedTournaments.sort((a, b) => {
      return (
        new Date(b.date.start).getTime() - new Date(a.date.start).getTime()
      );
    });

    return {
      ...response.data,
      tcg: {
        ...response.data.tcg,
        data: mappedTournaments,
      },
    };
  } catch (error) {
    console.error(error);
    throw new Error('Failed to fetch tournaments');
  }
};
