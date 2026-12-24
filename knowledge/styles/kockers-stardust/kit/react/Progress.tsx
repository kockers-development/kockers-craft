import { Dust } from "./Dust";

export interface ProgressProps {
  label: string;
  value?: number;
  max?: number;
}

export function Progress({ label, value, max = 100 }: ProgressProps) {
  return (
    <div className="t-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      {value === undefined ? null : <i style={{ width: `${(value / max) * 100}%` }} />}
      <Dust kind="progress" />
    </div>
  );
}

export function Loader({ label = "Загрузка" }: { label?: string }) {
  return (
    <span role="img" aria-label={label}>
      <Dust kind="loader" />
    </span>
  );
}
