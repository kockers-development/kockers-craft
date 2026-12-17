import type { HTMLAttributes, ReactNode } from "react";
import { Icon } from "./Icon";

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: "default" | "accent" | "soft" | "crimson";
  small?: boolean;
  onRemove?: () => void;
  removeLabel?: string;
  children: ReactNode;
}

const TONE: Record<NonNullable<ChipProps["tone"]>, string> = {
  default: "",
  accent: "ac",
  soft: "soft",
  crimson: "crimson",
};

export function Chip({ tone = "default", small, onRemove, removeLabel = "Убрать", className, children, ...rest }: ChipProps) {
  const cls = ["t-chip", TONE[tone], small ? "s22" : "", className].filter(Boolean).join(" ");
  return (
    <span {...rest} className={cls}>
      {children}
      {onRemove ? (
        <button type="button" className="x" aria-label={removeLabel} onClick={onRemove}>
          <Icon name="x" size={12} />
        </button>
      ) : null}
    </span>
  );
}
