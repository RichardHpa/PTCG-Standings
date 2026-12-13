import clsx from 'clsx';
import { flexRender } from '@tanstack/react-table';

import { cellStyle } from '../helpers/columnWidth';

import type { RowData } from '@tanstack/react-table';
import type { DataTableTable } from '../features';

/** Per-column footers (`columnDef.footer`), in the same geometry as the body. */
export function TableFooter<TData extends RowData>({
  table,
}: {
  table: DataTableTable<TData>;
}) {
  const hasFooter = table
    .getFooterGroups()
    .some(group =>
      group.headers.some(header => header.column.columnDef.footer),
    );
  if (!hasFooter) return null;

  return (
    <tfoot className="block bg-gray-50 text-xs uppercase text-gray-700 dark:bg-gray-700 dark:text-gray-400">
      {table.getFooterGroups().map(footerGroup => (
        <tr key={footerGroup.id} className="flex w-full">
          {footerGroup.headers.map(footer => {
            const align = footer.column.columnDef.meta?.align;
            return (
              <th key={footer.id} style={cellStyle(footer.column)}>
                <div
                  className={clsx(
                    'flex w-full min-w-0 whitespace-nowrap px-4 py-3',
                    align === 'right' && 'justify-end',
                    align === 'center' && 'justify-center',
                  )}
                >
                  <span className="truncate">
                    {footer.isPlaceholder
                      ? null
                      : flexRender(
                          footer.column.columnDef.footer,
                          footer.getContext(),
                        )}
                  </span>
                </div>
              </th>
            );
          })}
        </tr>
      ))}
    </tfoot>
  );
}
