/**
 * ReferencePanel — a past entry, open beside the one being written.
 *
 * Read-only on purpose: two live editors side by side makes it easy to type
 * into the wrong day. "Open" goes to the entry's own page to edit it.
 */
import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, View } from 'react-native';

import { MarkdownView } from '@/components/markdown-view';
import { Button, Field, Row, Text } from '@/components/ui';
import { fieldMeta } from '@/constants/design';
import { useLogs } from '@/contexts/logs-context';
import { REF_LIST, type Reference } from '@/hooks/use-reference';
import { useSearch } from '@/hooks/use-search';
import { useTheme } from '@/hooks/use-theme';
import type { ResearchLog } from '@/types/research-log';
import { filledFields, formatEntryTime, formatFullDate, summaryLines } from '@/utils/entry';
import { Attachments } from './attachments';

/**
 * Where the reader had scrolled to. A new entry moving to its own page
 * remounts this panel, which would otherwise jump back to the top.
 */
let lastScroll: { id: string; y: number } | null = null;

interface ReferencePanelProps {
  reference: Reference;
  /** The entry being written, which is never offered as its own reference. */
  selfId?: string;
}

export function ReferencePanel({ reference, selfId }: ReferencePanelProps) {
  const t = useTheme();
  const router = useRouter();
  const { logs, loading } = useLogs();
  const { target, show, close } = reference;

  const others = useMemo(() => logs.filter((log) => log.id !== selfId), [logs, selfId]);
  const at = others.findIndex((log) => log.id === target);
  const log = at >= 0 ? others[at] : undefined;
  // `logs` is newest first, so older is further down.
  const older = log && others[at + 1];
  const newer = log && others[at - 1];

  return (
    <View style={{ flex: 1 }}>
      <Row
        gap="xs"
        style={{
          paddingVertical: t.space.sm,
          paddingHorizontal: t.space.md,
          borderBottomWidth: 1,
          borderBottomColor: t.colors.hairline,
        }}
      >
        {log ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              icon="list"
              label="Entries"
              onPress={() => show(REF_LIST)}
              accessibilityLabel="Choose another entry to refer to"
            />
            <Button
              variant="ghost"
              size="sm"
              icon="chevron-left"
              disabled={!older}
              onPress={() => older && show(older.id)}
              accessibilityLabel="Older entry"
            />
            <Button
              variant="ghost"
              size="sm"
              icon="chevron-right"
              disabled={!newer}
              onPress={() => newer && show(newer.id)}
              accessibilityLabel="Newer entry"
            />
          </>
        ) : (
          <Text variant="label" tone="faint" style={{ paddingHorizontal: t.space.sm }}>
            Refer to an entry
          </Text>
        )}
        <View style={{ flex: 1 }} />
        {log && (
          <Button
            variant="ghost"
            size="sm"
            icon="open-in-full"
            onPress={() => router.push(`/entry/${log.id}` as any)}
            accessibilityLabel="Open this entry on its own page"
          />
        )}
        <Button
          variant="ghost"
          size="sm"
          icon="close"
          onPress={close}
          accessibilityLabel="Close side panel"
        />
      </Row>

      {log ? (
        <ReferenceEntry key={log.id} log={log} />
      ) : loading ? (
        <View style={{ padding: t.space.xl }}>
          <ActivityIndicator color={t.colors.accent} />
        </View>
      ) : (
        <ReferencePicker
          entries={others}
          selfId={selfId}
          missing={target !== REF_LIST && target !== selfId}
          onPick={show}
        />
      )}
    </View>
  );
}

function ReferenceEntry({ log }: { log: ResearchLog }) {
  const t = useTheme();
  const scroll = useRef<ScrollView>(null);
  const restoreTo = useRef(lastScroll?.id === log.id ? lastScroll.y : 0);
  const time = formatEntryTime(log);
  const fields = filledFields(log);

  return (
    <ScrollView
      ref={scroll}
      onContentSizeChange={() => {
        if (!restoreTo.current) return;
        scroll.current?.scrollTo({ y: restoreTo.current, animated: false });
        restoreTo.current = 0;
      }}
      onScroll={(e) => {
        lastScroll = { id: log.id, y: e.nativeEvent.contentOffset.y };
      }}
      scrollEventThrottle={100}
      contentContainerStyle={{
        paddingHorizontal: t.space.xl,
        paddingTop: t.space.xl,
        paddingBottom: t.space.huge,
      }}
    >
      <Text variant="heading">{formatFullDate(log)}</Text>
      {time && (
        <Text variant="uiSmall" tone="faint" style={{ marginTop: t.space.xs }}>
          {time}
        </Text>
      )}

      <View style={{ marginTop: t.space.xl }}>
        {fields.length === 0 && (
          <Text variant="body" tone="muted">
            This entry is empty.
          </Text>
        )}
        {fields.map((field) => (
          <View key={field} style={{ marginBottom: t.space.lg }}>
            <Text variant="label" tone="faint" style={{ marginBottom: t.space.xs + 1 }}>
              {fieldMeta[field].short}
            </Text>
            <MarkdownView text={String(log[field])} />
          </View>
        ))}
      </View>

      <Attachments entryId={log.id} editable={false} />
    </ScrollView>
  );
}

function ReferencePicker({
  entries,
  selfId,
  missing,
  onPick,
}: {
  entries: ResearchLog[];
  selfId?: string;
  /** The URL named an entry that no longer exists. */
  missing: boolean;
  onPick: (id: string) => void;
}) {
  const t = useTheme();
  const { query, setQuery, results, active } = useSearch();

  const rows = active
    ? results
        .filter((r) => r.log.id !== selfId)
        .map((r) => ({
          log: r.log,
          excerpt: r.matches[0]?.segments.map((s) => s.text).join(''),
        }))
    : entries.map((log) => ({ log, excerpt: summaryLines(log, 1)[0]?.value }));

  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: t.space.md, gap: t.space.sm }}>
        {missing && (
          <Text variant="uiSmall" tone="muted">
            That entry is no longer in your notebook. Pick another.
          </Text>
        )}
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Search entries…"
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Search entries to refer to"
        />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.log.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <PickerRow log={item.log} excerpt={item.excerpt} onPress={() => onPick(item.log.id)} />
        )}
        ListEmptyComponent={
          <Text variant="uiSmall" tone="muted" style={{ padding: t.space.lg }}>
            {active ? 'No entry matches that.' : 'No other entries yet.'}
          </Text>
        }
      />
    </View>
  );
}

function PickerRow({
  log,
  excerpt,
  onPress,
}: {
  log: ResearchLog;
  excerpt?: string;
  onPress: () => void;
}) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Refer to the entry for ${formatFullDate(log)}`}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={{
        paddingHorizontal: t.space.lg,
        paddingVertical: t.space.md,
        borderBottomWidth: 1,
        borderBottomColor: t.colors.hairline,
        backgroundColor: hovered ? t.colors.wash : 'transparent',
      }}
    >
      <Text variant="subhead" style={{ fontFamily: t.type.heading.fontFamily }}>
        {formatFullDate(log)}
      </Text>
      {excerpt && (
        <Text variant="uiSmall" tone="muted" numberOfLines={2} style={{ marginTop: 2 }}>
          {excerpt}
        </Text>
      )}
    </Pressable>
  );
}
