export interface TableRow {
  name: string;
  was: number;
  now: number;
}

export interface TableProps {
  rows: TableRow[];
  head?: [string, string, string, string];
  total?: string;
}

const format = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
const signed = (n: number) => {
  const text = format.format(Math.abs(n));
  return text === "0" ? text : `${n > 0 ? "+" : "−"}${text}`;
};

export function Table({ rows, head = ["Дело", "Было", "Стало", "Разница"], total = "Итого" }: TableProps) {
  const was = rows.reduce((sum, r) => sum + r.was, 0);
  const now = rows.reduce((sum, r) => sum + r.now, 0);
  return (
    <table className="d-table">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name}>
            <th scope="row">{r.name}</th>
            <td>{format.format(r.was)}</td>
            <td>{format.format(r.now)}</td>
            <td>{signed(r.now - r.was)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{total}</th>
          <td>{format.format(was)}</td>
          <td>{format.format(now)}</td>
          <td>{signed(now - was)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
