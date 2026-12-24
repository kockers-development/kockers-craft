import type { InputHTMLAttributes, ReactNode } from "react";
import { Dust } from "./Dust";

export interface ChoiceProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  children: ReactNode;
}

function Choice({ type, mark, children, ...rest }: ChoiceProps & { type: "checkbox" | "radio"; mark: string }) {
  return (
    <label className="t-choice">
      <input {...rest} type={type} />
      <span className={mark}>
        <Dust kind="check" value={String(rest.checked ?? "")} />
      </span>
      {children}
    </label>
  );
}

export function Checkbox(props: ChoiceProps) {
  return <Choice {...props} type="checkbox" mark="t-ck" />;
}

export function Radio(props: ChoiceProps) {
  return <Choice {...props} type="radio" mark="t-rd" />;
}
