import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";
import { Dust } from "./Dust";
import { Icon } from "./Icon";

export interface ShotProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  src: string;
  label: string;
  picked: boolean;
  onPickedChange: (picked: boolean) => void;
}

export const Shot = forwardRef<HTMLButtonElement, ShotProps>(function Shot({ src, label, picked, onPickedChange, onClick, ...rest }, ref) {
  return (
    <button
      type="button"
      {...rest}
      ref={ref}
      className="t-shot"
      aria-pressed={picked}
      aria-label={label}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onPickedChange(!picked);
      }}
    >
      <img src={src} alt="" draggable={false} />
      <Dust kind="raster" />
      <span className="mark">
        <Icon name="check" size={14} />
      </span>
    </button>
  );
});
