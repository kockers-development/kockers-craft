import { Dust } from "./Dust";

export interface DotNumberProps {
  value: number;
  size?: number;
  places?: number;
}

export function DotNumber({ value, size = 48, places }: DotNumberProps) {
  const text = value.toLocaleString("ru-RU");
  return (
    <span className="t-digits">
      <Dust kind="digits" value={text} size={size} places={places} />
      <span className="sr" role="status">{text}</span>
    </span>
  );
}

export function DotWord({ children, as: Tag = "h2" }: { children: string; as?: "h1" | "h2" | "div" }) {
  return (
    <Tag className="t-word">
      <span className="sr">{children}</span>
      <Dust kind="word" value={children} />
    </Tag>
  );
}
