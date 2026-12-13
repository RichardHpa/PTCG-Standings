import { describe, expect, test } from 'vitest';

import { normaliseRoundResult } from './normaliseRoundResult';
import { normaliseDivision } from './normaliseDivision';
import { normaliseTournamentResponse } from './normaliseTournamentResponse';

import v3Tournament from 'mocks/fixtures/pokedataV3/tournament1000073.json';
import { mastersStandings } from 'mocks/fixtures/standings';

import type {
  PokedataStanding,
  PokedataTournamentResponse,
} from 'types/pokedata';

const v3Response = v3Tournament as unknown as PokedataTournamentResponse;

const findPlayer = (
  response: ReturnType<typeof normaliseTournamentResponse>,
  name: string,
) =>
  response.tournament_data
    .flatMap(division => division.data)
    .find(player => player.name === name)!;

const makePlayer = (
  name: string,
  rounds: PokedataStanding['rounds'],
): PokedataStanding => ({
  name,
  placing: 1,
  record: { wins: 0, losses: 0, ties: 0 },
  resistances: { self: 0, opp: 0, oppopp: 0 },
  decklist: null,
  drop: null,
  rounds,
});

describe('normaliseRoundResult', () => {
  test('converts v3 match points to letters', () => {
    expect(normaliseRoundResult(3)).toBe('W');
    expect(normaliseRoundResult(1)).toBe('T');
    expect(normaliseRoundResult(0)).toBe('L');
  });

  test('passes v2 letters through', () => {
    expect(normaliseRoundResult('W')).toBe('W');
    expect(normaliseRoundResult('T')).toBe('T');
    expect(normaliseRoundResult('L')).toBe('L');
  });

  test('returns null for missing or unknown values', () => {
    expect(normaliseRoundResult(null)).toBeNull();
    expect(normaliseRoundResult(undefined)).toBeNull();
    expect(normaliseRoundResult(2)).toBeNull();
    expect(normaliseRoundResult('X')).toBeNull();
  });
});

describe('normaliseTournamentResponse (v3 payload)', () => {
  const result = normaliseTournamentResponse(v3Response);

  test('keeps the tournament details', () => {
    expect(result.tournament.id).toBe('1000073');
    expect(result.type).toBe('tcg');
  });

  test('orders divisions masters, seniors, juniors', () => {
    expect(result.tournament_data.map(d => d.division)).toEqual([
      'masters',
      'juniors',
    ]);
  });

  test('converts round results to letters', () => {
    const riley = findPlayer(result, 'Riley McKay [CA]');
    expect(riley.rounds['1'].result).toBe('W');
    expect(riley.rounds['7'].result).toBe('T');

    const zach = findPlayer(result, 'Zach Lesage [CA]');
    expect(zach.rounds['1'].result).toBe('L');
  });

  test('restores the country suffix on opponents in the standings', () => {
    const riley = findPlayer(result, 'Riley McKay [CA]');
    expect(riley.rounds['1'].name).toBe('Zach Lesage [CA]');
    expect(riley.rounds['2'].name).toBe('Mike Hines [US]');
  });

  test('leaves opponents who are not in the standings unchanged', () => {
    const riley = findPlayer(result, 'Riley McKay [CA]');
    expect(riley.rounds['3'].name).toBe('Aiden Sommerfeld');
  });

  test('keeps BYEs with a null table', () => {
    const riley = findPlayer(result, 'Riley McKay [CA]');
    expect(riley.rounds['15']).toEqual({
      name: 'BYE',
      result: 'W',
      table: null,
    });
  });

  test('converts a null drop to -1 and keeps real drops', () => {
    expect(findPlayer(result, 'Riley McKay [CA]').drop).toBe(-1);
    expect(findPlayer(result, 'Mike Hines [US]').drop).toBe(5);
  });

  test('moves v3 decklists to decklistCodes and blanks decklist', () => {
    const riley = findPlayer(result, 'Riley McKay [CA]');
    expect(riley.decklist).toBe('');
    expect(riley.decklistCodes).toHaveLength(24);
    expect(riley.decklistCodes?.[0]).toMatch(/^\d+ \w+ \w+$/);
  });

  test('treats an empty v3 decklist as no decklist', () => {
    const cali = findPlayer(result, 'Cali White [CA]');
    expect(cali.decklist).toBe('');
    expect(cali.decklistCodes).toBeUndefined();
  });
});

describe('normaliseDivision (v2 snapshot payload)', () => {
  const result = normaliseDivision({
    division: 'masters',
    data: mastersStandings as unknown as PokedataStanding[],
  });

  test('keeps v2 structured decklists', () => {
    expect(result.data[0].decklist).toEqual(mastersStandings[0].decklist);
    expect(result.data[0].decklistCodes).toBeUndefined();
  });

  test('keeps v2 letter results and full opponent names', () => {
    expect(result.data[0].rounds).toEqual(mastersStandings[0].rounds);
  });

  test('keeps v2 drop values', () => {
    expect(result.data[0].drop).toBe(mastersStandings[0].drop);
  });
});

describe('normaliseDivision opponent matching', () => {
  test('picks the right player when two share a name', () => {
    const result = normaliseDivision({
      division: 'masters',
      data: [
        makePlayer('Alex Smith [US]', {
          '1': { name: 'Sam Lee', result: 3, table: 1 },
        }),
        makePlayer('Alex Smith [AU]', {
          '1': { name: 'Jo Park', result: 0, table: 2 },
        }),
        makePlayer('Sam Lee [NZ]', {
          '1': { name: 'Alex Smith', result: 0, table: 1 },
        }),
        makePlayer('Jo Park [JP]', {
          '1': { name: 'Alex Smith', result: 3, table: 2 },
        }),
      ],
    });

    const [, , sam, jo] = result.data;
    expect(sam.rounds['1'].name).toBe('Alex Smith [US]');
    expect(jo.rounds['1'].name).toBe('Alex Smith [AU]');
  });

  test('leaves the name unchanged when it cannot tell players apart', () => {
    const result = normaliseDivision({
      division: 'masters',
      data: [
        makePlayer('Alex Smith [US]', {}),
        makePlayer('Alex Smith [AU]', {}),
        makePlayer('Sam Lee [NZ]', {
          '1': { name: 'Alex Smith', result: 0, table: 1 },
        }),
      ],
    });

    expect(result.data[2].rounds['1'].name).toBe('Alex Smith');
  });

  test('leaves rounds undefined when a player has none', () => {
    const player = makePlayer('Sam Lee [NZ]', undefined);
    const result = normaliseDivision({ division: 'juniors', data: [player] });
    expect(result.data[0].rounds).toBeUndefined();
  });
});
