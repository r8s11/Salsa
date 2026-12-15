import { useEffect, useRef, useState } from "react";

export type AutosaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

export interface AutosaveOptions<T> {
  /** The value to persist. Compared by `serialize` so a new object with the same content is a no-op. */
  value: T;
  /** Persists one snapshot. Rejecting counts as a failed attempt and is retried. */
  save: (value: T) => Promise<void>;
  /** Stable content key; default `JSON.stringify`. */
  serialize?: (value: T) => string;
  /** Quiet period after the last change before saving. Default 1500 ms. */
  delay?: number;
  /** Backoff base for a failed attempt; doubles each retry, capped. Default 2000 ms. */
  retryDelay?: number;
  /** Give up (and stay in `error`) after this many attempts. Default 3. */
  maxRetries?: number;
  /** Turn saving off entirely (e.g. while the server copy is being replaced). */
  enabled?: boolean;
}

/**
 * Save meaningful changes automatically, with debounce, retry and ordering.
 *
 * Three protections keep the last edit correct:
 * - A no-op is skipped: the value is compared by content against what was
 *   last saved, so re-rendering the same draft writes nothing.
 * - Ordering: each save carries a sequence number and only the newest one may
 *   report `saved`; an older response arriving late is ignored.
 * - Retry: a rejected save is retried with exponential backoff, and a newer
 *   edit cancels the pending retry instead of stacking another one.
 *
 * The hook holds no domain knowledge; the event form (or any draft) passes its
 * own `save` function.
 */
export function useAutosave<T>({
  value,
  save,
  serialize = (v) => JSON.stringify(v),
  delay = 1500,
  retryDelay = 2000,
  maxRetries = 3,
  enabled = true,
}: AutosaveOptions<T>): { status: AutosaveStatus; error: string | null; savedAt: number | null } {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  // Identity of callbacks must not restart the timer, so they are read from
  // refs (written after render) and the effect keys on content, not identity.
  const serializeRef = useRef(serialize);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const lastSaved = useRef<string | null>(null);
  const latestValue = useRef(value);
  const saveRef = useRef(save);
  const sequence = useRef(0);
  const attempt = useRef(0);
  const timer = useRef<number | null>(null);

  // The effect keys on content, not object identity: a caller passing a fresh
  // object with the same values must not restart (and reset) the retry chain.
  const serialized = serialize(value);
  useEffect(() => {
    latestValue.current = value;
    saveRef.current = save;
    serializeRef.current = serialize;
  });

  useEffect(() => {
    if (!enabled) return;
    if (serialized === lastSaved.current) return;

    setStatus("pending");
    if (timer.current !== null) window.clearTimeout(timer.current);
    const current = ++sequence.current;
    // A pending retry belongs to an older edit; this edit replaces it.
    attempt.current = 0;

    const run = () => {
      setStatus("saving");
      const snapshot = latestValue.current;
      const snapshotKey = serializeRef.current(snapshot);
      void saveRef
        .current(snapshot)
        .then(() => {
          // A late response for an older edit must not report success.
          if (current !== sequence.current) return;
          lastSaved.current = snapshotKey;
          attempt.current = 0;
          setError(null);
          setStatus("saved");
          setSavedAt(Date.now());
        })
        .catch((err: unknown) => {
          if (current !== sequence.current) return;
          attempt.current += 1;
          if (attempt.current >= maxRetries) {
            setStatus("error");
            setError(err instanceof Error ? err.message : "Couldn't save. Try again.");
            return;
          }
          setStatus("pending");
          timer.current = window.setTimeout(run, retryDelay * 2 ** (attempt.current - 1));
        });
    };
    timer.current = window.setTimeout(run, delay);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [serialized, delay, retryDelay, maxRetries, enabled]);

  return { status, error, savedAt };
}
