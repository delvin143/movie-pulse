import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { ago, usePulse } from '@/context/PulseContext';
import { networkStatus, requestNotifications, schedulerStatus } from '@/services/device';
import { emptyMonitor, planCycle, TRIAL_REQUEST_CAP, type MonitorState } from '@/services/automatic';
import { deleteKey, getMonitor, hasKey, saveKey } from '@/services/monitor-storage';
import { pauseMonitoring, reconcileMonitoring, startMonitoring } from '@/services/background';
import { runMonitoring } from '@/services/monitor-runner';
import { Badge, Body, Button, Card, F, H, Row, Screen, SectionLabel } from '@/components/ui';
import { go } from '@/components/TrendRow';

export default function Monitor() {
  const c = useColors();
  const { data, reload, updateSettings } = usePulse();
  const [net, setNet] = useState<{ connected: boolean; type: string } | null>(null);
  const [sched, setSched] = useState('Checking...');
  const [state, setState] = useState<MonitorState>(emptyMonitor);
  const [keySaved, setKeySaved] = useState(false);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [permission, setPermission] = useState('Unknown');
  const android = Platform.OS === 'android';

  const refresh = useCallback(async () => {
    try {
      const [network, scheduler, ledger, credential] = await Promise.all([
        networkStatus(), schedulerStatus(), getMonitor(), hasKey(),
      ]);
      setNet(network); setSched(scheduler); setState(ledger); setKeySaved(credential);
      if (Platform.OS === 'android') {
        const n = await import('expo-notifications');
        setPermission((await n.getPermissionsAsync()).granted ? 'Granted' : 'Not granted');
      }
    } catch (error) { setNote(error instanceof Error ? error.message : 'Device status is unavailable.'); }
  }, []);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', value => { if (value === 'active') void refresh(); });
    return () => sub.remove();
  }, [refresh]);
  const action = async (work: () => Promise<string | void>) => {
    setBusy(true); setNote(null);
    try { setNote((await work()) || 'Saved.'); }
    catch (error) { setNote(error instanceof Error ? error.message : 'Action failed.'); }
    finally {
      await refresh(); reload(); setBusy(false);
    }
  };
  let plan = '';
  try {
    if (data) {
      const next = planCycle(data, state.cursor);
      plan = `"${next[0].seed}" · up to ${Math.min(next.length, TRIAL_REQUEST_CAP - state.used)} requests. 24h first, then 4h.`;
    }
  } catch (error) { plan = error instanceof Error ? error.message : 'No seed configured.'; }

  return (
    <Screen eyebrow="Collection" title="Monitor">
      <Card tone="amber">
        <H>SearchApi device trial</H>
        <Body muted style={{ marginTop: 8, fontSize: 13 }}>
          Automatic third-party YouTube Search collection, not a Google-authorized API.
          The provider distinguished YouTube from Web in all six comparison tests.
          Underlying Google results and film identity are not independently verified.
        </Body>
        <Body muted style={{ marginTop: 8, fontSize: 13 }}>
          Hard limit: {TRIAL_REQUEST_CAP} attempted requests on this installation, shared by Scan now and background work.
          Errors count. Clearing history, restoring a backup or changing keys does not reset it.
          This is not your account balance, and it is not sustainable free hourly coverage.
        </Body>
        {!android ? <Body style={{ marginTop: 8 }}>Android is required. Browser preview does not store credentials, collect data or simulate background work.</Body> : null}
      </Card>

      <SectionLabel>On-device credential</SectionLabel>
      <Card>
        <Body muted style={{ fontSize: 13 }}>
          Enter your own free SearchApi key on Android. It stays in native secure storage, outside backups/exports and outside the APK bundle.
          No paid plan or automatic upgrade is enabled by this app.
        </Body>
        <TextInput
          testID="searchapi-key" accessibilityLabel="SearchApi key"
          value={key} onChangeText={setKey} secureTextEntry autoCapitalize="none" autoCorrect={false}
          autoComplete="off" textContentType="none" editable={android && !busy && !state.enabled}
          placeholder={keySaved ? 'Key saved securely; enter to replace' : 'SearchApi trial key'}
          placeholderTextColor={c.mutedForeground}
          style={{ color: c.foreground, fontFamily: F.r, borderColor: c.border, borderWidth: 1, borderRadius: 8, padding: 12, marginTop: 12 }}
        />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <Button small testID="save-api-key" label="Save key" disabled={!android || busy || !key.trim() || state.enabled}
            onPress={() => void action(async () => { await saveKey(key); setKey(''); return 'Key saved on this device. No request sent.'; })} />
          <Button small variant="ghost" label="Remove key" disabled={!android || busy || !keySaved}
            onPress={() => void action(async () => { await pauseMonitoring(); await deleteKey(); setKey(''); return 'Key removed; monitoring paused.'; })} />
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Button style={{ flex: 1 }} testID="scan-now" label="Scan now" icon="download"
          disabled={!android || busy || !keySaved || state.used >= TRIAL_REQUEST_CAP}
          loading={busy} onPress={() => void action(async () => {
            try { return await runMonitoring('foreground'); }
            finally { await reconcileMonitoring(); }
          })} />
        <Button style={{ flex: 1 }} testID="toggle-monitoring" variant="ghost"
          label={state.enabled ? 'Pause' : 'Start hourly'} icon={state.enabled ? 'pause' : 'play'}
          disabled={!android || busy || (!state.enabled && (!keySaved || state.used >= TRIAL_REQUEST_CAP))}
          onPress={() => void action(async () => {
            if (state.enabled) { await pauseMonitoring(); return 'Paused. Any already-sent request may finish; no further request will be reserved.'; }
            await startMonitoring();
            return 'Native task registered. First run is no earlier than approximately 60 minutes; Android may delay it. No request sent by registration.';
          })} />
      </View>
      {note ? <Card tone="amber" style={{ marginTop: 12 }}><Body>{note}</Body></Card> : null}

      <SectionLabel right={<Button small variant="ghost" label="Refresh" icon="refresh-cw" onPress={() => void refresh()} />}>Device status</SectionLabel>
      <Card>
        <Row icon="wifi" label={net?.connected ? 'Online' : 'Offline / unknown'} sub={`Connection: ${net?.type ?? 'checking'}. Wi-Fi and mobile data are allowed.`} />
        <Row icon="key" label={keySaved ? 'Trial key saved on device' : 'No on-device key'} />
        <Row icon="hash" label={`Device budget: ${state.used} / ${TRIAL_REQUEST_CAP} attempts`} sub="One rotating enabled seed per cycle; not all seeds each hour. Reinstalling can erase this local safeguard; check your account quota separately." />
        <Row icon="search" label="Next cycle" sub={plan || 'Loading configuration...'} onPress={() => go('/keywords')} />
        <Row icon="clock" label="Background scheduler" sub={sched} right={<Badge label={state.enabled ? 'enabled' : 'off'} tone={state.enabled ? 'teal' : 'muted'} />} />
        <Row icon="calendar" label="Target minimum interval: 60 minutes" sub="Android WorkManager controls timing. Doze, battery restrictions and force-stop can delay or stop execution. Reopen after force-stop; reboot recovery still needs device verification." />
        <Row icon="activity" label="Last actual request attempt" sub={state.lastAttempt ? ago(state.lastAttempt) : 'None on this device'} />
        <Row icon="check-circle" label="Last saved scope" sub={state.lastSuccess ? ago(state.lastSuccess) : 'None on this device'} />
        {state.lastError ? <Row icon="alert-triangle" label="Last collection error" sub={state.lastError} /> : null}
        <Row icon="bell" label={`Notification permission: ${permission}`} sub={`Alerts ${data?.settings.notifications ? 'enabled' : 'off'}; new query with Breakout, threshold growth, or Top index ≥75. 24h per-query/scope deduplication.`} />
        <Button small variant="ghost" label="Enable local alerts" disabled={!android || busy}
          onPress={() => void action(async () => {
            const granted = await requestNotifications();
            await updateSettings({ notifications: granted });
            return granted ? 'Local alerts enabled.' : 'Notification permission denied. Open Android settings to allow notifications.';
          })} />
        <Button small variant="ghost" label="Open Android app settings" disabled={!android} onPress={() => void Linking.openSettings().catch(() => setNote('Could not open app settings.'))} />
      </Card>

      <SectionLabel right={<Button small variant="ghost" label="All" onPress={() => go('/history')} />}>Recent activity</SectionLabel>
      {(data?.logs ?? []).slice(0, 6).map(l => (
        <View key={l.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: c.border }}>
          <Feather name={l.status === 'success' ? 'check' : l.status === 'error' ? 'x' : 'lock'} size={14} color={l.status === 'success' ? c.accent : c.destructive} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.r, fontSize: 13, color: c.secondaryForeground }}>{l.message}</Text>
            <Text style={{ fontFamily: F.r, fontSize: 11.5, color: c.mutedForeground, marginTop: 2 }}>{ago(l.at)}</Text>
          </View>
        </View>
      ))}
      {!data?.logs.length ? <Body muted>No activity recorded yet.</Body> : null}
    </Screen>
  );
}
