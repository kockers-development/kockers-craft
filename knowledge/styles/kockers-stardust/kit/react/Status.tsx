import type { ReactNode } from "react";
import { Dust, type DustTone } from "./Dust";

export function Status({ tone = "ok", children }: { tone?: DustTone; children: ReactNode }) {
  return (
    <span className="t-status" role="status">
      <Dust kind="status" tone={tone} />
      {children}
    </span>
  );
}
