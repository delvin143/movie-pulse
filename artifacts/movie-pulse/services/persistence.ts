const KEY = 'movie-pulse-local-v1';
export async function readPersisted(): Promise<string | null> {
  return typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
}
export async function writePersisted(payload: string): Promise<void> {
  if (typeof localStorage === 'undefined') throw new Error('Browser local storage is unavailable.');
  localStorage.setItem(KEY, payload);
}
