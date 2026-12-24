import { Tabs as Base } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { Dust } from "./Dust";

function Label({ children }: { children: ReactNode }) {
  return typeof children === "string" ? <span className="lbl" data-text={children}>{children}</span> : <>{children}</>;
}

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
        <Dust kind="segment" />
        {items.map((item) => (
          <Base.Tab key={item.value} value={item.value}>
            <Label>{item.label}</Label>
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
}

export function Segment({ options, value, onChange, label }: SegmentProps) {
  return (
    <div className="t-seg" role="group" aria-label={label}>
      <Dust kind="segment" />
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          <Label>{o.label}</Label>
        </button>
      ))}
    </div>
  );
}
