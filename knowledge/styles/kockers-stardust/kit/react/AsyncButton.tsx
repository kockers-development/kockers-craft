import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Dust } from "./Dust";

type State = "idle" | "busy" | "done" | "fail";

export interface AsyncButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children"> {
  action: () => Promise<unknown>;
  children: ReactNode;
  busy: ReactNode;
  done: ReactNode;
  fail?: ReactNode;
  onFail?: (error: unknown) => void;
  variant?: "primary" | "secondary";
}

export function AsyncButton({ action, children, busy, done, fail = "Повторить", onFail, variant = "primary", className, ...rest }: AsyncButtonProps) {
  const [state, setState] = useState<State>("idle");
  const running = useRef(false);
  useEffect(() => {
    if (state !== "done") return;
    const timer = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(timer);
  }, [state]);
  const run = async () => {
    if (running.current) return;
    running.current = true;
    setState("busy");
    try {
      await action();
      setState("done");
    } catch (error) {
      setState("fail");
      onFail?.(error);
    } finally {
      running.current = false;
    }
  };
  const cls = ["t-btn", "async", variant === "primary" ? "p" : "", className].filter(Boolean).join(" ");
  return (
    <button {...rest} type="button" className={cls} data-state={state} aria-disabled={state === "busy" || undefined} onClick={run}>
      <Dust kind="state" />
      <span className="stack" aria-live="polite">
        <span className="s-idle">{children}</span>
        <span className="s-busy">{busy}</span>
        <span className="s-done">{done}</span>
        <span className="s-fail">{fail}</span>
      </span>
    </button>
  );
}
