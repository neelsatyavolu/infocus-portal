"use client";

import { useCallback, useEffect, useState } from "react";
import type { DirectoryPerson } from "@/src/server/google-directory";

export type { DirectoryPerson };

export type DirectoryStatus = { connected: boolean; accountEmail: string | null; canConnect: boolean };

export const DIRECTORY_CONNECT_URL = "/api/admin/google-directory/connect";

async function readError(response: Response, fallback: string) {
  const payload = await response.json().catch(() => null);
  return (payload?.error?.message as string | undefined) ?? fallback;
}

/** School directory matches for a name or email. Throws with Google's reason when the search fails. */
export async function searchDirectory(query: string, signal?: AbortSignal): Promise<DirectoryPerson[]> {
  const response = await fetch(`/api/admin/google-directory/search?q=${encodeURIComponent(query)}`, { signal, cache: "no-store" });
  if (!response.ok) throw new Error(await readError(response, "The school directory search failed."));
  const payload = await response.json();
  return (payload?.data?.people as DirectoryPerson[] | undefined) ?? [];
}

async function fetchStatus(): Promise<DirectoryStatus | null> {
  try {
    const response = await fetch("/api/admin/google-directory/status", { cache: "no-store" });
    if (!response.ok) return null;
    const payload = await response.json();
    return payload.data as DirectoryStatus;
  } catch {
    return null;
  }
}

/** Admin → Add person: whether the school directory is connected (loaded each time the dialog opens). */
export function useGoogleDirectory(open: boolean) {
  const [status, setStatus] = useState<DirectoryStatus | null>(null);

  useEffect(() => {
    if (!open) return;
    let current = true;
    void fetchStatus().then((next) => {
      if (current) setStatus(next);
    });
    return () => {
      current = false;
    };
  }, [open]);

  const disconnect = useCallback(async () => {
    const response = await fetch("/api/admin/google-directory/status", { method: "DELETE" });
    if (!response.ok) throw new Error(await readError(response, "Couldn't disconnect the school directory."));
    setStatus(await fetchStatus());
  }, []);

  return { status, disconnect };
}
