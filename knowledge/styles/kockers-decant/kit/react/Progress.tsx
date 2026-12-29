import type { ReactNode } from "react";
import { Pool, useSplit } from "./Pool";

export interface ProgressProps {
  label: string;
  value: number;
  max?: number;
  children: ReactNode;
}

export function Progress({ label, value, max = 100, children }: ProgressProps) {
  const ref = useSplit(value / max);
  return (
    <div>
      <Pool>
        <div className="d-split thread" ref={ref}>
          <i data-body="" />
          <i data-body="" />
          <progress max={max} value={value} aria-label={label} />
        </div>
      </Pool>
      <span className="d-hint" role="status">
        {children}
      </span>
    </div>
  );
}
