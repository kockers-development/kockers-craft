import { Icon, type IconName } from "./Icon";

export interface BottomNavItem {
  href: string;
  label: string;
  icon: IconName;
}

export interface BottomNavProps {
  items: BottomNavItem[];
  current: string;
  onAdd?: () => void;
  addLabel?: string;
}

export function BottomNav({ items, current, onAdd, addLabel = "Добавить" }: BottomNavProps) {
  const half = Math.ceil(items.length / 2);
  const link = (item: BottomNavItem) => (
    <a key={item.href} href={item.href} aria-current={item.href === current ? "page" : undefined}>
      <Icon name={item.icon} />
      {item.label}
    </a>
  );
  return (
    <nav className="t-nav fixed" aria-label="Нижняя панель">
      {items.slice(0, half).map(link)}
      {onAdd ? (
        <button type="button" className="t-btn p ib s48" aria-label={addLabel} onClick={onAdd}>
          <Icon name="plus" />
        </button>
      ) : null}
      {items.slice(half).map(link)}
    </nav>
  );
}
