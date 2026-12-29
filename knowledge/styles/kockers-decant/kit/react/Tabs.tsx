import { Tabs as Base } from "@base-ui/react/tabs";
import { useState, type ReactNode } from "react";
import { Pool } from "./Pool";

export interface TabItem {
  value: string;
  label: string;
  content: ReactNode;
}

export interface TabsProps {
  label: string;
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
}

export function Tabs({ label, items, value, defaultValue, onChange }: TabsProps) {
  const [first] = useState(defaultValue ?? items[0]?.value);
  return (
    <Base.Root value={value} defaultValue={first} onValueChange={(v) => onChange?.(String(v))}>
      <Pool>
        <Base.List className="d-seg" aria-label={label} activateOnFocus>
          <i data-body="flow" data-follow="[aria-selected=true]" />
          {items.map((item) => (
            <Base.Tab key={item.value} value={item.value}>
              {item.label}
            </Base.Tab>
          ))}
        </Base.List>
      </Pool>
      {items.map((item) => (
        <Base.Panel key={item.value} value={item.value}>
          {item.content}
        </Base.Panel>
      ))}
    </Base.Root>
  );
}
