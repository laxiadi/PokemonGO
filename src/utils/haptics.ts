/**
 * Safe mobile haptic vibration helper (Android Chrome & supported mobile webviews; silent no-op on desktop/iOS).
 */
function vibrate(pattern: number | number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore blocked vibration before first user gesture
  }
}

export const haptics = {
  /** Subtle UI tap */
  tap: () => vibrate(10),
  /** Light impact (Fast Attack, Berry toss, PokéStop tick) */
  light: () => vibrate(16),
  /** Medium impact (Poké Ball throw / impact, Charged Attack, Dodge) */
  medium: () => vibrate(28),
  /** Heavy impact (Raid Boss strike, break-free) */
  heavy: () => vibrate([24, 30, 36]),
  /** PokéStop spin burst */
  spin: () => vibrate([14, 22, 18, 22, 28]),
  /** Catch / Victory celebration pattern */
  success: () => vibrate([20, 45, 25, 45, 55]),
};
