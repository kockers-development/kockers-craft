import type { HTMLAttributes, ReactNode } from "react";
import { Icon } from "./Icon";

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: "default" | "accent";
  small?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
  children: ReactNode;
}

export function Chip({ tone = "default", small, onRemove, removeLabel = "Убрать", className, children, ...rest }: ChipProps) {
  const cls = ["t-chip", tone === "accent" ? "ac" : "", small ? "s22" : "", onRemove ? "x" : "", className].filter(Boolean).join(" ");
  return (
    <span {...rest} className={cls}>
      {children}
      {onRemove ? (
        <button type="button" aria-label={removeLabel} onClick={onRemove}>
          <Icon name="x" size={12} />
        </button>
      ) : null}
    </span>
  );
}
