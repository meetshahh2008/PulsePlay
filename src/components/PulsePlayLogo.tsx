interface PulsePlayLogoProps {
  size?: number;
  className?: string;
}

/**
 * Razor-sharp vector emblem for PulsePlay: a heartbeat waveform entering a
 * rounded forward play triangle in an ember-orange to ivory gradient.
 */
export function PulsePlayLogo({ size = 28, className = '' }: PulsePlayLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="pulsePlayGrad" x1="6" y1="32" x2="58" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EA580C" />
          <stop offset="48%" stopColor="#F97316" />
          <stop offset="78%" stopColor="#FDBA74" />
          <stop offset="100%" stopColor="#FFF7ED" />
        </linearGradient>
      </defs>
      {/* Rounded open play triangle */}
      <path
        d="M31 24.5V17.4C31 13.7 35 11.4 38.2 13.3L55.2 27.9C58.2 30 58.2 34.4 55.2 36.5L38.2 50.7C35 52.6 31 50.3 31 46.6V39.5"
        stroke="url(#pulsePlayGrad)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Heartbeat pulse piercing into the play symbol */}
      <path
        d="M5 32H11.5L15 24.5L19.5 39.5L24.5 19L29 41.5L32.8 32H39"
        stroke="url(#pulsePlayGrad)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
