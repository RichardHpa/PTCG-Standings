import { describe, expect, test } from 'vitest';

import { tournamentLoader } from './tournamentLoader';

const load = (tournamentId: string, path: string) =>
  tournamentLoader({
    params: { tournamentId },
    request: new Request(`http://localhost${path}`),
    context: undefined,
  });

const redirectTo = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (thrown) {
    const response = thrown as Response;
    return { status: response.status, to: response.headers.get('Location') };
  }
  throw new Error('Expected a redirect');
};

describe('tournamentLoader', () => {
  test('redirects a renumbered v2 id to its v3 id, keeping the path', async () => {
    // 0000216 is 2027 Louisville, now 1000073 in pokedata v3
    await expect(
      redirectTo(load('0000216', '/tournaments/0000216/standings/masters')),
    ).resolves.toEqual({
      status: 302,
      to: '/tournaments/1000073/standings/masters',
    });
  });

  test('keeps the query string and player path', async () => {
    await expect(
      redirectTo(
        load('0000216', '/tournaments/0000216/masters/Riley_McKay_[CA]?tab=1'),
      ),
    ).resolves.toEqual({
      status: 302,
      to: '/tournaments/1000073/masters/Riley_McKay_[CA]?tab=1',
    });
  });

  test('does not redirect v3 ids', async () => {
    await expect(
      load('1000073', '/tournaments/1000073/standings'),
    ).resolves.toEqual({ tournamentId: '1000073' });
  });

  test('does not redirect history ids', async () => {
    await expect(
      load('0000128', '/tournaments/0000128/standings'),
    ).resolves.toEqual({ tournamentId: '0000128' });
  });
});
