import { Fragment, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type SyntheticEvent } from "react";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
}

export function Card({ title, footer, className, children, ...rest }: CardProps) {
  return (
    <section {...rest} className={className ? `t-card ${className}` : "t-card"}>
      {title ? <h3>{title}</h3> : null}
      {children}
      {footer ? <div className="ft">{footer}</div> : null}
    </section>
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="t-grid">{children}</div>;
}

interface Tint {
  hue: number;
  warm: boolean;
}

function pickTint(img: HTMLImageElement): Tint | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 24;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let px: Uint8ClampedArray;
  try {
    ctx.drawImage(img, 0, 0, 24, 24);
    px = ctx.getImageData(0, 0, 24, 24).data;
  } catch {
    return null;
  }
  const buckets = Array.from({ length: 24 }, () => ({ w: 0, x: 0, y: 0 }));
  for (let i = 0; i + 3 < px.length; i += 4) {
    const [r, g, b] = [px[i] / 255, px[i + 1] / 255, px[i + 2] / 255];
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (px[i + 3] < 128 || max < 0.16 || d < 0.12) continue;
    const h = ((max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * Math.PI) / 3;
    const bucket = buckets[Math.floor((h / (2 * Math.PI)) * 24) % 24];
    bucket.w += d;
    bucket.x += Math.cos(h) * d;
    bucket.y += Math.sin(h) * d;
  }
  const best = buckets.reduce((a, c) => (c.w > a.w ? c : a));
  if (best.w < (px.length / 4) * 0.02) return null;
  const hue = ((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360;
  return { hue: Math.round(hue), warm: hue > 10 && hue < 75 };
}

export interface MediaCardProps {
  image: string;
  imageAlt?: string;
  title: ReactNode;
  description?: ReactNode;
  chips?: ReactNode;
  footer?: ReactNode;
  tint?: boolean;
}

export function MediaCard({ image, imageAlt = "", title, description, chips, footer, tint = false }: MediaCardProps) {
  const [picked, setPicked] = useState<Tint | null>(null);
  const on = tint ? picked : null;
  const cls = ["t-card media", on ? "tint" : "", on?.warm ? "warm" : ""].filter(Boolean).join(" ");
  const onLoad = tint ? (e: SyntheticEvent<HTMLImageElement>) => setPicked(pickTint(e.currentTarget)) : undefined;
  return (
    <article className={cls} style={on ? ({ "--tint": `hsl(${on.hue} 70% 55%)` } as CSSProperties) : undefined}>
      <div className="ph">
        <img src={image} alt={imageAlt} loading="lazy" onLoad={onLoad} />
      </div>
      <div className="bd">
        <h3>{title}</h3>
        {description ? <p>{description}</p> : null}
        {chips ? <div className="chips">{chips}</div> : null}
      </div>
      {footer ? <div className="ft">{footer}</div> : null}
    </article>
  );
}

export interface SummaryCardProps {
  title: ReactNode;
  rows: { label: ReactNode; value: ReactNode }[];
  total?: { label: ReactNode; value: ReactNode };
  action?: ReactNode;
}

export function SummaryCard({ title, rows, total, action }: SummaryCardProps) {
  return (
    <aside className="t-card summary">
      <h3>{title}</h3>
      <dl>
        {rows.map((row, i) => (
          <Fragment key={i}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </Fragment>
        ))}
      </dl>
      {total ? (
        <div className="total">
          <span>{total.label}</span>
          <span>{total.value}</span>
        </div>
      ) : null}
      {action}
    </aside>
  );
}
