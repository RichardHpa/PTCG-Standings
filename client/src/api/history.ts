import { axios } from 'helpers/axios';

import { HISTORY_INDEX_URL, HISTORY_URL } from 'constants/pokedata';

import type { RawTournamentsApiResponse } from 'types/tournament';
import type { PokedataTournamentResponse } from 'types/pokedata';

/**
 * Historical tournaments (pokedata v2 events that v3 doesn't have) are served
 * as static files. See scripts/build-history-snapshot.js.
 */

let historyIndex: Promise<RawTournamentsApiResponse> | null = null;

export const getHistoryIndex = (): Promise<RawTournamentsApiResponse> => {
  // The snapshot never changes, so fetch the index once per page load
  if (!historyIndex) {
    historyIndex = axios
      .get<RawTournamentsApiResponse>(HISTORY_INDEX_URL)
      .then(response => response.data)
      .catch(error => {
        historyIndex = null;
        throw error;
      });
  }
  return historyIndex;
};

export const isHistoryTournament = async (tournamentId: string) => {
  const index = await getHistoryIndex();
  return index.tcg.data.some(tournament => tournament.id === tournamentId);
};

const isGzip = (bytes: Uint8Array) => bytes[0] === 0x1f && bytes[1] === 0x8b;

const gunzip = async (bytes: Uint8Array) => {
  const stream = new Response(bytes).body!.pipeThrough(
    new DecompressionStream('gzip'),
  );
  return new Response(stream).text();
};

export const getHistoryTournament = async (
  tournamentId: string,
): Promise<PokedataTournamentResponse> => {
  const response = await axios.get<ArrayBuffer>(
    `${HISTORY_URL}/${tournamentId}.json.gz`,
    { responseType: 'arraybuffer' },
  );

  // Some servers send .gz files with Content-Encoding: gzip, in which case the
  // browser has already unzipped them. Only unzip if the bytes are still
  // gzipped.
  const bytes = new Uint8Array(response.data);
  const text = isGzip(bytes)
    ? await gunzip(bytes)
    : new TextDecoder().decode(bytes);

  return JSON.parse(text);
};
