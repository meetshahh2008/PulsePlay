import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { AppView } from '../types/pulseplay';
import { PulsePlayLogo } from './PulsePlayLogo';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView, hash?: string) => void;
  onOpenLicensing: () => void;
}

export function Header({ currentView, onNavigate, onOpenLicensing }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView, hash?: string) => {
    setMobileOpen(false);
    onNavigate(view, hash);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#09090B]/90 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Clean single-line logo & wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-white hover:text-white/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <PulsePlayLogo size={26} />
          <span>PulsePlay</span>
        </button>

        {/* Zone 2: Concise single-line navigation links + subtle Demo Mode disclosure */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm text-[#A1A1AA]"
        >
          <button
            type="button"
            onClick={() => handleNav('demo')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'demo' ? 'text-white' : 'hover:text-white'
            }`}
          >
            Demo
          </button>
          <button
            type="button"
            onClick={() => handleNav('landing', 'how-it-works')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenLicensing();
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Music Credits
          </button>
          <button
            type="button"
            onClick={() => handleNav('closing')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'closing' ? 'text-white' : 'hover:text-white'
            }`}
          >
            Feedback
          </button>
          <span
            aria-label="Interactive demo mode indicator"
            className="text-xs font-mono text-[#FB923C]/90 pl-3 border-l border-white/10 whitespace-nowrap shrink-0"
          >
            Demo Mode
          </span>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('demo')}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Experience the Demo
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#D4D4D8] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#0F0F12] px-5 py-4 space-y-1">
          <p className="text-xs font-mono text-[#FB923C] pb-2">Demo Mode — Simulated Heart Rate</p>
          <button
            type="button"
            onClick={() => handleNav('demo')}
            className="block w-full text-left py-2.5 text-sm text-[#E4E4E7] hover:text-white cursor-pointer"
          >
            Interactive Demo
          </button>
          <button
            type="button"
            onClick={() => handleNav('landing', 'how-it-works')}
            className="block w-full text-left py-2.5 text-sm text-[#E4E4E7] hover:text-white cursor-pointer"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenLicensing();
            }}
            className="block w-full text-left py-2.5 text-sm text-[#E4E4E7] hover:text-white cursor-pointer"
          >
            Music Credits &amp; Licensing
          </button>
          <button
            type="button"
            onClick={() => handleNav('closing')}
            className="block w-full text-left py-2.5 text-sm text-[#E4E4E7] hover:text-white cursor-pointer"
          >
            Share Feedback
          </button>
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className="block w-full text-left py-2.5 text-sm text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            Founder Analytics
          </button>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => handleNav('demo')}
              className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] transition-colors cursor-pointer"
            >
              Experience the Demo
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
