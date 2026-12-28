import { Fragment, type HTMLAttributes, type ReactNode } from "react";
import type { TierId } from "./TierBadge";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: ReactNode;
  footer?: ReactNode;
  tier?: TierId;
  href?: string;
  onOpen?: () => void;
  children?: ReactNode;
}

export function Card({ title, footer, tier, href, onOpen, className, children, ...rest }: CardProps) {
  const cls = ["t-card", href || onOpen ? "interactive" : "", className].filter(Boolean).join(" ");
  const opener = href ? <a className="t-open" href={href} onClick={onOpen}>{title}</a> : onOpen ? <button type="button" className="t-open" onClick={onOpen}>{title}</button> : title;
  return (
    <section {...rest} data-tier={tier} className={cls}>
      {title ? <h3 className="title-17">{opener}</h3> : null}
      {children}
      {footer ? <div className="ft">{footer}</div> : null}
    </section>
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="t-grid">{children}</div>;
}

export interface MediaCardProps {
  image: string;
  imageAlt?: string;
  title: ReactNode;
  description?: ReactNode;
  chips?: ReactNode;
  footer?: ReactNode;
  tier?: TierId;
}

export function MediaCard({ image, imageAlt = "", title, description, chips, footer, tier }: MediaCardProps) {
  return (
    <article className="t-card media" data-tier={tier}>
      <div className="shot">
        <img src={image} alt={imageAlt} loading="lazy" />
      </div>
      <div className="body">
        <h3 className="title-17">{title}</h3>
        {description ? <p className="small-14">{description}</p> : null}
        {chips ? <div className="chips">{chips}</div> : null}
        {footer ? <div className="foot">{footer}</div> : null}
      </div>
    </article>
  );
}

export interface SummaryCardProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  score?: ReactNode;
  rows: { label: ReactNode; value: ReactNode }[];
  total?: { label: ReactNode; value: ReactNode };
  action?: ReactNode;
  tier?: TierId;
}

export function SummaryCard({ title, eyebrow, score, rows, total, action, tier }: SummaryCardProps) {
  return (
    <aside className="t-card summary" data-tier={tier}>
      {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
      <h3 className="title-17">{title}</h3>
      {score ? <div className="big">{score}</div> : null}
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
