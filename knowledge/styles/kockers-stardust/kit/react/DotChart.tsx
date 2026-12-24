import { Dust } from "./Dust";

export interface DotChartRow {
  key: string;
  label: string;
  value: number;
  tone?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
}

export function DotChart({ label, rows }: { label: string; rows: DotChartRow[] }) {
  return (
    <div className="t-units">
      <Dust kind="units" />
      <ul aria-label={label}>
        {rows.map((row, i) => (
          <li key={row.key} data-key={row.key} data-value={row.value} data-tone={row.tone ?? (i % 8) + 1}>
            <div className="hd">
              <span>{row.label}</span>
              <b>{row.value}</b>
            </div>
            <div className="dots" />
          </li>
        ))}
      </ul>
    </div>
  );
}
