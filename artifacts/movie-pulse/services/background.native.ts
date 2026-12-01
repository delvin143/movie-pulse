import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import { planCycle, TASK_NAME, TRIAL_REQUEST_CAP } from './automatic';
import { loadData } from './store';
import { getMonitor, hasKey, updateMonitor } from './monitor-storage';
import { runMonitoring } from './monitor-runner';

// Module-scope definition is loaded by Expo Router even in a headless launch.
if (!TaskManager.isTaskDefined(TASK_NAME)) TaskManager.defineTask(TASK_NAME, async () => {
  try {
    const state = await getMonitor();
    if (!state.enabled || state.used >= TRIAL_REQUEST_CAP) {
      await reconcileMonitoring();
      return BackgroundTask.BackgroundTaskResult.Success;
    }
    await runMonitoring('background');
    await reconcileMonitoring();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    await updateMonitor(s => ({ ...s, lastError: error instanceof Error ? error.message : 'Background task failed.' }));
    await reconcileMonitoring();
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});
export async function pauseMonitoring(): Promise<void> {
  // Disable first so even an unregister failure cannot allow another request.
  await updateMonitor(s => ({ ...s, enabled: false, cancelRequested: true }));
  if (await TaskManager.isTaskRegisteredAsync(TASK_NAME)) await BackgroundTask.unregisterTaskAsync(TASK_NAME);
}
export async function startMonitoring(): Promise<void> {
  if (Platform.OS !== 'android' || !(await TaskManager.isAvailableAsync()) ||
    await BackgroundTask.getStatusAsync() !== BackgroundTask.BackgroundTaskStatus.Available) {
    throw new Error('Native Android background tasks are unavailable in this runtime. A compatible standalone binary is required; no worker was simulated.');
  }
  if (!(await hasKey())) throw new Error('Save your trial key on this Android device first.');
  const state = await getMonitor();
  if (state.used >= TRIAL_REQUEST_CAP) throw new Error('Device trial cap reached. Changing keys or clearing history does not reset it.');
  planCycle(await loadData(), state.cursor);
  await updateMonitor(s => ({ ...s, enabled: true, lastError: null, cancelRequested: false }));
  try {
    await BackgroundTask.registerTaskAsync(TASK_NAME, { minimumInterval: 60 });
  } catch (error) {
    await updateMonitor(s => ({ ...s, enabled: false, lastError: 'Native scheduling failed.' }));
    throw error;
  }
}
export async function reconcileMonitoring(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const state = await getMonitor();
  if (!state.enabled || state.used >= TRIAL_REQUEST_CAP) { await pauseMonitoring(); return; }
  if (!(await TaskManager.isTaskRegisteredAsync(TASK_NAME))) await startMonitoring();
}
export async function nativeSchedulerStatus(): Promise<string> {
  if (Platform.OS !== 'android') return 'Android-only trial; no worker on this platform.';
  const registered = await TaskManager.isTaskRegisteredAsync(TASK_NAME);
  const state = await getMonitor();
  return registered && state.enabled
    ? 'Registered with Android WorkManager via Expo BackgroundTask, minimum interval 60 minutes. Actual execution has not been physically verified.'
    : `Not active. ${state.used >= TRIAL_REQUEST_CAP ? 'Device trial cap reached.' : 'Use Start to register native work.'}`;
}
