import { Select as Base } from "@base-ui/react/select";
import { useId, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  options: SelectOption[];
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  placeholder?: string;
  label?: ReactNode;
  error?: ReactNode;
  disabled?: boolean;
  name?: string;
  factory?: string | null;
}

export function Select({ options, value, defaultValue, onChange, placeholder = "Выбери", label, error, disabled, name, factory }: SelectProps) {
  const id = useId();
  const [inner, setInner] = useState(defaultValue ?? null);
  const current = value === undefined ? inner : value;
  const [first] = useState(current);
  return (
    <div className="t-field-wrap">
      {label ? <span className="t-field-label" id={`${id}-label`}>{label}</span> : null}
      <Base.Root
        items={options.map((o) => ({ value: o.value, label: o.label }))}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(v) => {
          setInner(v);
          onChange?.(v);
        }}
        disabled={disabled}
        name={name}
      >
        <div className="t-select" data-mine={current !== null && current !== (factory === undefined ? first : factory) ? "" : undefined}>
          <Base.Trigger className={error ? "t-field err" : "t-field"} aria-labelledby={label ? `${id}-label` : undefined}>
            <Base.Value className="val" placeholder={placeholder} />
            <Base.Icon render={<Icon name="chevron" />} />
          </Base.Trigger>
        </div>
        <Base.Portal>
          <Base.Positioner alignItemWithTrigger={false} sideOffset={6} style={{ zIndex: "calc(var(--z-dialog) + 1)" }}>
            <Base.Popup className="t-menu anchored">
              {options.map((o) => (
                <Base.Item key={o.value} value={o.value} disabled={o.disabled}>
                  <Base.ItemText>{o.label}</Base.ItemText>
                  <Base.ItemIndicator keepMounted render={<Icon name="check" className="ck" />} />
                </Base.Item>
              ))}
            </Base.Popup>
          </Base.Positioner>
        </Base.Portal>
      </Base.Root>
      {error ? <span className="t-field-msg err">{error}</span> : null}
    </div>
  );
}
