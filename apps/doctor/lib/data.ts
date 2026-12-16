"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@dtm/shared";

/** Small fetch hook: runs `fn` when deps change, exposes data/loading/error and a reload. */
export function useQuery<T>(fn: () => PromiseLike<{ data: T | null; error: unknown }>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  const reload = useCallback(async () => {
    setLoading(true);
    const r = await run();
    setData(r.data); setError(!!r.error); setLoading(false);
  }, [run]);
  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload };
}

export async function openFile(path: string) {
  const { data, error } = await supabase().storage.from("records").createSignedUrl(path, 300);
  if (error || !data) throw error ?? new Error("no url");
  window.open(data.signedUrl, "_blank", "noopener");
}

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
