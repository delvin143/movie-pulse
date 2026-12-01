import React from 'react';
import { useColors } from '@/hooks/useColors';
import { usePulse } from '@/context/PulseContext';
import { Body, Button, Card, Empty, Screen, SectionLabel } from '@/components/ui';
import { TrendRow, go } from '@/components/TrendRow';

export default function Alerts() {
  const c = useColors();
  const { data } = usePulse();
  const s = data?.settings;
  const hits = (data?.trends ?? [])
    .filter((t) => s && s.regions.includes(t.region) && (t.breakout || (t.growth ?? 0) >= s.growthThreshold))
    .sort((a, b) => b.collectedAt.localeCompare(a.collectedAt))
    .slice(0, 50);
  return (
    <Screen header={false} tab={false}>
      <Card tone={s?.notifications ? 'teal' : undefined}>
        <Body style={{ fontSize: 13, color: c.secondaryForeground }}>
          {s?.notifications ? `Alerts on: Breakout or +${s.growthThreshold}% rising rows in your alert regions, checked only when you import.` : 'Device alerts are off. This list still shows stored rows that would qualify.'}
        </Body>
        <Button small variant="ghost" label="Alert settings" icon="sliders" onPress={() => go('/settings')} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
      </Card>
      <SectionLabel>Qualifying imported rows</SectionLabel>
      {hits.length === 0 ? <Empty icon="bell-off" title="No qualifying signals" body="Nothing stored crosses your threshold yet. Rising imports with Breakout or high growth will appear here." /> : hits.map((t) => <TrendRow key={t.id} t={t} rank={t.rank} />)}
    </Screen>
  );
}
