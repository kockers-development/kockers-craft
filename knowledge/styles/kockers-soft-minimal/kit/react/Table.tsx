import type { ReactNode } from "react";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
import { ScrollBox } from "./ScrollBox";

export interface TableColumn<Row> {
  key: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  numeric?: boolean;
  truncate?: boolean;
  sortable?: boolean;
  action?: boolean;
}

export interface TableProps<Row> {
  columns: TableColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  selectedKey?: string;
  rowWaits?: (row: Row) => boolean;
  onRowClick?: (row: Row) => void;
  sort?: { key: string; dir: "ascending" | "descending" };
  onSort?: (key: string) => void;
  empty?: { title: ReactNode; hint?: ReactNode };
  maxHeight?: number | string;
}

export function Table<Row>({ columns, rows, rowKey, selectedKey, rowWaits, onRowClick, sort, onSort, empty, maxHeight }: TableProps<Row>) {
  if (rows.length === 0 && empty) {
    return <EmptyState icon="inbox" title={empty.title} hint={empty.hint} />;
  }
  return (
    <ScrollBox style={maxHeight ? { maxHeight } : undefined}>
      <table className="t-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.numeric ? "num" : undefined} aria-sort={sort?.key === c.key ? sort.dir : undefined}>
                {c.sortable && onSort ? (
                  <button type="button" onClick={() => onSort(c.key)}>
                    {c.header}
                    {sort?.key === c.key ? <Icon name="chevron" /> : null}
                  </button>
                ) : (
                  c.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = rowKey(row);
            return (
              <tr key={key} aria-selected={selectedKey === key ? true : undefined} data-wait={rowWaits?.(row) ? "" : undefined} onClick={onRowClick ? () => onRowClick(row) : undefined}>
                {columns.map((c) => (
                  <td key={c.key} className={[c.numeric ? "num" : "", c.truncate ? "trunc" : "", c.action ? "t-act" : ""].filter(Boolean).join(" ") || undefined}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollBox>
  );
}
