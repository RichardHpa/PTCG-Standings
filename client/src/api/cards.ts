import { axios } from 'helpers/axios';

import { CARDS_INDEX_URL, CARDS_URL, TCGDEX_API_URL } from 'constants/cards';

import type { DeckList, PokemonCard, Standing } from 'types/standing';
import type { TournamentApiResponse } from 'types/tournament';

/** P = Pokémon, T = Trainer, E = Energy */
export type CardCategory = 'P' | 'T' | 'E';

/** [name, category, TCGdex image base url] */
export type CardEntry = [string, CardCategory, string | null];

/** Cards in one set code, keyed by card number. */
export type CardSet = Record<string, CardEntry>;

interface CardIndex {
  codes: string[];
}

interface TcgdexSetBrief {
  id: string;
  cardCount?: { total?: number };
}

interface TcgdexCardBrief {
  localId: string;
  name: string;
  image?: string;
}

const TCGDEX_CATEGORIES: Record<string, CardCategory> = {
  Pokemon: 'P',
  Trainer: 'T',
  Energy: 'E',
};

const DECKLIST_KEYS: Record<CardCategory, keyof DeckList> = {
  P: 'pokemon',
  T: 'trainer',
  E: 'energy',
};

/**
 * "082" → "82", "TG05" → "TG5", "SWSH001" → "SWSH1", so numbers match however
 * they're padded. Must match normaliseCardNumber in
 * scripts/build-card-index.js.
 */
export const normaliseCardNumber = (number: string | number) => {
  const text = String(number);
  const match = /^([A-Za-z]*)0*(\d+)$/.exec(text);
  return match ? `${match[1].toUpperCase()}${match[2]}` : text.toUpperCase();
};

let cardIndex: Promise<Set<string>> | null = null;

const getCardIndex = () => {
  if (!cardIndex) {
    cardIndex = axios
      .get<CardIndex>(CARDS_INDEX_URL)
      .then(response => new Set(response.data.codes))
      .catch(error => {
        cardIndex = null;
        throw error;
      });
  }
  return cardIndex;
};

const getStaticCardSet = async (code: string) => {
  const response = await axios.get<CardSet>(
    `${CARDS_URL}/${encodeURIComponent(code)}.json`,
  );
  return response.data;
};

/**
 * For a set that isn't in the static files yet, e.g. a new release. Codes
 * TCGdex doesn't know (Japanese prints like "SV8a") resolve to an empty set.
 */
const getTcgdexCardSet = async (code: string) => {
  const { data: sets } = await axios.get<TcgdexSetBrief[]>(
    `${TCGDEX_API_URL}/sets`,
    { params: { 'abbreviation.official': `eq:${code}` } },
  );

  // When a code covers more than one set the biggest one wins, as in the
  // build script
  const sorted = [...sets].sort(
    (a, b) => (b.cardCount?.total ?? 0) - (a.cardCount?.total ?? 0),
  );

  const cards: CardSet = {};
  for (const set of sorted) {
    for (const [category, letter] of Object.entries(TCGDEX_CATEGORIES)) {
      const { data } = await axios.get<TcgdexCardBrief[]>(
        `${TCGDEX_API_URL}/cards`,
        { params: { 'set.id': `eq:${set.id}`, category: `eq:${category}` } },
      );
      data.forEach(card => {
        cards[normaliseCardNumber(card.localId)] ??= [
          card.name,
          letter,
          card.image ?? null,
        ];
      });
    }
  }
  return cards;
};

const cardSets = new Map<string, Promise<CardSet>>();

/**
 * Loads one set code, from the static files if it's there and from TCGdex
 * otherwise. Never throws: a set that can't be loaded is empty, so its cards
 * show as unknown rather than breaking the tournament page.
 */
export const getCardSet = (code: string): Promise<CardSet> => {
  const cached = cardSets.get(code);
  if (cached) return cached;

  const request = (async () => {
    const staticCodes = await getCardIndex().catch(() => new Set<string>());
    return staticCodes.has(code)
      ? getStaticCardSet(code)
      : getTcgdexCardSet(code);
  })().catch(error => {
    console.error(`Failed to load cards for set ${code}`, error);
    // Let the next tournament load try again
    cardSets.delete(code);
    return {} as CardSet;
  });

  cardSets.set(code, request);
  return request;
};

const DECKLIST_LINE = /^(\d+)\s+(\S+)\s+(\S+)$/;

/**
 * Turns v3 decklist lines ("2 CRI 82") into the app's decklist shape. Cards
 * that can't be found go in `unknown`, named by their set and number.
 */
export const buildDecklist = (
  lines: string[],
  cardSetsByCode: Record<string, CardSet>,
): DeckList => {
  const decklist: DeckList = { pokemon: [], trainer: [], energy: [] };

  lines.forEach(line => {
    const match = DECKLIST_LINE.exec(line.trim());
    if (!match) {
      decklist.unknown = [
        ...(decklist.unknown ?? []),
        { count: 1, name: line, set: '', number: '' },
      ];
      return;
    }

    const [, count, set, number] = match;
    const entry = cardSetsByCode[set]?.[normaliseCardNumber(number)];
    const card: PokemonCard = {
      count: Number(count),
      name: entry?.[0] ?? `${set} ${number}`,
      set,
      number,
      ...(entry?.[2] && { image: entry[2] }),
    };

    if (entry) {
      (decklist[DECKLIST_KEYS[entry[1]]] as PokemonCard[]).push(card);
    } else {
      decklist.unknown = [...(decklist.unknown ?? []), card];
    }
  });

  return decklist;
};

const getSetCode = (line: string) => DECKLIST_LINE.exec(line.trim())?.[2];

const isDecklist = (decklist: Standing['decklist']): decklist is DeckList =>
  Boolean(decklist) && typeof decklist === 'object';

const DECKLIST_CATEGORIES = [
  'pokemon',
  'trainer',
  'energy',
  'unknown',
] as const;

const getDecklistCards = (decklist: DeckList) =>
  DECKLIST_CATEGORIES.flatMap(category => decklist[category] ?? []);

/**
 * v2 history decklists already have names, so they only get a TCGdex image.
 * Cards without one keep the pokemontcg.io image the grid falls back to.
 */
export const addDecklistImages = (
  decklist: DeckList,
  cardSetsByCode: Record<string, CardSet>,
): DeckList => {
  const addImage = (card: PokemonCard): PokemonCard => {
    if (card.image) return card;
    const image =
      cardSetsByCode[card.set]?.[normaliseCardNumber(card.number)]?.[2];
    return image ? { ...card, image } : card;
  };

  return {
    ...decklist,
    pokemon: decklist.pokemon.map(addImage),
    trainer: decklist.trainer.map(addImage),
    energy: decklist.energy.map(addImage),
    ...(decklist.unknown && { unknown: decklist.unknown.map(addImage) }),
  };
};

const loadCardSets = async (codes: Set<string>) => {
  const loaded = await Promise.all(
    [...codes].map(async code => [code, await getCardSet(code)] as const),
  );
  return Object.fromEntries(loaded);
};

/**
 * Fills in decklists from the card lookup. Every set the tournament uses is
 * loaded once, in parallel.
 *
 * - v3: replaces `decklistCodes` with a full decklist.
 * - v2 history: adds TCGdex images. Only sets in the static files are used,
 *   because these events are finished and the static files cover them.
 */
export const resolveDecklists = async (
  data: TournamentApiResponse,
): Promise<TournamentApiResponse> => {
  const standings = data.tournament_data.flatMap(division => division.data);

  const v3Codes = standings
    .flatMap(standing => standing.decklistCodes ?? [])
    .map(getSetCode)
    .filter((code): code is string => Boolean(code));

  const v2Codes = standings
    .filter(standing => !standing.decklistCodes?.length)
    .map(standing => standing.decklist)
    .filter(isDecklist)
    .flatMap(getDecklistCards)
    .map(card => card.set);

  if (!v3Codes.length && !v2Codes.length) return data;

  const staticCodes = v2Codes.length
    ? await getCardIndex().catch(() => new Set<string>())
    : new Set<string>();

  const codes = new Set([
    ...v3Codes,
    ...v2Codes.filter(code => staticCodes.has(code)),
  ]);
  const cardSetsByCode = await loadCardSets(codes);

  return {
    ...data,
    tournament_data: data.tournament_data.map(division => ({
      ...division,
      data: division.data.map(standing => {
        if (standing.decklistCodes?.length) {
          return {
            ...standing,
            decklist: buildDecklist(standing.decklistCodes, cardSetsByCode),
          };
        }
        if (isDecklist(standing.decklist)) {
          return {
            ...standing,
            decklist: addDecklistImages(standing.decklist, cardSetsByCode),
          };
        }
        return standing;
      }),
    })),
  };
};
