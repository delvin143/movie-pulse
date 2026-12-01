import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { ago, norm, usePulse } from '@/context/PulseContext';
import { Button, Empty, F, PressScale, Screen, Skeleton } from '@/components/ui';
import { go } from '@/components/TrendRow';

export default function Watchlist() {
  const c = useColors();
  const { data, loading, toggleWatch } = usePulse();
  const items = (data?.watchlist ?? []).map((w) => {
    const hits = (data?.trends ?? []).filter((t) => norm(t.query) === norm(w)).sort((a, b) => b.collectedAt.localeCompare(a.collectedAt));
    return { w, latest: hits[0], count: hits.length };
  });
  return (
    <Screen eyebrow="Shortlist" title="Watchlist">
      {loading ? <><Skeleton /><Skeleton /></> : items.length === 0 ? (
        <Empty icon="eye" title="Nothing on your shortlist" body="Open any imported search and tap Watch. Every time a later import contains the same query, it shows up here with its real appearance count." action={<Button small label="Go to Pulse" icon="activity" onPress={() => go('/')} />} />
      ) : items.map(({ w, latest, count }) => (
        <PressScale key={w} onPress={() => latest && go(`/movie/${encodeURIComponent(latest.id)}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, marginBottom: 8 }}>
          <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: latest ? c.primary : c.border }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.s, fontSize: 15.5, color: c.foreground }}>{w}</Text>
            <Text style={{ fontFamily: F.r, fontSize: 12.5, color: c.mutedForeground, marginTop: 3 }}>
              {latest ? `Seen in ${count} import${count > 1 ? 's' : ''} · last ${ago(latest.collectedAt)}` : 'Not present in stored imports'}
            </Text>
          </View>
          <PressScale onPress={() => toggleWatch(w)} style={{ padding: 8 }}>
            <Feather name="x" size={18} color={c.mutedForeground} />
          </PressScale>
        </PressScale>
      ))}
    </Screen>
  );
}
