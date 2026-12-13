import { useCallback, useEffect, useLayoutEffect } from 'react';

import type { RefObject } from 'react';
import type { RowData } from '@tanstack/react-table';
import type { DataTableTable } from '../features';

/**
 * Widens any column whose heading does not fit, so a heading is never truncated.
 *
 * Rows are separate flex lines that share only the columns' flex bases, so a
 * heading cannot widen its own `<th>` without pushing the header out of line with
 * the body. The width every row shares is the basis, so that is what grows: this
 * measures each heading's label after layout and, where it is clipped, raises
 * that column's `headingFloors` entry by the shortfall. `columnWidth` treats the
 * entry as a floor for every row.
 *
 * - **Floors only rise.** A label that fits may sit in a column that grew into
 *   slack, which says nothing about what it needs — so only a clipped label is
 *   measured, and the floor is its column's width plus the overflow.
 * - **Measured on fractional widths**, with a `Range` over the text.
 *   `scrollWidth`/`clientWidth` round to whole pixels, and a heading 50.04px wide
 *   in a 50px box reads as fitting while the browser still draws the ellipsis.
 * - **Measured when the columns change, the webfonts arrive or the box resizes**,
 *   not on every render. Resizing matters because a table measured wide may have
 *   grown every column past what its heading needs, so nothing was clipped yet.
 * - Any `<th>` in the box will do: the collapsed header copy has the same
 *   geometry as the visible header, which is its whole purpose.
 */
export function useHeadingFloors<TData extends RowData>(
  boxRef: RefObject<HTMLElement | null>,
  table: DataTableTable<TData>,
) {
  // A string, so the effect re-runs only when the rendered columns change.
  const columnsKey = table
    .getVisibleLeafColumns()
    .map(column => column.id)
    .join('|');

  const measure = useCallback(() => {
    const box = boxRef.current;
    const raise = table.options.meta?.raiseHeadingFloors;
    if (!box || !raise) return;
    const raised: Record<string, number> = {};
    const range = document.createRange();
    box.querySelectorAll<HTMLElement>('th[data-column-id]').forEach(th => {
      const label = th.querySelector<HTMLElement>(
        '[data-heading-label] > span',
      );
      if (!label) return;
      range.selectNodeContents(label);
      const overflow =
        range.getBoundingClientRect().width -
        label.getBoundingClientRect().width;
      if (overflow <= 0.01) return;
      const id = th.dataset.columnId!;
      const needed = Math.ceil(th.getBoundingClientRect().width + overflow);
      raised[id] = Math.max(raised[id] ?? 0, needed);
    });
    if (Object.keys(raised).length > 0) raise(raised);
  }, [boxRef, table]);

  useLayoutEffect(measure, [measure, columnsKey]);

  useEffect(() => {
    // A webfont that arrives after the first measure renders wider.
    let live = true;
    document.fonts?.ready.then(() => {
      if (live) measure();
    });
    const box = boxRef.current;
    const observer =
      box && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : undefined;
    if (box) observer?.observe(box);
    return () => {
      live = false;
      observer?.disconnect();
    };
  }, [boxRef, measure]);
}
