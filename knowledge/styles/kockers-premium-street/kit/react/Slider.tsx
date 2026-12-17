import { useId, type InputHTMLAttributes, type ReactNode } from "react";

export interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  label?: ReactNode;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  formatValue?: (value: number) => ReactNode;
  onChange?: (value: number) => void;
}

export function Slider({
  label,
  value,
  min = 0,
  max = 10,
  step = 0.5,
  formatValue,
  onChange,
  className,
  id,
  ...rest
}: SliderProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className="t-slider-wrap">
      {label ? (
        <div className="t-slider-head">
          <label className="t-field-label" htmlFor={inputId}>
            {label}
          </label>
          <span className="t-slider-val">{formatValue ? formatValue(value) : value.toFixed(1)}</span>
        </div>
      ) : null}
      <input
        {...rest}
        id={inputId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        className={className ? `t-slider ${className}` : "t-slider"}
        onChange={(e) => onChange?.(Number(e.target.value))}
      />
    </div>
  );
}
