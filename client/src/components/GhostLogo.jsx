export function GhostLogo({ size = 34 }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ filter: "drop-shadow(0 0 10px rgba(56, 189, 248, 0.45))" }}
      >
        <defs>
          <linearGradient id="ghostGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="55%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <rect x="3" y="3" width="58" height="58" rx="18" fill="#0f172a" stroke="url(#ghostGrad)" strokeWidth="2.5" />
        <path
          d="M32 14C22.6 14 15 21.5 15 30.8V47.5L21.2 43.2L26.6 47.5L32 43.2L37.4 47.5L42.8 43.2L49 47.5V30.8C49 21.5 41.4 14 32 14Z"
          fill="url(#ghostGrad)"
          fillOpacity="0.22"
          stroke="url(#ghostGrad)"
          strokeWidth="2.2"
        />
        <circle cx="26.5" cy="30" r="3.2" fill="#f8fafc" />
        <circle cx="37.5" cy="30" r="3.2" fill="#f8fafc" />
        <path d="M27.5 37.5C29 39.2 35 39.2 36.5 37.5" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <div>
        <div style={{ fontWeight: 900, fontSize: 15, letterSpacing: 0.6, lineHeight: 1.05, color: "#f8fafc" }}>
          GHOST ROULETTE
        </div>
        <div style={{ fontSize: 10, color: "#38bdf8", fontWeight: 700, letterSpacing: 0.8, marginTop: 2 }}>
          ANONIM • TASMA • SOVG'ALAR
        </div>
      </div>
    </div>
  );
}
