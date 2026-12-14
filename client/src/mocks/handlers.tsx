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
import {
  getMockV3Tournament,
  mockV3Tournaments,
} from 'mocks/fixtures/pokedataV3/mockTournaments';

import { expansionsUrl } from 'api/getExpansions';
import {
  HISTORY_INDEX_URL,
  HISTORY_URL,
  POKEDATA_TOURNAMENTS_URL,
  POKEDATA_TOURNAMENT_URL,
} from 'constants/pokedata';
import { expansions } from 'mocks/fixtures/expansions';

/**
 * Mock mode follows the same two paths as production:
 * - New events come from the pokedata v3 API, in the v3 shape.
 * - Older events come from the static v2 history snapshot, in the v2 shape.
 */

// The v2 fixtures, as the history snapshot would serve them
const getHistoryTournament = (tournamentId: string) => {
  // This is a special case for the tournament with duplicate player names so we have a full json object to test against
  if (tournamentId === '0000121') return duplicatePlayerNamesTournament;

  // This is a special case for the tournament with a combined juniors and seniors divisions so we have a full json object to test against
  if (tournamentId === '0000082') return juniorsSeniorsTournament;

  // This is a special case for the 2024 World Championships so we have a full json object to test against
  if (tournamentId === '0000128') return worlds2024;

  const foundTournament = tournaments.tcg.data.find(
    tournament => tournament.id === tournamentId,
  );
  if (!foundTournament) return null;

  return {
    type: 'tcg',
    tournament: foundTournament,
    tournament_data: [
      { division: 'masters', data: mastersStandings },
      { division: 'seniors', data: seniorsStandings },
      { division: 'juniors', data: juniorsStandings },
    ],
  };
};

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const tournamentUrlPattern = new RegExp(
  `^${escapeRegExp(POKEDATA_TOURNAMENT_URL)}/(\\w+)$`,
);

export const handlers = [
  http.get(POKEDATA_TOURNAMENTS_URL, () => {
    return HttpResponse.json({
      tcg: { type: 'tcg', data: mockV3Tournaments },
    });
  }),

  // A RegExp because the url has "+" in it ("masters+juniors+seniors"), which
  // MSW's path patterns treat as a modifier and fail to parse
  http.get(tournamentUrlPattern, ({ request }) => {
    const tournamentId = tournamentUrlPattern.exec(request.url)![1];
    return HttpResponse.json(getMockV3Tournament(tournamentId));
  }),

  http.get(HISTORY_INDEX_URL, () => {
    return HttpResponse.json({
      source: 'mock',
      tcg: { type: 'tcg', data: tournaments.tcg.data },
    });
  }),

  // Served as plain JSON; the history loader handles files that aren't
  // gzipped, as when a server has already unzipped them
  http.get(`${HISTORY_URL}/:file`, ({ params }) => {
    const tournamentId = String(params.file).replace('.json.gz', '');
    const tournament = getHistoryTournament(tournamentId);

    if (!tournament) {
      return new HttpResponse(null, { status: 404 });
    }
    return HttpResponse.json(tournament);
  }),

  http.get(expansionsUrl, () => {
    return HttpResponse.json(expansions);
  }),
];
