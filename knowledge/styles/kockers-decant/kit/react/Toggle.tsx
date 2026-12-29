import { useId, type ComponentProps, type ReactNode } from "react";
import { Pool } from "./Pool";

export interface ToggleProps extends Omit<ComponentProps<"input">, "type" | "onChange"> {
  label: ReactNode;
  hint?: ReactNode;
  onChange?: (checked: boolean) => void;
}

export function Toggle({ label, hint, onChange, id, ...rest }: ToggleProps) {
  const autoId = useId();
  return (
    <Pool className="d-row">
      <label htmlFor={id ?? autoId}>
        {label}
        {hint ? <small>{hint}</small> : null}
      </label>
      <span className="d-switch">
        <input {...rest} id={id ?? autoId} type="checkbox" role="switch" onChange={(e) => onChange?.(e.target.checked)} />
        <i data-body="spring" />
      </span>
    </Pool>
  );
}
