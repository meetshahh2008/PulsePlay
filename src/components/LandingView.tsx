import { ArrowRight, Play } from 'lucide-react';
import { ENERGY_ZONE_ORDER, ENERGY_ZONES, HERO_IMAGE } from '../data/musicLibrary';
import { AppView } from '../types/pulseplay';

interface LandingViewProps {
  onStartDemo: (autoStartWorkout?: boolean) => void;
  onNavigate: (view: AppView) => void;
  onOpenLicensing: () => void;
}

export function LandingView({
  onStartDemo,
  onNavigate,
  onOpenLicensing,
}: LandingViewProps) {
  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="bg-[#09090B]">
      {/* Hero Section */}
      <section className="relative min-h-[calc(100vh-4rem)] flex items-center overflow-hidden border-b border-white/[0.06]">
        <img
          src={HERO_IMAGE}
          alt="Runner moving along a twilight bridge wearing wireless headphones"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
        {/* Measured scrim for crisp WCAG AA contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-[#09090B]/88 to-[#09090B]/35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-transparent to-[#09090B]/40"
        />

        <div className="relative z-10 max-w-[1200px] w-full mx-auto px-5 sm:px-8 py-20 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-mono text-[#FB923C] mb-5">
              Interactive Concept Demo · No account or wearable required
            </p>
            <h1 className="font-display text-[clamp(2.5rem,5vw,4.25rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-white mb-6">
              Your Music. Your Heartbeat. Your Rhythm.
            </h1>
            <p className="text-base sm:text-lg text-[#D4D4D8] leading-relaxed max-w-xl mb-9">
              Imagine your favourite music automatically adapting to your live heart rate,
              keeping every workout in sync with your rhythm.
            </p>

            <div className="flex flex-wrap items-center gap-4 mb-8">
              <button
                type="button"
                onClick={() => onStartDemo(false)}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Experience the Demo
              </button>
              <button
                type="button"
                onClick={scrollToHowItWorks}
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium rounded-lg border border-white/15 text-[#F4F4F6] hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap"
              >
                How It Works
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#A1A1AA] max-w-lg leading-relaxed">
              PulsePlay is currently an interactive concept prototype. Explore the experience
              and help shape its future.
            </p>
          </div>
        </div>
      </section>

      {/* Transparent Prototype Contract: Real vs Simulated */}
      <section className="border-b border-white/[0.06] bg-[#0D0D10]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <p className="text-xs font-mono text-[#FB923C] mb-1.5">Real in this demo</p>
              <p className="text-sm text-[#E4E4E7] leading-relaxed">
                Licensed audio playback, adaptive track selection, smooth equal-power crossfading,
                feedback storage, and the optional beta waitlist.
              </p>
            </div>
            <div>
              <p className="text-xs font-mono text-[#94A3B8] mb-1.5">Simulated in this demo</p>
              <p className="text-sm text-[#E4E4E7] leading-relaxed">
                Heart-rate BPM readings, the 55-second workout session, and the optional wearable
                connection animation. No biometric data is collected.
              </p>
            </div>
            <div>
              <p className="text-xs font-mono text-[#A1A1AA] mb-1.5">Disabled for now</p>
              <p className="text-sm text-[#E4E4E7] leading-relaxed">
                Spotify login, streaming APIs, and physical Bluetooth wearables remain disabled
                during concept validation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — Future Product Vision */}
      <section id="how-it-works" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-24">
        <div className="max-w-2xl mb-14">
          <p className="text-xs font-mono text-[#FB923C] mb-3">Future product vision</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white mb-4">
            How PulsePlay is intended to work
          </h2>
          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
            These three steps describe the intended future product — not currently available
            public integrations. Right now, you can test the adaptive music engine immediately
            using simulated heart-rate input.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 border-t border-white/[0.08] pt-10">
          <div>
            <p className="font-mono text-sm text-[#71717A] mb-3">01</p>
            <h3 className="text-lg font-semibold text-white mb-2">Connect your wearable.</h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              In a future release, PulsePlay aims to read live heart-rate updates from compatible
              smartwatches or fitness bands — subject to hardware and API access.
            </p>
          </div>
          <div>
            <p className="font-mono text-sm text-[#71717A] mb-3">02</p>
            <h3 className="text-lg font-semibold text-white mb-2">
              Connect your favourite music platform.
            </h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              The long-term vision is to adapt playlists from your preferred streaming service,
              pending technical feasibility, licensing, and platform approval.
            </p>
          </div>
          <div>
            <p className="font-mono text-sm text-[#71717A] mb-3">03</p>
            <h3 className="text-lg font-semibold text-white mb-2">
              Experience music that adapts to your heartbeat.
            </h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              As effort rises or cools down, playback shifts smoothly between matching energy
              levels so you stay focused on moving instead of tapping your phone.
            </p>
          </div>
        </div>
      </section>

      {/* Energy Categories Visual Preview */}
      <section className="border-t border-white/[0.06] bg-[#0C0C0F]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-mono text-[#FB923C] mb-2">Demo soundtrack categories</p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                Five illustrative energy bands, real audio
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenLicensing}
              className="text-xs text-[#A1A1AA] hover:text-white underline underline-offset-4 transition-colors self-start sm:self-auto cursor-pointer"
            >
              View 14-track licensing manifest
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
            {ENERGY_ZONE_ORDER.map((zoneId) => {
              const zone = ENERGY_ZONES[zoneId];
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => onStartDemo(false)}
                  className="group text-left cursor-pointer"
                >
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-[#17171C] mb-3 border border-white/[0.06]">
                    <img
                      src={zone.coverArt}
                      alt={zone.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  </div>
                  <p className="text-sm font-medium text-white group-hover:text-[#FB923C] transition-colors">
                    {zone.label}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#71717A] mt-0.5">
                    {zone.id === 'recovery'
                      ? 'Triggered on cooldown'
                      : `${zone.minBpm}–${zone.maxBpm} sim. BPM`}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Invitation */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-24">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 border-t border-white/[0.08] pt-12">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight mb-3">
              Ready to test how it feels?
            </h2>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Slide the simulated heart rate yourself, or run the 55-second workout simulation
              and hear the music adapt automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onStartDemo(true)}
              className="px-5 py-3 text-sm font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] transition-colors cursor-pointer whitespace-nowrap"
            >
              Simulate a Workout
            </button>
            <button
              type="button"
              onClick={() => onNavigate('closing')}
              className="px-5 py-3 text-sm font-medium rounded-lg border border-white/15 text-[#E4E4E7] hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap"
            >
              Share Feedback
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
