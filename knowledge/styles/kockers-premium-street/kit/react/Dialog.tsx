import { Dialog as Base } from "@base-ui/react/dialog";
import type { ReactNode } from "react";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  wide?: boolean;
  actions: ReactNode;
  children?: ReactNode;
}

export function Dialog({ open, onOpenChange, title, description, wide, actions, children }: DialogProps) {
  return (
    <Base.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Base.Portal>
        <Base.Backdrop className="t-scrim" />
        <Base.Viewport className="t-viewport">
          <Base.Popup className={wide ? "t-dlg wide" : "t-dlg"}>
            <Base.Title render={<h2 />}>{title}</Base.Title>
            {description ? <Base.Description>{description}</Base.Description> : null}
            {children}
            <div className="btns">{actions}</div>
          </Base.Popup>
        </Base.Viewport>
      </Base.Portal>
    </Base.Root>
  );
}

export const DialogClose = Base.Close;

export function DialogForm({ children }: { children: ReactNode }) {
  return <div className="form">{children}</div>;
}

export function DialogObject({ where, what }: { where: ReactNode; what: ReactNode }) {
  return (
    <div className="obj">
      <span className="g">{where}</span>
      <span className="t">{what}</span>
    </div>
  );
}
