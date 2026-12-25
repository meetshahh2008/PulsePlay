import { AudioSnapshot, TrackMetadata } from '../types/pulseplay';

type Listener = (snapshot: AudioSnapshot) => void;

/**
 * Real Dual-Deck HTML5 Audio Playback Engine.
 *
 * Uses two independent HTMLAudioElement decks for equal-power crossfading
 * across desktop and mobile browsers (Chrome, Edge, Safari, Firefox, iOS/Android).
 *
 * Design decision: Does NOT attach Web Audio createMediaElementSource() to remote
 * MP3 elements because external hosts that omit Access-Control-Allow-Origin headers
 * cause browsers to output silence when routed through AudioContext. Using native
 * HTMLAudioElement volume ramping guarantees genuine audible playback and smooth
 * crossfades through the device's default system audio output (speakers, wired
 * headphones, Bluetooth earbuds).
 */
export class AudioPlaybackEngine {
  private decks: [HTMLAudioElement, HTMLAudioElement];
  private deckUrls: [string | null, string | null] = [null, null];
  private activeDeckIndex: 0 | 1 = 0;
  private fadeTimer: number | null = null;
  private listeners = new Set<Listener>();
  private hasUserAuthorized = false;
  private masterVolume = 0.78;
  private isMuted = false;
  private currentTrack: TrackMetadata | null = null;
  private isLoading = false;
  private isCrossfading = false;
  private isPlaying = false;
  private error: string | null = null;
  private lastTransitionFailed = false;
  private onTransitionSuccess?: (track: TrackMetadata, crossfaded: boolean) => void;
  private onPlaybackError?: (track: TrackMetadata | null, message: string) => void;

  constructor(callbacks?: {
    onTransitionSuccess?: (track: TrackMetadata, crossfaded: boolean) => void;
    onPlaybackError?: (track: TrackMetadata | null, message: string) => void;
  }) {
    this.onTransitionSuccess = callbacks?.onTransitionSuccess;
    this.onPlaybackError = callbacks?.onPlaybackError;
    this.decks = [this.createDeck(0), this.createDeck(1)];
  }

  private createDeck(index: 0 | 1): HTMLAudioElement {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.loop = true;
    audio.volume = this.getEffectiveVolume();
    audio.setAttribute('playsinline', 'true');

    audio.addEventListener('timeupdate', () => {
      if (this.activeDeckIndex === index) this.emit();
    });
    audio.addEventListener('loadedmetadata', () => {
      if (this.activeDeckIndex === index) this.emit();
    });
    audio.addEventListener('playing', () => {
      if (this.activeDeckIndex === index) {
        this.isPlaying = true;
        this.isLoading = false;
        this.error = null;
        this.emit();
      }
    });
    audio.addEventListener('pause', () => {
      if (this.activeDeckIndex === index && !this.isCrossfading) {
        this.isPlaying = false;
        this.emit();
      }
    });
    audio.addEventListener('waiting', () => {
      if (this.activeDeckIndex === index && this.isPlaying) {
        this.isLoading = true;
        this.emit();
      }
    });
    audio.addEventListener('error', () => {
      if (this.activeDeckIndex === index && this.currentTrack && audio.src) {
        const message = `Unable to stream "${this.currentTrack.title}" from the licensed audio host. Check your connection or press Retry.`;
        this.error = message;
        this.isLoading = false;
        this.isPlaying = false;
        this.lastTransitionFailed = true;
        this.onPlaybackError?.(this.currentTrack, message);
        this.emit();
      }
    });

    return audio;
  }

  private getEffectiveVolume(): number {
    return this.isMuted ? 0 : Math.max(0, Math.min(1, this.masterVolume));
  }

  private getActiveDeck(): HTMLAudioElement {
    return this.decks[this.activeDeckIndex];
  }

  private clearFade(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    this.isCrossfading = false;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): AudioSnapshot {
    const active = this.getActiveDeck();
    const realDuration = Number.isFinite(active.duration) && active.duration > 0
      ? active.duration
      : this.currentTrack?.verifiedDurationSeconds ?? 0;
    return {
      isPlaying: this.isPlaying,
      isLoading: this.isLoading,
      isCrossfading: this.isCrossfading,
      currentTrack: this.currentTrack,
      currentTime: Number.isFinite(active.currentTime) ? active.currentTime : 0,
      duration: realDuration,
      volume: this.masterVolume,
      isMuted: this.isMuted,
      error: this.error,
      hasUserAuthorized: this.hasUserAuthorized,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((listener) => listener(snap));
  }

  async playTrack(
    track: TrackMetadata,
    options?: { userGesture?: boolean; crossfadeMs?: number; forceReload?: boolean }
  ): Promise<boolean> {
    if (options?.userGesture) {
      this.hasUserAuthorized = true;
    }

    const crossfadeMs = options?.crossfadeMs ?? 1700;
    const prevTrack = this.currentTrack;
    const outgoingIndex = this.activeDeckIndex;
    const outgoingDeck = this.decks[outgoingIndex];
    const isLoadedOnActive =
      this.deckUrls[outgoingIndex] === track.audioUrl && Boolean(outgoingDeck.src);

    // If the same track is already loaded on the active deck, resume it cleanly
    if (
      !options?.forceReload &&
      prevTrack &&
      prevTrack.id === track.id &&
      isLoadedOnActive &&
      !this.lastTransitionFailed
    ) {
      if (!this.hasUserAuthorized && !options?.userGesture) {
        return false;
      }
      return this.resume();
    }

    this.currentTrack = track;
    this.error = null;
    this.lastTransitionFailed = false;

    // Wait for explicit user gesture before starting audio output
    if (!this.hasUserAuthorized) {
      this.emit();
      return false;
    }

    const wasPlaying = !outgoingDeck.paused && Boolean(outgoingDeck.src);
    const shouldCrossfade =
      wasPlaying && prevTrack !== null && prevTrack.id !== track.id && crossfadeMs > 0;

    this.clearFade();
    this.isLoading = true;
    this.emit();

    const incomingIndex: 0 | 1 = shouldCrossfade ? (outgoingIndex === 0 ? 1 : 0) : outgoingIndex;
    const incomingDeck = this.decks[incomingIndex];

    try {
      incomingDeck.pause();
      incomingDeck.src = track.audioUrl;
      this.deckUrls[incomingIndex] = track.audioUrl;
      incomingDeck.currentTime = 0;
      incomingDeck.volume = shouldCrossfade ? 0 : this.getEffectiveVolume();
      incomingDeck.load();

      await incomingDeck.play();

      this.activeDeckIndex = incomingIndex;
      this.isPlaying = true;
      this.isLoading = false;
      this.error = null;

      if (shouldCrossfade) {
        this.isCrossfading = true;
        this.emit();
        this.runCrossfade(outgoingDeck, incomingDeck, crossfadeMs, () => {
          this.isCrossfading = false;
          this.emit();
        });
      } else {
        incomingDeck.volume = this.getEffectiveVolume();
        this.emit();
      }

      this.onTransitionSuccess?.(track, shouldCrossfade);
      return true;
    } catch (err) {
      const errObj = err instanceof Error ? err : new Error(String(err));
      this.isLoading = false;

      if (errObj.name === 'NotAllowedError') {
        this.isPlaying = false;
        this.error = 'Your browser paused automatic playback. Tap Play to continue listening.';
      } else {
        // Fallback: stop outgoing cleanly and report the real audio load issue
        this.isPlaying = false;
        this.error = `Could not play "${track.title}". Your network may be blocking the external audio host — tap Retry.`;
        this.lastTransitionFailed = true;
        this.onPlaybackError?.(track, errObj.message);
      }
      this.emit();
      return false;
    }
  }

  private runCrossfade(
    outgoing: HTMLAudioElement,
    incoming: HTMLAudioElement,
    durationMs: number,
    onDone: () => void
  ): void {
    const steps = 28;
    const stepMs = Math.max(25, Math.round(durationMs / steps));
    const startOutgoingVol = outgoing.volume;
    let step = 0;

    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const progress = Math.min(1, step / steps);
      // Equal-power curve for smooth perceptual loudness during transition
      const targetVol = this.getEffectiveVolume();
      incoming.volume = Math.max(0, Math.min(1, Math.sin((progress * Math.PI) / 2) * targetVol));
      outgoing.volume = Math.max(0, Math.min(1, Math.cos((progress * Math.PI) / 2) * startOutgoingVol));

      if (progress >= 1) {
        this.clearFade();
        outgoing.pause();
        outgoing.currentTime = 0;
        incoming.volume = this.getEffectiveVolume();
        onDone();
      }
    }, stepMs);
  }

  async resume(): Promise<boolean> {
    this.hasUserAuthorized = true;
    const active = this.getActiveDeck();
    if (!this.currentTrack) return false;
    if (this.deckUrls[this.activeDeckIndex] !== this.currentTrack.audioUrl || !active.src) {
      return this.playTrack(this.currentTrack, {
        userGesture: true,
        crossfadeMs: 0,
        forceReload: true,
      });
    }
    try {
      this.error = null;
      this.isLoading = true;
      this.emit();
      active.volume = this.getEffectiveVolume();
      await active.play();
      this.isPlaying = true;
      this.isLoading = false;
      this.emit();
      return true;
    } catch (err) {
      const errObj = err instanceof Error ? err : new Error(String(err));
      this.isLoading = false;
      this.isPlaying = false;
      this.error =
        errObj.name === 'NotAllowedError'
          ? 'Tap Play to allow audio playback in this browser.'
          : `Unable to resume "${this.currentTrack.title}". Tap Retry.`;
      this.onPlaybackError?.(this.currentTrack, errObj.message);
      this.emit();
      return false;
    }
  }

  pause(): void {
    this.clearFade();
    this.decks.forEach((deck) => deck.pause());
    this.isPlaying = false;
    this.isLoading = false;
    this.emit();
  }

  stopAndReset(): void {
    this.clearFade();
    this.decks.forEach((deck, idx) => {
      deck.pause();
      deck.removeAttribute('src');
      deck.load();
      this.deckUrls[idx as 0 | 1] = null;
    });
    this.isPlaying = false;
    this.isLoading = false;
    this.error = null;
    this.emit();
  }

  seekTo(seconds: number): void {
    const active = this.getActiveDeck();
    if (Number.isFinite(active.duration) && active.duration > 0) {
      active.currentTime = Math.max(0, Math.min(active.duration - 0.5, seconds));
      this.emit();
    }
  }

  setVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterVolume > 0 && this.isMuted) {
      this.isMuted = false;
    }
    if (!this.isCrossfading) {
      this.getActiveDeck().volume = this.getEffectiveVolume();
    }
    this.emit();
  }

  toggleMute(): void {
    this.isMuted = !this.isMuted;
    if (!this.isCrossfading) {
      this.getActiveDeck().volume = this.getEffectiveVolume();
    } else {
      this.decks.forEach((deck) => {
        if (this.isMuted) deck.volume = 0;
      });
    }
    this.emit();
  }

  async retryCurrentTrack(): Promise<boolean> {
    if (!this.currentTrack) return false;
    this.lastTransitionFailed = true;
    return this.playTrack(this.currentTrack, {
      userGesture: true,
      crossfadeMs: 0,
      forceReload: true,
    });
  }

  destroy(): void {
    this.stopAndReset();
    this.listeners.clear();
  }
}
