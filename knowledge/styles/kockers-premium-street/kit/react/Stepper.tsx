import { useRef, useState } from "react";
import { Icon } from "./Icon";

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  factory?: number;
}

export function Stepper({ value, onChange, label, min = 0, max = 100, step = 1, factory }: StepperProps) {
  const [first] = useState(value);
  const less = useRef<HTMLButtonElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const move = (by: number) => {
    const digits = Math.max(...[step, value, min].map((n) => (String(n).split(".")[1] ?? "").length));
    const next = Number(Math.min(max, Math.max(min, value + by)).toFixed(digits));
    if (next <= min) more.current?.focus();
    else if (next >= max) less.current?.focus();
    onChange(next);
  };
  return (
    <span className="t-step" role="group" aria-label={label} data-mine={value !== (factory ?? first) ? "" : undefined}>
      <button ref={less} type="button" className="t-btn ib" aria-label="Меньше" disabled={value <= min} onClick={() => move(-step)}>
        <Icon name="minus" />
      </button>
      <output>{String(value).replace(".", ",")}</output>
      <button ref={more} type="button" className="t-btn ib" aria-label="Больше" disabled={value >= max} onClick={() => move(step)}>
        <Icon name="plus" />
      </button>
    </span>
  );
}
