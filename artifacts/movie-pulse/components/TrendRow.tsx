import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { Trend } from '@/services/model';
import { extractTitle } from '@/services/provider';
import { useColors } from '@/hooks/useColors';
import { usePulse } from '@/context/PulseContext';
import { Badge, F, PressScale } from '@/components/ui';

export function go(path: string) {
  router.push(path as never);
}

export function TrendRow({ t, rank }: { t: Trend; rank?: number }) {
  const c = useColors();
  const { isWatched } = usePulse();
  const title = extractTitle(t.query);
  const watched = isWatched(t.query);
  const moved = t.rank != null && t.previousRank != null ? t.previousRank - t.rank : null;
  return (
    <PressScale onPress={() => go(`/movie/${encodeURIComponent(t.id)}`)} style={[st.row, { backgroundColor: c.card, borderColor: c.border }]}>
      <Text style={[st.rank, { color: rank != null && rank <= 3 ? c.primary : c.mutedForeground }]}>{rank != null ? String(rank).padStart(2, '0') : '--'}</Text>
      <View style={{ flex: 1, gap: 5 }}>
        <Text style={[st.title, { color: c.foreground }]} numberOfLines={2}>{title ?? t.query}</Text>
        {title && title.toLowerCase() !== t.query.toLowerCase() ? (
          <Text style={[st.q, { color: c.mutedForeground }]} numberOfLines={1}>query: {t.query}</Text>
        ) : null}
        <View style={st.badges}>
          {!title ? <Badge label="Candidate" tone="muted" icon="help-circle" /> : null}
          {t.breakout ? <Badge label="Breakout" tone="amber" icon="zap" /> : null}
          {t.year ? <Badge label={String(t.year)} /> : null}
          {t.language && t.language !== 'unknown' ? <Badge label={t.language} /> : null}
          {watched ? <Badge label="Watching" tone="teal" icon="eye" /> : null}
        </View>
      </View>
      <View style={st.metric}>
        {t.breakout ? (
          <Text style={[st.val, { color: c.primary, fontSize: 13 }]}>Breakout</Text>
        ) : t.growth != null ? (
          <Text style={[st.val, { color: c.primary }]}>+{t.growth}%</Text>
        ) : t.score != null ? (
          <Text style={[st.val, { color: c.foreground }]}>{t.score}</Text>
        ) : (
          <Text style={[st.val, { color: c.mutedForeground, fontSize: 13 }]}>n/a</Text>
        )}
        <Text style={[st.unit, { color: c.mutedForeground }]}>{t.breakout || t.growth != null ? 'rising' : t.score != null ? 'rel. index' : 'no value'}</Text>
        {moved != null && moved !== 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4 }}>
            <Feather name={moved > 0 ? 'arrow-up' : 'arrow-down'} size={11} color={moved > 0 ? c.accent : c.destructive} />
            <Text style={{ fontFamily: F.s, fontSize: 11, color: moved > 0 ? c.accent : c.destructive }}>{Math.abs(moved)}</Text>
          </View>
        ) : null}
      </View>
    </PressScale>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 8 },
  rank: { fontFamily: F.b, fontSize: 18, width: 28, fontVariant: ['tabular-nums'] },
  title: { fontFamily: F.s, fontSize: 15.5, letterSpacing: -0.2 },
  q: { fontFamily: F.r, fontSize: 12 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  metric: { alignItems: 'flex-end', minWidth: 62 },
  val: { fontFamily: F.b, fontSize: 17, fontVariant: ['tabular-nums'] },
  unit: { fontFamily: F.r, fontSize: 10.5, marginTop: 1 },
});
