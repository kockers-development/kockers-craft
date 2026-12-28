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
  return (
    <span className="t-step" role="group" aria-label={label} data-mine={factory !== undefined && value !== factory ? "" : undefined}>
      <button type="button" className="t-btn ib" aria-label="Меньше" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        <Icon name="minus" />
      </button>
      <output>{value}</output>
      <button type="button" className="t-btn ib" aria-label="Больше" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        <Icon name="plus" />
      </button>
    </span>
  );
}
