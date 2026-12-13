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
}

export interface DeckList {
  pokemon: PokemonCard[];
  trainer: PokemonCard[];
  energy: PokemonCard[];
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
   * Raw v3 decklist, e.g. ["2 JTG 24", ...]. Kept until card names are
   * resolved (migration phase 3); `decklist` is "" in the meantime.
   */
  decklistCodes?: string[];
}
