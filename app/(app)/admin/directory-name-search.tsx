"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/src/lib/utils";
import { searchDirectory, type DirectoryPerson } from "./use-google-directory";

const SEARCH_DELAY_MS = 250;
const MIN_QUERY_LENGTH = 2;

/**
 * Admin → Add person → Full name. With the school directory connected, typing a name lists
 * matching school accounts below the field; picking one fills the name and email.
 */
export function DirectoryNameSearch({
  id,
  value,
  onChange,
  onPick,
  searchEnabled,
  invalid
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onPick: (person: DirectoryPerson) => void;
  searchEnabled: boolean;
  invalid?: boolean;
}) {
  const [matches, setMatches] = useState<DirectoryPerson[]>([]);
  const [active, setActive] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  // The name a pick just filled in: don't search for it again.
  const picked = useRef<string | null>(null);

  useEffect(() => {
    const query = value.trim();
    if (!searchEnabled || query.length < MIN_QUERY_LENGTH || query === picked.current) {
      setMatches([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchDirectory(query, controller.signal)
        .then((people) => {
          setMatches(people);
          setActive(0);
          setListOpen(true);
          setSearchError(null);
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setMatches([]);
          setSearchError(error instanceof Error ? error.message : "The school directory search failed.");
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, searchEnabled]);

  function pick(person: DirectoryPerson) {
    picked.current = person.name ?? value.trim();
    setListOpen(false);
    setMatches([]);
    onPick(person);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!listOpen || matches.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current + step + matches.length) % matches.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const person = matches[active];
      if (person) pick(person);
    } else if (event.key === "Escape") {
      event.stopPropagation();
      setListOpen(false);
    }
  }

  const showList = listOpen && matches.length > 0;
  const listId = `${id}-matches`;

  return (
    <div className="relative">
      <Input
        id={id}
        value={value}
        onChange={(event) => {
          picked.current = null;
          onChange(event.target.value);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setListOpen(false), 120)}
        onFocus={() => matches.length > 0 && setListOpen(true)}
        autoComplete="off"
        autoFocus
        placeholder={searchEnabled ? "Type a name to search the school directory" : undefined}
        role={searchEnabled ? "combobox" : undefined}
        aria-expanded={searchEnabled ? showList : undefined}
        aria-controls={searchEnabled ? listId : undefined}
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
      />
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-md"
        >
          {matches.map((person, index) => (
            <li
              key={person.email}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault();
                pick(person);
              }}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-sm px-2 py-1.5 text-[13px]",
                index === active && "bg-accent text-accent-foreground"
              )}
            >
              <span className="min-w-0 flex-1 truncate">{person.name ?? person.email}</span>
              <span className="shrink-0 truncate font-mono text-[12px] text-muted-foreground">{person.email}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {searchError ? <p className="mt-1.5 text-[12px] text-[var(--danger-text)]">{searchError}</p> : null}
    </div>
  );
}
