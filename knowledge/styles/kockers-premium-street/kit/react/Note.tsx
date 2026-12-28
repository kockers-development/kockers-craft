import type { ReactNode } from "react";

export interface NoteProps {
  author: ReactNode;
  rating?: number;
  mine?: boolean;
  children: ReactNode;
  actions?: ReactNode;
}

export function Note({ author, rating, mine, children, actions }: NoteProps) {
  return (
    <article className="t-note" data-mine={mine ? "" : undefined}>
      <p className="who">
        <span>{author}</span>
        {rating !== undefined ? <span className="t-avg">{String(rating).replace(".", ",")}</span> : null}
      </p>
      <p>{children}</p>
      {actions ? <div className="t-opts">{actions}</div> : null}
    </article>
  );
}

export function Chat({ label, children }: { label: string; children: ReactNode }) {
  return <div className="t-chat" role="log" aria-label={label}>{children}</div>;
}

export function Message({ mine, system, children }: { mine?: boolean; system?: boolean; children: ReactNode }) {
  return <p className={system ? "t-msg sys" : "t-msg"} data-mine={mine ? "" : undefined}>{children}</p>;
}
