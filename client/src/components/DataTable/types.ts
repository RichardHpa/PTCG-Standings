import type { RowData, TableOptions } from '@tanstack/react-table';
import type { DataTableColumnDef, DataTableFeatures } from './features';

export interface TableProps<TData extends RowData>
  extends Partial<
    Omit<
      TableOptions<DataTableFeatures, TData>,
      'columns' | 'data' | 'features'
    >
  > {
  columns: DataTableColumnDef<TData>[];
  data: TData[];
  tableId: string;
  /** The row height the virtualizer assumes before it measures. */
  estimatedRowSize?: number;
  overscan?: number;
  /** Keep this table's sideways scroll in step with others in a `ScrollSyncProvider`. */
  globalScrollSync?: boolean;
  noDataMessage?: string;
  onRowClick?: (row: TData) => void;
}
