"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronsUpDown, KeyRound, LogOut, UserCog } from "lucide-react";
import { Avatar } from "@/components/kit/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/src/lib/utils";

const ITEM_CLASS =
  "flex min-h-10 w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] text-foreground outline-none transition-colors md:min-h-9 hover:bg-well focus-visible:bg-well [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-foreground";

/** "Abby Lane" → "AL"; the email's name when there is no name; "IF" when there is nothing. */
export function accountInitials(name: string | null, email: string | null) {
  const source = (name?.trim() || email?.split("@")[0] || "").trim();
  if (!source) return "IF";
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function MenuLink({ href, icon, children, current }: { href: string; icon: ReactNode; children: ReactNode; current?: boolean }) {
  return (
    <Link href={href as never} role="menuitem" tabIndex={-1} aria-current={current ? "page" : undefined} className={ITEM_CLASS}>
      {icon}
      {children}
    </Link>
  );
}

/**
 * The account button (right end of the phone top bar, foot of the sidebar): the person's avatar, opening a menu with
 * who is signed in, View as (staff who may), Passwords and Sign out. Settings is in the sidebar and More. While viewing as someone, the avatar has an amber ring (the column's notice
 * says who, with Switch user and Stop viewing) and the View as item reads "Switch or stop".
 */
export function AccountMenu({
  variant = "bar",
  currentUser,
  viewingAs,
  canViewAs,
  showPasswords,
  pathname,
  onViewAs
}: {
  /** `sidebar`: a full row with the name, opening upward (just the avatar in the icon rail). */
  variant?: "bar" | "sidebar";
  currentUser: { name: string | null; email: string | null; imageUrl: string | null };
  viewingAs: boolean;
  canViewAs: boolean;
  showPasswords: boolean;
  pathname: string;
  onViewAs: () => void;
}) {
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const sidebar = variant === "sidebar";
  const name = currentUser.name ?? "InFocus User";

  function items() {
    return Array.from(content.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const list = items();
    if (list.length === 0) return;
    const index = list.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "ArrowDown"
        ? (index + 1) % list.length
        : event.key === "ArrowUp"
          ? (index - 1 + list.length) % list.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? list.length - 1
              : -1;
    if (next < 0) return;
    event.preventDefault();
    list[next]?.focus();
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Account: ${name}${viewingAs ? " (viewing as)" : ""}`}
          aria-haspopup="menu"
          className={cn(
            "shrink-0 rounded-md transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            sidebar ? "flex h-12 w-full items-center gap-2.5 max-xl:justify-center xl:px-1.5" : "grid h-control w-control place-items-center"
          )}
        >
          <Avatar
            name={currentUser.name}
            email={currentUser.email}
            imageUrl={currentUser.imageUrl}
            initials={accountInitials(currentUser.name, currentUser.email)}
            size={32}
            title=""
            className={cn(viewingAs && cn("ring-2 ring-warning ring-offset-2", sidebar ? "ring-offset-card" : "ring-offset-background"))}
          />
          {sidebar ? (
            <>
              <span className="min-w-0 flex-1 truncate text-left text-sm font-medium max-xl:hidden">{name}</span>
              <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground max-xl:hidden" aria-hidden />
            </>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        ref={content}
        role="menu"
        aria-label="Account"
        align={sidebar ? "start" : "end"}
        side={sidebar ? "top" : "bottom"}
        onKeyDown={onKeyDown}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          items()[0]?.focus();
        }}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a[role="menuitem"]')) setOpen(false);
        }}
        className="w-64"
      >
        <div role="presentation" className="flex items-center gap-2.5 px-2.5 pb-2 pt-2">
          <Avatar
            name={currentUser.name}
            email={currentUser.email}
            imageUrl={currentUser.imageUrl}
            initials={accountInitials(currentUser.name, currentUser.email)}
            size={32}
            title=""
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-foreground">{name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {viewingAs ? "Viewing as" : currentUser.email ?? "no-email"}
            </p>
          </div>
        </div>
        <div role="separator" className="mx-2.5 my-1.5 h-px bg-border" />
        {canViewAs ? (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={ITEM_CLASS}
            onClick={() => {
              setOpen(false);
              onViewAs();
            }}
          >
            <UserCog aria-hidden />
            {viewingAs ? "Switch or stop View as…" : "View as…"}
          </button>
        ) : null}
        {showPasswords ? (
          <MenuLink href="/passwords" icon={<KeyRound aria-hidden />} current={pathname.startsWith("/passwords")}>
            Passwords
          </MenuLink>
        ) : null}
        {canViewAs || showPasswords ? <div role="separator" className="mx-2.5 my-1.5 h-px bg-border" /> : null}
        <form action="/api/auth/sign-out?returnTo=/" method="post">
          <button type="submit" role="menuitem" tabIndex={-1} className={ITEM_CLASS}>
            <LogOut aria-hidden />
            Sign out
          </button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
