/**
 * The only seam between the game and the outside world (portal SDKs, app
 * stores, device storage). One implementation per target; game code talks to
 * this interface and nothing else. See ARCHITECTURE.md.
 */
/** The buzzes the game asks for (see `Platform.haptic`). */
export type HapticKind = 'light' | 'soft' | 'warn' | 'success';

export interface Platform {
  /** Short name for analytics (`session_start.platform`). */
  readonly name: string;
  /** Whether this build offers rewarded ads at all (the friends playtest does not). */
  readonly rewardedAds: boolean;
  init(): Promise<void>;
  /** Player is actively solving: portals use this for ad pacing and analytics. */
  gameplayStart(): void;
  gameplayStop(): void;
  /** Interstitial. Resolves after the ad finishes, or right away on no-fill. */
  showMidgame(): Promise<void>;
  /** Rewarded ad. True only if the ad played to the end; adapters resolve false on any failure rather than reject. */
  showRewarded(): Promise<boolean>;
  /** Never rejects: an adapter swallows storage failures (quota, blocked storage) and resolves. */
  save(key: string, value: string): Promise<void>;
  /** Untrusted: callers must validate whatever comes back. Never rejects: resolves null on failure. */
  load(key: string): Promise<string | null>;
  /**
   * A short buzz where the device has one: `light` a firefly placed or an X marked, `soft` a hint,
   * `warn` two fireflies that see each other, `success` a garden solved.
   */
  haptic?(kind: HapticKind): void;
  /** iOS and Android only. */
  purchaseRemoveAds?(): Promise<boolean>;
}
