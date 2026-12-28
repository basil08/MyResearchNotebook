/**
 * SidePane — a right-hand pane with a draggable left edge.
 *
 * The width is one preference for the whole app, remembered across sessions.
 * What is stored is what the user asked for; what is drawn is that, clamped so
 * the content beside it never drops below `layout.contentMin`. A narrow window
 * therefore squeezes the pane without forgetting the preference.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, View } from 'react-native';

import { useLayout, useTheme } from '@/hooks/use-theme';

const STORAGE_KEY = 'friday.side-pane-width';
const KEY_STEP = 24;
const HANDLE_WIDTH = 9;

/** Module-level so a remount on route change does not flash the default width. */
let remembered: number | null = null;

export function SidePane({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const l = useLayout();
  const [preferred, setPreferred] = useState(remembered ?? t.layout.sidePaneWidth);
  const [active, setActive] = useState(false);
  const [focused, setFocused] = useState(false);

  const min = t.layout.sidePaneMin;
  const max = Math.max(min, l.width - t.layout.contentMin);
  const clamp = (w: number) => Math.round(Math.min(max, Math.max(min, w)));
  const width = clamp(preferred);

  useEffect(() => {
    if (remembered != null) return;
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        const parsed = Number(stored);
        if (cancelled || remembered != null || !stored || !Number.isFinite(parsed)) return;
        remembered = parsed;
        setPreferred(parsed);
      })
      .catch(() => {
        /* storage unavailable — the default is fine */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const resize = (next: number) => {
    remembered = clamp(next);
    setPreferred(remembered);
  };
  const persist = () => {
    if (remembered != null) AsyncStorage.setItem(STORAGE_KEY, String(remembered)).catch(() => {});
  };

  // The responder is created once, so it reads the current render through a ref.
  const live = useRef({ width, resize, persist });
  live.current = { width, resize, persist };
  const startWidth = useRef(width);

  const pan = useMemo(() => {
    const end = () => {
      setActive(false);
      live.current.persist();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        startWidth.current = live.current.width;
        setActive(true);
      },
      // The handle is on the left edge, so dragging left widens the pane.
      onPanResponderMove: (_, g) => live.current.resize(startWidth.current - g.dx),
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }, []);

  const onKeyDown = (e: { key: string; preventDefault: () => void }) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    resize(width + (e.key === 'ArrowLeft' ? KEY_STEP : -KEY_STEP));
    persist();
  };

  const lit = active || focused;

  return (
    <View style={{ width, borderLeftWidth: 1, borderLeftColor: t.colors.hairline }}>
      {children}
      <View
        {...pan.panHandlers}
        role="separator"
        aria-label="Resize side panel"
        aria-valuenow={width}
        aria-valuemin={min}
        aria-valuemax={max}
        tabIndex={0}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...(Platform.OS === 'web' ? ({ onKeyDown } as object) : null)}
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: -Math.ceil(HANDLE_WIDTH / 2),
          width: HANDLE_WIDTH,
          alignItems: 'center',
          ...(Platform.OS === 'web'
            ? ({ cursor: 'col-resize', userSelect: 'none', outlineStyle: 'none' } as object)
            : null),
        }}
      >
        <View
          style={{
            flex: 1,
            width: lit ? 3 : 1,
            backgroundColor: lit ? t.colors.accent : 'transparent',
          }}
        />
      </View>
    </View>
  );
}
