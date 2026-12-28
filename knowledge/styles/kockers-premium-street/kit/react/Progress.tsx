import type { CSSProperties } from "react";

export function Progress({ value, label }: { value: number; label: string }) {
  return <i className="t-prog" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} style={{ "--p": `${value}%` } as CSSProperties} />;
}
