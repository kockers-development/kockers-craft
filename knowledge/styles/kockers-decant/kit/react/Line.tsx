export interface LineProps {
  children: string;
  still?: boolean;
  lean?: number;
}

export function Line({ children, still, lean }: LineProps) {
  return (
    <kockers-line key={children} data-still={still ? "" : undefined} data-lean={lean}>
      {children}
    </kockers-line>
  );
}
