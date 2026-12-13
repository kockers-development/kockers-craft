import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export interface EmptyStateProps {
  icon?: IconName;
  title: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ icon = "inbox", title, hint, action }: EmptyStateProps) {
  return (
    <div className="t-empty">
      <span className="circ"><Icon name={icon} size={20} /></span>
      <b>{title}</b>
      {hint ? <span>{hint}</span> : null}
      {action}
    </div>
  );
}
