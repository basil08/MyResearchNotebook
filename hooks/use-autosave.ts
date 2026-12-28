/**
 * useAutosave — debounced, coalescing, single-flight saving.
 *
 * The write UI has no Save button, so this is what stands in for one. Four
 * properties matter, and they exist because the backend is a Google
 * Apps Script talking to a Sheet: a round trip is slow (roughly 1–2s) and
 * Apps Script serialises calls per deployment.
 *
 *   coalescing   — edits to several fields inside one debounce window become
 *                  a single patch, so typing across four fields is one write
 *                  rather than four.
 *   single-flight — never two writes in the air at once. A patch that arrives
 *                  mid-flight waits and goes out immediately after.
 *   backing off  — a failed write is retried after 2s, then 4s, 8s… up to a
 *                  minute, so a dropped connection is not hammered.
 *   flushable    — navigating away or closing the tab forces the pending
 *                  patch out rather than dropping it.
 *
 * The caller's `save` decides what a patch means — creating the row on the
 * first write and updating it thereafter (see app/entry/new.tsx).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

const RETRY_BASE = 2_000;
const RETRY_MAX = 60_000;

/** How long to wait after this many failures in a row. */
const retryDelay = (failures: number) =>
  failures === 0 ? 0 : Math.min(RETRY_MAX, RETRY_BASE * 2 ** (failures - 1));

export type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export interface Autosave<P> {
  state: SaveState;
  /** When the last successful save landed. */
  savedAt: Date | null;
  error: string | null;
  /** Merge a patch in and start (or restart) the debounce. */
  queue: (patch: P) => void;
  /** Write any pending patch immediately. Safe to call when there is none. */
  flush: () => Promise<void>;
  /** True when there are unwritten edits. */
  dirty: boolean;
}

export function useAutosave<P extends object>(
  save: (patch: P) => Promise<void>,
  { delay = 1200 }: { delay?: number } = {}
): Autosave<P> {
  const [state, setState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pending = useRef<P | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  /** Consecutive failed writes. */
  const failures = useRef(0);
  const mounted = useRef(true);
  // Kept in a ref so `flush` never goes stale inside effect cleanups.
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async () => {
    if (inFlight.current) return;
    const patch = pending.current;
    if (!patch) return;

    pending.current = null;
    inFlight.current = true;
    let landed = false;
    if (mounted.current) setState('saving');

    try {
      await saveRef.current(patch);
      landed = true;
      failures.current = 0;
      if (mounted.current) {
        setSavedAt(new Date());
        setError(null);
        setState(pending.current ? 'pending' : 'saved');
      }
    } catch (e: any) {
      failures.current += 1;
      // Put the patch back so the edit is not lost, and let a retry pick it up.
      pending.current = { ...(patch as object), ...(pending.current ?? {}) } as P;
      if (mounted.current) {
        setError(e?.message ?? 'Could not save.');
        setState('error');
      }
    } finally {
      inFlight.current = false;
      if (landed) {
        // Something arrived while we were writing — go again, even after
        // unmount, when this is the last chance to save it.
        if (pending.current) void run();
      } else if (mounted.current) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void run(), retryDelay(failures.current));
      }
    }
  }, []);

  const queue = useCallback(
    (patch: P) => {
      pending.current = { ...(pending.current ?? {}), ...patch } as P;
      setState('pending');
      setError(null);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(
        () => void run(),
        // Typing during an outage must not cut the retry wait short.
        Math.max(delay, retryDelay(failures.current))
      );
    },
    [delay, run]
  );

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    await run();
  }, [run]);

  // Leaving the page must not silently discard the last few keystrokes.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!pending.current && !inFlight.current) return;
      void flush();
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [flush]);

  // Unmount (route change) flushes too.
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
      if (pending.current) void run();
    };
  }, [run]);

  return { state, savedAt, error, queue, flush, dirty: pending.current !== null };
}
