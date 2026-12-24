import { useState, type ReactNode } from "react";
import { Dust } from "./Dust";

export interface ToggleProps {
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
}

export function Toggle({ label, checked, defaultChecked = false, onChange, disabled, id }: ToggleProps) {
  const [inner, setInner] = useState(defaultChecked);
  const on = checked ?? inner;
  return (
    <button
      type="button"
      id={id}
      className="t-tg"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        if (checked === undefined) setInner(!on);
        onChange?.(!on);
      }}
    >
      <Dust kind="switch" />
    </button>
  );
}

export interface SettingRowProps extends ToggleProps {
  description?: ReactNode;
}

export function SettingRow({ label, description, ...toggle }: SettingRowProps) {
  return (
    <div className="t-setrow">
      <span className="tx">
        <b>{label}</b>
        {description ? <span>{description}</span> : null}
      </span>
      <Toggle label={label} {...toggle} />
    </div>
  );
}
