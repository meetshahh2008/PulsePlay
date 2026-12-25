export type EnergyZoneId =
  | 'chill'
  | 'steady'
  | 'high'
  | 'peak'
  | 'recovery';

export interface EnergyZoneDefinition {
  id: EnergyZoneId;
  label: string;
  shortLabel: string;
  minBpm: number;
  maxBpm: number;
  color: string;
  description: string;
  coverArt: string;
}

export interface TrackMetadata {
  id: string;
  title: string;
  artist: string;
  audioUrl: string;
  zone: EnergyZoneId;
  genre: string;
  bpm: number | null;
  verifiedDurationSeconds: number | null;
  isrc?: string;
  sourceName: string;
  sourceUrl: string;
  licenseType: string;
  licenseUrl: string;
  attributionText: string;
  permittedUsage: string;
  restrictions: string;
  modificationsNote: string;
  vocalType: 'instrumental' | 'ambient-instrumental';
  coverArt: string;
}

export type HeartRateTrend = 'rising' | 'steady' | 'falling';

export interface TransitionEvent {
  id: string;
  timestamp: number;
  fromTrackTitle: string | null;
  toTrackTitle: string;
  toZone: EnergyZoneId;
  bpm: number;
  trend: HeartRateTrend;
  reason: string;
  crossfaded: boolean;
}

export interface WorkoutPhase {
  id: string;
  name: string;
  startSec: number;
  endSec: number;
  targetMinBpm: number;
  targetMaxBpm: number;
  expectedZone: EnergyZoneId;
  narrative: string;
}

export interface HeartRateSample {
  id: number;
  elapsedSec: number;
  timeLabel: string;
  bpm: number;
  zone: EnergyZoneId;
  phaseName: string;
}

export type ClosingSentiment = 'love' | 'maybe' | 'not_for_me';

export interface FeedbackSubmission {
  sessionId: string;
  source: 'closing_auto' | 'closing_manual' | 'direct_cta';
  closingSentiment: ClosingSentiment;
  sentimentReason?: string;
  exerciseFrequency?: string;
  listensToMusic?: string;
  manualSongChanges?: string;
  currentSatisfaction?: string;
  musicPlatform?: string;
  ownsWearable?: string;
  wearableBrand?: string;
  usefulnessRating?: string;
  wouldUseInWorkouts?: string;
  objections?: string;
  suggestions?: string;
  referrer?: string;
}

export interface WaitlistSubmission {
  email: string;
  musicPlatform: string;
  wearableBrand?: string;
  betaTesterInterest: boolean;
  contactConsent: boolean;
  referrer?: string;
}

export type AnalyticsEventType =
  | 'page_view'
  | 'demo_start'
  | 'manual_interaction'
  | 'auto_sim_start'
  | 'auto_sim_complete'
  | 'audio_play_start'
  | 'track_transition_success'
  | 'audio_playback_error'
  | 'closing_view'
  | 'wearable_sim_connect'
  | 'session_heartbeat';

export type AppView = 'landing' | 'demo' | 'closing' | 'admin';

export interface AudioSnapshot {
  isPlaying: boolean;
  isLoading: boolean;
  isCrossfading: boolean;
  currentTrack: TrackMetadata | null;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  error: string | null;
  hasUserAuthorized: boolean;
}
