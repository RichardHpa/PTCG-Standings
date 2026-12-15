/**
 * Builds the static card lookup used to turn v3 decklists into card names.
 *
 * pokedata v3 decklists are "count SET number" strings, e.g. "2 CRI 82", with
 * no card names or categories. The decklist grid and archetype matching need
 * both, so this script downloads them from TCGdex (https://tcgdex.dev) into
 * small static files that ship with the app.
 *
 * Output:
 *   client/public/cards/index.json   { source, generatedAt, codes: [...] }
 *   client/public/cards/<CODE>.json  { "<number>": [name, category, image] }
 *
 * <CODE> is the set's official abbreviation (the code pokedata uses), and
 * category is "P" (Pokémon), "T" (Trainer) or "E" (Energy). Numbers have
 * their leading zeros removed so "082" and "82" are the same card. The image
 * is used for v2 history decklists too.
 *
 * Re-run this after a new set is released. Until then the app looks up sets
 * that aren't in the index from TCGdex at runtime (client/src/api/cards.ts).
 *
 * Usage:
 *   node scripts/build-card-index.js
 */
import fs from 'fs';
import path from 'path';

const TCGDEX_URL = 'https://api.tcgdex.net/v2/en';
const OUT_DIR = path.resolve('client/public/cards');
// Sun & Moon onwards, which covers every decklist in the history snapshot.
// Older sets reuse codes (e.g. "MA") that pokedata uses for other things.
const MIN_RELEASE_DATE = '2017-02-03';
// Sets TCGdex has no code for, under the codes pokedata uses. "PR-SW 250"
// leaves out the "SWSH" that TCGdex numbers start with; "PR SWSH250" keeps it.
const EXTRA_CODES = {
  swshp: [{ code: 'PR-SW', stripPrefix: 'SWSH' }, { code: 'PR' }],
};
const CATEGORIES = { Pokemon: 'P', Trainer: 'T', Energy: 'E' };
const CONCURRENCY = 6;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const fetchJson = async url => {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const response = await fetch(url);
    if (response.ok) return response.json();
    console.warn(`  ${response.status} from ${url}, attempt ${attempt}`);
    await sleep(3000);
  }
  throw new Error(`Failed to fetch ${url}`);
};

const mapLimit = async (items, limit, fn) => {
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
};

// "082" → "82", "TG05" → "TG5", "SWSH001" → "SWSH1". Must match
// normaliseCardNumber in client/src/api/cards.ts.
const normaliseCardNumber = number => {
  const match = /^([A-Za-z]*)0*(\d+)$/.exec(number);
  return match ? `${match[1].toUpperCase()}${match[2]}` : number.toUpperCase();
};

const setCardsCache = new Map();

const getSetCards = set => {
  if (!setCardsCache.has(set.id)) {
    setCardsCache.set(set.id, downloadSetCards(set));
  }
  return setCardsCache.get(set.id);
};

const downloadSetCards = async set => {
  const cards = {};
  for (const [category, letter] of Object.entries(CATEGORIES)) {
    const list = await fetchJson(
      `${TCGDEX_URL}/cards?set.id=eq:${set.id}&category=eq:${category}`,
    );
    list.forEach(card => {
      cards[normaliseCardNumber(card.localId)] = [
        card.name,
        letter,
        card.image ?? null,
      ];
    });
  }

  const found = Object.keys(cards).length;
  if (found !== set.cards.length) {
    console.warn(
      `  ${set.id}: ${found} of ${set.cards.length} cards have a category`,
    );
  }
  return cards;
};

const main = async () => {
  const sets = await fetchJson(`${TCGDEX_URL}/sets`);
  console.log(`${sets.length} sets on TCGdex`);

  const details = await mapLimit(sets, CONCURRENCY, set =>
    fetchJson(`${TCGDEX_URL}/sets/${encodeURIComponent(set.id)}`),
  );

  // Group sets by code. Some codes cover more than one set (e.g. 30C is the
  // 30th Celebration main set and its Classic Collection); the biggest set
  // wins when their numbers overlap.
  const setsByCode = {};
  details
    .filter(set => EXTRA_CODES[set.id])
    .forEach(set => {
      EXTRA_CODES[set.id].forEach(({ code, stripPrefix }) => {
        (setsByCode[code] ??= []).push({ set, stripPrefix });
      });
    });
  details
    .filter(
      set =>
        set.abbreviation?.official &&
        set.releaseDate >= MIN_RELEASE_DATE &&
        set.cards?.length,
    )
    .sort((a, b) => b.cards.length - a.cards.length)
    .forEach(set => {
      // Galleries and subsets ("CRZ:GG", "ASR:TG") number their cards
      // "GG01", "TG05" and so on, so they share the main set's code.
      const code = set.abbreviation.official.split(':')[0];
      (setsByCode[code] ??= []).push({ set });
    });

  const codes = Object.keys(setsByCode).sort();
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  await mapLimit(codes, CONCURRENCY, async code => {
    const cards = {};
    for (const { set, stripPrefix } of setsByCode[code]) {
      const setCards = await getSetCards(set);
      Object.entries(setCards).forEach(([number, card]) => {
        const key =
          stripPrefix && number.startsWith(stripPrefix)
            ? number.slice(stripPrefix.length)
            : number;
        cards[key] ??= card;
      });
    }
    fs.writeFileSync(path.join(OUT_DIR, `${code}.json`), JSON.stringify(cards));
    console.log(
      `${code}: ${Object.keys(cards).length} cards from ${setsByCode[code]
        .map(({ set }) => set.id)
        .join(', ')}`,
    );
  });

  fs.writeFileSync(
    path.join(OUT_DIR, 'index.json'),
    JSON.stringify({
      source: 'https://tcgdex.dev',
      generatedAt: new Date().toISOString().slice(0, 10),
      codes,
    }),
  );
  console.log(`Wrote ${codes.length} sets to ${OUT_DIR}`);
};

main().catch(error => {
  console.error(error);
  process.exit(1);
});
