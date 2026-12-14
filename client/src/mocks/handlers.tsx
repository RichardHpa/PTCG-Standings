import { http, HttpResponse } from 'msw';

import { tournaments } from './fixtures/tournaments';
import {
  mastersStandings,
  seniorsStandings,
  juniorsStandings,
} from './fixtures/standings';
import duplicatePlayerNamesTournament from 'mocks/fixtures/specialTournaments/duplicatePlayerNames.json';
import juniorsSeniorsTournament from 'mocks/fixtures/specialTournaments/combinedJuniorsSeniors.json';
import worlds2024 from 'mocks/fixtures/specialTournaments/worlds2024.json';

import { expansionsUrl } from 'api/getExpansions';
import {
  HISTORY_INDEX_URL,
  POKEDATA_TOURNAMENTS_URL,
  POKEDATA_TOURNAMENT_URL,
} from 'constants/pokedata';
import { expansions } from 'mocks/fixtures/expansions';

export const handlers = [
  http.get(POKEDATA_TOURNAMENTS_URL, () => {
    // need to sort the tournaments by tournament.date.start
    const sortedTournaments = tournaments.tcg.data.sort((a, b) => {
      return (
        new Date(a.date.start).getTime() - new Date(b.date.start).getTime()
      );
    });

    const res = {
      dataLastUpdated: tournaments.dataLastUpdated,
      tcg: {
        type: 'tcg',
        data: sortedTournaments,
      },
    };

    return HttpResponse.json(res);
  }),

  http.get(`${POKEDATA_TOURNAMENT_URL}/:tournamentId`, req => {
    const { tournamentId } = req.params;

    // This is a special case for the tournament with duplicate player names so we have a full json object to test against
    if (tournamentId === '0000121') {
      return HttpResponse.json(duplicatePlayerNamesTournament);
    }

    // This is a special case for the tournament with a combined juniors and seniors divisions so we have a full json object to test against
    if (tournamentId === '0000082') {
      return HttpResponse.json(juniorsSeniorsTournament);
    }

    // This is a special case for the 2024 World Championships so we have a full json object to test against
    if (tournamentId === '0000128') {
      return HttpResponse.json(worlds2024);
    }

    const foundTournament = tournaments.tcg.data.find(
      tournament => tournament.id === tournamentId,
    );
    if (!foundTournament) {
      return HttpResponse.json({
        status: 404,
        statusText: `Tournament ${tournamentId} not found`,
      });
    }

    const tournamentObject = {
      type: 'tcg',
      tournament: {
        ...foundTournament,
        // This wont match the actual tournamentId of the rest of the tournament object
        id: tournamentId,
      },
      tournament_data: [
        {
          division: 'masters',
          data: mastersStandings,
        },
        {
          division: 'seniors',
          data: seniorsStandings,
        },
        {
          division: 'juniors',
          data: juniorsStandings,
        },
      ],
    };

    return HttpResponse.json(tournamentObject);
  }),

  // The fixtures use v2 ids that are also in the real history snapshot. An
  // empty index keeps mock mode on the fixtures above.
  http.get(HISTORY_INDEX_URL, () => {
    return HttpResponse.json({ tcg: { type: 'tcg', data: [] } });
  }),

  http.get(expansionsUrl, () => {
    return HttpResponse.json(expansions);
  }),
];
