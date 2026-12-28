import { Tabs as Base } from "@base-ui/react/tabs";
import { useState, type ReactNode } from "react";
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
  label?: string;
}

export function Tabs({ items, value, defaultValue, onChange, label }: TabsProps) {
  return (
    <Base.Root value={value} defaultValue={defaultValue ?? items[0]?.value} onValueChange={(v) => onChange?.(String(v))}>
      <Base.List className="t-seg" aria-label={label}>
        {items.map((item) => (
          <Base.Tab key={item.value} value={item.value}>
            {item.label}
          </Base.Tab>
        ))}
      </Base.List>
      {items.map((item) => (
        <Base.Panel key={item.value} value={item.value} className="t-tabpanel">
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
  const [first] = useState(value);
  return (
    <div className="t-seg" role="group" aria-label={label} data-mine={value !== (factory ?? first) ? "" : undefined}>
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
    <Base.Root value={value} onValueChange={(v) => onChange(String(v))}>
      <Base.List className="t-tiles" aria-label={label} activateOnFocus>
        {items.map((t) => (
          <Base.Tab key={t.value} value={t.value}>
            <Icon name={t.icon} size={24} />
            {t.label}
            {t.count ? <span className="n">{t.count}</span> : null}
          </Base.Tab>
        ))}
      </Base.List>
    </Base.Root>
  );
}
