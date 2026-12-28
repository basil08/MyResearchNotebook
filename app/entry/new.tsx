/**
 * New entry.
 *
 * Opens straight into a blank page in write mode — no wizard, no first step.
 * The row is not created until there is something to save, so abandoning this
 * screen leaves no empty rows in the sheet.
 *
 * The first save must not change route: that remounts the editor, which drops
 * focus and whatever was typed while the save was in the air. Instead the new
 * id goes into this screen's own URL as `?id=`. A reload then redirects to the
 * real entry, and so does switching to read mode, when nobody is typing.
 */
import { useIsFocused } from '@react-navigation/native';
import { Redirect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  EntryDocument,
  toDraft,
  type EntryDraft,
  type EntryMode,
} from '@/components/entry/entry-document';
import { ReferencePanel } from '@/components/entry/reference-panel';
import { SaveStatus } from '@/components/entry/save-status';
import { AppShell } from '@/components/shell/app-shell';
import { Button, Row } from '@/components/ui';
import { logFields } from '@/constants/design';
import { useLogs } from '@/contexts/logs-context';
import { useAutosave } from '@/hooks/use-autosave';
import { useReference } from '@/hooks/use-reference';
import { useLayout } from '@/hooks/use-theme';

const hasContent = (draft: EntryDraft) => logFields.some((f) => draft[f]?.trim());

export default function NewEntryScreen() {
  const l = useLayout();
  const router = useRouter();
  const navigation = useNavigation();
  const focused = useIsFocused();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { create, update } = useLogs();

  const [draft, setDraft] = useState<EntryDraft>(() => toDraft());
  const [mode, setMode] = useState<EntryMode>('write');

  const reference = useReference({ id, date: draft.date });

  // The draft as of right now, for the create call, which needs all of it.
  const draftRef = useRef(draft);
  draftRef.current = draft;
  // Set once the row exists; from then on patches are updates.
  const createdId = useRef<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const autosave = useAutosave<Partial<EntryDraft>>(
    useCallback(
      async (patch) => {
        if (createdId.current) {
          await update(createdId.current, patch);
          return;
        }
        const current = draftRef.current;
        // Nothing worth a row yet — a date alone is not an entry.
        if (!hasContent(current)) return;

        const created = await create(current);
        createdId.current = created.id;
        // `navigation`, not `router`: this screen's params, even if another
        // screen is on top of it by the time the save lands.
        if (mounted.current) navigation.setParams({ id: created.id } as any);
      },
      [create, update, navigation]
    )
  );

  const onChange = useCallback(
    (patch: Partial<EntryDraft>) => {
      setDraft((prev) => ({ ...prev, ...patch }));
      autosave.queue(patch);
    },
    [autosave]
  );

  const goBack = useCallback(() => {
    void autosave.flush();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [autosave, router]);

  const ref = reference.target ? `ref=${encodeURIComponent(reference.target)}` : '';

  // Reading, with everything saved: safe to move to the entry's own page.
  const settled = mode === 'read' && autosave.state === 'saved';
  useEffect(() => {
    if (id && settled && focused) router.replace(`/entry/${id}?${ref}` as any);
  }, [id, settled, focused, ref, router]);

  // An id this screen did not create itself means the page was reloaded.
  if (id && !createdId.current) {
    return <Redirect href={`/entry/${id}?mode=write&${ref}` as any} />;
  }

  return (
    <AppShell
      sidePane={reference.target && <ReferencePanel reference={reference} selfId={id} />}
      barLeading={
        <Button
          variant="ghost"
          size="sm"
          icon="arrow-back"
          label={l.isMedium ? 'All entries' : undefined}
          onPress={goBack}
          accessibilityLabel="Back to all entries"
        />
      }
      barActions={
        <Row gap="xs">
          <SaveStatus
            state={autosave.state}
            savedAt={autosave.savedAt}
            error={autosave.error}
            onRetry={() => void autosave.flush()}
          />
          {l.isMedium && (
            <Button
              variant={reference.target ? 'secondary' : 'ghost'}
              size="sm"
              icon="vertical-split"
              label={l.isWide ? 'Refer back' : undefined}
              onPress={reference.toggle}
              accessibilityLabel={
                reference.target ? 'Close side panel' : 'Refer to a previous entry'
              }
            />
          )}
          <Button
            variant={mode === 'write' ? 'primary' : 'secondary'}
            size="sm"
            icon={mode === 'write' ? 'visibility' : 'edit'}
            label={l.isMedium ? (mode === 'write' ? 'Read' : 'Edit') : undefined}
            onPress={() => {
              const next = mode === 'write' ? 'read' : 'write';
              setMode(next);
              if (next === 'read') void autosave.flush();
            }}
            accessibilityLabel={mode === 'write' ? 'Switch to read mode' : 'Switch to write mode'}
          />
        </Row>
      }
    >
      <EntryDocument
        entryId={id}
        draft={draft}
        mode={mode}
        onChange={onChange}
        onModeChange={setMode}
      />
    </AppShell>
  );
}
