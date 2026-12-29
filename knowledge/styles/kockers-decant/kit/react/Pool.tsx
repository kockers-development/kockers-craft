import { useEffect, useRef, type CSSProperties, type DetailedHTMLProps, type HTMLAttributes } from "react";

type Host<T extends HTMLElement = HTMLElement> = DetailedHTMLProps<HTMLAttributes<T>, T>;

export interface ToastOptions {
  text: string;
  undo?: () => void;
  label?: string;
  life?: number;
  quiet?: boolean;
}

export interface DialogHandle {
  open: (from?: HTMLElement | null) => void;
  close: (value?: string) => Promise<void>;
}

export interface LawEngine {
  mount: (scope?: ParentNode) => void;
  toast: (options: ToastOptions) => { close: () => void };
  dialog: (el: HTMLDialogElement) => DialogHandle;
  forms: (n: number, words: [string, string, string]) => string;
  feel: { on: boolean; set: (on: boolean) => void };
}

declare global {
  interface Window {
    Law: LawEngine;
  }
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "kockers-pool": Host;
      "kockers-line": Host;
      "kockers-tray": Host;
    }
  }
}

export interface PoolProps extends HTMLAttributes<HTMLElement> {
  capillary?: number;
  bond?: number;
}

export function Pool({ capillary, bond, style, ...rest }: PoolProps) {
  return <kockers-pool {...rest} style={{ "--capillary": capillary, "--bond": bond, ...style } as CSSProperties} />;
}

export function useSplit(share: number) {
  const ref = useRef<HTMLDivElement & { paint?: () => void }>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el?.parentElement) return;
    if (el.paint) el.paint();
    else window.Law.mount(el.parentElement);
  }, [share]);
  return ref;
}
