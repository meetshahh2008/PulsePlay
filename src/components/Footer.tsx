import { AppView } from '../types/pulseplay';
import { PulsePlayLogo } from './PulsePlayLogo';

interface FooterProps {
  onNavigate: (view: AppView, hash?: string) => void;
  onOpenPrivacy: () => void;
}

export function Footer({
  onNavigate,
  onOpenPrivacy,
}: FooterProps) {
  return (
    <footer className="border-t border-white/[0.08] bg-[#09090B]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8 pb-8 border-b border-white/[0.06]">
          <div className="max-w-lg">
            <div className="inline-flex items-center gap-2 mb-2.5">
              <PulsePlayLogo size={22} />
              <p className="font-display text-base font-semibold text-white">PulsePlay</p>
            </div>
            <p className="text-xs leading-relaxed text-[#A1A1AA]">
              PulsePlay is currently undergoing concept validation. Real wearable and music
              streaming integrations are subject to development, technical compatibility,
              licensing requirements, and platform approval. Heart-rate zones shown here are
              illustrative only and are not medical or exercise advice.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2.5 text-xs text-[#A1A1AA]">
            <button
              type="button"
              onClick={() => onNavigate('demo')}
              className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Interactive Demo
            </button>
            <button
              type="button"
              onClick={() => onNavigate('closing')}
              className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Feedback &amp; Waitlist
            </button>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Privacy &amp; Removal
            </button>
          </div>
        </div>
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#71717A]">
          <p>Demo music by Kevin MacLeod (incompetech.com), licensed under CC BY 4.0.</p>
          <p>Interactive Concept Demo · Not connected to Spotify</p>
        </div>
      </div>
    </footer>
  );
}
