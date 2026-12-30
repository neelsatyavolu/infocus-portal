import type { ReactNode } from "react";
import { InlineError } from "@/components/kit/alert";
import { PanelLink } from "@/components/kit/panel";

/** Rows shown in a Home list before the rest move behind a "more" link. */
export const HOME_LIST_LIMIT = 8;

/** The rows of a flush Home panel: their text starts on the title's edge, and hover is a well inside the card. */
export const HOME_LIST_CLASS = "px-1 pb-2 md:px-3 md:pb-3";

/** A row title that takes a second line on phones, where one line cuts a package name in half. */
export function RowTitle({ children }: { children: ReactNode }) {
  return <span className="max-sm:line-clamp-2 max-sm:whitespace-normal">{children}</span>;
}

/** The one short line a flush Home panel shows when its list is empty. */
export function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="px-4 pb-5 pt-1 text-sm text-muted-foreground md:px-6">{children}</p>;
}

/** The load error inside a flush Home panel. */
export function PanelError({ children }: { children: ReactNode }) {
  return <InlineError className="px-4 pb-5 pt-1 md:px-6">{children}</InlineError>;
}

/** The footer of a capped list: "3 more" linking to the page that has them all. */
export function MoreLink({ hidden, href }: { hidden: number; href: string }) {
  return hidden > 0 ? <PanelLink href={href}>{`${hidden} more`}</PanelLink> : null;
}
