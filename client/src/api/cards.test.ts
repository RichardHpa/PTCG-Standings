import { beforeEach, describe, expect, test, vi } from 'vitest';

import type * as CardsModule from './cards';
import type { CardSet } from './cards';
import type { TournamentApiResponse } from 'types/tournament';
import type { Standing } from 'types/standing';

const get = vi.fn();
vi.mock('helpers/axios', () => ({ axios: { get } }));

const TCGDEX = 'https://api.tcgdex.net/v2/en';

const cri: CardSet = {
  '82': ['Special Red Card', 'T', 'https://assets.tcgdex.net/en/me/me04/082'],
  '61': ['Kangaskhan ex', 'P', 'https://assets.tcgdex.net/en/me/me04/061'],
};
const cre: CardSet = {
  '232': ['Psychic Energy', 'E', 'https://assets.tcgdex.net/en/swsh/swsh6/232'],
};

/** Routes axios.get calls to the static files and TCGdex. */
const mockApi = ({
  codes = ['CRI', 'CRE'],
  files = { CRI: cri, CRE: cre } as Record<string, CardSet>,
  tcgdexSets = {} as Record<string, string[]>,
  tcgdexCards = {} as Record<string, Record<string, object[]>>,
} = {}) => {
  get.mockImplementation(
    async (url: string, config?: { params?: Record<string, string> }) => {
      if (url === '/cards/index.json') return { data: { codes } };
      if (url.startsWith('/cards/')) {
        const code = decodeURIComponent(url.slice(7, -5));
        if (!files[code]) throw new Error('404');
        return { data: files[code] };
      }
      if (url === `${TCGDEX}/sets`) {
        const code = config!.params!['abbreviation.official'].slice(3);
        return {
          data: (tcgdexSets[code] ?? []).map(id => ({
            id,
            cardCount: { total: 100 },
          })),
        };
      }
      if (url === `${TCGDEX}/cards`) {
        const setId = config!.params!['set.id'].slice(3);
        const category = config!.params!.category.slice(3);
        return { data: tcgdexCards[setId]?.[category] ?? [] };
      }
      throw new Error(`Unexpected request ${url}`);
    },
  );
};

const standing = (overrides: Partial<Standing>): Standing => ({
  name: 'Player',
  placing: 1,
  record: { wins: 0, losses: 0, ties: 0 },
  resistances: { self: 0, opp: 0, oppopp: 0 },
  decklist: '',
  drop: -1,
  rounds: {},
  ...overrides,
});

const tournament = (data: Standing[]): TournamentApiResponse => ({
  type: 'tcg',
  tournament: {} as TournamentApiResponse['tournament'],
  tournament_data: [{ division: 'masters', data }],
});

let cards: typeof CardsModule;

beforeEach(async () => {
  get.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  // cards.ts caches sets per page load, so start each test fresh
  vi.resetModules();
  cards = await import('./cards');
});

describe('normaliseCardNumber', () => {
  test('drops leading zeros from numbers', () => {
    expect(cards.normaliseCardNumber('082')).toBe('82');
    expect(cards.normaliseCardNumber('82')).toBe('82');
  });

  test('drops leading zeros after a prefix', () => {
    expect(cards.normaliseCardNumber('gg05')).toBe('GG5');
    expect(cards.normaliseCardNumber('SWSH001')).toBe('SWSH1');
    expect(cards.normaliseCardNumber('SWSH250')).toBe('SWSH250');
  });

  test('accepts numbers and other strings', () => {
    expect(cards.normaliseCardNumber(7)).toBe('7');
    expect(cards.normaliseCardNumber('Psychic')).toBe('PSYCHIC');
  });
});

describe('buildDecklist', () => {
  test('sorts cards into categories with names and images', () => {
    const decklist = cards.buildDecklist(
      ['4 CRI 82', '2 CRI 061', '8 CRE 232'],
      { CRI: cri, CRE: cre },
    );

    expect(decklist).toEqual({
      pokemon: [
        {
          count: 2,
          name: 'Kangaskhan ex',
          set: 'CRI',
          number: '061',
          image: 'https://assets.tcgdex.net/en/me/me04/061',
        },
      ],
      trainer: [
        {
          count: 4,
          name: 'Special Red Card',
          set: 'CRI',
          number: '82',
          image: 'https://assets.tcgdex.net/en/me/me04/082',
        },
      ],
      energy: [
        {
          count: 8,
          name: 'Psychic Energy',
          set: 'CRE',
          number: '232',
          image: 'https://assets.tcgdex.net/en/swsh/swsh6/232',
        },
      ],
    });
  });

  test('puts cards it cannot find in unknown', () => {
    const decklist = cards.buildDecklist(['1 SV8a 57', '1 CRI 999'], {
      CRI: cri,
    });

    expect(decklist.unknown).toEqual([
      { count: 1, name: 'SV8a 57', set: 'SV8a', number: '57' },
      { count: 1, name: 'CRI 999', set: 'CRI', number: '999' },
    ]);
  });
});

describe('getCardSet', () => {
  test('reads sets in the index from the static files', async () => {
    mockApi();

    await expect(cards.getCardSet('CRI')).resolves.toEqual(cri);
    expect(get).toHaveBeenCalledWith('/cards/CRI.json');
  });

  test('looks up sets missing from the index on TCGdex', async () => {
    mockApi({
      tcgdexSets: { NEW: ['me07'] },
      tcgdexCards: {
        me07: {
          Pokemon: [{ localId: '001', name: 'Bulbasaur', image: 'img/001' }],
          Trainer: [{ localId: '090', name: 'New Supporter' }],
        },
      },
    });

    await expect(cards.getCardSet('NEW')).resolves.toEqual({
      '1': ['Bulbasaur', 'P', 'img/001'],
      '90': ['New Supporter', 'T', null],
    });
  });

  test('returns an empty set for codes TCGdex does not know', async () => {
    mockApi();

    await expect(cards.getCardSet('SV8a')).resolves.toEqual({});
  });

  test('loads each set once', async () => {
    mockApi();

    await Promise.all([cards.getCardSet('CRI'), cards.getCardSet('CRI')]);

    expect(
      get.mock.calls.filter(([url]) => url === '/cards/CRI.json'),
    ).toHaveLength(1);
  });

  test('returns an empty set on failure and retries next time', async () => {
    mockApi({ files: {} });

    await expect(cards.getCardSet('CRI')).resolves.toEqual({});

    mockApi();
    await expect(cards.getCardSet('CRI')).resolves.toEqual(cri);
  });

  test('falls back to TCGdex when the index cannot load', async () => {
    mockApi({
      tcgdexSets: { CRI: ['me04'] },
      tcgdexCards: {
        me04: { Trainer: [{ localId: '082', name: 'Special Red Card' }] },
      },
    });
    const route = get.getMockImplementation()!;
    get.mockImplementation(async (url: string, config?: object) => {
      if (url === '/cards/index.json') throw new Error('offline');
      return route(url, config);
    });

    await expect(cards.getCardSet('CRI')).resolves.toEqual({
      '82': ['Special Red Card', 'T', null],
    });
  });
});

describe('resolveDecklists', () => {
  test('builds decklists from decklistCodes', async () => {
    mockApi();
    const data = tournament([
      standing({ name: 'A', decklistCodes: ['4 CRI 82', '8 CRE 232'] }),
    ]);

    const result = await cards.resolveDecklists(data);
    const decklist = result.tournament_data[0].data[0].decklist;

    expect(decklist).toMatchObject({
      trainer: [{ name: 'Special Red Card', count: 4 }],
      energy: [{ name: 'Psychic Energy', count: 8 }],
    });
  });

  test('loads each set the tournament uses once', async () => {
    mockApi();
    const data = tournament([
      standing({ name: 'A', decklistCodes: ['4 CRI 82'] }),
      standing({ name: 'B', decklistCodes: ['2 CRI 61', '8 CRE 232'] }),
    ]);

    await cards.resolveDecklists(data);

    const fileRequests = get.mock.calls
      .map(([url]) => url)
      .filter(url => url !== '/cards/index.json');
    expect(fileRequests.sort()).toEqual(['/cards/CRE.json', '/cards/CRI.json']);
  });

  test('adds TCGdex images to v2 decklists from the static files', async () => {
    mockApi();
    const v2Decklist = {
      pokemon: [{ count: 1, name: 'Mew ex', set: 'SV6', number: '1' }],
      trainer: [
        { count: 4, name: 'Special Red Card', set: 'CRI', number: '082' },
      ],
      energy: [
        {
          count: 8,
          name: 'Psychic Energy - Basic',
          set: 'CRE',
          number: '232',
          image: 'existing',
        },
      ],
    };
    const data = tournament([standing({ name: 'v2', decklist: v2Decklist })]);

    const result = await cards.resolveDecklists(data);

    expect(result.tournament_data[0].data[0].decklist).toEqual({
      // not in the static files, so no image and no TCGdex lookup
      pokemon: v2Decklist.pokemon,
      // names are kept as they are
      trainer: [{ ...v2Decklist.trainer[0], image: cri['82'][2] }],
      energy: v2Decklist.energy,
    });
    expect(get).not.toHaveBeenCalledWith(`${TCGDEX}/sets`, expect.anything());
  });

  test('leaves standings without decklists alone', async () => {
    const v2Decklist = { pokemon: [], trainer: [], energy: [] };
    const data = tournament([
      standing({ name: 'v2', decklist: v2Decklist }),
      standing({ name: 'none' }),
    ]);

    const result = await cards.resolveDecklists(data);

    expect(result).toBe(data);
    expect(get).not.toHaveBeenCalled();
  });
});
