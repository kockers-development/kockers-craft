import { Dialog as Base } from "@base-ui/react/dialog";
import { useRef, type PointerEvent, type ReactNode } from "react";
import { IconButton } from "./Button";

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
}

function Grab({ onClose }: { onClose: () => void }) {
  const pull = useRef<{ from: number; y: number; at: number; speed: number } | null>(null);
  const sheet = (e: PointerEvent<HTMLButtonElement>) => e.currentTarget.closest<HTMLElement>(".t-sheet");
  const end = (e: PointerEvent<HTMLButtonElement>) => {
    const p = pull.current;
    const el = sheet(e);
    pull.current = null;
    if (!p || !el) return;
    const far = p.y - p.from;
    el.style.transition = "";
    if (far > 90 || (far > 8 && p.speed > 0.6)) onClose();
    requestAnimationFrame(() => {
      if (!el.hasAttribute("data-closed")) el.style.translate = "";
    });
  };
  return (
    <button
      type="button"
      className="grab"
      aria-label="Закрыть"
      onPointerDown={(e) => {
        pull.current = { from: e.clientY, y: e.clientY, at: e.timeStamp, speed: 0 };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const p = pull.current;
        const el = sheet(e);
        if (!p || !el) return;
        pull.current = { from: p.from, y: e.clientY, at: e.timeStamp, speed: (e.clientY - p.y) / Math.max(1, e.timeStamp - p.at) };
        el.style.transition = "none";
        el.style.translate = `0 ${Math.max(0, e.clientY - p.from)}px`;
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onClick={(e) => {
        if (!e.detail) onClose();
      }}
    />
  );
}

export function Sheet({ open, onOpenChange, title, children }: SheetProps) {
  return (
    <Base.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Base.Portal>
        <Base.Backdrop className="t-scrim under-sheet" />
        <Base.Popup className="t-sheet">
          <Grab onClose={() => onOpenChange(false)} />
          <div className="hd">
            <Base.Title render={<h2 />}>{title}</Base.Title>
            <Base.Close render={<IconButton icon="x" label="Закрыть" variant="quiet" />} />
          </div>
          {children}
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}
