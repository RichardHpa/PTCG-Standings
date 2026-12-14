// import type { SetCodes } from 'constants/sets';

export type Results = 'wins' | 'losses' | 'ties';

export type RecordProps = {
  [key in Results]: number;
};

export type RoundResult = 'W' | 'L' | 'T';

export interface Round {
  name: string;
  result: RoundResult | null;
  /** null for a BYE */
  table: number | null;
}

export interface Rounds {
  [key: string]: Round;
}

export interface PokemonCard {
  count: number;
  name: string;
  number: string;
  set: string;
  /** TCGdex image base url, for v3 decklists (append /low.webp etc.) */
  image?: string;
}

export interface DeckList {
  pokemon: PokemonCard[];
  trainer: PokemonCard[];
  energy: PokemonCard[];
  /**
   * v3 cards that couldn't be found, e.g. Japanese prints. Named by set and
   * number, and ignored by archetype matching.
   */
  unknown?: PokemonCard[];
}

export interface Standing<D = DeckList | string> {
  name: string;
  placing: number;
  record: RecordProps;
  resistances: {
    self: number;
    opp: number;
    oppopp: number;
  };
  decklist: D;
  /** -1 when the player has not dropped */
  drop: number;
  rounds: Rounds;

  // Custom fields
  archetype?: string;
  /**
   * Raw v3 decklist, e.g. ["2 JTG 24", ...]. `getTournament` resolves it into
   * `decklist` using the card lookup in api/cards.ts.
   */
  decklistCodes?: string[];
}
