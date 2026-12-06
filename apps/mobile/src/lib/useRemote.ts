import { useCallback, useEffect, useRef, useState } from "react";

export type Remote<T> =
  | { state: "loading" }
  | { state: "ready"; data: T; refreshedAt: Date }
  | { state: "unavailable"; reason: string };

/**
 * Loads remote data once with explicit loading / ready / unavailable states,
 * plus a pull-to-refresh handle that keeps the last good data meanwhile.
 */
export function useRemote<T>(load: () => Promise<T | undefined>) {
  const [remote, setRemote] = useState<Remote<T>>({ state: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  const run = useCallback(async () => {
    try {
      const data = await loadRef.current();
      setRemote(
        data === undefined
          ? { state: "unavailable", reason: "The service did not answer." }
          : { state: "ready", data, refreshedAt: new Date() },
      );
    } catch (error) {
      setRemote({
        state: "unavailable",
        reason: error instanceof Error ? error.message : "Network error",
      });
    }
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await run();
    setRefreshing(false);
  }, [run]);

  return { remote, refreshing, refresh };
}
