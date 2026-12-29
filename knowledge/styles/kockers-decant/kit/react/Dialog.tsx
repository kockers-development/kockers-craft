import { useEffect, useId, useReducer, useRef, type ReactNode, type SyntheticEvent } from "react";
import type { DialogHandle } from "./Pool";

export interface DialogProps {
  open: boolean;
  onClose: (value: string) => void;
  title: ReactNode;
  actions: ReactNode;
  children?: ReactNode;
}

export function Dialog({ open, onClose, title, actions, children }: DialogProps) {
  const el = useRef<HTMLDialogElement>(null);
  const handle = useRef<DialogHandle>(null);
  const [closed, settle] = useReducer((n: number) => n + 1, 0);
  const id = useId();
  useEffect(() => {
    if (!el.current) return;
    handle.current ??= window.Law.dialog(el.current);
    if (open) handle.current.open();
    else void handle.current.close("");
  }, [open, closed]);
  const heard = (e: SyntheticEvent<HTMLDialogElement>) => {
    if (e.target !== e.currentTarget) return;
    settle();
    if (open) onClose(e.currentTarget.returnValue);
  };
  return (
    <dialog className="d-dialog" ref={el} aria-labelledby={id} onClose={heard}>
      <h2 id={id}>{title}</h2>
      {children}
      <div className="d-acts">{actions}</div>
    </dialog>
  );
}
