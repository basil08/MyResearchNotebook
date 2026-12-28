/**
 * Which entry is open beside the one being written.
 *
 * Lives in the URL as `?ref=<id>` (or `ref=list` for the picker), like the
 * keyword filter on the home page. That is what lets it survive a reload, and
 * the route change when a new entry moves to its own page.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useLogs } from '@/contexts/logs-context';
import type { ResearchLog } from '@/types/research-log';
import { previousEntry } from '@/utils/entry';

/** `ref` value meaning "the panel is open on the picker, not on an entry". */
export const REF_LIST = 'list';

export interface Reference {
  /** An entry id, `REF_LIST`, or null when the panel is closed. */
  target: string | null;
  show: (target: string) => void;
  close: () => void;
  /** Opens on the entry before `self`, or on the picker when there is none. */
  toggle: () => void;
}

export function useReference(self: Pick<ResearchLog, 'date'> & { id?: string }): Reference {
  const router = useRouter();
  const { ref } = useLocalSearchParams<{ ref?: string }>();
  const { logs } = useLogs();
  const target = ref ? String(ref) : null;

  const show = useCallback((next: string) => router.setParams({ ref: next }), [router]);
  const close = useCallback(() => router.setParams({ ref: undefined }), [router]);

  const toggle = () => {
    if (target) close();
    else show(previousEntry(logs, self)?.id ?? REF_LIST);
  };

  return { target, show, close, toggle };
}
