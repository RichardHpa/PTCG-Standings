/**
 * Raw response shapes from the pokedata API, before normalisation.
 *
 * These are permissive on purpose so they cover both v3 (live) and v2
 * (historical snapshot) payloads. Use the normalisers in `api/normalisers`
 * to turn them into the app types in `types/tournament` and `types/standing`.
 */
import type { DeckList, RecordProps } from './standing';
import type { Division } from './divisions';
import type { RawTournament } from './tournament';

/** v3 uses match points (3 = win, 1 = tie, 0 = loss), v2 uses letters. */
export type PokedataRoundResult = number | string | null;

export interface PokedataRound {
  name: string;
  result: PokedataRoundResult;
  /** v3 sends null for a BYE, v2 sends 0. */
  table: number | null;
}

export interface PokedataStanding {
  name: string;
  placing: number;
  record: RecordProps;
  resistances: {
    self: number;
    opp: number;
    oppopp: number;
  };
  /**
   * v2: structured DeckList with card names, or "" when there's no list.
   * v3: array of "count SET number" strings, e.g. "2 JTG 24".
   */
  decklist?: DeckList | string | string[] | null;
  /** v2: -1 when not dropped. v3: null when not dropped. */
  drop?: number | null;
  rounds?: Record<string, PokedataRound>;
}

export interface PokedataTournamentData {
  division: Division;
  data: PokedataStanding[];
  /** v2 only. */
  topcut?: unknown[];
}

export interface PokedataTournamentResponse {
  type: 'tcg';
  tournament: RawTournament;
  tournament_data: PokedataTournamentData[];
}
