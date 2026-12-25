import { onAuthStateChanged, User } from 'firebase/auth';
import { useEffect, useRef, useState } from 'react';
import { ClosingExperience } from './components/ClosingExperience';
import { DemoDashboard } from './components/DemoDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { FounderAdminView } from './components/FounderAdminView';
import { Header } from './components/Header';
import { LandingView } from './components/LandingView';
import { LicensingManifestModal } from './components/LicensingManifestModal';
import { LogoDownloadModal } from './components/LogoDownloadModal';
import { PrivacyModal } from './components/PrivacyModal';
import { AudioPlaybackEngine } from './engine/audioPlaybackEngine';
import { auth, testConnection } from './lib/firebase';
import { logAnalyticsEvent } from './services/validationService';
import { AppView, AudioSnapshot } from './types/pulseplay';

function getInitialViewFromHash(): AppView {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'demo') return 'demo';
  if (hash === 'closing' || hash === 'feedback') return 'closing';
  if (hash === 'admin') return 'admin';
  return 'landing';
}

export default function App() {
  const [view, setView] = useState<AppView>(() => getInitialViewFromHash());
  const [autoStartWorkout, setAutoStartWorkout] = useState(false);
  const [closingSource, setClosingSource] = useState<
    'closing_auto' | 'closing_manual' | 'direct_cta'
  >('direct_cta');
  const [licensingOpen, setLicensingOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [logoOpen, setLogoOpen] = useState(() => window.location.hash.toLowerCase() === '#logo');

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const sessionStartRef = useRef<number>(Date.now());

  const audioEngineRef = useRef<AudioPlaybackEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new AudioPlaybackEngine({
      onTransitionSuccess: (track, crossfaded) => {
        void logAnalyticsEvent('track_transition_success', {
          zone: track.zone,
          detail: `${track.title}${crossfaded ? ' (crossfade)' : ''}`,
          throttleMs: 900,
        });
      },
      onPlaybackError: (track, message) => {
        void logAnalyticsEvent('audio_playback_error', {
          zone: track?.zone,
          detail: message.slice(0, 120),
          throttleMs: 2500,
        });
      },
    });
  }

  const [audioSnapshot, setAudioSnapshot] = useState<AudioSnapshot>(() =>
    audioEngineRef.current!.getSnapshot()
  );

  useEffect(() => {
    void testConnection();
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
      setAuthReady(true);
    });
    const unsubAudio = audioEngineRef.current!.subscribe(setAudioSnapshot);

    // Log genuine initial page view once
    void logAnalyticsEvent('page_view', { throttleMs: 60000 });

    const onHashChange = () => {
      if (window.location.hash.toLowerCase() === '#logo') {
        setLogoOpen(true);
        return;
      }
      setView(getInitialViewFromHash());
    };
    window.addEventListener('hashchange', onHashChange);

    // Cleanup real audio on app unmount
    return () => {
      unsubAuth();
      unsubAudio();
      window.removeEventListener('hashchange', onHashChange);
      audioEngineRef.current?.destroy();
    };
  }, []);

  const navigate = (nextView: AppView, hashTarget?: string) => {
    if (nextView !== 'demo' && view === 'demo') {
      // Stop playback when leaving demo view to avoid stray background audio
      audioEngineRef.current?.stopAndReset();
      const elapsedSec = Math.round((Date.now() - sessionStartRef.current) / 1000);
      if (elapsedSec >= 3) {
        void logAnalyticsEvent('session_heartbeat', {
          engagementSeconds: elapsedSec,
          throttleMs: 8000,
        });
      }
    }

    if (nextView === 'demo' && view !== 'demo') {
      sessionStartRef.current = Date.now();
      void logAnalyticsEvent('demo_start', { throttleMs: 3000 });
    }

    if (nextView === 'closing' && view !== 'closing') {
      setClosingSource('direct_cta');
    }

    setView(nextView);
    window.location.hash = nextView === 'landing' ? (hashTarget ?? '') : nextView;

    if (hashTarget) {
      window.setTimeout(() => {
        document.getElementById(hashTarget)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStartDemo = (autoStart = false) => {
    setAutoStartWorkout(autoStart);
    sessionStartRef.current = Date.now();
    void logAnalyticsEvent('demo_start', {
      detail: autoStart ? 'auto_cta' : 'manual_cta',
      throttleMs: 3000,
    });
    setView('demo');
    window.location.hash = 'demo';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenClosing = (source: 'closing_auto' | 'closing_manual') => {
    const elapsedSec = Math.round((Date.now() - sessionStartRef.current) / 1000);
    if (elapsedSec >= 3) {
      void logAnalyticsEvent('session_heartbeat', {
        engagementSeconds: elapsedSec,
        throttleMs: 8000,
      });
    }
    audioEngineRef.current?.pause();
    setClosingSource(source);
    setView('closing');
    window.location.hash = 'closing';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#09090B] text-[#F4F4F6]">
        <Header
          currentView={view}
          onNavigate={navigate}
          onOpenLicensing={() => setLicensingOpen(true)}
        />

        <div className="flex-1">
          {view === 'landing' && (
            <LandingView
              onStartDemo={handleStartDemo}
              onNavigate={navigate}
              onOpenLicensing={() => setLicensingOpen(true)}
            />
          )}

          {view === 'demo' && (
            <DemoDashboard
              audioEngine={audioEngineRef.current!}
              audioSnapshot={audioSnapshot}
              autoStartRequested={autoStartWorkout}
              onAutoStartHandled={() => setAutoStartWorkout(false)}
              onOpenClosing={handleOpenClosing}
              onOpenLicensing={() => setLicensingOpen(true)}
              onExitDemo={() => navigate('landing')}
            />
          )}

          {view === 'closing' && (
            <ClosingExperience
              source={closingSource}
              onBackToDashboard={() => navigate('demo')}
              onOpenPrivacy={() => setPrivacyOpen(true)}
            />
          )}

          {view === 'admin' && (
            <FounderAdminView user={authUser} authReady={authReady} />
          )}
        </div>

        <Footer
          onNavigate={navigate}
          onOpenPrivacy={() => setPrivacyOpen(true)}
        />

        <LicensingManifestModal
          isOpen={licensingOpen}
          onClose={() => setLicensingOpen(false)}
        />
        <PrivacyModal
          isOpen={privacyOpen}
          onClose={() => setPrivacyOpen(false)}
        />
        <LogoDownloadModal
          isOpen={logoOpen}
          onClose={() => {
            setLogoOpen(false);
            if (window.location.hash.toLowerCase() === '#logo') {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
