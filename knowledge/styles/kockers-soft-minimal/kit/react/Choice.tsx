import type { InputHTMLAttributes, ReactNode } from "react";
import { Icon } from "./Icon";

export interface ChoiceProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  children: ReactNode;
  onChange?: (checked: boolean) => void;
}

function Choice({ type, children, onChange, className, ...rest }: ChoiceProps & { type: "checkbox" | "radio" }) {
  return (
    <label className={className ? `t-choice ${className}` : "t-choice"}>
      <input {...rest} type={type} onChange={(e) => onChange?.(e.target.checked)} />
      {type === "checkbox" ? (
        <span className="t-ck">
          <Icon name="check" />
        </span>
      ) : (
        <span className="t-rd" />
      )}
      {children}
    </label>
  );
}

export function Checkbox(props: ChoiceProps) {
  return <Choice {...props} type="checkbox" />;
}

export function Radio(props: ChoiceProps) {
  return <Choice {...props} type="radio" />;
}
