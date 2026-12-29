import { useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef, type Ref } from "react";
import { Pool } from "./Pool";

export interface TrayPart {
  key: string;
  name: string;
  value: number;
  out?: string;
  in?: string;
  min?: number;
  dry?: boolean;
}

export interface TrayNames {
  name: string;
  out: string;
  in: string;
  value: number;
}

export interface TrayWords {
  unit: [string, string, string];
  moved: (n: number, from: TrayNames, to: TrayNames, unit: string[]) => string;
  back: (n: number, from: TrayNames, to: TrayNames, unit: string[]) => string;
  home: (n: number, part: TrayNames, unit: string[]) => string;
  taken: (n: number, part: TrayNames, unit: string[]) => string;
  empty: (part: TrayNames) => string;
  next: (part: TrayNames, n: number) => string;
  keys: string;
  tap: string;
}

export interface Pour {
  text: string;
  from: string;
  to: string;
  out: string;
  in: string;
  amount: number;
  back: boolean;
  values: Record<string, number>;
}

export interface TrayElement extends HTMLElement {
  words?: Partial<TrayWords>;
  readonly values: Record<string, number>;
  pour: (from: string, to: string, amount?: number) => boolean;
  undo: () => boolean;
  fill: (values: Record<string, number>) => void;
}

export interface TrayProps {
  label: string;
  parts: TrayPart[];
  step?: number;
  height?: number | string;
  words?: Partial<TrayWords>;
  onPour?: (pour: Pour) => void;
  ref?: Ref<TrayElement>;
}

export function Tray({ height = 340, ...rest }: TrayProps) {
  const shape = JSON.stringify([rest.step, rest.parts.map((p) => ({ ...p, value: 0 }))]);
  return (
    <Pool capillary={18} bond={18}>
      <Vessel key={shape} height={height} {...rest} />
    </Pool>
  );
}

function Vessel({ label, parts, step, height, words, onPour, ref }: TrayProps) {
  const el = useRef<TrayElement>(null);
  const pour = useRef(onPour);
  const [poured, settle] = useReducer((n: number) => n + 1, 0);
  useImperativeHandle(ref, () => el.current!, []);
  useLayoutEffect(() => {
    pour.current = onPour;
    if (el.current) el.current.words = words;
  });
  useEffect(() => {
    const tray = el.current;
    const heard = (e: Event) => {
      if (!pour.current) return;
      pour.current((e as CustomEvent<Pour>).detail);
      settle();
    };
    tray?.addEventListener("pour", heard);
    return () => tray?.removeEventListener("pour", heard);
  }, []);
  const values = Object.fromEntries(parts.map((p) => [p.key, p.value]));
  useEffect(() => {
    const tray = el.current;
    if (tray && parts.some((p) => tray.values[p.key] !== p.value)) tray.fill(values);
  }, [JSON.stringify(values), poured]);
  return (
    <kockers-tray ref={el} role="group" aria-label={label} data-step={step} style={{ height }}>
      {parts.map(({ key, name, value, dry, min, ...of }) => {
        const data = { "data-key": key, "data-value": value, "data-out": of.out, "data-in": of.in, "data-min": min };
        return dry ? (
          <div key={key} {...data} data-dry="">
            {name}
          </div>
        ) : (
          <button key={key} type="button" {...data}>
            {name}
          </button>
        );
      })}
    </kockers-tray>
  );
}
