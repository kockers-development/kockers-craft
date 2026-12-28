import type { SVGProps } from "react";

const ICONS = {
  "activity": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2.5 12.5H7l3-8 4.5 15 3-7h4\"/></g>",
  "alert": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M12 3.5 22 20.5H2z\"/><path d=\"M12 10v4M12 17.3h.01\"/></g>",
  "bell": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M4.5 17.5c2-1.5 2-4 2-7a5.5 5.5 0 0 1 11 0c0 3 0 5.5 2 7z\"/><path d=\"M10 21.5h4\"/></g>",
  "book": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M5 3h14v18H7.5A2.5 2.5 0 0 1 5 18.5z\"/><path d=\"M5 18.5A2.5 2.5 0 0 1 7.5 16H19\"/></g>",
  "bookmark": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M5.5 3h13v18L12 15.5 5.5 21z\"/></g>",
  "chat": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M3 4h18v13H11l-5 4.5V17H3z\"/></g>",
  "check": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 12.5 9.5 18 20 6.5\"/></g>",
  "chevron": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m9 5.5 6.5 6.5L9 18.5\"/></g>",
  "copy": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M9 9h12v12H9z\"/><path d=\"M5 15H3V3h12v2\"/></g>",
  "eye": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M1.8 12S5.5 5.5 12 5.5 22.2 12 22.2 12 18.5 18.5 12 18.5 1.8 12 1.8 12z\"/><circle cx=\"12\" cy=\"12\" r=\"2.3\"/></g>",
  "flame": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M12 2.5c1 4 6.5 6 6.5 11.5a6.5 6.5 0 0 1-13 0c0-2.5 1.5-4 2.5-5.5 1 1 1.5 1.5 2 2.5 1.5-2.5 2-5 2-8.5z\"/></g>",
  "folder": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M3 4h7l2.5 3.5H21V20H3z\"/></g>",
  "grid": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M3.5 3.5h6v6h-6zM14.5 3.5h6v6h-6zM3.5 14.5h6v6h-6zM14.5 14.5h6v6h-6z\"/></g>",
  "home": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M3.5 11 12 3.5l8.5 7.5v9.5h-17z\"/><path d=\"M12 20.5v-5\"/></g>",
  "image": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M3 4h18v16H3z\"/><path d=\"m3.5 17.5 5-5.5 4 4 3-2.5 5 4.5M15.5 8.5h.01\"/></g>",
  "inbox": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M3 13.5 5.5 4h13L21 13.5V20H3z\"/><path d=\"M3 13.5h5l1.5 3h5l1.5-3h5\"/></g>",
  "keyboard": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M2 5h20v14H2z\"/><path d=\"M7 10h.01M12 10h.01M17 10h.01M8 14.8h8\"/></g>",
  "minus": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4.5 12h15\"/></g>",
  "moon": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M20.5 14.5A9 9 0 1 1 9.5 3.5a7 7 0 0 0 11 11z\"/></g>",
  "more": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path stroke-width=\"4\" d=\"M5 12h.01M12 12h.01M19 12h.01\"/></g>",
  "plus": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 4.5v15M4.5 12h15\"/></g>",
  "search": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle class=\"f\" cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path d=\"m15.5 15.5 5 5\"/></g>",
  "send": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M21 3 3 10l7 4 4 7z\"/><path d=\"M21 3 10 14\"/></g>",
  "settings": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M8 3h8l5 5v8l-5 5H8l-5-5V8z\"/><circle cx=\"12\" cy=\"12\" r=\"2.7\"/></g>",
  "skull": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M12 3a8.5 8.5 0 0 0-5 15.3V21h10v-2.7A8.5 8.5 0 0 0 12 3z\"/><path stroke-width=\"3.5\" d=\"M8.8 11.5h.01M15.2 11.5h.01\"/><path d=\"M12 21v-2\"/></g>",
  "sliders": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 7h9M4 17h1M11 17h9\"/><circle class=\"f\" cx=\"16.5\" cy=\"7\" r=\"3\"/><circle class=\"f\" cx=\"8\" cy=\"17\" r=\"3\"/></g>",
  "star": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"m12 2.8 2.8 6 6.5.8-4.8 4.5 1.3 6.5-5.8-3.3-5.8 3.3 1.3-6.5-4.8-4.5 6.5-.8z\"/></g>",
  "sun": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle class=\"f\" cx=\"12\" cy=\"12\" r=\"4.2\"/><path d=\"M12 2v1.5M12 20.5V22M2 12h1.5M20.5 12H22M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1\"/></g>",
  "tag": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M3 3h9l9 9-9 9-9-9z\"/><path stroke-width=\"3.5\" d=\"M8 8h.01\"/></g>",
  "trash": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path class=\"f\" d=\"M5 7h14l-1 14H6z\"/><path d=\"M3 7h18M9 7V3h6v4\"/></g>",
  "undo": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M8.5 4.5 4 9l4.5 4.5M4 9h10a5.5 5.5 0 0 1 0 11H9\"/></g>",
  "up": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 20V4.5M5 11.5l7-7 7 7\"/></g>",
  "user": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle class=\"f\" cx=\"12\" cy=\"7.8\" r=\"4.3\"/><path class=\"f\" d=\"M3.5 21c.5-4.5 4-6 8.5-6s8 1.5 8.5 6z\"/></g>",
  "x": "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m5.5 5.5 13 13M18.5 5.5l-13 13\"/></g>",
} as const;

export type IconName = keyof typeof ICONS;

export interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
  size?: 12 | 14 | 16 | 20;
  label?: string;
}

export function Icon({ name, size = 16, label, className, children: _children, ...rest }: IconProps) {
  return (
    <svg
      {...rest}
      className={className ? `t-ic ${className}` : "t-ic"}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}
