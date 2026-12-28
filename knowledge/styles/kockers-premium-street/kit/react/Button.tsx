import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { Tooltip } from "./Tooltip";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = { primary: "p", secondary: "", quiet: "g", danger: "d" };
const SIZE: Record<ButtonSize, string> = { sm: "s32", md: "", lg: "s48" };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  children?: ReactNode;
}

export function Button({ variant = "secondary", size = "md", icon, children, className, type = "button", ...rest }: ButtonProps) {
  const cls = ["t-btn", VARIANT[variant], SIZE[size], className].filter(Boolean).join(" ");
  return (
    <button {...rest} type={type} className={cls}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonProps, "icon" | "children"> {
  icon: IconName;
  label: string;
  kbd?: string[];
  mine?: boolean;
}

export function IconButton({ icon, label, kbd, mine, size = "md", variant = "secondary", className, type = "button", ...rest }: IconButtonProps) {
  const cls = ["t-btn", "ib", VARIANT[variant], SIZE[size], className].filter(Boolean).join(" ");
  return (
    <Tooltip content={label} kbd={kbd}>
      <button {...rest} type={type} className={cls} aria-label={label} aria-pressed={mine} data-mine={mine ? "" : undefined}>
        <Icon name={icon} />
      </button>
    </Tooltip>
  );
}
