import { Fragment, type HTMLAttributes, type ReactNode } from "react";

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

export interface MediaCardProps {
  image: string;
  imageAlt?: string;
  title: ReactNode;
  description?: ReactNode;
  chips?: ReactNode;
  footer?: ReactNode;
}

export function MediaCard({ image, imageAlt = "", title, description, chips, footer }: MediaCardProps) {
  return (
    <article className="t-card media">
      <div className="ph">
        <img src={image} alt={imageAlt} loading="lazy" />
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
