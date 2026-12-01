import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { ago, usePulse } from '@/context/PulseContext';
import { networkStatus, schedulerStatus } from '@/services/device';
import { SOURCE_LIMITATION } from '@/services/provider';
import { Badge, Body, Button, Card, F, H, Row, Screen, SectionLabel } from '@/components/ui';
import { go } from '@/components/TrendRow';

export default function Monitor() {
  const c = useColors();
  const { data, monitoringRequested, setMonitoringRequested, addLog } = usePulse();
  const [net, setNet] = useState<{ connected: boolean; type: string } | null>(null);
  const [sched, setSched] = useState<string>('Checking...');

  const refresh = useCallback(() => {
    networkStatus().then(setNet).catch(() => setNet({ connected: false, type: 'unavailable' }));
    schedulerStatus().then(setSched).catch(() => setSched('Scheduler status unavailable.'));
  }, []);
  useEffect(refresh, [refresh]);

  const enabled = (data?.keywords ?? []).filter((k) => k.enabled).length;
  const lastImport = (data?.logs ?? []).find((l) => l.status === 'success');

  const scanNow = () => {
    addLog({ status: 'restricted', message: 'Scan requested. No authorized automatic provider; opened manual import.', checked: 0, discovered: 0 });
    go('/import');
  };

  return (
    <Screen eyebrow="Collection" title="Monitor">
      <Card tone="red">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.destructive }} />
          <H>Automatic monitoring restricted</H>
        </View>
        <Body muted style={{ marginTop: 8, fontSize: 13 }}>{SOURCE_LIMITATION}</Body>
        <Body muted style={{ marginTop: 6, fontSize: 13 }}>Google's published API documentation describes restricted alpha access and daily-or-coarser data. Support for this app's 4-hour YouTube discovery requirements has not been established.</Body>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Button style={{ flex: 1 }} label="Scan now" icon="download" onPress={scanNow} />
        <Button
          style={{ flex: 1 }}
          variant="ghost"
          label={monitoringRequested ? 'Pause' : 'Start'}
          icon={monitoringRequested ? 'pause' : 'play'}
          onPress={() => {
            const next = !monitoringRequested;
            setMonitoringRequested(next);
            addLog({ status: 'restricted', message: next ? 'Start requested. Nothing scheduled: no verified provider.' : 'Paused. No worker was running.', checked: 0, discovered: 0 });
          }}
        />
      </View>
      {monitoringRequested ? (
        <Card tone="amber" style={{ marginTop: 10 }}>
          <Body style={{ fontSize: 13 }}>Start recorded, but no background job exists. Use Scan now to import a fresh export when you want new data.</Body>
        </Card>
      ) : null}

      <SectionLabel right={<Button small variant="ghost" label="Refresh" icon="refresh-cw" onPress={refresh} />}>Device status</SectionLabel>
      <Card>
        <Row icon="wifi" label={net ? (net.connected ? 'Online' : 'Offline') : 'Checking...'} sub={net ? `Connection: ${net.type}` : undefined} right={<Badge label={net?.connected ? 'ok' : 'check'} tone={net?.connected ? 'teal' : 'muted'} />} />
        <Row icon="clock" label="Background scheduler" sub={sched} right={<Badge label="off" tone="red" />} />
        <Row icon="calendar" label="Target interval: 60 minutes" sub="Not scheduled. Estimated next scan: unavailable. Android may delay scheduled work, and force-stop can require reopening." />
        <Row icon="activity" label="Last attempted scan" sub={data?.logs.find(l => l.status === 'restricted') ? ago(data.logs.find(l => l.status === 'restricted')!.at) : 'Never attempted'} />
        <Row icon="battery" label="Battery restriction status: unknown" sub="Not measured. Review Android app battery settings in the setup guide." onPress={() => go('/guide')} />
        <Row icon="hash" label="Seed keywords" sub={`${enabled} enabled, used to label imports`} onPress={() => go('/keywords')} />
        <Row icon="check-circle" label="Last successful import" sub={lastImport ? `${ago(lastImport.at)} · ${lastImport.checked} rows` : 'None yet'} />
      </Card>

      <SectionLabel right={<Button small variant="ghost" label="All" onPress={() => go('/history')} />}>Recent activity</SectionLabel>
      {(data?.logs ?? []).slice(0, 6).map((l) => (
        <View key={l.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: c.border }}>
          <Feather name={l.status === 'success' ? 'check' : l.status === 'error' ? 'x' : 'lock'} size={14} color={l.status === 'success' ? c.accent : l.status === 'error' ? c.destructive : c.warning} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.r, fontSize: 13, color: c.secondaryForeground }}>{l.message}</Text>
            <Text style={{ fontFamily: F.r, fontSize: 11.5, color: c.mutedForeground, marginTop: 2 }}>{ago(l.at)}</Text>
          </View>
        </View>
      ))}
      {(data?.logs ?? []).length === 0 ? <Body muted>No activity recorded yet.</Body> : null}
    </Screen>
  );
}
