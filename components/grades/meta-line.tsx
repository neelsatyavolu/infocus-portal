import type { ReactNode } from "react";

/**
 * Facts on one line with a dot between them. Where the line wraps the dot is dropped: every
 * item carries its dot in front, and the box cuts off the ones that start a line.
 */
export function MetaLine({ items, title }: { items: ReactNode[]; title?: string }) {
  return (
    <span title={title} className="block overflow-hidden">
      <span className="-ml-3 flex flex-wrap">
        {items.map((item, index) => (
          <span key={index} className="relative min-w-0 pl-3 before:absolute before:left-1 before:content-['·']">
            {item}
          </span>
        ))}
      </span>
    </span>
  );
}
