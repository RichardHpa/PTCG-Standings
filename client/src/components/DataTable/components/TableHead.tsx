import clsx from 'clsx';
import { flexRender } from '@tanstack/react-table';

import { ariaSort, cellStyle } from '../helpers/columnWidth';

import type { RowData } from '@tanstack/react-table';
import type { DataTableHeader, DataTableTable } from '../features';

/**
 * Two stacked chevrons: the active direction solid, the other faded, both faded
 * while unsorted. Its presence is the affordance — a heading without one does
 * not sort.
 */
const SortIndicator = ({
  direction,
}: {
  direction: false | 'asc' | 'desc';
}) => (
  <svg
    viewBox="0 0 10 14"
    aria-hidden="true"
    className="h-3.5 w-2.5 shrink-0 fill-current"
  >
    <path d="M5 0 9.5 5.5H.5z" opacity={direction === 'asc' ? 1 : 0.3} />
    <path d="M5 14 .5 8.5h9z" opacity={direction === 'desc' ? 1 : 0.3} />
  </svg>
);

const alignClass = (align?: 'left' | 'right' | 'center') =>
  clsx(
    align === 'right' && 'justify-end',
    align === 'center' && 'justify-center',
  );

function TableHeadCell<TData extends RowData>({
  header,
}: {
  header: DataTableHeader<TData>;
}) {
  const { column } = header;
  const canSort = column.getCanSort();
  const align = column.columnDef.meta?.align;

  // `data-heading-label` is what `useHeadingFloors` measures.
  const label = (
    <span data-heading-label="" className="flex min-w-0">
      <span className="truncate">
        {header.isPlaceholder
          ? null
          : flexRender(column.columnDef.header, header.getContext())}
      </span>
    </span>
  );

  return (
    <th
      style={cellStyle(column)}
      data-column-id={column.id}
      aria-sort={ariaSort(column)}
      onClick={canSort ? column.getToggleSortingHandler() : undefined}
      className={clsx(canSort && 'cursor-pointer select-none')}
    >
      <div
        className={clsx(
          'flex w-full min-w-0 items-center whitespace-nowrap px-4 py-3',
          alignClass(align),
        )}
      >
        {canSort ? (
          /*
            A real button, so Tab reaches the sort and Enter or Space runs it. It
            has no handler of its own: its click — which keyboard activation also
            fires — bubbles to the cell's, which keeps the padding a mouse target.
          */
          <button
            type="button"
            className="-mx-1 flex min-w-0 items-center gap-1.5 rounded px-1 uppercase focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          >
            {label}
            <SortIndicator direction={column.getIsSorted()} />
          </button>
        ) : (
          label
        )}
      </div>
    </th>
  );
}

export function TableHead<TData extends RowData>({
  table,
  collapsed = false,
}: {
  table: DataTableTable<TData>;
  /**
   * Rendered for its column widths only, inside the body's table: the visible
   * header is a separate table above, so it can stick to the viewport.
   */
  collapsed?: boolean;
}) {
  return (
    <thead
      // Out of the tab order and the accessibility tree without relying on CSS:
      // the sort buttons in the copy must never be reached.
      inert={collapsed}
      aria-hidden={collapsed || undefined}
      className={clsx(
        'block bg-gray-50 text-xs uppercase text-gray-700 dark:bg-gray-700 dark:text-gray-400',
        collapsed && 'invisible h-0 overflow-hidden',
      )}
    >
      {table.getHeaderGroups().map(headerGroup => (
        <tr key={headerGroup.id} className="flex w-full">
          {headerGroup.headers.map(header => (
            <TableHeadCell key={header.id} header={header} />
          ))}
        </tr>
      ))}
    </thead>
  );
}
