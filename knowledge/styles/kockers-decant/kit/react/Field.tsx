import { useId, type ComponentProps, type ReactNode } from "react";
import { Pool, useSplit } from "./Pool";

const dress = (className?: string) => (className ? `d-input ${className}` : "d-input");

interface FrameProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
}

function Frame({ id, label, hint, error, children }: FrameProps) {
  return (
    <div className="d-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error || hint ? (
        <span className="d-hint" id={`${id}-hint`} style={error ? { color: "var(--danger)" } : undefined}>
          {error || hint}
        </span>
      ) : null}
    </div>
  );
}

export interface FieldProps extends ComponentProps<"input"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

export function Field({ label, hint, error, id, className, ...rest }: FieldProps) {
  const autoId = useId();
  const own = id ?? autoId;
  return (
    <Frame id={own} label={label} hint={hint} error={error}>
      <input {...rest} id={own} className={dress(className)} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${own}-hint` : rest["aria-describedby"]} />
    </Frame>
  );
}

export interface TextAreaProps extends ComponentProps<"textarea"> {
  label: ReactNode;
  value: string;
  maxLength: number;
  error?: ReactNode;
}

export function TextArea({ label, value, maxLength, error, id, className, ...rest }: TextAreaProps) {
  const autoId = useId();
  const own = id ?? autoId;
  const left = maxLength - value.length;
  const ref = useSplit(left / maxLength);
  const hint = `${window.Law.forms(left, ["Остался", "Осталось", "Осталось"])} ${left} ${window.Law.forms(left, ["знак", "знака", "знаков"])}`;
  return (
    <Frame id={own} label={label} hint={hint} error={error}>
      <textarea {...rest} id={own} className={dress(className)} value={value} maxLength={maxLength} aria-invalid={error ? true : undefined} aria-describedby={`${own}-hint`} />
      <Pool bond={4} capillary={5}>
        <div className="d-split left" data-for={own} ref={ref}>
          <i data-body="" data-shade="0" />
          <i />
        </div>
      </Pool>
    </Frame>
  );
}
