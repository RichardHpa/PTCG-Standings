import { normaliseRoundResult } from './normaliseRoundResult';

import type { DeckList, Rounds, Standing } from 'types/standing';
import type {
  PokedataRound,
  PokedataStanding,
  PokedataTournamentData,
} from 'types/pokedata';
import type { TournamentData } from 'types/tournament';

const NOT_DROPPED = -1;

const COUNTRY_SUFFIX = /\s\[\w+\]$/;

const stripCountry = (name: string) => name.replace(COUNTRY_SUFFIX, '');

/**
 * v3 decklists are "count SET number" strings with no card names, which the
 * decklist grid and archetype matching can't use yet. Until card names are
 * resolved (migration phase 3) they're kept in `decklistCodes` and `decklist`
 * is set to "", which the app already treats as "no decklist".
 */
const normaliseDecklist = (
  decklist: PokedataStanding['decklist'],
): Pick<Standing, 'decklist' | 'decklistCodes'> => {
  if (Array.isArray(decklist)) {
    return decklist.length
      ? { decklist: '', decklistCodes: decklist }
      : { decklist: '' };
  }

  if (decklist && typeof decklist === 'object') {
    return { decklist: decklist as DeckList };
  }

  return { decklist: '' };
};

/**
 * v3 opponent names drop the " [CC]" country suffix that standings names
 * have, e.g. "Zach Lesage" vs "Zach Lesage [CA]". The app links opponents to
 * their player page and archetype by exact name, so map each opponent back to
 * their full standings name.
 *
 * When two players share a name, the opponent is the one who played this
 * player at the same table in the same round. If that's still ambiguous the
 * name is left as it came from the API.
 */
const createOpponentResolver = (players: PokedataStanding[]) => {
  const playersByName = new Map<string, PokedataStanding[]>();
  players.forEach(player => {
    const key = stripCountry(player.name);
    playersByName.set(key, [...(playersByName.get(key) ?? []), player]);
  });

  return (
    player: PokedataStanding,
    roundKey: string,
    round: PokedataRound,
  ): string => {
    const candidates = playersByName.get(stripCountry(round.name)) ?? [];

    if (candidates.length === 1) {
      return candidates[0].name;
    }

    const playerName = stripCountry(player.name);
    const matches = candidates.filter(candidate => {
      const theirRound = candidate.rounds?.[roundKey];
      return (
        candidate !== player &&
        theirRound !== undefined &&
        theirRound.table === round.table &&
        stripCountry(theirRound.name) === playerName
      );
    });

    return matches.length === 1 ? matches[0].name : round.name;
  };
};

const normaliseRounds = (
  player: PokedataStanding,
  resolveOpponent: ReturnType<typeof createOpponentResolver>,
): Rounds | undefined => {
  if (!player.rounds) {
    return undefined;
  }

  return Object.fromEntries(
    Object.entries(player.rounds).map(([roundKey, round]) => [
      roundKey,
      {
        name: resolveOpponent(player, roundKey, round),
        result: normaliseRoundResult(round.result),
        table: round.table,
      },
    ]),
  );
};

export const normaliseDivision = (
  division: PokedataTournamentData,
): TournamentData => {
  const players = division.data ?? [];
  const resolveOpponent = createOpponentResolver(players);

  return {
    division: division.division,
    data: players.map(player => {
      const { decklist, drop, rounds, ...rest } = player;
      const normalisedRounds = normaliseRounds(player, resolveOpponent);

      return {
        ...rest,
        ...normaliseDecklist(decklist),
        drop: drop ?? NOT_DROPPED,
        // v2 juniors/seniors can have no rounds at all, keep that as-is
        ...(normalisedRounds ? { rounds: normalisedRounds } : {}),
      } as Standing;
    }),
  };
};
