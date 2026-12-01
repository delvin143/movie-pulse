import { Platform, Share } from 'react-native';
import type { Settings, Trend } from './model';

export async function importFile(): Promise<string | null> {
  const picker = await import('expo-document-picker');
  const picked = await picker.getDocumentAsync({ type: ['text/*','application/json','application/vnd.ms-excel'], copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  if ((asset.size ?? 0) > 5_000_000) throw new Error('Choose a file smaller than 5 MB.');
  if (Platform.OS === 'web') return (await fetch(asset.uri)).text();
  const { File } = await import('expo-file-system');
  return new File(asset.uri).text();
}
export async function shareText(text: string, filename: string): Promise<void> {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: filename.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); return;
  }
  const { File, Paths } = await import('expo-file-system');
  const sharing = await import('expo-sharing');
  const file = new File(Paths.cache, filename.replace(/[^a-zA-Z0-9._-]/g, '_'));
  file.create({ overwrite: true }); file.write(text);
  if (await sharing.isAvailableAsync()) await sharing.shareAsync(file.uri);
  else await Share.share({ message: text });
}
export async function copyText(text: string): Promise<void> {
  const clipboard = await import('expo-clipboard'); await clipboard.setStringAsync(text);
}
export async function requestNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const n = await import('expo-notifications');
  n.setNotificationHandler({ handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }) });
  await n.setNotificationChannelAsync('movie-alerts', { name: 'Movie import alerts', importance: n.AndroidImportance.DEFAULT });
  return (await n.requestPermissionsAsync()).granted;
}
export async function notifyImported(trends: Trend[], previous: Trend[], settings: Settings): Promise<void> {
  if (!settings.notifications || Platform.OS === 'web') return;
  const n = await import('expo-notifications');
  if (!(await n.getPermissionsAsync()).granted) return;
  const candidates = trends.filter(t => settings.regions.includes(t.region) &&
    (t.breakout || (t.growth !== undefined && t.growth >= settings.growthThreshold)) &&
    !previous.some(p => p.id === t.id));
  // One bundled alert per import, never one notification per row.
  if (!candidates.length) return;
  const first = candidates[0];
  const recent = await n.getPresentedNotificationsAsync();
  if (recent.some(r => r.request.content.data?.batchId === first.batchId)) return;
  await n.scheduleNotificationAsync({
    identifier: `movie-import-${first.batchId}`,
    content: {
      title: `${candidates.length} imported movie signal${candidates.length > 1 ? 's' : ''}`,
      body: `${first.title} · ${first.region} · ${first.range} · ${first.breakout ? 'Breakout' : `${first.growth}% growth`}. User-imported, not independently verified.`,
      data: { movieId: first.id, batchId: first.batchId }, sound: 'default',
    },
    trigger: { channelId: 'movie-alerts' },
  });
}
export async function networkStatus(): Promise<{ connected: boolean; type: string }> {
  const n = await import('expo-network');
  const state = await n.getNetworkStateAsync();
  return { connected: !!state.isConnected && state.isInternetReachable !== false, type: String(state.type ?? 'UNKNOWN') };
}
export async function schedulerStatus(): Promise<string> {
  return 'Not scheduled: manual import cannot collect data in the background. A validated authorized provider is required before enabling periodic work. No hourly worker is running.';
}
