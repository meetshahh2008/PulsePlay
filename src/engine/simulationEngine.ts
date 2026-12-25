import { HeartRateReading, HeartRateSource } from '../integrations/wearableFuture';
import { WorkoutPhase } from '../types/pulseplay';

export const AUTO_WORKOUT_DURATION_SEC = 55;

export const WORKOUT_PHASES: WorkoutPhase[] = [
  {
    id: 'warmup',
    name: 'Warm-up',
    startSec: 0,
    endSec: 10,
    targetMinBpm: 72,
    targetMaxBpm: 94,
    expectedZone: 'chill',
    narrative: 'Easy mobility and light movement. Relaxed ambient audio sets an unhurried opening pace.',
  },
  {
    id: 'moderate',
    name: 'Moderate activity',
    startSec: 10,
    endSec: 21,
    targetMinBpm: 104,
    targetMaxBpm: 124,
    expectedZone: 'steady',
    narrative: 'Settling into a steady rhythm. Music transitions automatically to rhythmic grooves.',
  },
  {
    id: 'increasing',
    name: 'Increasing intensity',
    startSec: 21,
    endSec: 32,
    targetMinBpm: 132,
    targetMaxBpm: 152,
    expectedZone: 'high',
    narrative: 'Simulated effort climbs upward. Upbeat electronic tempo lifts to match the build.',
  },
  {
    id: 'peak',
    name: 'Peak activity',
    startSec: 32,
    endSec: 43,
    targetMinBpm: 164,
    targetMaxBpm: 182,
    expectedZone: 'peak',
    narrative: 'Simulated sprint interval at peak momentum. High-tempo audio carries the top end.',
  },
  {
    id: 'cooldown',
    name: 'Cooldown',
    startSec: 43,
    endSec: 55,
    targetMinBpm: 132,
    targetMaxBpm: 80,
    expectedZone: 'recovery',
    narrative: 'Effort drops back down. Adaptive playback eases smoothly into calm recovery music.',
  },
];

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

function smoothStep(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

export function getPhaseAtSecond(elapsedSec: number): WorkoutPhase {
  const clamped = Math.max(0, Math.min(AUTO_WORKOUT_DURATION_SEC, elapsedSec));
  return (
    WORKOUT_PHASES.find((phase) => clamped >= phase.startSec && clamped < phase.endSec) ??
    WORKOUT_PHASES[WORKOUT_PHASES.length - 1]
  );
}

export function sampleAutoWorkoutBpm(elapsedSec: number): {
  bpm: number;
  phase: WorkoutPhase;
  progress: number;
  isCooldown: boolean;
} {
  const clamped = Math.max(0, Math.min(AUTO_WORKOUT_DURATION_SEC, elapsedSec));
  const phase = getPhaseAtSecond(clamped);
  const phaseSpan = Math.max(1, phase.endSec - phase.startSec);
  const localT = smoothStep((clamped - phase.startSec) / phaseSpan);
  const baseBpm = lerp(phase.targetMinBpm, phase.targetMaxBpm, localT);
  // Small gentle sinusoidal variation to mimic realistic sensor motion (clearly simulated)
  const ripple = Math.sin(clamped * 1.45) * 1.4;
  const bpm = Math.round(Math.max(60, Math.min(195, baseBpm + ripple)));

  return {
    bpm,
    phase,
    progress: Math.min(1, clamped / AUTO_WORKOUT_DURATION_SEC),
    isCooldown: phase.id === 'cooldown',
  };
}

/**
 * Simulated HeartRateSource conforming to the same interface future real
 * wearable integrations will implement.
 */
export class SimulatedHeartRateSource implements HeartRateSource {
  readonly id = 'simulated-concept-sensor';
  readonly isSimulated = true;
  private listeners = new Set<(reading: HeartRateReading) => void>();

  emit(bpm: number): void {
    const reading: HeartRateReading = {
      bpm: Math.round(Math.max(60, Math.min(195, bpm))),
      timestampMs: Date.now(),
      isSimulated: true,
      sourceLabel: 'Simulated reading',
    };
    this.listeners.forEach((listener) => listener(reading));
  }

  subscribe(onReading: (reading: HeartRateReading) => void): () => void {
    this.listeners.add(onReading);
    return () => {
      this.listeners.delete(onReading);
    };
  }
}

export function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}
