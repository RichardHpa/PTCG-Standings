import { describe, expect, test } from 'vitest';

import { getDefaultDivision } from './getDefaultDivision';

describe('getDefaultDivision', () => {
  test('defaults to masters', () => {
    expect(
      getDefaultDivision({ juniors: 233, seniors: 364, masters: 3122 }),
    ).toBe('masters');
  });

  test('uses the first division with players when there is no masters', () => {
    expect(getDefaultDivision({ juniors: 42, seniors: 46 })).toBe('seniors');
    expect(getDefaultDivision({ juniors: 42 })).toBe('juniors');
  });

  test('ignores divisions with no players, including v2 string counts', () => {
    expect(
      getDefaultDivision({
        juniors: '0',
        seniors: '0',
        masters: 0,
        juniorsseniors: '7',
      }),
    ).toBe('juniorsseniors');
  });

  test('falls back to masters when no division has players', () => {
    expect(getDefaultDivision({})).toBe('masters');
  });
});
