import { useLayoutEffect, useState } from 'react';
import clsx from 'clsx';
import { flexRender } from '@tanstack/react-table';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { Link } from 'react-router-dom';

import { cellStyle } from '../helpers/columnWidth';

import type { RefObject } from 'react';
import type { RowData } from '@tanstack/react-table';
import type { DataTableCell, DataTableRow, DataTableTable } from '../features';

function TableBodyCell<TData extends RowData>({
  cell,
}: {
  cell: DataTableCell<TData>;
}) {
  const link = cell.column.columnDef.meta?.link?.(cell.row);
  const content = flexRender(cell.column.columnDef.cell, cell.getContext());

  return (
    <td
      style={cellStyle(cell.column)}
      className="group-hover:bg-gray-100 dark:group-hover:bg-gray-700"
    >
      {link ? (
        // `min-w-0`, or a long value pushes past the cell instead of truncating.
        <Link to={link} className="flex h-full w-full min-w-0">
          {content}
        </Link>
      ) : (
        content
      )}
    </td>
  );
}

const rowHasLink = <TData extends RowData>(row: DataTableRow<TData>) =>
  row
    .getVisibleCells()
    .some(cell => cell.column.columnDef.meta?.link?.(row) !== undefined);

/**
 * How much page sits above the table's first row, for the window virtualizer.
 *
 * Re-measured whenever the page's layout changes, not read once during render:
 * the v8 table used `tableRef.current?.offsetTop`, which is `0` on the first
 * render (the ref is not attached yet), relative to the nearest *positioned*
 * ancestor rather than the document, and never updated as content above the
 * table loaded. A `ResizeObserver` on the document covers all three; setting the
 * same value back is a no-op, so it settles.
 */
function useScrollMargin(ref: RefObject<HTMLElement | null>) {
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    const measure = () => {
      const element = ref.current;
      if (!element) return;
      setScrollMargin(element.getBoundingClientRect().top + window.scrollY);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(document.documentElement);
    return () => observer.disconnect();
  }, [ref]);
  return scrollMargin;
}

export function TableBody<TData extends RowData>({
  table,
  bodyRef,
  estimatedRowSize,
  overscan,
  noDataMessage,
  onRowClick,
}: {
  table: DataTableTable<TData>;
  bodyRef: RefObject<HTMLTableSectionElement | null>;
  estimatedRowSize: number;
  overscan: number;
  noDataMessage: string;
  onRowClick?: (row: TData) => void;
}) {
  const { rows } = table.getRowModel();
  const scrollMargin = useScrollMargin(bodyRef);

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    // An estimate, corrected by `measureElement`; a good one keeps the
    // scrollbar from jumping.
    estimateSize: () => estimatedRowSize,
    scrollMargin,
    overscan,
  });

  if (rows.length === 0) {
    return (
      <tbody ref={bodyRef} className="block">
        <tr className="flex">
          <td className="flex w-full items-center justify-center py-8">
            {noDataMessage}
          </td>
        </tr>
      </tbody>
    );
  }

  return (
    <tbody
      ref={bodyRef}
      style={{ height: `${virtualizer.getTotalSize()}px` }}
      className="relative block"
    >
      {virtualizer.getVirtualItems().map(item => {
        const row = rows[item.index];
        const clickable = onRowClick !== undefined || rowHasLink(row);

        return (
          <tr
            key={row.id}
            data-index={item.index}
            ref={node => virtualizer.measureElement(node)}
            style={{
              // Window offsets are document-relative; the margin makes them
              // relative to the table.
              transform: `translateY(${item.start - scrollMargin}px)`,
            }}
            onClick={onRowClick ? () => onRowClick(row.original) : undefined}
            className={clsx(
              'absolute left-0 top-0 flex w-full',
              clickable && 'group cursor-pointer',
              item.index !== rows.length - 1 && 'border-b dark:border-gray-700',
            )}
          >
            {row.getVisibleCells().map(cell => (
              <TableBodyCell key={cell.id} cell={cell} />
            ))}
          </tr>
        );
      })}
    </tbody>
  );
}
