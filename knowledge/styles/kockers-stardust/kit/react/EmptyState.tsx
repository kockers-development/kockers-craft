import type { ReactNode } from "react";
import { Dust, type DustProps } from "./Dust";

export interface EmptyStateProps {
  figure?: DustProps["figure"];
  title: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ figure = "inbox", title, hint, action }: EmptyStateProps) {
  return (
    <div className="t-empty">
      <Dust kind="figure" figure={figure} />
      <b>{title}</b>
      {hint ? <span>{hint}</span> : null}
      {action}
    </div>
  );
}
