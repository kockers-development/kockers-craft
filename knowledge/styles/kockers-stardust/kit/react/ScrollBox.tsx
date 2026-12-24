import type { CSSProperties, ReactNode } from "react";

export function ScrollBox({ children, style, className }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  return (
    <div className={className ? `t-scrollbox ${className}` : "t-scrollbox"} style={style}>
      <div className="t-scroll">{children}</div>
    </div>
  );
}
