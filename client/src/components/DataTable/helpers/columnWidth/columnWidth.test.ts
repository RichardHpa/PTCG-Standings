import { describe, expect, it } from 'vitest';

import {
  DEFAULT_MIN_COLUMN_WIDTH,
  cellStyle,
  columnWidth,
} from './columnWidth';

import type { DataTableColumn } from '../../features';

/*
  `columnWidth` reads only the definition's three fields and the table's
  heading floors, so a column is that much of an object.
*/
const column = (
  def: { size?: number; minSize?: number; maxSize?: number },
  floors: Record<string, number> = {},
) =>
  ({
    id: 'c',
    columnDef: def,
    table: { options: { meta: { headingFloors: floors } } },
  }) as unknown as DataTableColumn<object>;

describe('columnWidth', () => {
  it('reads minSize as a minimum the column grows from', () => {
    expect(columnWidth(column({ minSize: 120 }))).toEqual({
      basis: 120,
      fixed: false,
      max: undefined,
    });
  });

  it('defaults the minimum to the v8 table’s 200px track', () => {
    expect(columnWidth(column({})).basis).toBe(DEFAULT_MIN_COLUMN_WIDTH);
  });

  it('reads size as a fixed width, winning over the other two', () => {
    expect(
      columnWidth(column({ size: 100, minSize: 300, maxSize: 400 })),
    ).toEqual({ basis: 100, fixed: true, max: undefined });
  });

  it('caps growth at maxSize, and lets a max below the min win', () => {
    expect(columnWidth(column({ minSize: 120, maxSize: 200 })).max).toBe(200);
    expect(columnWidth(column({ minSize: 150, maxSize: 90 })).basis).toBe(90);
  });

  it('puts a heading’s measured width under every column', () => {
    expect(columnWidth(column({ size: 100 }, { c: 130 }))).toEqual({
      basis: 130,
      fixed: true,
      max: undefined,
    });
    expect(columnWidth(column({ maxSize: 150 }, { c: 230 }))).toEqual({
      basis: 230,
      fixed: false,
      max: 230,
    });
    // Below the minimum: no effect.
    expect(columnWidth(column({}, { c: 50 })).basis).toBe(200);
  });
});

describe('cellStyle', () => {
  it('holds a fixed column at its width', () => {
    expect(cellStyle(column({ size: 100 })).flex).toBe('0 0 100px');
  });

  it('grows other columns equally from their minimum, never shrinking', () => {
    const style = cellStyle(column({ minSize: 150, maxSize: 300 }));
    expect(style).toMatchObject({
      flexGrow: 1,
      flexShrink: 0,
      flexBasis: '150px',
      maxWidth: '300px',
    });
  });
});
