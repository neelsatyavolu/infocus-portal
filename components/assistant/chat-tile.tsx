import { Users } from "lucide-react";
import { initialsFor } from "@/components/kit/avatar";

/**
 * The 36px circle at the start of every inbox row and thread bar: a group icon for a package
 * chat, initials for a person.
 */
export function ChatTile({ kind, name }: { kind: "GROUP" | "DIRECT"; name: string }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full bg-selected text-xs font-medium text-subtle"
    >
      {kind === "GROUP" ? <Users className="h-4 w-4" /> : initialsFor(name)}
    </span>
  );
}
