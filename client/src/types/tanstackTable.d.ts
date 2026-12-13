import '@tanstack/react-table';

import type {
  CellData,
  Row,
  RowData,
  TableFeatures,
} from '@tanstack/react-table';

/*
  TanStack Table v9 moved the feature set to the first type parameter. These
  declarations must mirror v9's exactly, variance markers included — anything
  else silently fails to merge, and the members below vanish from the types.
*/
/* eslint-disable @typescript-eslint/no-unused-vars -- the type parameters must match v9's, used or not */
declare module '@tanstack/react-table' {
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData,
  > {
    /** Aligns the heading and footer; the cell components take their own. */
    align?: 'left' | 'right' | 'center';
    // we use link as a meta prop so we can render a link in the cell to allow users to use the browsers link functionality
    link?: (row: Row<TFeatures, TData>) => string | undefined;
  }

  // Set by DataTable itself, not by callers.
  interface TableMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
  > {
    /**
     * The width, by column id, each column needs for its heading to show in full
     * — measured by `useHeadingFloors`, and a floor under `columnWidth`.
     */
    headingFloors?: Record<string, number>;
    /** Raises `headingFloors`, never lowers them. */
    raiseHeadingFloors?: (floors: Record<string, number>) => void;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */
