import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";

interface FieldFrameProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  id: string;
  multiline?: boolean;
  end?: ReactNode;
  children: ReactNode;
}

function FieldFrame({ label, hint, error, id, multiline, end, children }: FieldFrameProps) {
  const cls = ["t-field", multiline ? "area" : "", error ? "err" : ""].filter(Boolean).join(" ");
  return (
    <div className="t-field-wrap">
      {label ? <label className="t-field-label" htmlFor={id}>{label}</label> : null}
      <div className={cls}>
        {children}
        {end}
      </div>
      {error ? <span className="t-field-msg err" id={`${id}-msg`}>{error}</span> : hint ? <span className="t-field-msg" id={`${id}-msg`}>{hint}</span> : null}
    </div>
  );
}

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  end?: ReactNode;
}

export function Field({ label, hint, error, end, id, ...rest }: FieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldFrame label={label} hint={hint} error={error} id={fieldId} end={end}>
      <input {...rest} id={fieldId} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${fieldId}-msg` : undefined} />
    </FieldFrame>
  );
}

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

export function TextArea({ label, hint, error, id, ...rest }: TextAreaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldFrame label={label} hint={hint} error={error} id={fieldId} multiline>
      <textarea {...rest} id={fieldId} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${fieldId}-msg` : undefined} />
    </FieldFrame>
  );
}
