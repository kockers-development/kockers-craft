import { Fragment, type HTMLAttributes, type ReactNode } from "react";
import type { TierId } from "./TierBadge";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: ReactNode;
  footer?: ReactNode;
  tier?: TierId;
  deck?: boolean;
  interactive?: boolean;
  children?: ReactNode;
}

export function Card({ title, footer, tier, deck, interactive, className, children, ...rest }: CardProps) {
  const cls = ["t-card", deck ? "deck" : "", interactive ? "interactive" : "", className].filter(Boolean).join(" ");
  return (
    <section {...rest} data-tier={tier} className={cls}>
      {title ? <h3 className="t-h card-18">{title}</h3> : null}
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
  deck?: boolean;
}

export function MediaCard({ image, imageAlt = "", title, description, chips, footer, tier, deck }: MediaCardProps) {
  const cls = ["t-card media interactive", deck ? "deck" : ""].filter(Boolean).join(" ");
  return (
    <article className={cls} data-tier={tier}>
      <div className="shot">
        <img src={image} alt={imageAlt} loading="lazy" />
      </div>
      <div className="body">
        <h3 className="t-h card-18">{title}</h3>
        {description ? <p className="small-13">{description}</p> : null}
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
      <h3 className="t-h card-18">{title}</h3>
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
