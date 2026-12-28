import { useId, type CSSProperties, type ReactNode } from "react";
import { Icon } from "./Icon";

export interface SliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => ReactNode;
  disabled?: boolean;
  id?: string;
}

export function Slider({ label, value, onChange, min = 0, max = 100, step = 1, format, disabled, id }: SliderProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className="t-slider">
      <div className="hd">
        <label className="t-field-label" htmlFor={inputId}>
          {label}
        </label>
        <output htmlFor={inputId}>{format ? format(value) : value.toLocaleString("ru-RU")}</output>
      </div>
      <div className="bar">
        <button type="button" className="t-btn g ib s32" data-step="-1" aria-label={`${label}: меньше`} disabled={disabled}>
          <Icon name="minus" />
        </button>
        <span className="rail" style={{ "--t-at": max > min ? (value - min) / (max - min) : 0 } as CSSProperties}>
          <input
            id={inputId}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(Number(e.target.value))}
          />
        </span>
        <button type="button" className="t-btn g ib s32" data-step="1" aria-label={`${label}: больше`} disabled={disabled}>
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}
