import {
  mastersStandings,
  seniorsStandings,
  juniorsStandings,
} from 'mocks/fixtures/standings';

import type { Division } from 'types/divisions';
import type { RawTournament } from 'types/tournament';
import type { DeckList, RoundResult, Standing } from 'types/standing';
import type {
  PokedataRound,
  PokedataStanding,
  PokedataTournamentResponse,
} from 'types/pokedata';

/**
 * Mock pokedata v3 tournaments for `npm run dev:mock`.
 *
 * They reuse the Melbourne 2024 fixture standings, converted to the v3 shape
 * (see docs/POKEDATA_V3_MIGRATION_PLAN.md), so mock mode goes through the same
 * normalisers and card lookup as production. The ids are in a range pokedata
 * doesn't use, so they never pick up overrides from `tournamentsMap`.
 */

const V3_RESULTS: Record<RoundResult, number> = { W: 3, T: 1, L: 0 };

const COUNTRY_SUFFIX = /\s\[\w+\]$/;

const toV3Decklist = (decklist: Standing['decklist']): string[] => {
  if (!decklist || typeof decklist === 'string') return [];
  const { pokemon, trainer, energy } = decklist as DeckList;
  return [...pokemon, ...trainer, ...energy].map(
    card => `${card.count} ${card.set} ${card.number}`,
  );
};

export const toV3Standing = (standing: Standing): PokedataStanding => ({
  name: standing.name,
  placing: standing.placing,
  record: standing.record,
  resistances: standing.resistances,
  decklist: toV3Decklist(standing.decklist),
  drop: standing.drop === -1 ? null : standing.drop,
  rounds: Object.fromEntries(
    Object.entries(standing.rounds ?? {}).map(([key, round]) => [
      key,
      {
        // v3 opponent names have no country
        name: round.name.replace(COUNTRY_SUFFIX, ''),
        result: round.result ? V3_RESULTS[round.result] : null,
        table: round.table || null,
      } satisfies PokedataRound,
    ]),
  ),
});

const standingsByDivision: Record<string, Standing[]> = {
  masters: mastersStandings,
  seniors: seniorsStandings,
  juniors: juniorsStandings,
};

const baseTournament = {
  decklists: mastersStandings.length,
  lastUpdated: '2026-12-14 10:00:00',
  rk9link: '',
};

export const mockV3Tournaments: RawTournament[] = [
  {
    ...baseTournament,
    id: '1999001',
    name: 'Mock v3 Regional Championships (running)',
    date: { start: '2026-12-12', end: '2026-12-14' },
    tournamentStatus: 'running',
    players: {
      juniors: juniorsStandings.length,
      seniors: seniorsStandings.length,
      masters: mastersStandings.length,
    },
    winners: { juniors: null, seniors: null, masters: null },
    roundNumbers: { juniors: 6, seniors: 7, masters: 12 },
  },
  {
    ...baseTournament,
    id: '1999002',
    name: 'Mock v3 Regional Championships (finished)',
    date: { start: '2026-11-20', end: '2026-11-22' },
    tournamentStatus: 'finished',
    players: {
      juniors: juniorsStandings.length,
      seniors: seniorsStandings.length,
      masters: mastersStandings.length,
    },
    winners: {
      juniors: juniorsStandings[0].name,
      seniors: seniorsStandings[0].name,
      masters: mastersStandings[0].name,
    },
    roundNumbers: { juniors: 9, seniors: 9, masters: 17 },
  },
  {
    // Like 1000083: a juniors and seniors event with no masters division
    ...baseTournament,
    id: '1999003',
    name: 'Mock v3 Special Championships - Junior & Senior',
    date: { start: '2026-11-07', end: '2026-11-08' },
    tournamentStatus: 'finished',
    decklists: juniorsStandings.length + seniorsStandings.length,
    players: {
      juniors: juniorsStandings.length,
      seniors: seniorsStandings.length,
    },
    winners: {
      juniors: juniorsStandings[0].name,
      seniors: seniorsStandings[0].name,
    },
    roundNumbers: { juniors: 9, seniors: 9 },
  },
  {
    ...baseTournament,
    id: '1999004',
    name: 'Mock v3 Regional Championships (not started)',
    date: { start: '2027-01-09', end: '2027-01-11' },
    tournamentStatus: 'not-started',
    decklists: 0,
    players: {},
    winners: {},
    roundNumbers: {},
  },
];

/**
 * The v3 response for a mock tournament, or `[]` like v3 returns for an id it
 * doesn't know.
 */
export const getMockV3Tournament = (
  tournamentId: string,
): PokedataTournamentResponse | [] => {
  const tournament = mockV3Tournaments.find(({ id }) => id === tournamentId);
  if (!tournament) return [];

  // v3 lists juniors first
  const divisions = (['juniors', 'seniors', 'masters'] as Division[]).filter(
    division => tournament.players[division] !== undefined,
  );

  return {
    type: 'tcg',
    tournament,
    tournament_data: divisions.map(division => ({
      division,
      data: standingsByDivision[division].map(toV3Standing),
    })),
  };
};
