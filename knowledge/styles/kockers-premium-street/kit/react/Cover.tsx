import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Average, Rate } from "./Rating";

export interface CoverProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title"> {
  image: string;
  title: ReactNode;
  by?: ReactNode;
  average?: number;
  mine?: number;
  selected?: boolean;
}

export function Cover({ image, title, by, average, mine, selected, className, type = "button", ...rest }: CoverProps) {
  return (
    <button {...rest} type={type} className={className ? `t-cover ${className}` : "t-cover"} aria-pressed={selected}>
      <span className="pic">
        <img src={image} alt="" loading="lazy" />
        {mine !== undefined ? <Rate value={mine} tag="ты" big /> : null}
      </span>
      <span className="name">{title}</span>
      {average !== undefined ? <Average value={average} /> : null}
      {by ? <span className="by">{by}</span> : null}
    </button>
  );
}
