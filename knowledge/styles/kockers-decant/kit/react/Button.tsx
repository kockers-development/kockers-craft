import type { ComponentProps } from "react";
import { Pool } from "./Pool";

export interface ButtonProps extends ComponentProps<"button"> {
  main?: boolean;
}

export function Button({ main, className, type = "button", ...rest }: ButtonProps) {
  const dry = rest.disabled || String(rest["aria-disabled"]) === "true";
  const button = <button {...rest} type={type} className={className ? `d-btn ${className}` : "d-btn"} data-body={main && !dry ? "" : undefined} />;
  return main ? <Pool style={{ display: "inline-block" }}>{button}</Pool> : button;
}
