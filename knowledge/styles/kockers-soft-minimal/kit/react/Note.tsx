import type { ReactNode } from "react";

export interface StateProps {
  children: ReactNode;
  wait?: boolean;
}

export function State({ children, wait }: StateProps) {
  return (
    <span className="t-state" data-wait={wait ? "" : undefined}>
      {children}
    </span>
  );
}

export interface NoteProps {
  children: ReactNode;
  action?: string;
  onAction?: () => void;
  wait?: boolean;
}

export function Note({ children, action, onAction, wait = true }: NoteProps) {
  const mark = wait ? "" : undefined;
  return (
    <div className="t-note" role="status" data-wait={mark}>
      <span>{children}</span>
      {action ? (
        <button type="button" className="t-btn s32" data-wait={mark} onClick={onAction}>
          {action}
        </button>
      ) : null}
    </div>
  );
}
