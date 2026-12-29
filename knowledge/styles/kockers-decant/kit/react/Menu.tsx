import { useEffect, useRef } from "react";
import { Pool } from "./Pool";

export interface MenuItem {
  label: string;
  onSelect: () => void;
}

export function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const live = useRef(items);
  useEffect(() => {
    live.current = items;
  });
  useEffect(() => {
    const el = box.current;
    if (!el?.parentElement) return;
    window.Law.mount(el.parentElement);
    const choose = (e: Event) => live.current[[...(list.current?.children ?? [])].indexOf(e.target as Element)]?.onSelect();
    el.addEventListener("choose", choose);
    return () => el.removeEventListener("choose", choose);
  }, []);
  return (
    <Pool>
      <div className="d-menu" ref={box}>
        <i data-body="flow" data-follow="[data-lit]" />
        <button type="button" className="d-btn" aria-haspopup="menu" aria-expanded="false">
          {label}
        </button>
        <div role="menu" ref={list} hidden>
          {items.map((item) => (
            <button key={item.label} type="button" role="menuitem" tabIndex={-1}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </Pool>
  );
}
