import type { CSSProperties, ReactNode } from "react";

export function ScrollBox({ children, label, style, className }: { children: ReactNode; label: string; style?: CSSProperties; className?: string }) {
  return (
    <div className={className ? `t-scrollbox ${className}` : "t-scrollbox"} style={style} role="region" aria-label={label} tabIndex={0}>
      <div className="t-scroll">{children}</div>
    </div>
  );
}
