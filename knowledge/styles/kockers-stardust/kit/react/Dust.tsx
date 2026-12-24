import { createElement } from "react";

export type DustTone = "accent" | "ok" | "danger" | "dim" | "fg";

export interface DustProps {
  kind: "switch" | "check" | "segment" | "progress" | "slider" | "state" | "loader" | "status" | "digits" | "word" | "figure" | "units" | "raster";
  value?: string | number;
  size?: number;
  places?: number;
  figure?: "arrow" | "search" | "inbox" | "check";
  tone?: DustTone;
}

interface DustApi {
  scatter: (target: Element) => Promise<void>;
  gather: (target: Element) => Promise<void>;
}

function api(): DustApi | undefined {
  return (window as unknown as { Kockers?: { dust?: DustApi } }).Kockers?.dust;
}

export function Dust(props: DustProps) {
  return createElement("kockers-dust", { ...props, "aria-hidden": "true", suppressHydrationWarning: true });
}

export function scatter(target: Element | null): Promise<void> {
  return (target && api()?.scatter(target)) || Promise.resolve();
}

export function gather(target: Element | null): Promise<void> {
  return (target && api()?.gather(target)) || Promise.resolve();
}
