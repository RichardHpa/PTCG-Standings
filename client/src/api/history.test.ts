import { beforeEach, describe, expect, test, vi } from 'vitest';

import type * as HistoryModule from './history';

const get = vi.fn();
vi.mock('helpers/axios', () => ({ axios: { get } }));

const tournament = {
  type: 'tcg',
  tournament: { id: '0000100', name: 'Old event' },
  tournament_data: [],
};

const index = {
  tcg: { type: 'tcg', data: [{ id: '0000100' }, { id: '0000101' }] },
};

const toArrayBuffer = (bytes: Uint8Array) =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

const gzip = async (text: string) => {
  const stream = new Response(text).body!.pipeThrough(
    new CompressionStream('gzip'),
  );
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

let history: typeof HistoryModule;

beforeEach(async () => {
  get.mockReset();
  // history.ts caches the index per page load, so start each test fresh
  vi.resetModules();
  history = await import('./history');
});

describe('getHistoryTournament', () => {
  test('unzips a gzipped file', async () => {
    const gzipped = await gzip(JSON.stringify(tournament));
    get.mockResolvedValue({ data: toArrayBuffer(gzipped) });

    await expect(history.getHistoryTournament('0000100')).resolves.toEqual(
      tournament,
    );
    expect(get).toHaveBeenCalledWith('/history/0000100.json.gz', {
      responseType: 'arraybuffer',
    });
  });

  test('reads a file the server already unzipped', async () => {
    const plain = new TextEncoder().encode(JSON.stringify(tournament));
    get.mockResolvedValue({ data: toArrayBuffer(plain) });

    await expect(history.getHistoryTournament('0000100')).resolves.toEqual(
      tournament,
    );
  });
});

describe('isHistoryTournament', () => {
  test('checks the id against the snapshot index', async () => {
    get.mockResolvedValue({ data: index });

    await expect(history.isHistoryTournament('0000101')).resolves.toBe(true);
    await expect(history.isHistoryTournament('1000073')).resolves.toBe(false);
  });

  test('fetches the index once', async () => {
    get.mockResolvedValue({ data: index });

    await history.isHistoryTournament('0000100');
    await history.isHistoryTournament('0000101');

    expect(get).toHaveBeenCalledTimes(1);
  });

  test('retries the index after a failed fetch', async () => {
    get.mockRejectedValueOnce(new Error('offline'));
    get.mockResolvedValueOnce({ data: index });

    await expect(history.isHistoryTournament('0000100')).rejects.toThrow(
      'offline',
    );
    await expect(history.isHistoryTournament('0000100')).resolves.toBe(true);
  });
});
