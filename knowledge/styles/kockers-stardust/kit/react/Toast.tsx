import { Toast as Base } from "@base-ui/react/toast";
import type { CSSProperties, ReactNode } from "react";

function ToastList() {
  const { toasts } = Base.useToastManager();
  return toasts.map((toast) => (
    <Base.Root key={toast.id} toast={toast} className="t-toast">
      <Base.Title render={<span />} />
      {toast.actionProps ? (
        <>
          <span className="left" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <i key={i} style={{ "--i": i } as CSSProperties} />
            ))}
          </span>
          <Base.Action className="act" />
        </>
      ) : null}
    </Base.Root>
  ));
}

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <Base.Provider timeout={6000} limit={1}>
      {children}
      <Base.Portal>
        <Base.Viewport className="t-toast-dock">
          <ToastList />
        </Base.Viewport>
      </Base.Portal>
    </Base.Provider>
  );
}

export function useToast() {
  const manager = Base.useToastManager();
  return (text: string, action?: { label: string; onClick: () => void }) =>
    manager.add({
      title: text,
      actionProps: action ? { children: action.label, onClick: action.onClick } : undefined,
    });
}
