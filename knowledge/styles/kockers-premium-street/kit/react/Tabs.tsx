import { Tabs as Base } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export interface TabItem {
  value: string;
  label: ReactNode;
  content: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
}

export function Tabs({ items, value, defaultValue, onChange }: TabsProps) {
  return (
    <Base.Root value={value} defaultValue={defaultValue ?? items[0]?.value} onValueChange={(v) => onChange?.(String(v))}>
      <Base.List className="t-seg">
        {items.map((item) => (
          <Base.Tab key={item.value} value={item.value}>
            {item.label}
          </Base.Tab>
        ))}
      </Base.List>
      {items.map((item) => (
        <Base.Panel key={item.value} value={item.value}>
          {item.content}
        </Base.Panel>
      ))}
    </Base.Root>
  );
}

export interface SegmentProps {
  options: { value: string; label: ReactNode }[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  factory?: string;
}

export function Segment({ options, value, onChange, label, factory }: SegmentProps) {
  return (
    <div className="t-seg" role="group" aria-label={label} data-mine={factory !== undefined && value !== factory ? "" : undefined}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export interface TabTile {
  value: string;
  label: string;
  icon: IconName;
  count?: number;
}

export function TabTiles({ items, value, onChange, label }: { items: TabTile[]; value: string; onChange: (value: string) => void; label: string }) {
  return (
    <div className="t-tiles" role="tablist" aria-label={label}>
      {items.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={t.value === value} onClick={() => onChange(t.value)}>
          <Icon name={t.icon} className="s24" />
          {t.label}
          {t.count ? <span className="n">{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
