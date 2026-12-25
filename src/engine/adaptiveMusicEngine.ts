import { ENERGY_ZONES, getTracksByZone } from '../data/musicLibrary';
import {
  EnergyZoneId,
  HeartRateTrend,
  TrackMetadata,
  TransitionEvent,
} from '../types/pulseplay';

export interface AdaptiveEngineConfig {
  hysteresisBpm: number;
  minSwitchIntervalMs: number;
}

export const DEFAULT_ADAPTIVE_CONFIG: AdaptiveEngineConfig = {
  hysteresisBpm: 4,
  minSwitchIntervalMs: 2800,
};

const ZONE_RANK: Record<EnergyZoneId, number> = {
  recovery: 0,
  chill: 1,
  steady: 2,
  high: 3,
  peak: 4,
};

export function classifyZoneRaw(
  bpm: number,
  trend: HeartRateTrend,
  isCooldownPhase = false
): EnergyZoneId {
  if (isCooldownPhase) {
    return 'recovery';
  }
  if (trend === 'falling' && bpm <= 122) {
    return 'recovery';
  }
  if (bpm < 100) return 'chill';
  if (bpm < 130) return 'steady';
  if (bpm < 160) return 'high';
  return 'peak';
}

export function classifyZoneWithHysteresis(
  bpm: number,
  currentZone: EnergyZoneId | null,
  trend: HeartRateTrend,
  hysteresisBpm = DEFAULT_ADAPTIVE_CONFIG.hysteresisBpm,
  isCooldownPhase = false
): EnergyZoneId {
  if (isCooldownPhase) {
    return 'recovery';
  }
  if (!currentZone) {
    return classifyZoneRaw(bpm, trend, false);
  }

  // Allow clear recovery trigger when descending from elevated zones
  if (trend === 'falling' && (currentZone === 'peak' || currentZone === 'high') && bpm <= 135) {
    return 'recovery';
  }
  if (trend === 'falling' && currentZone === 'steady' && bpm <= 108) {
    return 'recovery';
  }
  if (currentZone === 'recovery') {
    if (trend === 'rising' && bpm >= 104) {
      return classifyZoneRaw(bpm, 'rising', false);
    }
    if (bpm >= 128) {
      return classifyZoneRaw(bpm, trend, false);
    }
    return 'recovery';
  }

  const raw = classifyZoneRaw(bpm, trend, false);
  if (raw === currentZone) return currentZone;

  // Apply hysteresis padding around thresholds to avoid rapid switching on jitter
  const boundaries: Array<[EnergyZoneId, number, EnergyZoneId]> = [
    ['chill', 100, 'steady'],
    ['steady', 130, 'high'],
    ['high', 160, 'peak'],
  ];

  for (const [lower, threshold, upper] of boundaries) {
    if (currentZone === lower && raw === upper && bpm < threshold + hysteresisBpm) {
      return currentZone;
    }
    if (currentZone === upper && raw === lower && bpm > threshold - hysteresisBpm) {
      return currentZone;
    }
  }

  return raw;
}

export function computeTrend(recentBpms: number[]): HeartRateTrend {
  if (recentBpms.length < 2) return 'steady';
  const windowSize = Math.min(recentBpms.length, 6);
  const slice = recentBpms.slice(-windowSize);
  const first = slice[0];
  const last = slice[slice.length - 1];
  const delta = last - first;
  if (delta >= 5) return 'rising';
  if (delta <= -6) return 'falling';
  return 'steady';
}

export function buildTransitionExplanation(
  previousZone: EnergyZoneId | null,
  nextZone: EnergyZoneId,
  bpm: number,
  trend: HeartRateTrend,
  nextTrack: TrackMetadata,
  isAutomaticWorkout: boolean
): string {
  const zoneLabel = ENERGY_ZONES[nextZone].label;
  const tempoText = nextTrack.bpm ? ` (${nextTrack.bpm} BPM track)` : '';

  if (!previousZone) {
    return `Starting in ${zoneLabel} at a simulated ${bpm} BPM with "${nextTrack.title}"${tempoText}.`;
  }

  if (nextZone === 'recovery') {
    return isAutomaticWorkout
      ? `Cooldown started as your simulated heart rate dropped to ${bpm} BPM. Crossfading to calmer recovery audio: "${nextTrack.title}"${tempoText}.`
      : `Simulated heart rate is falling (${bpm} BPM). Shifting into ${zoneLabel} with "${nextTrack.title}"${tempoText}.`;
  }

  const prevRank = ZONE_RANK[previousZone];
  const nextRank = ZONE_RANK[nextZone];

  if (nextRank > prevRank) {
    return `Simulated heart rate rose to ${bpm} BPM. Transitioning to ${zoneLabel} — playing "${nextTrack.title}"${tempoText}.`;
  }

  if (nextRank < prevRank) {
    return `Simulated heart rate eased to ${bpm} BPM (${trend}). Adapting down to ${zoneLabel} with "${nextTrack.title}"${tempoText}.`;
  }

  return `Switching track inside ${zoneLabel} to "${nextTrack.title}"${tempoText}.`;
}

export class AdaptiveMusicEngine {
  private lastSwitchAtMs = 0;
  private playedHistory = new Map<EnergyZoneId, string[]>();
  private config: AdaptiveEngineConfig;

  constructor(config: AdaptiveEngineConfig = DEFAULT_ADAPTIVE_CONFIG) {
    this.config = config;
  }

  reset(): void {
    this.lastSwitchAtMs = 0;
    this.playedHistory.clear();
  }

  selectTrackForZone(zone: EnergyZoneId, currentTrackId?: string): TrackMetadata {
    const candidates = getTracksByZone(zone);
    if (candidates.length === 0) {
      throw new Error(`No tracks configured for zone: ${zone}`);
    }
    if (candidates.length === 1) {
      return candidates[0];
    }

    const recent = this.playedHistory.get(zone) ?? [];
    const unplayed = candidates.filter(
      (track) => track.id !== currentTrackId && !recent.includes(track.id)
    );

    const pool =
      unplayed.length > 0
        ? unplayed
        : candidates.filter((track) => track.id !== currentTrackId);

    const chosen = pool[0] ?? candidates[0];
    const updatedHistory = [...recent, chosen.id];
    this.playedHistory.set(
      zone,
      updatedHistory.length >= candidates.length ? [chosen.id] : updatedHistory
    );
    return chosen;
  }

  evaluate(params: {
    bpm: number;
    trend: HeartRateTrend;
    currentTrack: TrackMetadata | null;
    currentZone: EnergyZoneId | null;
    isCooldownPhase?: boolean;
    isAutomaticWorkout?: boolean;
    force?: boolean;
    nowMs?: number;
  }): {
    targetZone: EnergyZoneId;
    nextTrack: TrackMetadata | null;
    event: TransitionEvent | null;
    blockedByCooldown: boolean;
  } {
    const nowMs = params.nowMs ?? Date.now();
    const minInterval = params.isAutomaticWorkout ? 3800 : this.config.minSwitchIntervalMs;

    const targetZone = classifyZoneWithHysteresis(
      params.bpm,
      params.currentZone,
      params.trend,
      this.config.hysteresisBpm,
      Boolean(params.isCooldownPhase)
    );

    // No track yet: always pick immediately
    if (!params.currentTrack) {
      const nextTrack = this.selectTrackForZone(targetZone);
      this.lastSwitchAtMs = nowMs;
      return {
        targetZone,
        nextTrack,
        blockedByCooldown: false,
        event: {
          id: `${nowMs}-${nextTrack.id}`,
          timestamp: nowMs,
          fromTrackTitle: null,
          toTrackTitle: nextTrack.title,
          toZone: targetZone,
          bpm: params.bpm,
          trend: params.trend,
          reason: buildTransitionExplanation(
            null,
            targetZone,
            params.bpm,
            params.trend,
            nextTrack,
            Boolean(params.isAutomaticWorkout)
          ),
          crossfaded: false,
        },
      };
    }

    // Stay in same zone unless forced
    if (targetZone === params.currentZone && !params.force) {
      return {
        targetZone,
        nextTrack: null,
        event: null,
        blockedByCooldown: false,
      };
    }

    // Respect transition debounce/cooldown unless forced (e.g. skip button or explicit phase change)
    if (!params.force && nowMs - this.lastSwitchAtMs < minInterval) {
      return {
        targetZone: params.currentZone ?? targetZone,
        nextTrack: null,
        event: null,
        blockedByCooldown: true,
      };
    }

    const nextTrack = this.selectTrackForZone(targetZone, params.currentTrack.id);
    this.lastSwitchAtMs = nowMs;
    return {
      targetZone,
      nextTrack,
      blockedByCooldown: false,
      event: {
        id: `${nowMs}-${nextTrack.id}`,
        timestamp: nowMs,
        fromTrackTitle: params.currentTrack.title,
        toTrackTitle: nextTrack.title,
        toZone: targetZone,
        bpm: params.bpm,
        trend: params.trend,
        reason: buildTransitionExplanation(
          params.currentZone,
          targetZone,
          params.bpm,
          params.trend,
          nextTrack,
          Boolean(params.isAutomaticWorkout)
        ),
        crossfaded: true,
      },
    };
  }
}
