export const POKEDATA_API_URL = 'https://www.pokedata.ovh/apiv3/tcg';

export const POKEDATA_TOURNAMENTS_URL = `${POKEDATA_API_URL}/tournaments`;

export const POKEDATA_TOURNAMENT_URL = `${POKEDATA_API_URL}/division/masters+juniors+seniors/id`;

/**
 * Static snapshot of v2 tournaments that v3 doesn't have, served from
 * client/public/history. Built by scripts/build-history-snapshot.js.
 */
export const HISTORY_URL = '/history';

export const HISTORY_INDEX_URL = `${HISTORY_URL}/index.json`;
