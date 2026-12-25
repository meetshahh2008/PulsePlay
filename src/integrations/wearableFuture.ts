/**
 * Future Wearable Hardware Integration Boundary.
 *
 * Strictly DISABLED in the public Interactive Concept Demo.
 * - Does NOT call navigator.bluetooth or request hardware permissions.
 * - Does NOT read real biometric heart-rate data.
 *
 * Defines the HeartRateSource contract so the simulated BPM feed in the demo
 * can later be replaced by an authorized real-time wearable provider without
 * modifying the adaptive music engine.
 */

export const WEARABLE_INTEGRATION_STATUS = {
  enabledInPublicDemo: false,
  reason: 'Physical wearable connectivity is simulated only in this public concept demo.',
} as const;

export interface HeartRateReading {
  bpm: number;
  timestampMs: number;
  isSimulated: boolean;
  sourceLabel: string;
}

export interface HeartRateSource {
  readonly id: string;
  readonly isSimulated: boolean;
  subscribe(onReading: (reading: HeartRateReading) => void): () => void;
}
