import type { HTMLAttributes, ReactNode } from "react";

export type TierId = "unrated" | "dirt" | "bronze" | "silver" | "gold" | "platinum" | "diamond";

const TIER_LABELS: Record<TierId, string> = {
  unrated: "UNRATED",
  dirt: "T-06 DIRT",
  bronze: "T-05 BRONZE",
  silver: "T-04 SILVER",
  gold: "T-03 GOLD",
  platinum: "T-02 PLATINUM",
  diamond: "T-01 DIAMOND",
};

export interface TierBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tier: TierId;
  score?: number | string;
  label?: string;
}

export function TierBadge({ tier, score, label, className, ...rest }: TierBadgeProps) {
  const cls = ["t-tier-badge", className].filter(Boolean).join(" ");
  return (
    <span {...rest} data-tier={tier} className={cls}>
      <span>{label ?? TIER_LABELS[tier]}</span>
      {score !== undefined ? <span className="score">{score}</span> : null}
    </span>
  );
}

export interface StickerProps extends HTMLAttributes<HTMLSpanElement> {
  tier?: TierId;
  children: ReactNode;
}

export function Sticker({ tier, className, children, ...rest }: StickerProps) {
  const cls = ["t-sticker", className].filter(Boolean).join(" ");
  return (
    <span {...rest} data-tier={tier} className={cls}>
      {children}
    </span>
  );
}
