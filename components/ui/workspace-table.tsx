import type { ReactNode } from "react";

export type TableColumn<Row> = {
  header: string;
  className?: string;
  render: (row: Row) => ReactNode;
};

export function WorkspaceTable<Row>({ rows, columns, rowKey, label, labelledBy, className, emptyMessage }: {
  rows: readonly Row[];
  columns: readonly TableColumn<Row>[];
  rowKey: (row: Row) => string;
  label?: string;
  labelledBy?: string;
  className?: string;
  emptyMessage: string;
}) {
  if (!rows.length) return <p>{emptyMessage}</p>;
  return <div className="prototype-table-wrap" tabIndex={0} role="region" aria-label={label} aria-labelledby={labelledBy}>
    <table className={className ? `prototype-table ${className}` : "prototype-table"}>
      <thead><tr>{columns.map(column => <th key={column.header} scope="col" className={column.className}>{column.header}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={rowKey(row)}>
        {columns.map(column => <td key={column.header} className={column.className}>{column.render(row)}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}
