/**
 * Builds the static snapshot of historical tournaments that pokedata v3
 * doesn't carry.
 *
 * pokedata v3 only has events from the 2026 season onwards, and v2 has stopped
 * updating. This script copies every v2 tournament with no v3 equivalent
 * (matched on rk9link) into client/public/history so the site keeps its
 * history if v2 is switched off.
 *
 * Output:
 *   client/public/history/index.json     tournament list (v2 list format)
 *   client/public/history/<id>.json.gz   full tournament, gzipped, raw v2 shape
 *
 * The client normalisers turn the raw v2 shape into the app shape at load
 * time, the same way they handle v3.
 *
 * Usage:
 *   node scripts/build-history-snapshot.js [--cache <dir>]
 *
 * --cache <dir>  read <dir>/<id>.raw if it exists instead of downloading it,
 *                and save new downloads there.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const V2_URL = 'https://www.pokedata.ovh/apiv2/tcg';
const V3_URL = 'https://www.pokedata.ovh/apiv3/tcg';
const OUT_DIR = path.resolve('client/public/history');
const DELAY_MS = 1000;

const cacheFlag = process.argv.indexOf('--cache');
const cacheDir =
  cacheFlag !== -1 ? path.resolve(process.argv[cacheFlag + 1]) : null;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// v2 sometimes prints a PHP warning before the JSON body
const parseJson = text => JSON.parse(text.slice(text.indexOf('{')));

const fetchText = async url => {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const response = await fetch(url);
    if (response.ok) return response.text();
    console.warn(`  ${response.status} from ${url}, attempt ${attempt}`);
    await sleep(5000);
  }
  throw new Error(`Failed to fetch ${url}`);
};

const getTournamentText = async id => {
  const cached = cacheDir && path.join(cacheDir, `${id}.raw`);
  if (cached && fs.existsSync(cached) && fs.statSync(cached).size > 0) {
    return fs.readFileSync(cached, 'utf8');
  }

  const text = await fetchText(
    `${V2_URL}/division/masters+juniors+seniors/id/${id}`,
  );
  if (cached) fs.writeFileSync(cached, text);
  await sleep(DELAY_MS);
  return text;
};

const main = async () => {
  const v2List = parseJson(await fetchText(`${V2_URL}/tournaments`)).tcg.data;
  const v3List = parseJson(await fetchText(`${V3_URL}/tournaments`)).tcg.data;
  const v3Links = new Set(v3List.map(t => t.rk9link));

  // Everything in the snapshot is long over. v2 still lists a few events
  // (e.g. 0000132 Lima) as not-started because they were never closed off.
  const historical = v2List
    .filter(t => !v3Links.has(t.rk9link))
    .map(t => ({ ...t, tournamentStatus: 'finished' }));

  console.log(`${historical.length} v2 tournaments are not in v3`);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  let totalBytes = 0;
  for (const [index, tournament] of historical.entries()) {
    const data = parseJson(await getTournamentText(tournament.id));
    data.tournament = { ...data.tournament, tournamentStatus: 'finished' };

    const gzipped = zlib.gzipSync(JSON.stringify(data), { level: 9 });
    fs.writeFileSync(path.join(OUT_DIR, `${tournament.id}.json.gz`), gzipped);
    totalBytes += gzipped.length;
    console.log(
      `[${index + 1}/${historical.length}] ${tournament.id} ${tournament.name.trim()}`,
    );
  }

  const snapshot = {
    source: `${V2_URL} (snapshot of tournaments not in pokedata v3)`,
    snapshotDate: new Date().toISOString().slice(0, 10),
    tcg: { type: 'tcg', data: historical },
  };
  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(snapshot));

  console.log(
    `Done: ${(totalBytes / 1e6).toFixed(1)} MB of gzipped tournaments in ${OUT_DIR}`,
  );
};

main().catch(error => {
  console.error(error);
  process.exit(1);
});
