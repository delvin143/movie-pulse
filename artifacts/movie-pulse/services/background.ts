const unsupported = async () => { throw new Error('Native WorkManager monitoring requires the Android app.'); };
export const startMonitoring = unsupported;
export const pauseMonitoring = unsupported;
export async function reconcileMonitoring(): Promise<void> {}
export async function nativeSchedulerStatus(): Promise<string> {
  return 'Browser preview cannot run Android WorkManager. No monitoring is simulated.';
}
