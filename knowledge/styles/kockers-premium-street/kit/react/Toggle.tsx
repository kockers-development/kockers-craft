import { useState, type ReactNode } from "react";

export interface ToggleProps {
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  factory?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
}

export function Toggle({ label, checked, defaultChecked = false, factory, onChange, disabled, id }: ToggleProps) {
  const [inner, setInner] = useState(defaultChecked);
  const on = checked ?? inner;
  const [first] = useState(on);
  return (
    <button
      type="button"
      id={id}
      className="t-tg"
      role="switch"
      aria-checked={on}
      aria-label={label}
      data-mine={on !== (factory ?? first) ? "" : undefined}
      disabled={disabled}
      onClick={() => {
        if (checked === undefined) setInner(!on);
        onChange?.(!on);
      }}
    />
  );
}

export interface SettingRowProps extends ToggleProps {
  description?: ReactNode;
  was?: ReactNode;
}

export function SettingRow({ label, description, was, ...toggle }: SettingRowProps) {
  return (
    <label className="t-setrow">
      <span className="tx">
        <b>{label}</b>
        {description ? <span>{description}</span> : null}
        {was ? <span className="was">{was}</span> : null}
      </span>
      <Toggle label={label} {...toggle} />
    </label>
  );
}
