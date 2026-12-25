import {
  AlertCircle,
  ArrowRight,
  Heart,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  Watch,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ENERGY_ZONE_ORDER, ENERGY_ZONES } from '../data/musicLibrary';
import {
  AdaptiveMusicEngine,
  computeTrend,
} from '../engine/adaptiveMusicEngine';
import { AudioPlaybackEngine } from '../engine/audioPlaybackEngine';
import {
  AUTO_WORKOUT_DURATION_SEC,
  formatSeconds,
  getPhaseAtSecond,
  sampleAutoWorkoutBpm,
  SimulatedHeartRateSource,
  WORKOUT_PHASES,
} from '../engine/simulationEngine';
import { logAnalyticsEvent } from '../services/validationService';
import {
  AudioSnapshot,
  EnergyZoneId,
  HeartRateSample,
  TransitionEvent,
} from '../types/pulseplay';

interface DemoDashboardProps {
  audioEngine: AudioPlaybackEngine;
  audioSnapshot: AudioSnapshot;
  autoStartRequested: boolean;
  onAutoStartHandled: () => void;
  onOpenClosing: (source: 'closing_auto' | 'closing_manual') => void;
  onOpenLicensing: () => void;
  onExitDemo: () => void;
}

const MAX_GRAPH_SAMPLES = 42;

export function DemoDashboard({
  audioEngine,
  audioSnapshot,
  autoStartRequested,
  onAutoStartHandled,
  onOpenClosing,
  onOpenLicensing,
  onExitDemo,
}: DemoDashboardProps) {
  const adaptiveRef = useRef(new AdaptiveMusicEngine());
  const hrSourceRef = useRef(new SimulatedHeartRateSource());
  const sampleCounterRef = useRef(1);
  const recentBpmsRef = useRef<number[]>([82]);
  const lastManualAnalyticsRef = useRef(0);

  const [mode, setMode] = useState<'manual' | 'auto'>('manual');
  const [bpm, setBpm] = useState<number>(82);
  const [activeZone, setActiveZone] = useState<EnergyZoneId>('chill');
  const activeZoneRef = useRef<EnergyZoneId>('chill');
  useEffect(() => {
    activeZoneRef.current = activeZone;
  }, [activeZone]);
  const [disclosureVisible, setDisclosureVisible] = useState<boolean>(true);
  const [samples, setSamples] = useState<HeartRateSample[]>([
    { id: 0, elapsedSec: 0, timeLabel: '0:00', bpm: 82, zone: 'chill', phaseName: 'Manual' },
  ]);
  const [transitions, setTransitions] = useState<TransitionEvent[]>([]);

  // Simulated wearable state (purely cosmetic, no BLE/hardware permissions)
  const [wearableState, setWearableState] = useState<'disconnected' | 'connecting' | 'connected'>(
    'disconnected'
  );
  const wearableTimerRef = useRef<number | null>(null);

  // Automatic workout simulation state
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoPaused, setAutoPaused] = useState(false);
  const [autoElapsedSec, setAutoElapsedSec] = useState(0);
  const autoTimerRef = useRef<number | null>(null);
  const autoStartTimeRef = useRef<number>(0);
  const autoAccumulatedRef = useRef<number>(0);

  // Ensure an initial track is queued without autoplaying
  useEffect(() => {
    if (!audioSnapshot.currentTrack) {
      const initial = adaptiveRef.current.evaluate({
        bpm: 82,
        trend: 'steady',
        currentTrack: null,
        currentZone: null,
      });
      if (initial.nextTrack && initial.event) {
        activeZoneRef.current = initial.targetZone;
        setActiveZone(initial.targetZone);
        setTransitions([initial.event]);
        void audioEngine.playTrack(initial.nextTrack, { userGesture: false, crossfadeMs: 0 });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Trigger simulated heart-rate reading evaluation
  const applyBpmUpdate = (
    nextBpm: number,
    options?: {
      isCooldownPhase?: boolean;
      isAutomaticWorkout?: boolean;
      phaseName?: string;
      elapsedSec?: number;
      forceTrackSwitch?: boolean;
    }
  ) => {
    const clampedBpm = Math.round(Math.max(60, Math.min(195, nextBpm)));
    setBpm(clampedBpm);
    hrSourceRef.current.emit(clampedBpm);

    const history = [...recentBpmsRef.current, clampedBpm].slice(-12);
    recentBpmsRef.current = history;
    const trend = computeTrend(history);

    const prevZone = activeZoneRef.current;
    const evaluation = adaptiveRef.current.evaluate({
      bpm: clampedBpm,
      trend,
      currentTrack: audioEngine.getSnapshot().currentTrack,
      currentZone: prevZone,
      isCooldownPhase: options?.isCooldownPhase,
      isAutomaticWorkout: options?.isAutomaticWorkout,
      force: options?.forceTrackSwitch,
    });

    const elapsed = options?.elapsedSec ?? sampleCounterRef.current;
    const newSample: HeartRateSample = {
      id: sampleCounterRef.current++,
      elapsedSec: Math.round(elapsed),
      timeLabel: formatSeconds(elapsed),
      bpm: clampedBpm,
      zone: evaluation.targetZone,
      phaseName: options?.phaseName ?? 'Manual',
    };

    setSamples((prev) => [...prev, newSample].slice(-MAX_GRAPH_SAMPLES));

    if (evaluation.nextTrack && evaluation.event) {
      activeZoneRef.current = evaluation.targetZone;
      setActiveZone(evaluation.targetZone);
      setTransitions((prev) => [evaluation.event!, ...prev].slice(0, 12));
      void audioEngine.playTrack(evaluation.nextTrack, {
        userGesture: false,
        crossfadeMs: options?.isAutomaticWorkout ? 1900 : 1400,
      });
    } else if (evaluation.targetZone !== prevZone) {
      activeZoneRef.current = evaluation.targetZone;
      setActiveZone(evaluation.targetZone);
    }
  };

  // Manual slider handler
  const handleManualBpmChange = (nextBpm: number) => {
    if (mode === 'auto') {
      stopAutoWorkout(false);
    }
    applyBpmUpdate(nextBpm, { phaseName: 'Manual' });
    const now = Date.now();
    if (now - lastManualAnalyticsRef.current > 4000) {
      lastManualAnalyticsRef.current = now;
      void logAnalyticsEvent('manual_interaction', {
        zone: ENERGY_ZONES[activeZone].id,
        detail: `${nextBpm} BPM simulated`,
      });
    }
  };

  // Quick zone preset buttons for effortless exploration on mobile & desktop
  const handleZonePreset = (zoneId: EnergyZoneId) => {
    if (mode === 'auto') {
      stopAutoWorkout(false);
    }
    const presetMap: Record<EnergyZoneId, number> = {
      chill: 78,
      steady: 114,
      high: 144,
      peak: 174,
      recovery: 88,
    };
    const nextBpm = presetMap[zoneId];
    recentBpmsRef.current = zoneId === 'recovery' ? [155, 138, 118, 102, 88] : [nextBpm];
    applyBpmUpdate(nextBpm, {
      phaseName: zoneId === 'recovery' ? 'Manual cooldown' : 'Manual preset',
      isCooldownPhase: zoneId === 'recovery',
      forceTrackSwitch: true,
    });
    void logAnalyticsEvent('manual_interaction', {
      zone: zoneId,
      detail: `Preset ${zoneId} (${nextBpm} BPM)`,
    });
  };

  // Automatic 55-second workout simulation
  const stopAutoWorkout = (resetToManual = true) => {
    if (autoTimerRef.current !== null) {
      window.clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    setAutoRunning(false);
    setAutoPaused(false);
    setAutoElapsedSec(0);
    autoAccumulatedRef.current = 0;
    if (resetToManual) {
      setMode('manual');
    }
  };

  const runAutoTickLoop = () => {
    if (autoTimerRef.current !== null) {
      window.clearInterval(autoTimerRef.current);
    }
    autoStartTimeRef.current = Date.now();
    let lastPhaseId = getPhaseAtSecond(autoAccumulatedRef.current).id;

    autoTimerRef.current = window.setInterval(() => {
      const elapsed =
        autoAccumulatedRef.current + (Date.now() - autoStartTimeRef.current) / 1000;

      if (elapsed >= AUTO_WORKOUT_DURATION_SEC) {
        setAutoElapsedSec(AUTO_WORKOUT_DURATION_SEC);
        if (autoTimerRef.current !== null) {
          window.clearInterval(autoTimerRef.current);
          autoTimerRef.current = null;
        }
        setAutoRunning(false);
        setAutoPaused(false);
        void logAnalyticsEvent('auto_sim_complete', {
          engagementSeconds: AUTO_WORKOUT_DURATION_SEC,
        });
        // Transition smoothly to emotional closing experience
        window.setTimeout(() => {
          onOpenClosing('closing_auto');
        }, 700);
        return;
      }

      setAutoElapsedSec(elapsed);
      const sample = sampleAutoWorkoutBpm(elapsed);
      const phaseChanged = sample.phase.id !== lastPhaseId;
      if (phaseChanged) {
        lastPhaseId = sample.phase.id;
      }

      applyBpmUpdate(sample.bpm, {
        isCooldownPhase: sample.isCooldown,
        isAutomaticWorkout: true,
        phaseName: sample.phase.name,
        elapsedSec: elapsed,
        forceTrackSwitch: phaseChanged,
      });
    }, 900);
  };

  const startAutoWorkout = (fromUserGesture = true) => {
    setMode('auto');
    setAutoRunning(true);
    setAutoPaused(false);
    setAutoElapsedSec(0);
    autoAccumulatedRef.current = 0;
    sampleCounterRef.current = 1;

    const initialSample = sampleAutoWorkoutBpm(0);
    recentBpmsRef.current = [initialSample.bpm];
    setSamples([
      {
        id: 0,
        elapsedSec: 0,
        timeLabel: '0:00',
        bpm: initialSample.bpm,
        zone: 'chill',
        phaseName: initialSample.phase.name,
      },
    ]);

    const firstEval = adaptiveRef.current.evaluate({
      bpm: initialSample.bpm,
      trend: 'rising',
      currentTrack: audioEngine.getSnapshot().currentTrack,
      currentZone: null,
      isAutomaticWorkout: true,
      force: true,
    });

    if (firstEval.nextTrack && firstEval.event) {
      setActiveZone(firstEval.targetZone);
      setTransitions((prev) => [firstEval.event!, ...prev].slice(0, 12));
      if (fromUserGesture) {
        void audioEngine.playTrack(firstEval.nextTrack, {
          userGesture: true,
          crossfadeMs: 900,
        });
        void logAnalyticsEvent('audio_play_start', {
          zone: firstEval.targetZone,
          detail: firstEval.nextTrack.title,
        });
      }
    }

    setBpm(initialSample.bpm);
    void logAnalyticsEvent('auto_sim_start', { detail: '55s fictional workout' });
    runAutoTickLoop();
  };

  const togglePauseAuto = () => {
    if (!autoRunning) return;
    if (autoPaused) {
      setAutoPaused(false);
      void audioEngine.resume();
      runAutoTickLoop();
    } else {
      if (autoTimerRef.current !== null) {
        window.clearInterval(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      autoAccumulatedRef.current += (Date.now() - autoStartTimeRef.current) / 1000;
      setAutoPaused(true);
      audioEngine.pause();
    }
  };

  const handleRestartAuto = () => {
    stopAutoWorkout(false);
    startAutoWorkout(true);
  };

  // Honour landing CTA "Simulate a Workout" request
  useEffect(() => {
    if (autoStartRequested) {
      onAutoStartHandled();
      startAutoWorkout(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartRequested]);

  // Cleanup intervals on unmount
  useEffect(() => {
    return () => {
      if (autoTimerRef.current !== null) window.clearInterval(autoTimerRef.current);
      if (wearableTimerRef.current !== null) window.clearTimeout(wearableTimerRef.current);
    };
  }, []);

  // Audio controls
  const handleTogglePlay = async () => {
    if (audioSnapshot.isPlaying) {
      audioEngine.pause();
      return;
    }
    if (!audioSnapshot.currentTrack) {
      const pick = adaptiveRef.current.evaluate({
        bpm,
        trend: 'steady',
        currentTrack: null,
        currentZone: null,
      });
      if (pick.nextTrack && pick.event) {
        setTransitions((prev) => [pick.event!, ...prev].slice(0, 12));
        const ok = await audioEngine.playTrack(pick.nextTrack, { userGesture: true, crossfadeMs: 0 });
        if (ok) {
          void logAnalyticsEvent('audio_play_start', {
            zone: pick.targetZone,
            detail: pick.nextTrack.title,
          });
        }
      }
      return;
    }
    const ok = await audioEngine.resume();
    if (ok) {
      void logAnalyticsEvent('audio_play_start', {
        zone: activeZone,
        detail: audioSnapshot.currentTrack.title,
      });
    }
  };

  const handleNextTrackInZone = () => {
    const nextTrack = adaptiveRef.current.selectTrackForZone(
      activeZone,
      audioSnapshot.currentTrack?.id
    );
    const event: TransitionEvent = {
      id: `${Date.now()}-${nextTrack.id}`,
      timestamp: Date.now(),
      fromTrackTitle: audioSnapshot.currentTrack?.title ?? null,
      toTrackTitle: nextTrack.title,
      toZone: activeZone,
      bpm,
      trend: computeTrend(recentBpmsRef.current),
      reason: `Skipped to another ${ENERGY_ZONES[activeZone].label} track: "${nextTrack.title}".`,
      crossfaded: audioSnapshot.isPlaying,
    };
    setTransitions((prev) => [event, ...prev].slice(0, 12));
    void audioEngine.playTrack(nextTrack, { userGesture: true, crossfadeMs: 1100 });
  };

  const handleSimulatedWearableConnect = () => {
    if (wearableState === 'connecting') return;
    if (wearableState === 'connected') {
      setWearableState('disconnected');
      return;
    }
    setWearableState('connecting');
    wearableTimerRef.current = window.setTimeout(() => {
      setWearableState('connected');
      void logAnalyticsEvent('wearable_sim_connect');
    }, 1500);
  };

  const handleExit = () => {
    stopAutoWorkout(true);
    audioEngine.stopAndReset();
    onExitDemo();
  };

  const currentZone = ENERGY_ZONES[activeZone];
  const currentPhase = getPhaseAtSecond(autoElapsedSec);
  const autoProgressPct = Math.min(100, (autoElapsedSec / AUTO_WORKOUT_DURATION_SEC) * 100);
  const beatDurationSec = Math.max(0.32, Math.min(1.1, 60 / Math.max(55, bpm)));
  const sliderProgressPct = ((bpm - 60) / (195 - 60)) * 100;
  const audioProgressPct =
    audioSnapshot.duration > 0
      ? Math.min(100, (audioSnapshot.currentTime / audioSnapshot.duration) * 100)
      : 0;

  const sliderStyle = useMemo(
    () =>
      ({
        background: `linear-gradient(to right, ${currentZone.color} 0%, ${currentZone.color} ${sliderProgressPct}%, rgba(255,255,255,0.12) ${sliderProgressPct}%, rgba(255,255,255,0.12) 100%)`,
        '--slider-thumb-color': currentZone.color,
      }) as React.CSSProperties,
    [currentZone.color, sliderProgressPct]
  );

  const volumePct = audioSnapshot.isMuted ? 0 : Math.round(audioSnapshot.volume * 100);

  return (
    <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-6">
      {/* Dismissible Introductory Disclosure */}
      {disclosureVisible && (
        <div className="flex items-start justify-between gap-4 px-5 py-3.5 rounded-xl bg-[#111114] border border-white/[0.08] text-xs text-[#D4D4D8] leading-relaxed">
          <p>
            You&apos;re exploring an interactive concept prototype of PulsePlay. Heart-rate
            readings and wearable connectivity are simulated, but the music playback and adaptive
            music transitions are real.
          </p>
          <button
            type="button"
            onClick={() => setDisclosureVisible(false)}
            aria-label="Dismiss concept prototype disclosure"
            className="p-1 text-[#71717A] hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Toolbar: Mode Switch + Prominent Auto Simulation + Wearable Sim */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            Interactive Adaptive Demo
          </h1>
          <p className="text-xs text-[#A1A1AA] mt-1">
            No physical wearable connected · Demo music library — not connected to Spotify
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Mode Control */}
          <div
            role="tablist"
            aria-label="Simulation mode"
            className="inline-flex items-center p-1 rounded-lg bg-[#111114] border border-white/[0.08]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'manual'}
              onClick={() => stopAutoWorkout(true)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'manual'
                  ? 'bg-white/10 text-white'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Manual
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'auto'}
              onClick={() => {
                if (!autoRunning) startAutoWorkout(true);
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'auto'
                  ? 'bg-white/10 text-white'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Auto Workout
            </button>
          </div>

          {/* Primary Automatic Simulation CTA */}
          {!autoRunning ? (
            <button
              type="button"
              onClick={() => startAutoWorkout(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Simulate a Workout
            </button>
          ) : (
            <button
              type="button"
              onClick={() => stopAutoWorkout(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-white/15 text-[#F4F4F6] hover:bg-white/5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              Exit Simulation
            </button>
          )}

          {/* Optional Simulated Wearable Trigger */}
          <button
            type="button"
            onClick={handleSimulatedWearableConnect}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/10 bg-[#111114] text-[#D4D4D8] hover:text-white hover:border-white/20 transition-colors whitespace-nowrap cursor-pointer"
          >
            {wearableState === 'connecting' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FB923C]" />
            ) : (
              <Watch
                className={`w-3.5 h-3.5 ${
                  wearableState === 'connected' ? 'text-emerald-400' : 'text-[#A1A1AA]'
                }`}
              />
            )}
            {wearableState === 'disconnected' && 'Try a Simulated Wearable Connection'}
            {wearableState === 'connecting' && 'Simulating connection...'}
            {wearableState === 'connected' && 'Demo wearable connected'}
          </button>
        </div>
      </div>

      {/* Simulated Wearable Disclosure Strip when active */}
      {wearableState === 'connected' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-200">
          <span>Demo wearable connected — simulated data only. No physical device or Bluetooth permission is used.</span>
          <button
            type="button"
            onClick={() => setWearableState('disconnected')}
            className="underline hover:text-white cursor-pointer"
          >
            Disconnect demo wearable
          </button>
        </div>
      )}

      {/* Automatic Workout Progress & Controls Bar */}
      {mode === 'auto' && (
        <section
          aria-label="Automatic workout simulation controls"
          className="rounded-2xl bg-[#111114] border border-white/[0.08] p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-[#FB923C] mb-0.5">
                Fictional workout simulation · {formatSeconds(autoElapsedSec)} /{' '}
                {formatSeconds(AUTO_WORKOUT_DURATION_SEC)}
              </p>
              <h2 className="text-lg font-semibold text-white">
                {currentPhase.name}
              </h2>
              <p className="text-xs text-[#A1A1AA] mt-0.5">{currentPhase.narrative}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={togglePauseAuto}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-white/10 text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                {autoPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                {autoPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={handleRestartAuto}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/10 text-[#D4D4D8] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
              <div
                className="h-full bg-[#F97316] transition-[width] duration-300 ease-out"
                style={{ width: `${autoProgressPct}%` }}
              />
            </div>
            <div className="grid grid-cols-5 gap-2 text-[11px] text-[#71717A]">
              {WORKOUT_PHASES.map((phase) => {
                const isActive = currentPhase.id === phase.id;
                const isDone = autoElapsedSec >= phase.endSec;
                return (
                  <div
                    key={phase.id}
                    className={`truncate ${
                      isActive ? 'text-white font-medium' : isDone ? 'text-[#A1A1AA]' : ''
                    }`}
                  >
                    {phase.name}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Main 2-Column Interactive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Simulated Heart Rate + Heartbeat Visual + Slider */}
        <section className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.08] p-6 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-[#A1A1AA] mb-1">Illustrative Heart Rate</p>
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-5xl sm:text-6xl font-semibold tracking-tight text-white tabular-nums">
                  {bpm}
                </span>
                <span className="text-sm font-mono text-[#A1A1AA]">BPM</span>
              </div>
              <p className="text-xs font-mono text-[#FB923C] mt-1.5">
                Simulated reading · {currentZone.label}
              </p>
            </div>

            {/* Animated Heartbeat Visualization synced to BPM */}
            <div
              className="relative w-16 h-16 flex items-center justify-center shrink-0"
              style={{ '--beat-duration': `${beatDurationSec}s` } as React.CSSProperties}
              aria-hidden="true"
            >
              <div
                className="absolute inset-0 rounded-full border heartbeat-ring"
                style={{ borderColor: currentZone.color }}
              />
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center"
                style={{ backgroundColor: `${currentZone.color}1F` }}
              >
                <Heart
                  className="w-6 h-6"
                  style={{ color: currentZone.color, fill: currentZone.color }}
                />
              </div>
            </div>
          </div>

          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            {currentZone.description} Categories are illustrative and not medical or exercise
            recommendations.
          </p>

          {/* Interactive Broad BPM Slider */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="bpm-slider" className="font-medium text-[#E4E4E7]">
                Adjust simulated heart rate
              </label>
              <span className="font-mono tabular-nums text-[#71717A]">60–195 BPM</span>
            </div>
            <input
              id="bpm-slider"
              type="range"
              min={60}
              max={195}
              step={1}
              value={bpm}
              onChange={(e) => handleManualBpmChange(Number(e.target.value))}
              style={sliderStyle}
              className="pulse-slider w-full"
            />
            <div className="flex justify-between text-[11px] font-mono text-[#71717A] tabular-nums">
              <span>60</span>
              <span>100</span>
              <span>130</span>
              <span>160</span>
              <span>195</span>
            </div>
          </div>

          {/* Interactive Zone Presets */}
          <div className="space-y-2">
            <p className="text-xs text-[#A1A1AA]">Jump to an illustrative category</p>
            <div className="flex flex-wrap gap-2">
              {ENERGY_ZONE_ORDER.map((zoneId) => {
                const z = ENERGY_ZONES[zoneId];
                const isSelected = activeZone === zoneId;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => handleZonePreset(z.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'text-white border-white/25 bg-white/10'
                        : 'text-[#A1A1AA] border-white/[0.08] hover:text-white hover:border-white/15'
                    }`}
                  >
                    {z.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Column: Real Audio Player & Current Track Info */}
        <section className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.08] p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row gap-5">
            {/* Album Cover Art */}
            <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-xl overflow-hidden bg-[#17171C] border border-white/[0.08] shrink-0">
              {audioSnapshot.currentTrack ? (
                <img
                  src={audioSnapshot.currentTrack.coverArt}
                  alt={audioSnapshot.currentTrack.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#27272A] to-[#09090B]" />
              )}
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#A1A1AA] mb-1.5">
                  <span style={{ color: currentZone.color }}>{currentZone.label}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {audioSnapshot.isCrossfading
                      ? 'Crossfading audio'
                      : audioSnapshot.isLoading
                      ? 'Loading stream'
                      : audioSnapshot.isPlaying
                      ? 'Playing real audio'
                      : audioSnapshot.hasUserAuthorized
                      ? 'Paused'
                      : 'Ready — press Play'}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-white truncate">
                  {audioSnapshot.currentTrack?.title ?? 'Select a heart rate to start'}
                </h2>
                <p className="text-sm text-[#A1A1AA] mt-0.5 truncate">
                  {audioSnapshot.currentTrack
                    ? `${audioSnapshot.currentTrack.artist} · ${audioSnapshot.currentTrack.genre}${
                        audioSnapshot.currentTrack.bpm
                          ? ` · ${audioSnapshot.currentTrack.bpm} BPM`
                          : ''
                      }`
                    : 'No track selected'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-[11px] text-[#71717A]">
                <span>Demo music library — not connected to Spotify</span>
                <button
                  type="button"
                  onClick={onOpenLicensing}
                  className="text-[#A1A1AA] hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  CC BY 4.0 credit &amp; license
                </button>
              </div>
            </div>
          </div>

          {/* Honest Audio Error Notice with Retry */}
          {audioSnapshot.error && (
            <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-200">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{audioSnapshot.error}</span>
              </div>
              <button
                type="button"
                onClick={() => void audioEngine.retryCurrentTrack()}
                className="px-3 py-1 rounded-md bg-white/10 text-white hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Real Audio Progress Bar */}
          <div className="space-y-1.5">
            <div
              role="slider"
              aria-label="Audio playback progress"
              aria-valuemin={0}
              aria-valuemax={Math.round(audioSnapshot.duration)}
              aria-valuenow={Math.round(audioSnapshot.currentTime)}
              tabIndex={0}
              onClick={(e) => {
                if (audioSnapshot.duration <= 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                audioEngine.seekTo(ratio * audioSnapshot.duration);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') audioEngine.seekTo(audioSnapshot.currentTime + 5);
                if (e.key === 'ArrowLeft') audioEngine.seekTo(audioSnapshot.currentTime - 5);
              }}
              className="h-2 rounded-full bg-white/[0.08] overflow-hidden cursor-pointer"
            >
              <div
                className="h-full bg-[#F97316] transition-[width] duration-150"
                style={{ width: `${audioProgressPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#A1A1AA]">
              <span>{formatSeconds(audioSnapshot.currentTime)}</span>
              <span>
                {audioSnapshot.duration > 0 ? formatSeconds(audioSnapshot.duration) : '--:--'}
              </span>
            </div>
          </div>

          {/* Playback & Volume Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                aria-label={audioSnapshot.isPlaying ? 'Pause audio' : 'Play audio'}
                className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-lg bg-white text-[#09090B] font-medium text-sm hover:bg-[#E4E4E7] transition-colors cursor-pointer"
              >
                {audioSnapshot.isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : audioSnapshot.isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                {audioSnapshot.isPlaying ? 'Pause' : 'Play Music'}
              </button>

              <button
                type="button"
                onClick={handleNextTrackInZone}
                aria-label="Next track in this energy category"
                className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/10 text-[#D4D4D8] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => audioEngine.stopAndReset()}
                aria-label="Stop playback"
                className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/10 text-[#A1A1AA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <Square className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 min-w-[140px]">
              <button
                type="button"
                onClick={() => audioEngine.toggleMute()}
                aria-label={audioSnapshot.isMuted ? 'Unmute audio' : 'Mute audio'}
                className="text-[#A1A1AA] hover:text-white transition-colors p-1 cursor-pointer"
              >
                {audioSnapshot.isMuted || audioSnapshot.volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                aria-label="Audio volume"
                min={0}
                max={100}
                value={volumePct}
                onChange={(e) => audioEngine.setVolume(Number(e.target.value) / 100)}
                style={{
                  background: `linear-gradient(to right, #F4F4F6 0%, #F4F4F6 ${volumePct}%, rgba(255,255,255,0.14) ${volumePct}%, rgba(255,255,255,0.14) 100%)`,
                }}
                className="volume-slider w-24 sm:w-28"
              />
              <span className="text-[11px] font-mono tabular-nums text-[#71717A] w-8 text-right">
                {volumePct}%
              </span>
            </div>
          </div>

          {!audioSnapshot.hasUserAuthorized && (
            <p className="text-xs text-[#A1A1AA] pt-1">
              Audio starts only after you press Play Music or Simulate a Workout. Sound plays
              through your device&apos;s speakers or Bluetooth headphones automatically.
            </p>
          )}
        </section>
      </div>

      {/* Bottom 2-Column Row: Dynamic Heart-Rate Graph + Transition Explanations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.08] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">Simulated Heart-Rate Curve</h3>
              <p className="text-xs text-[#71717A]">
                Simulated data · Illustrative zones only
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[#A1A1AA]">
              <span>60–99 Warm-Up</span>
              <span>100–129 Steady</span>
              <span>130–159 High</span>
              <span>160+ Peak</span>
            </div>
          </div>

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={samples} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="bpmFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={currentZone.color} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={currentZone.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <ReferenceArea y1={60} y2={100} fill="#60A5FA" fillOpacity={0.04} />
                <ReferenceArea y1={100} y2={130} fill="#34D399" fillOpacity={0.04} />
                <ReferenceArea y1={130} y2={160} fill="#FBBF24" fillOpacity={0.04} />
                <ReferenceArea y1={160} y2={200} fill="#F87171" fillOpacity={0.04} />
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="timeLabel"
                  tick={{ fill: '#71717A', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  domain={[60, 200]}
                  ticks={[60, 100, 130, 160, 200]}
                  tick={{ fill: '#71717A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#17171C',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F4F4F6',
                  }}
                  formatter={(val: unknown) => [`${String(val)} BPM (simulated)`, 'Heart Rate']}
                />
                <Area
                  type="monotone"
                  dataKey="bpm"
                  stroke={currentZone.color}
                  strokeWidth={2.5}
                  fill="url(#bpmFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.08] p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-semibold text-white">Adaptive Music Log</h3>
            <span className="text-xs font-mono tabular-nums text-[#71717A]">
              {transitions.length} {transitions.length === 1 ? 'change' : 'changes'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[240px] divide-y divide-white/[0.06] pr-1">
            {transitions.length === 0 ? (
              <p className="text-xs text-[#71717A] py-4">
                Move the simulated heart-rate slider or press Simulate a Workout to see why
                PulsePlay switches tracks.
              </p>
            ) : (
              transitions.map((t) => {
                const z = ENERGY_ZONES[t.toZone];
                return (
                  <div key={t.id} className="py-3 first:pt-0">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-1">
                      <span style={{ color: z.color }}>{z.shortLabel}</span>
                      <span className="text-[#71717A] tabular-nums">{t.bpm} sim. BPM</span>
                    </div>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed">{t.reason}</p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Transition CTA to Closing Experience + Exit */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-[#111114] border border-white/[0.08] p-5">
        <div>
          <p className="text-sm font-medium text-white">
            Finished exploring? Tell us whether PulsePlay should exist.
          </p>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Share anonymous feedback in under a minute — no account or email required.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExit}
            className="px-4 py-2.5 text-xs font-medium rounded-lg border border-white/10 text-[#A1A1AA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
          >
            Exit Demo
          </button>
          <button
            type="button"
            onClick={() => onOpenClosing(mode === 'auto' ? 'closing_auto' : 'closing_manual')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] transition-colors cursor-pointer whitespace-nowrap"
          >
            Continue to Feedback
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </main>
  );
}
