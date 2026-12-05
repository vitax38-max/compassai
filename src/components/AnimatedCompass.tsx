import { motion } from 'motion/react';

export function AnimatedCompass({ size = 104 }: { size?: number }) {
  return (
    <div
      className="relative inline-flex items-center justify-center select-none rounded-full glass-surface p-1.5"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <div
        className="absolute inset-1 rounded-full opacity-45 blur-xl pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(80,221,224,0.45) 0%, rgba(22,139,206,0.14) 70%, transparent 100%)',
        }}
      />
      <svg
        viewBox="-60 -60 120 120"
        className="relative w-full h-full drop-shadow-sm"
        fill="none"
      >
        <defs>
          <linearGradient id="compassRing" x1="-50" y1="-50" x2="50" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#50DDE0" />
            <stop offset="50%" stopColor="#168BCE" />
            <stop offset="100%" stopColor="#075B9E" />
          </linearGradient>
          <linearGradient id="needleNorth" x1="0" y1="-34" x2="0" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#50DDE0" />
            <stop offset="100%" stopColor="#168BCE" />
          </linearGradient>
        </defs>

        {/* Outer concentric glass rings */}
        <circle
          cx="0"
          cy="0"
          r="52"
          stroke="url(#compassRing)"
          strokeWidth="2"
          strokeOpacity="0.75"
        />
        <circle
          cx="0"
          cy="0"
          r="41"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeDasharray="3 5"
          className="text-sky-500/45 dark:text-cyan-300/40"
        />

        {/* Cardinal ticks strictly inside the outer circle */}
        <line x1="0" y1="-48" x2="0" y2="-42" stroke="#168BCE" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="0" y1="42" x2="0" y2="48" stroke="#168BCE" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.55" />
        <line x1="-48" y1="0" x2="-42" y2="0" stroke="#168BCE" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.55" />
        <line x1="42" y1="0" x2="48" y2="0" stroke="#168BCE" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.55" />

        {/* Centered rotating needle with symmetric invisible bounds so fill-box & view-box centers coincide at (0,0) */}
        <motion.g
          animate={{ rotate: [32, 48, 24, 40, 32] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: 'center center' }}
        >
          <circle cx="0" cy="0" r="40" fill="transparent" />
          <polygon points="0,-35 6.5,0 0,-5 -6.5,0" fill="url(#needleNorth)" />
          <polygon points="0,35 6.5,0 0,5 -6.5,0" fill="#075B9E" fillOpacity="0.45" />
          <circle cx="0" cy="0" r="4.5" fill="#F7FCFF" stroke="#168BCE" strokeWidth="2" />
        </motion.g>
      </svg>
    </div>
  );
}
