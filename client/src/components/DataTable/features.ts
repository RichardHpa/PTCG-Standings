import {
  columnSizingFeature,
  columnVisibilityFeature,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_alphanumericCaseSensitive,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  sortFn_textCaseSensitive,
  tableFeatures,
} from '@tanstack/react-table';

import type {
  Cell,
  Column,
  ColumnDef,
  Header,
  Row,
  RowData,
  Table,
} from '@tanstack/react-table';

/**
 * Every TanStack Table v9 feature the DataTable uses, registered once.
 *
 * v9 only gives a table the APIs of the features it is handed, so this list is
 * the table's capability set: a missing feature shows up as a type error on the
 * API it provides (`row.getVisibleCells()` needs `columnVisibilityFeature`).
 * Module-level so it is one stable object — v9 expects `features`, like
 * `columns`, not to change identity between renders.
 *
 * - `columnSizingFeature` for its column fields (`minSize`, `size`, `maxSize`),
 *   which `columnWidth` reads. Nothing calls `getSize()`.
 * - `columnVisibilityFeature`: the standings table hides columns in its compact
 *   view, and `getVisibleCells()` lives here.
 * - `rowSortingFeature` with the built-in sort functions, which `sortFn: 'auto'`
 *   picks between. Sorting is opt-in per column (`enableSorting: true`).
 * - No filtering: the v8 table registered a filtered row model but no caller ever
 *   set a filter — the pages filter `data` themselves.
 */
export const dataTableFeatures = tableFeatures({
  columnSizingFeature,
  columnVisibilityFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    alphanumericCaseSensitive: sortFn_alphanumericCaseSensitive,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
    textCaseSensitive: sortFn_textCaseSensitive,
  },
});

export type DataTableFeatures = typeof dataTableFeatures;

/*
  v9 types carry the feature set as their first parameter. These fix it, so
  callers write `DataTableColumnDef<Standing>` where v8 had `ColumnDef<Standing>`.
*/
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DataTableColumnDef<TData extends RowData, TValue = any> = ColumnDef<
  DataTableFeatures,
  TData,
  TValue
>;
export type DataTableTable<TData extends RowData> = Table<
  DataTableFeatures,
  TData
>;
export type DataTableColumn<TData extends RowData> = Column<
  DataTableFeatures,
  TData,
  unknown
>;
export type DataTableHeader<TData extends RowData> = Header<
  DataTableFeatures,
  TData,
  unknown
>;
export type DataTableRow<TData extends RowData> = Row<DataTableFeatures, TData>;
export type DataTableCell<TData extends RowData> = Cell<
  DataTableFeatures,
  TData,
  unknown
>;
