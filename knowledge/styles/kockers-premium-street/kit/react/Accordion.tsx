import { Accordion as Base } from "@base-ui/react/accordion";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

export interface AccordionItem {
  value: string;
  title: ReactNode;
  content: ReactNode;
}

export interface AccordionProps {
  items: AccordionItem[];
  multiple?: boolean;
  defaultValue?: string[];
}

export function Accordion({ items, multiple = false, defaultValue }: AccordionProps) {
  return (
    <Base.Root className="t-accordion" multiple={multiple} defaultValue={defaultValue}>
      {items.map((item) => (
        <Base.Item key={item.value} value={item.value} className="item">
          <Base.Header>
            <Base.Trigger className="trig">
              {item.title}
              <Icon name="chevron" />
            </Base.Trigger>
          </Base.Header>
          <Base.Panel className="panel">
            <div className="body">{item.content}</div>
          </Base.Panel>
        </Base.Item>
      ))}
    </Base.Root>
  );
}
