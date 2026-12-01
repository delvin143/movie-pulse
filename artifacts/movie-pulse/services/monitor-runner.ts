export async function runMonitoring(_origin: 'foreground' | 'background'): Promise<string> {
  throw new Error('Automatic collection requires Android. No browser simulation is provided.');
}
