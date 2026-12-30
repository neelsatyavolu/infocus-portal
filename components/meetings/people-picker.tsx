"use client";

import { Reveal } from "@/components/kit/motion";
import { useEffect, useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { SearchField } from "@/components/kit/search-field";
import { ListSkeleton } from "@/components/kit/skeleton";
import type { MeetingPerson } from "@/src/lib/meetings/types";
import { errorMessage, meetingsApi } from "@/src/lib/meetings/client/api";
import { cn } from "@/src/lib/utils";

/** Producer list for invite-only meetings (loaded once per page). */
export function useMeetingPeople(enabled: boolean) {
  const [people, setPeople] = useState<MeetingPerson[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || people) return;
    let cancelled = false;
    meetingsApi
      .people()
      .then((data) => !cancelled && setPeople(data.people))
      .catch((err) => !cancelled && setError(errorMessage(err, "Couldn't load producers.")));
    return () => {
      cancelled = true;
    };
  }, [enabled, people]);
  return { people, error };
}

/** Searchable multi-select with chips. */
export function PeoplePicker({
  people,
  error,
  selected,
  onChange,
  excludeIds = [],
  noun = "producers"
}: {
  people: MeetingPerson[] | null;
  error: string | null;
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  excludeIds?: readonly string[];
  /** Plural, lowercase, for the search box and loading text. */
  noun?: string;
}) {
  const [query, setQuery] = useState("");
  const byId = useMemo(() => new Map((people ?? []).map((p) => [p.id, p])), [people]);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (people ?? [])
      .filter((p) => !excludeIds.includes(p.id))
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .slice(0, 50);
  }, [people, query, excludeIds]);

  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);

  if (error) {
    return (
      <Alert tone="danger" compact>
        {error}
      </Alert>
    );
  }
  if (!people) {
    return (
      // The height of the search field and a full list, so nothing moves when they load.
      <div role="status" aria-label={`Loading ${noun}`} className="min-h-64">
        <ListSkeleton rows={3} leading={false} lines={1} />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Reveal open={selected.length > 0}>
        <ul className="flex flex-wrap gap-1.5" aria-label="Chosen people">
          {selected.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => toggle(id)}
                aria-label={`Remove ${byId.get(id)?.name ?? "person"}`}
                className="inline-flex h-control-sm items-center gap-1.5 rounded-full bg-fill pl-3 pr-2.5 text-[13px] text-foreground transition-colors hover:bg-fill-hover md:h-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {byId.get(id)?.name ?? "Unknown"}
                <X className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </Reveal>
      <SearchField value={query} onChange={setQuery} placeholder={`Search ${noun}`} />
      <ul className="max-h-52 overflow-y-auto rounded-lg bg-well p-1.5" role="listbox" aria-multiselectable>
        {matches.map((p) => {
          const on = selected.includes(p.id);
          return (
            <li key={p.id} role="option" aria-selected={on}>
              <button
                type="button"
                onClick={() => toggle(p.id)}
                className={cn(
                  "flex min-h-control w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-selected focus-visible:bg-selected focus-visible:outline-none",
                  on ? "text-foreground" : "text-subtle"
                )}
              >
                {p.name}
                {on ? <Check className="h-4 w-4 text-accent" aria-hidden /> : null}
              </button>
            </li>
          );
        })}
        {matches.length === 0 ? <li className="px-2.5 py-2 text-sm text-muted-foreground">No one matches.</li> : null}
      </ul>
    </div>
  );
}
