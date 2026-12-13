import type { ReactNode } from "react";

const DOT = { ok: "t-dot", error: "t-dot err", accent: "t-dot ac", idle: "t-dot idle" } as const;

export function Status({ tone = "ok", children }: { tone?: keyof typeof DOT; children: ReactNode }) {
  return (
    <span className="t-status" role="status">
      <i className={DOT[tone]} aria-hidden="true" />
      {children}
    </span>
  );
}
