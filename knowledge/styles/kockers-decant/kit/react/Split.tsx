import type { ComponentProps } from "react";
import { Pool, useSplit } from "./Pool";

export interface SplitProps extends Omit<ComponentProps<"input">, "type" | "value" | "min" | "max" | "onChange"> {
  label: string;
  value: number;
  min?: number;
  max: number;
  valueText: (value: number) => string;
  onChange: (value: number) => void;
}

export function Split({ label, value, min = 0, max, valueText, onChange, ...rest }: SplitProps) {
  const ref = useSplit((value - min) / (max - min || 1));
  return (
    <Pool>
      <div className="d-split" ref={ref}>
        <i data-body="" />
        <i data-body="" />
        <input {...rest} type="range" min={min} max={max} value={value} aria-label={label} aria-valuetext={valueText(value)} onChange={(e) => onChange(Number(e.target.value))} />
      </div>
    </Pool>
  );
}
