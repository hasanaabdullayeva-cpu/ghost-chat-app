import { AVATARS_CATALOG, FRAMES_CATALOG } from "../data/catalog";

const THEME_STYLES = {
  classic: {
    colors: ["#334155", "#475569", "#64748b"],
    glow: "none",
    badgeBg: "linear-gradient(135deg, #475569, #334155)",
    badgeColor: "#f8fafc"
  },
  gold: {
    colors: ["#fef08a", "#f59e0b", "#b45309"],
    glow: "0 0 16px rgba(245, 158, 11, 0.7)",
    badgeBg: "linear-gradient(135deg, #fef08a, #d97706)",
    badgeColor: "#111827"
  },
  cyber: {
    colors: ["#67e8f9", "#06b6d4", "#2563eb"],
    glow: "0 0 16px rgba(6, 182, 212, 0.75)",
    badgeBg: "linear-gradient(135deg, #67e8f9, #2563eb)",
    badgeColor: "#07131f"
  },
  fire: {
    colors: ["#fde047", "#f97316", "#dc2626"],
    glow: "0 0 18px rgba(249, 115, 22, 0.85)",
    badgeBg: "linear-gradient(135deg, #fde047, #dc2626)",
    badgeColor: "#180804"
  },
  ice: {
    colors: ["#e0f2fe", "#38bdf8", "#0284c7"],
    glow: "0 0 18px rgba(56, 189, 248, 0.85)",
    badgeBg: "linear-gradient(135deg, #f0f9ff, #0284c7)",
    badgeColor: "#061826"
  },
  crimson: {
    colors: ["#fda4af", "#e11d48", "#7e22ce"],
    glow: "0 0 20px rgba(225, 29, 72, 0.85)",
    badgeBg: "linear-gradient(135deg, #fda4af, #9333ea)",
    badgeColor: "#160612"
  }
};

export function AvatarWithFrame({
  avatarId = "av_ghost",
  frameId = "fr_s1_gold",
  customAvatar = "",
  size = 68
}) {
  const avatarObj = AVATARS_CATALOG.find((a) => a.id === avatarId) || AVATARS_CATALOG[0];
  const frameObj = FRAMES_CATALOG.find((f) => f.id === frameId) || FRAMES_CATALOG[0];
  const themeKey = frameObj.theme || "classic";
  const st = THEME_STYLES[themeKey] || THEME_STYLES.classic;

  const gradId = `frame_grad_${frameId}_${size}`;
  const pad = Math.round(size * 0.14);
  const innerSize = size - pad * 2;
  const hasImageFrame = Boolean(frameObj.image);

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        filter: st.glow !== "none" ? `drop-shadow(${st.glow})` : "none"
      }}
    >
      {/* Ichki avatar (rasm yoki ikonka) */}
      <div
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: Math.round(innerSize * 0.24),
          overflow: "hidden",
          background: "#0f172a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1
        }}
      >
        {customAvatar ? (
          <img
            src={customAvatar}
            alt="avatar"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <span style={{ fontSize: Math.round(innerSize * 0.56) }}>{avatarObj.icon}</span>
        )}
      </div>

      {/* Agar PNG ramka biriktirilgan bo'lsa rasmni ko'rsatamiz, aks holda SVG */}
      {hasImageFrame ? (
        <img
          src={frameObj.image}
          alt={frameObj.name}
          style={{
            position: "absolute",
            inset: "-6%",
            width: "112%",
            height: "112%",
            objectFit: "contain",
            pointerEvents: "none",
            zIndex: 2
          }}
        />
      ) : (
        <>
          <svg
            width={size}
            height={size}
            viewBox="0 0 100 100"
            style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2 }}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={st.colors[0]} />
                <stop offset="50%" stopColor={st.colors[1]} />
                <stop offset="100%" stopColor={st.colors[2]} />
              </linearGradient>
            </defs>

            <rect
              x="8"
              y="8"
              width="84"
              height="84"
              rx="22"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth={themeKey === "classic" ? "3" : "5.5"}
            />

            {themeKey === "fire" && (
              <>
                <path d="M24 10 L30 2 L36 10 L44 1 L50 10 L58 2 L64 10 L74 3 L72 12" fill={`url(#${gradId})`} />
                <path d="M6 48 L0 42 L8 36" fill={`url(#${gradId})`} />
                <path d="M94 48 L100 42 L92 36" fill={`url(#${gradId})`} />
              </>
            )}

            {themeKey === "ice" && (
              <>
                <polygon points="50,1 56,9 50,15 44,9" fill="#e0f2fe" />
                <polygon points="16,6 24,10 18,16 11,12" fill="#7dd3fc" />
                <polygon points="84,6 89,12 82,16 76,10" fill="#7dd3fc" />
                <polygon points="2,50 9,44 13,50 9,56" fill="#bae6fd" />
                <polygon points="98,50 91,44 87,50 91,56" fill="#bae6fd" />
              </>
            )}

            {(themeKey === "gold" || themeKey === "cyber" || themeKey === "crimson") && (
              <>
                <path d="M24 10 L36 3 L50 13 L64 3 L76 10 L67 17 L50 10 L33 17 Z" fill={`url(#${gradId})`} />
                <path d="M5 32 L11 26 L11 40 L5 34 Z" fill={`url(#${gradId})`} />
                <path d="M95 32 L89 26 L89 40 L95 34 Z" fill={`url(#${gradId})`} />
              </>
            )}
          </svg>

          {frameObj.tag && (
            <div
              style={{
                position: "absolute",
                bottom: -3,
                left: -3,
                background: st.badgeBg,
                color: st.badgeColor,
                fontWeight: 900,
                fontSize: Math.max(9, Math.round(size * 0.15)),
                padding: "2px 6px",
                borderRadius: 6,
                border: "1px solid rgba(255,255,255,0.6)",
                zIndex: 3,
                lineHeight: 1.1
              }}
            >
              {frameObj.tag}
            </div>
          )}
        </>
      )}
    </div>
  );
}
