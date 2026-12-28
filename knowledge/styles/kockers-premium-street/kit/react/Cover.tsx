import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Average, Rate } from "./Rating";

export interface CoverProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title"> {
  image: string;
  title: ReactNode;
  by?: ReactNode;
  average?: number;
  mine?: number | null;
  selected?: boolean;
}

export function Cover({ image, title, by, average, mine, selected, className, type = "button", ...rest }: CoverProps) {
  return (
    <button {...rest} type={type} className={className ? `t-cover ${className}` : "t-cover"} aria-pressed={selected}>
      <span className="pic">
        <img src={image} alt="" loading="lazy" />
        <Rate value={mine ?? null} tag="ты" big />
      </span>
      <span className="name">{title}</span>
      {average !== undefined ? <Average value={average} /> : null}
      {by ? <span className="by">{by}</span> : null}
    </button>
  );
}
