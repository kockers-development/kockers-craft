import { useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";

interface OptionProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  type: "radio" | "checkbox";
  mine: boolean;
  small?: boolean;
  count?: number;
  children: ReactNode;
}

function Option({ type, mine, small, count, children, ...input }: OptionProps) {
  const [peel, setPeel] = useState(false);
  const was = useRef(mine);
  useLayoutEffect(() => {
    const torn = was.current && !mine;
    was.current = mine;
    setPeel(torn);
    if (!torn) return;
    const timer = setTimeout(() => setPeel(false), 220);
    return () => clearTimeout(timer);
  }, [mine]);
  return (
    <label className={small ? "t-opt s32" : "t-opt"} data-mine={mine ? "" : undefined} data-peel={peel ? "" : undefined}>
      <input {...input} type={type} />
      <span>{children}</span>
      {count !== undefined ? <span className="n">{count}</span> : null}
    </label>
  );
}

export interface OptionsProps<V extends string | number> {
  options: { value: V; label: ReactNode; count?: number }[];
  value: V | null;
  onChange: (value: V) => void;
  label: string;
  factory?: V | null;
  layout?: "wrap" | "strip" | "ten";
}

const LAYOUT = { wrap: "t-opts", strip: "t-strip", ten: "t-opts ten" } as const;

export function Options<V extends string | number>({ options, value, onChange, label, factory, layout = "wrap" }: OptionsProps<V>) {
  const name = useId();
  const [first] = useState(value);
  const usual = factory === undefined ? first : factory;
  return (
    <fieldset className={LAYOUT[layout]}>
      <legend className="t-sr">{label}</legend>
      {options.map((o) => (
        <Option key={o.value} type="radio" name={name} checked={o.value === value} mine={o.value === value && o.value !== usual} count={o.count} onChange={() => onChange(o.value)}>
          {o.label}
        </Option>
      ))}
    </fieldset>
  );
}

export interface OptionToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  factory?: boolean;
  small?: boolean;
  count?: number;
  children: ReactNode;
}

export function OptionToggle({ checked, onChange, factory, small, count, children }: OptionToggleProps) {
  const [first] = useState(checked);
  return (
    <Option type="checkbox" checked={checked} mine={checked !== (factory ?? first)} small={small} count={count} onChange={(e) => onChange(e.target.checked)}>
      {children}
    </Option>
  );
}
