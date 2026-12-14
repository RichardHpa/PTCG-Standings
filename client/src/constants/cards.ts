/**
 * Card names for v3 decklists, served from client/public/cards. Built from
 * TCGdex by scripts/build-card-index.js.
 */
export const CARDS_URL = '/cards';

export const CARDS_INDEX_URL = `${CARDS_URL}/index.json`;

/** Used at runtime for sets released after the static files were built. */
export const TCGDEX_API_URL = 'https://api.tcgdex.net/v2/en';
