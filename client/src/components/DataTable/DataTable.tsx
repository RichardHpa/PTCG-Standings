import { useCallback, useMemo, useRef, useState } from 'react';
import { useTable } from '@tanstack/react-table';

import { useSyncedScroll } from 'hooks/useSyncedScroll';
import { useScrollShadow } from 'hooks/useScrollShadow';

import { dataTableFeatures } from './features';
import { useHeadingFloors } from './hooks/useHeadingFloors';
import { DEFAULT_MIN_COLUMN_WIDTH } from './helpers/columnWidth';
import {
  TableBody,
  TableElement,
  TableFooter,
  TableHead,
  TableScrollIndicator,
  TableScroller,
} from './components';

import type { RowData } from '@tanstack/react-table';
import type { DataTableColumnDef } from './features';
import type { TableProps } from './types';

/*
  Merged underneath every column, over table-core's own defaults (it spreads
  those first, so only a key present here overrides one):

  - `minSize` is 200, the v8 table's `minmax(200px, 1fr)`. table-core's default
    is 20, which would otherwise reach `columnWidth` as every column's minimum.
  - `size` and `maxSize` are cleared (an explicit `undefined`) so they exist only
    when a column declared them — see `columnWidth`.
  - Sorting is opt-in: a column sorts only if it sets `enableSorting: true`, the
    reverse of TanStack's default.
*/
const defaultColumn: Partial<DataTableColumnDef<RowData>> = {
  minSize: DEFAULT_MIN_COLUMN_WIDTH,
  size: undefined,
  maxSize: undefined,
  enableSorting: false,
};

/**
 * A window-virtualized table whose header sticks below the navbar while the
 * table scrolls sideways in a box of its own.
 *
 * The visible header is a separate table above the body, in a rail kept in step
 * with the body's scroller: a sticky `<thead>` inside an `overflow-x: auto` box
 * would stick to that box, not the viewport. The body carries a collapsed copy of
 * the header so both tables size identically.
 *
 * Column widths come from `minSize` / `size` / `maxSize` (see `columnWidth`), and
 * a heading is never truncated: a column whose heading does not fit is widened
 * for every row (`useHeadingFloors`). When the table is wider than its box, arrow
 * buttons appear at the edges.
 */
export function DataTable<TData extends RowData>({
  columns,
  data,
  tableId,
  estimatedRowSize = 40,
  overscan = 10,
  globalScrollSync = false,
  noDataMessage = 'No data available',
  onRowClick,
  meta,
  ...rest
}: TableProps<TData>) {
  const frameRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const bodyScrollerRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  // What each heading needs, measured once laid out — see useHeadingFloors.
  const [headingFloors, setHeadingFloors] = useState<Record<string, number>>(
    {},
  );
  const raiseHeadingFloors = useCallback((raised: Record<string, number>) => {
    setHeadingFloors(current => {
      const higher = Object.entries(raised).filter(
        ([id, width]) => width > (current[id] ?? 0),
      );
      // The same object when nothing rose, so React skips the render.
      return higher.length === 0
        ? current
        : { ...current, ...Object.fromEntries(higher) };
    });
  }, []);

  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    defaultColumn: defaultColumn as Partial<DataTableColumnDef<TData>>,
    // A sorted column stays sorted: clicks alternate between the directions.
    enableSortingRemoval: false,
    ...rest,
    meta: { ...meta, headingFloors, raiseHeadingFloors },
  });

  // Memoised: both hooks re-attach their listeners when these change identity.
  const syncedRefs = useMemo(() => [railRef, bodyScrollerRef], []);
  useSyncedScroll(syncedRefs, globalScrollSync, 'x');
  const shadowContainers = useMemo(() => [bodyScrollerRef], []);
  const shadowTargets = useMemo(() => [frameRef], []);
  useScrollShadow(shadowContainers, shadowTargets);
  useHeadingFloors(railRef, table);

  const scrollHalf = (direction: -1 | 1) => {
    const scroller = bodyScrollerRef.current;
    if (!scroller) return;
    scroller.scrollTo({
      left: scroller.scrollLeft + (direction * scroller.offsetWidth) / 2,
      behavior: 'smooth',
    });
  };

  return (
    <div ref={frameRef} id={tableId} className="group/scroll flex">
      <TableScrollIndicator side="left" onClick={() => scrollHalf(-1)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-14 z-10 w-full">
          <TableScroller scrollerRef={railRef} hideScrollbar>
            <TableElement>
              <TableHead table={table} />
            </TableElement>
          </TableScroller>
        </div>

        <TableScroller scrollerRef={bodyScrollerRef}>
          <TableElement>
            <TableHead table={table} collapsed />
            <TableBody
              table={table}
              bodyRef={bodyRef}
              estimatedRowSize={estimatedRowSize}
              overscan={overscan}
              noDataMessage={noDataMessage}
              onRowClick={onRowClick}
            />
            <TableFooter table={table} />
          </TableElement>
        </TableScroller>
      </div>
      <TableScrollIndicator side="right" onClick={() => scrollHalf(1)} />
    </div>
  );
}
