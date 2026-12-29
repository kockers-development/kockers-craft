import { useId, type ComponentProps, type ReactNode } from "react";
import { Pool } from "./Pool";

export interface RadioGroupProps<T extends string> {
  label: ReactNode;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
}

export function RadioGroup<T extends string>({ label, options, value, onChange }: RadioGroupProps<T>) {
  const name = useId();
  return (
    <Pool capillary={6}>
      <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
        <legend className="d-label">{label}</legend>
        <i data-body="flow" data-follow=":checked" data-inset="5" />
        {options.map((o) => (
          <label key={o.value} className="d-pick">
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </fieldset>
    </Pool>
  );
}

export interface CheckboxProps extends Omit<ComponentProps<"input">, "type" | "onChange"> {
  onChange?: (checked: boolean) => void;
}

export function Checkbox({ children, onChange, ...rest }: CheckboxProps) {
  return (
    <Pool capillary={6}>
      <label className="d-pick">
        <input {...rest} type="checkbox" onChange={(e) => onChange?.(e.target.checked)} />
        <i data-body="" />
        {children}
      </label>
    </Pool>
  );
}
