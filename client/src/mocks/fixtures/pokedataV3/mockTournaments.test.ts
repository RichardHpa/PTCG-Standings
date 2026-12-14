import { describe, expect, test } from 'vitest';

import { normaliseTournamentResponse } from 'api/normalisers';
import { mastersStandings } from 'mocks/fixtures/standings';

import { getMockV3Tournament, mockV3Tournaments } from './mockTournaments';

import type { PokedataTournamentResponse } from 'types/pokedata';

const getNormalised = (id: string) =>
  normaliseTournamentResponse(
    getMockV3Tournament(id) as PokedataTournamentResponse,
  );

describe('mock v3 tournaments', () => {
  test('lists a running, finished, juniors & seniors and not-started event', () => {
    expect(mockV3Tournaments.map(t => t.tournamentStatus)).toEqual([
      'running',
      'finished',
      'finished',
      'not-started',
    ]);
  });

  test('returns [] for an unknown id, like v3', () => {
    expect(getMockV3Tournament('1000073')).toEqual([]);
  });

  test('uses the v3 shape', () => {
    const response = getMockV3Tournament(
      '1999002',
    ) as PokedataTournamentResponse;
    const [juniors, , masters] = response.tournament_data;
    const winner = masters.data[0];

    expect(juniors.division).toBe('juniors');
    expect(winner.drop).toBeNull();
    expect(winner.decklist).toContain('4 LOR 79');
    expect(Object.values(winner.rounds!)[0]).toEqual({
      name: expect.not.stringMatching(/\[\w+\]$/),
      result: expect.any(Number),
      table: expect.any(Number),
    });
  });

  test('normalises back to the v2 fixture it was built from', () => {
    const masters = getNormalised('1999002').tournament_data.find(
      division => division.division === 'masters',
    )!;

    masters.data.forEach((standing, index) => {
      const original = mastersStandings[index];
      expect(standing.name).toBe(original.name);
      expect(standing.drop).toBe(original.drop);
      expect(standing.decklistCodes?.length ?? 0).toBe(
        typeof original.decklist === 'string'
          ? 0
          : [
              ...original.decklist.pokemon,
              ...original.decklist.trainer,
              ...original.decklist.energy,
            ].length,
      );
      Object.entries(original.rounds ?? {}).forEach(([key, round]) => {
        expect(standing.rounds[key]).toEqual({
          ...round,
          table: round.table || null,
        });
      });
    });
  });

  test('has no masters division for the juniors & seniors event', () => {
    const divisions = getNormalised('1999003').tournament_data.map(
      division => division.division,
    );
    expect(divisions).toEqual(['seniors', 'juniors']);
  });
});
