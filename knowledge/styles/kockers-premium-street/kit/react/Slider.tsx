import { useId, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from "react";

export interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  label?: ReactNode;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  formatValue?: (value: number) => ReactNode;
  factory?: number;
  onChange?: (value: number) => void;
}

export function Slider({
  label,
  value,
  min = 0,
  max = 10,
  step = 0.5,
  formatValue,
  factory,
  onChange,
  className,
  id,
  ...rest
}: SliderProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [first] = useState(value);
  return (
    <div className="t-slider-wrap" data-mine={value !== (factory ?? first) ? "" : undefined}>
      {label ? (
        <div className="t-slider-head">
          <label className="t-field-label" htmlFor={inputId}>
            {label}
          </label>
          <span className="t-slider-val">{formatValue ? formatValue(value) : String(value).replace(".", ",")}</span>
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
        style={{ "--p": `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        className={className ? `t-slider ${className}` : "t-slider"}
        onChange={(e) => onChange?.(Number(e.target.value))}
      />
    </div>
  );
}
