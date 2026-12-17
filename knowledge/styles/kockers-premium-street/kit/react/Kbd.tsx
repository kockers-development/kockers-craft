import type { ReactNode } from "react";

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="t-kbd">{children}</kbd>;
}

export function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="t-kbds">
      {keys.map((k) => <Kbd key={k}>{k}</Kbd>)}
    </span>
  );
}
