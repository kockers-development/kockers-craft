import type { HTMLAttributes, ReactNode } from "react";
import { Icon } from "./Icon";

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: "default" | "crimson";
  mine?: boolean;
  small?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
  children: ReactNode;
}

const TONE: Record<NonNullable<ChipProps["tone"]>, string> = {
  default: "",
  crimson: "crimson",
};

export function Chip({ tone = "default", mine, small, onRemove, removeLabel = "Убрать", className, children, ...rest }: ChipProps) {
  const cls = ["t-chip", TONE[tone], small ? "s22" : "", className].filter(Boolean).join(" ");
  return (
    <span {...rest} className={cls} data-mine={mine ? "" : undefined}>
      {children}
      {onRemove ? (
        <button type="button" className="x" aria-label={removeLabel} onClick={onRemove}>
          <Icon name="x" className="s16" />
        </button>
      ) : null}
    </span>
  );
}
