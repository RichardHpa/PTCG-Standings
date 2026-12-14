import { beforeEach, describe, expect, test, vi } from 'vitest';

import { getTournaments } from './getTournaments';

import { POKEDATA_TOURNAMENTS_URL } from 'constants/pokedata';

const { get, getHistoryIndex } = vi.hoisted(() => ({
  get: vi.fn(),
  getHistoryIndex: vi.fn(),
}));

vi.mock('helpers/axios', () => ({ axios: { get } }));
vi.mock('api/history', () => ({ getHistoryIndex }));

const tournament = (id: string, start: string) => ({
  id,
  name: `Event ${id}`,
  date: { start, end: start },
});

const listOf = (...data: ReturnType<typeof tournament>[]) => ({
  tcg: { type: 'tcg', data },
});

const ids = (result: Awaited<ReturnType<typeof getTournaments>>) =>
  result.tcg.data.map(t => t.id);

beforeEach(() => {
  get.mockReset();
  getHistoryIndex.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('getTournaments', () => {
  test('merges live and history tournaments, newest first', async () => {
    get.mockResolvedValue({
      data: listOf(
        tournament('1000001', '2026-09-18'),
        tournament('1000073', '2026-10-09'),
      ),
    });
    getHistoryIndex.mockResolvedValue(
      listOf(
        tournament('0000001', '2022-03-12'),
        tournament('0000167', '2025-12-01'),
      ),
    );

    const result = await getTournaments();

    expect(get).toHaveBeenCalledWith(POKEDATA_TOURNAMENTS_URL);
    expect(ids(result)).toEqual(['1000073', '1000001', '0000167', '0000001']);
  });

  test('puts the highest id first for events on the same day', async () => {
    get.mockResolvedValue({
      data: listOf(tournament('1000082', '2026-11-14')),
    });
    getHistoryIndex.mockResolvedValue(
      listOf(tournament('1000083', '2026-11-14')),
    );

    expect(ids(await getTournaments())).toEqual(['1000083', '1000082']);
  });

  test('applies local tournament overrides', async () => {
    get.mockResolvedValue({
      data: listOf(tournament('1000085', '2026-03-07')),
    });
    getHistoryIndex.mockResolvedValue(listOf());

    const [first] = (await getTournaments()).tcg.data;
    expect(first.tournamentStatus).toBe('finished');
  });

  test('still shows history when the live API fails', async () => {
    get.mockRejectedValue(new Error('403'));
    getHistoryIndex.mockResolvedValue(
      listOf(tournament('0000001', '2022-03-12')),
    );

    expect(ids(await getTournaments())).toEqual(['0000001']);
  });

  test('still shows live tournaments when history fails', async () => {
    get.mockResolvedValue({
      data: listOf(tournament('1000001', '2026-09-18')),
    });
    getHistoryIndex.mockRejectedValue(new Error('404'));

    expect(ids(await getTournaments())).toEqual(['1000001']);
  });

  test('errors when both sources fail', async () => {
    get.mockRejectedValue(new Error('403'));
    getHistoryIndex.mockRejectedValue(new Error('404'));

    await expect(getTournaments()).rejects.toThrow(
      'Failed to fetch tournaments',
    );
  });
});
