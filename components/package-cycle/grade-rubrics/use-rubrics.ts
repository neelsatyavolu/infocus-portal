"use client";

import { useCallback, useEffect, useState } from "react";
import { RUBRIC_PRESETS, type Rubric, type RubricInput } from "@/src/lib/grading-rubrics";

type ApiBody<T> = { data?: T; error?: { message?: string } } | null;

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined
  });
  const body = (await response.json().catch(() => null)) as ApiBody<T>;
  if (!response.ok || !body?.data) {
    throw new Error(body?.error?.message ?? "Something went wrong. Try again.");
  }
  return body.data;
}

/** The presets plus the signed-in executive's own rubrics, with save and delete. */
export function useRubrics(enabled: boolean) {
  const [mine, setMine] = useState<Rubric[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    request<{ rubrics: Rubric[] }>("/api/grading-rubrics")
      .then((data) => {
        if (!cancelled) setMine(data.rubrics);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "Could not load your rubrics.");
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const save = useCallback(async (input: RubricInput, id: string | null): Promise<Rubric> => {
    const body = JSON.stringify(input);
    const { rubric } = id
      ? await request<{ rubric: Rubric }>(`/api/grading-rubrics/${encodeURIComponent(id)}`, { method: "PUT", body })
      : await request<{ rubric: Rubric }>("/api/grading-rubrics", { method: "POST", body });
    setMine((current) =>
      id ? current.map((existing) => (existing.id === id ? rubric : existing)) : [...current, rubric]
    );
    return rubric;
  }, []);

  const remove = useCallback(async (id: string) => {
    await request<{ deleted: boolean }>(`/api/grading-rubrics/${encodeURIComponent(id)}`, { method: "DELETE" });
    setMine((current) => current.filter((rubric) => rubric.id !== id));
  }, []);

  return { all: [...RUBRIC_PRESETS, ...mine], mine, loadError, save, remove };
}

export type RubricsState = ReturnType<typeof useRubrics>;
