import colors from '@/constants/colors';

/** Movie Pulse is dark-only by design. */
export function useColors() {
  return { ...colors.dark, radius: colors.radius };
}
