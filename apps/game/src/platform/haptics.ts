import type { HapticKind } from './platform.ts';

/**
 * Buzzes for browsers with the Vibration API (Android's; iOS Safari has none, so an iPhone gets
 * Capacitor's Haptics with the iOS app). Patterns in milliseconds: a tick, a softer tick, a
 * double knock for a clash, and a little flourish for a solve. Never throws: a browser may refuse
 * a vibration (no user gesture yet, a background tab, a policy) and the game carries on.
 */
export const HAPTIC_PATTERNS: Readonly<Record<HapticKind, readonly number[]>> = {
  light: [10],
  soft: [6],
  warn: [22, 70, 22],
  success: [14, 60, 14, 60, 36],
};

/** True when this browser can vibrate (what the settings' Vibration row needs to show). */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function webHaptic(kind: HapticKind): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate([...HAPTIC_PATTERNS[kind]]);
  } catch {
    // Refused or unsupported: a buzz is a nicety, never a requirement.
  }
}
