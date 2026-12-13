import type { CSSProperties } from 'react';
import type { RowData } from '@tanstack/react-table';
import type { DataTableColumn } from '../../features';

/**
 * The minimum width of a column that declares neither `size` nor `minSize`. The
 * v8 table's default track was `minmax(200px, 1fr)`; this keeps the 200px.
 */
export const DEFAULT_MIN_COLUMN_WIDTH = 200;

/**
 * How wide a column may be, from three of TanStack's own `ColumnDef` fields:
 *
 * | Field | Meaning here |
 * | --- | --- |
 * | `minSize` | the least it may be; it grows from there to fill the table |
 * | `size` | a fixed width — never grows; wins over the other two |
 * | `maxSize` | the most it may grow to |
 *
 * Not TanStack's reading: there `size` is the width and the other two clamp it,
 * with a default `size` of 150, so "at least 200px, then grow" cannot be said.
 * `DataTable`'s `defaultColumn` clears that default, so `size` is set only when a
 * column declared one. It replaces the v8 table's `meta.columnWidth` grid tracks:
 * `'100px'` is `size: 100`, and the default `minmax(200px, 1fr)` is the default
 * here.
 *
 * A heading is never truncated: the width it needs (`headingFloors`, measured by
 * `useHeadingFloors`) is a floor under all three.
 */
export function columnWidth<TData extends RowData>(
  column: DataTableColumn<TData>,
): {
  /** The flex basis: the fixed width, or the minimum. */
  basis: number;
  /** Whether the column is fixed, and so never grows. */
  fixed: boolean;
  max: number | undefined;
} {
  const { size, minSize, maxSize } = column.columnDef;
  const floor = column.table.options.meta?.headingFloors?.[column.id] ?? 0;
  if (size !== undefined) {
    return { basis: Math.max(size, floor), fixed: true, max: undefined };
  }
  const min = minSize ?? DEFAULT_MIN_COLUMN_WIDTH;
  // A max below the min wins, as it does in TanStack's own clamp.
  const basis = Math.max(
    maxSize === undefined ? min : Math.min(min, maxSize),
    floor,
  );
  return {
    basis,
    fixed: false,
    max: maxSize === undefined ? undefined : Math.max(maxSize, basis),
  };
}

/**
 * Flex sizing for a header, body or footer cell. Rows are flex lines rather than
 * one grid, so every cell in a column gets the same basis and grow factor, and
 * the columns line up because each row shares out its slack identically.
 *
 * An inline style rather than classes: the basis is a per-column number, applied
 * to every visible cell on every scroll frame of a virtualized table.
 */
export function cellStyle<TData extends RowData>(
  column: DataTableColumn<TData>,
): CSSProperties {
  const width = columnWidth(column);
  return {
    display: 'flex',
    overflow: 'hidden',
    ...(width.fixed
      ? { flex: `0 0 ${width.basis}px` }
      : {
          // Equal grow factors share the slack equally, as `1fr` tracks did.
          flexGrow: 1,
          // Never shrink: past the minimums the table overflows and scrolls.
          flexShrink: 0,
          flexBasis: `${width.basis}px`,
          minWidth: 0,
          maxWidth: width.max === undefined ? undefined : `${width.max}px`,
        }),
  };
}

/** `aria-sort` for a heading: absent when the column cannot sort. */
export function ariaSort<TData extends RowData>(
  column: DataTableColumn<TData>,
): 'ascending' | 'descending' | 'none' | undefined {
  if (!column.getCanSort()) return undefined;
  const direction = column.getIsSorted();
  if (direction === 'asc') return 'ascending';
  if (direction === 'desc') return 'descending';
  return 'none';
}
