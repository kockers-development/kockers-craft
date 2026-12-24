import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { Dust } from "./Dust";

export interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  label: ReactNode;
  value: number;
  format?: (value: number) => ReactNode;
  onChange: (value: number) => void;
}

export function Slider({ label, value, format, onChange, id, ...rest }: SliderProps) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className="t-slider-wrap">
      <div className="t-slider-head">
        <label className="t-field-label" htmlFor={inputId}>{label}</label>
        <output htmlFor={inputId}>{format ? format(value) : value}</output>
      </div>
      <div className="t-slider">
        <Dust kind="slider" value={value} />
        <input {...rest} type="range" id={inputId} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      </div>
    </div>
  );
}
