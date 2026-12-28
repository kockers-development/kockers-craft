import { Options } from "./Options";

const TEN = Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: i + 1 }));

export interface RatingProps {
  value: number | null;
  onChange: (value: number) => void;
  label?: string;
}

export function Rating({ value, onChange, label = "Твоя оценка" }: RatingProps) {
  return <Options options={TEN} value={value} onChange={onChange} label={label} layout="ten" />;
}

export function Rate({ value, tag, big }: { value: number; tag?: string; big?: boolean }) {
  return <span key={value} className={big ? "t-rate big" : "t-rate"} data-tag={tag} data-fresh="">{value}</span>;
}

export function Average({ value, big }: { value: number; big?: boolean }) {
  return <span className={big ? "t-avg big" : "t-avg"}>{value.toFixed(1).replace(".", ",")}</span>;
}
