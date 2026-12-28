import type { ReactNode } from "react";

export interface MessageProps {
  children: ReactNode;
  from?: "me" | "them" | "system";
}

const FROM = { me: "t-msg me", them: "t-msg", system: "t-msg sys" } as const;

export function Message({ children, from = "them" }: MessageProps) {
  return <p className={FROM[from]}>{children}</p>;
}

export function Chat({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="t-chat" role="log" aria-label={label}>
      {children}
    </div>
  );
}
