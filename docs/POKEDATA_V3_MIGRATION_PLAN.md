# Pokedata API v2 → v3 Migration Plan

_Status: draft. Open questions at the bottom must be answered before implementation._

## 1. What I found

### 1.1 The Express server is mostly unused already
- Since commit `40d62e8` (2026-03-05), `client/src/api/getTournaments.ts` and `getTournament.ts` call `https://www.pokedata.ovh/apiv2/...` **directly**. The `/api/tournaments` calls are commented out.
- `client/src/api/getRound.ts` still calls `/api/tournaments/:id/:division/rounds/:round`. But the `Rounds` and `Parings` routes are commented out in `client/src/main.tsx`, so nothing in the UI calls it.
- The cron schedulers still write `data/tournaments.json` and `data/tournaments/*.json`, but nothing reads those files any more.
- `server.js` `initialSetup()` contains a leftover `throw new Error('test error')`, so startup never fetches from the API.
- **Conclusion:** in production, Express only serves `client/dist` with an SPA fallback. The caching layer is no longer doing anything.

### 1.2 v3 transport: direct browser calls are viable
| | v2 | v3 |
|---|---|---|
| CORS | `Access-Control-Allow-Origin: *` | same |
| Compression | — | brotli (3.1 MB tournament → ~650 KB on the wire) |
| CDN cache | Cloudflare `DYNAMIC` (not cached) | same |
| Rate-limit headers | none | none |
| Response health | one call returned a PHP `Warning` before the JSON (invalid JSON) | clean |

I could not verify the rate-limit claim from the docs, and I did not load-test it.

### 1.3 v3 data and ID changes (breaking)
- **Tournaments have new IDs.** Example: v2 `0000216` (Louisville 2027) is v3 `1000073`. The `rk9link` field is the same in both, so it can be used to map one to the other.
- **v3 only lists 47 tournaments**, starting with Frankfurt 2026 (v2 `0000168`). v2 IDs `0000001`–`0000167` are not in v3, and asking v3 for an old ID (`0000216`, `0000100`) returns `[]`.
- **v2 appears frozen.** Its last tournament is `0000216`, from October 2026. It has none of the 11 newer tournaments.
- `client/src/constants/tournaments.tsx` (`tournamentsMap`, 147 entries with logos, streams and deck analysis) and `Worlds2024Outlet.tsx` are keyed by **v2 IDs**.
- Public URLs are `/tournaments/<v2 id>/...`, so existing links and bookmarks would break.

### 1.4 v3 response shape changes
Comparison of the same tournament (Louisville) in v2 and v3:

| Field | v2 | v3 | Client impact |
|---|---|---|---|
| `rounds[n].result` | `"W" / "L" / "T"` | `3 / 0 / 1` (match points) | `RoundsTable` colour map, `constants/results.ts` |
| `rounds[n].name` (opponent) | `"Zach Lesage [CA]"` | `"Zach Lesage"` (no country) | Opponent no longer matches a standings `name`. Affects any opponent → player linking |
| `rounds[n].table` for BYE | `0` | `null` | Minor |
| `decklist` | `{pokemon, trainer, energy}` with card **names**, or `""` | array of strings `"2 JTG 24"` (count, set code, number, **no name or category**) | **Breaks** `DecklistGrid`, `matchArchetype` and archetype stats. `hasDecklist` (`typeof === 'object'`) would accept an array and then crash |
| `drop` | `-1` = not dropped | `null` = not dropped. Masters day-1 cut players are no longer marked `8` | `Standing.drop` type |
| `tournament_data[].topcut` | present (`[]`) | removed | `TopCut` page needs checking |
| Division order | masters, juniors, seniors | juniors, masters, seniors | Only matters if code uses `[0]` |
| `tournament.players` | all divisions | a division can be missing (e.g. `1000083` has no masters) | Already optional in types |
| `decklists` count | often `0` | populated (e.g. 3417) | Good |
| `.../round/{n}` endpoint | per-round shape (`round_data.vs/result`) | **ignores the round filter** and returns full standings | `getRound` / `FullRoundApiResponse` would be wrong. The page is disabled anyway |
| Status accuracy | — | 2 stale `running` events (San Juan from March 2026, Stuttgart Challenge #2) | The force-finish override is still needed, keyed by v3 IDs |

## 2. Recommendation: remove the Express data layer and call v3 directly from React

Reasons:
- The client already calls the API directly, so this finishes a migration that is halfway done.
- v3 sends CORS headers and compresses responses. TanStack Query already sets `staleTime` (5 minutes for the list, 10 minutes for a tournament), so each visitor makes about one request every 5–10 minutes.
- It removes the cron schedulers, the fly volume (`scraper_data`), the file cache, rate limiting and request deduplication.

Risk: if v3 does start rate-limiting under live-event traffic, there is no server-side cache to absorb the load. The fallback would be a very thin caching proxy, such as a Cloudflare Worker or a minimal Express route with an in-memory cache keyed by URL for 60–120 seconds. That is a small fraction of the current server and can be added later if needed.

## 3. Implementation phases

**Phase 0: decisions.** Answer the open questions below.

**Phase 1: data layer (client)**: ✅ done. Implementation notes:
- The normalisers in `client/src/api/normalisers/` accept both v3 and v2 shapes, so the Phase 2 snapshot can use them as well.
- Opponent names are matched back to their full standings name (`"Zach Lesage"` → `"Zach Lesage [CA]"`). When two players share a name, the matcher uses the round and table number to pick the right one. Against the full Louisville payload, every non-BYE opponent matched.
- The normaliser stores v3 decklists in `Standing.decklistCodes` and leaves `decklist` as `""`. Phase 3 resolves them into full decklists.
- `topcut` needed no normalising, because the app's types never included it.
- The stale-status overrides for v3 IDs `1000085` and `1000091` live in `tournamentsMap` (the existing `tournamentStatus` override), not in a separate constant.
- The Rounds page and its v2 round fixtures were removed together with `getRound` and `useGetRound` (Q6). Git history has them.
- The MSW handlers now intercept the v3 URLs. They were still mocking `/api/tournaments`, which the app no longer called.

Original steps:
1. Add `constants/pokedata.ts` with `POKEDATA_BASE = 'https://www.pokedata.ovh/apiv3/tcg'` and use it in `getTournaments` and `getTournament`.
2. Add a normaliser (`api/normalisers/`) that converts v3 responses to the shape the app expects. This keeps the change out of the components:
   - `result` 3/1/0 → `'W' | 'T' | 'L'` (Q7). The function should also accept letters, so it works on the v2 snapshot too.
   - `drop: null` → `-1`, or change the types.
   - Default `topcut` to `[]`.
   - Decklist strings → structured form (see Q3).
3. Update `types/standing.ts`, `types/tournament.ts` and `types/rounds.ts`.
4. Delete `api/getRound.ts` and `queries/useGetRound`, or keep them disabled if you plan to bring Rounds back (Q6).
5. Move the force-finish and force-running overrides from the server constants into the client (applied in `getTournaments` and `getTournament`), re-keyed to v3 IDs.

**Phase 2: IDs and history**: ✅ done. Implementation notes:
- **Snapshot:** 180 v2 events with no v3 match, stored as gzipped files plus `index.json` in `client/public/history/` (26.9 MB; 210 MB raw). Q9: committed to the repo, gzipped. `scripts/build-history-snapshot.js` builds it (taken 2026-12-14) and can reuse a download cache with `--cache <dir>`. Every snapshot event is set to `finished`; v2 still listed Lima, Buenos Aires and Bogotá 2024 as `not-started`.
- **Loading:** `api/history.ts` fetches the index once per page load. `getTournament` reads from the snapshot when the ID is in the index and from v3 otherwise. `getTournaments` merges both lists and still shows one source if the other fails. History files are unzipped in the browser with `DecompressionStream`, but only if the bytes are still gzipped: Vite serves `.gz` with `Content-Encoding: gzip` and Express doesn't. Both paths were tested.
- **IDs:** no re-keying was needed. All 147 v2 entries in `tournamentsMap` (`0000001`–`0000167`) are snapshot events, which keep their v2 IDs. So does Worlds 2024 (`0000128`).
- **Redirects:** `constants/legacyTournamentIds.ts` maps the 36 renumbered events (v2 `0000168`–`0000216` → v3), matched on `rk9link`. `tournamentLoader` redirects `/tournaments/<old id>/...` to the v3 ID and keeps the rest of the path and the query string.
- **Mock mode:** MSW returns an empty history index, so mock mode keeps using its fixtures. The fixtures use v2 IDs that are also in the snapshot.

Original steps:
6. Re-key `tournamentsMap`, Worlds pages and fixtures, or add a `v2Id → v3Id` map built from `rk9link`.
7. Add redirects for old `/tournaments/0000xxx` URLs if you choose that.
8. Serve historical tournaments according to the choice in Q1.

**Phase 3: decklists and archetypes**: ✅ done. Implementation notes:
- **Source changed to TCGdex (Q3).** pokemontcg.io was missing cards that 2026 decklists use: it has no Mega Evolution promos (`MEP`) and stops at Scarlet & Violet promo 165. Its API also took 25 s and returned a 503 during testing. TCGdex has every set through Delta Reign, gives each set's official abbreviation (the code pokedata uses), and sends CORS `*`.
- **Static lookup:** `scripts/build-card-index.js` writes one file per set code to `client/public/cards/<CODE>.json` (`{number: [name, category, image]}`, 75 codes, 948 KB raw), plus `index.json`.
  - It covers Sun & Moon onwards, which includes every history decklist; older sets reuse codes like `MA`.
  - TCGdex has no code for the Sword & Shield promos (`swshp`), so the script writes them as both `PR-SW` (numbers without `SWSH`) and `PR` (`SWSH250`), the two forms v2 decklists use.
  - Numbers are compared without padding zeros: `082` = `82`, `SWSH001` = `SWSH1`, `GG05` = `GG5`.
  - Gallery subsets (`CRZ:GG`, `ASR:TG`) are folded into their main code, since their numbers are already prefixed.
  - When a code covers two sets (`30C`), the bigger set wins.
  - **Re-run it after each set release.**
- **Runtime:** `api/cards.ts` `resolveDecklists` runs in `getTournament` after normalising.
  - It loads every set code the tournament uses once, in parallel.
  - A code that isn't in the static index (e.g. a new release) is looked up on TCGdex directly.
  - A set that fails to load is treated as empty, so the page still renders.
- **Unknown cards:** cards that can't be found go in `DeckList.unknown`, named `"SET number"`. They show in the grid (as a card back) and in the copied list, and archetype matching ignores them. At Louisville this was 25 of 90,980 decklist lines, all Japanese prints (`SV8a`, `M2a`, …).
- **Images:** all decklists use TCGdex images (`PokemonCard.image`) where TCGdex has one. Cards without one keep the old pokemontcg.io image URL.
  - History decklists keep their v2 names and only get the image added. Only set codes in the static files are used for them, so finished events never call TCGdex.
  - 98.8% of the 1.63 million history decklist cards get a TCGdex image. Each set and number was checked against the v2 card name; the only differences are suffixes like " - ACESPEC" and player typos.
  - The rest fall back mainly because TCGdex has no images for some Crown Zenith cards, the Japanese prints, and `misc` energies.
  - Neither TCGdex nor pokemontcg.io has images for the Mega Evolution promos (`MEP`) yet, so those show the card back.
- **Archetypes:** all 69 card names in `archetypeDefinitions` match TCGdex names and categories, so no rule changes were needed. However, 61% of Louisville masters show as Unknown because the definitions don't cover the 2026 meta yet. Adding those definitions is content work, separate from this migration.

Original step:
9. Convert `"count SET number"` into card names and categories, then update `DecklistGrid`, `hasDecklist` and `matchArchetype`.

**Phase 4: remove the server**: ✅ done. Implementation notes:
- **`server.js`** now only:
  - serves `client/dist` with a fallback to `index.html`;
  - keeps the `www.` redirect and the security headers (minus the deprecated `X-XSS-Protection`);
  - answers `/api/health` with `{status: 'ok'}`, kept so any uptime check still works.
- **Deleted:** `constants/`, `functions/`, `routes/`, `utils/`, `dev.js`, `nodemon.json`, the root `vitest.config.js`, the server CI workflow and the server job in `fly-deploy.yml`, plus `docs/SERVER_IMPROVEMENTS.md`, `LOGGING_IMPROVEMENTS.md` and `ERROR_HANDLING_IMPROVEMENTS.md`, which described the deleted code. The Vite `/api` proxy is gone too.
- **Dependencies:**
  - The root now only depends on `express`.
  - `date-fns` and `vitest` moved to the client. It was importing them but relied on the root's copies.
  - `eslint`, `@eslint/js`, `globals` and `lint-staged` stay at the root, because both root and client use them.
- **Scripts:** tidied as agreed (step 12). Root `lint` runs the root ESLint config, then the client's. The root config's `client/` ignore is now global; before, it only applied to one block and the old script needed `--ignore-pattern`.
- **Dockerfile:** copies `client/package.json` before `npm install` so the workspace install includes the client. The old `heroku-postbuild` covered this with a separate `install-client`. A local image was built and checked.
- **fly.io:**
  - The `[[mounts]]` block is removed from `fly.toml` and the `data` volume from `docker-compose.yml`.
  - **Manual follow-up:** the `scraper_data` volume still exists on Fly. Once the new version is deployed, delete it with `fly volumes list` / `fly volumes destroy <id>`.
  - The 1 GB VM could probably be smaller now.

Original steps:
10. Delete `routes/`, `functions/`, the schedulers, `utils/rateLimiter.js`, `utils/requestDeduplication*`, `constants/folders.js`, `dev.js`, the server tests and workflow, and the `[[mounts]]` block in `fly.toml`. Remove the unused dependencies (`node-cron`, `cronstrue`, `node-fetch`, `cors`).
11. Hosting: either cut `server.js` down to static files plus SPA fallback, or move to a static host (Q4).
12. Tidy the npm scripts (agreed):
    - **Root `package.json` keeps:** `dev` (front end on real v3 data), `dev:mock` (front end on MSW mocks), `build`, `start` (minimal `server.js`), `test` (client tests), `lint` and `prepare`.
    - **Root `package.json` removes:**
      - Server and scheduler scripts: `dev:start`, `dev:local`, `dev:server` and `tournament:pull`, and delete `dev.js`.
      - Old front-end entry points: `dev:frontend`, `dev:frontend:build`, and the current concurrently-based `dev`.
      - Redundant install scripts: `install-client` (npm workspaces already install the client) and `heroku-postbuild`.
      - Rewrite `scriptsComments` to match what's left.
    - **`client/package.json`:** rename `dev:server` → `dev` and `dev` → `dev:mock`.
    - **`Dockerfile`:** change `npm run heroku-postbuild` to `npm run build`.
    - **CI:** remove `.github/workflows/vitest-server.yml`.

**Phase 5: tests and verification**: ✅ done. Implementation notes:
- **Mock mode follows the production paths.** Older events come from a mocked history index and history files (v2 shape, the fixtures). New events come from the mocked v3 API: `mocks/fixtures/pokedataV3/mockTournaments.ts` converts the Melbourne fixture standings to the v3 shape.
  - The mock v3 events are a running one, a finished one, a juniors & seniors one with no masters, and a not-started one.
  - Their ids (`1999xxx`) are outside pokedata's range.
  - A round-trip test checks that the mock v3 data normalises back to the original fixture.
- **Mock mode had been broken since Phase 1.** MSW treats the `+` in `masters+juniors+seniors` as a path modifier, so the v3 tournament handler threw on every request. The handler now matches that URL with a RegExp. The unit tests mock axios directly, so only a browser check caught it.
- **Fixture fix:** `combinedJuniorsSeniors.json` was a byte-for-byte copy of the Indianapolis fixture (`0000121`, 5.4 MB). It's now the real Bogotá `0000082` data from the snapshot (105 KB), which has the `juniorsseniors` division.
- **Default division bug:** `/tournaments/1000083` (juniors & seniors only) showed an error page, because standings, stats and the division tabs defaulted to masters. They now use `useSelectedDivision`, which defaults to masters, or to the first division with players if the event has no masters (`helpers/getDefaultDivision`).
- **Checked in the browser** (live and mock):
  - the home page with running, upcoming and finished events;
  - standings, player, decklist and stats pages for a running v3 event;
  - the juniors & seniors events (`1000083`, mock `1999003`);
  - the not-started page;
  - the duplicate-names event (`0000121`), Bogotá (`0000082`) and Worlds 2024 (`0000128`);
  - the error page for an unknown id.
  - There's no top-cut page to check: its route is commented out in `main.tsx`.
- **Known, unchanged from before:**
  - Bogotá's "Juniors & Seniors" tab shows "not found" because pokedata has no standings for it.
  - Many players in v2 events have 0.25 for both resistances in the source data.
  - MSW warns that `public/mockServiceWorker.js` was generated by an older MSW version (`npx msw init public` would refresh it).

Original steps:
13. Update MSW handlers and fixtures in `client/src/mocks` to v3 shapes. Add normaliser unit tests that use a trimmed real v3 payload.
14. Check manually: the tournaments list, a finished event, a running event, a division with no masters (`1000083`), and the player, decklist, stats and top-cut pages.

## 4. Decisions

| # | Question | Decision |
|---|---|---|
| Q1 | Historical tournaments (v2 `0000001`–`0000167`) | **One-off snapshot to static JSON** served with the app, while v2 is still up |
| Q2 | IDs and URLs | **Switch to v3 IDs.** Re-key `tournamentsMap` and redirect old `/tournaments/0000xxx` URLs using a v2→v3 map built from `rk9link` |
| Q3 | Decklist card names | ~~Look up via pokemontcg.io~~ → **TCGdex, built into the app as static files, with a runtime TCGdex lookup for new sets** (changed in Phase 3: pokemontcg.io was missing 2026 promos and was unreliable) |
| Q4 | Hosting | **Keep fly.io** with `server.js` reduced to static files plus SPA fallback. Remove the volume and schedulers |

| Q5 | v3 rate limits | Nothing in writing. The v2 403s were most likely caused by the provider's entry-level OVH hosting plan, which the provider says is fixed for v3. **Go direct.** A thin caching proxy stays as the fallback if 403s come back |
| Q6 | Rounds and Pairings pages | **Out of scope.** Leave them disabled. They will be rebuilt later on top of the full payload, because v3 ignores the round filter. Remove `getRound` and `useGetRound` now |
| Q8 | Snapshot scope | **Every v2 event with no v3 match by `rk9link`:** `0000001`–`0000167`, plus 13 events from 2026 that v3 lacks (Cups, Challenges, Auckland 2026, Lima, and others). Events that v3 has come from v3 |
| Q7 | Round result format | **Convert in the API layer:** `3 → 'W'`, `1 → 'T'`, `0 → 'L'`. Components, types and fixtures keep using W/L/T, and the v2 snapshot and live v3 data end up in the same format |

All questions are answered. Ready to start Phase 1.
