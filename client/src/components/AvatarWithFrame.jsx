import { AVATARS_CATALOG, FRAMES_CATALOG } from "../data/catalog";

export function AvatarWithFrame({
  avatarId = "av_ghost",
  frameId = "fr_s1_gold",
  customAvatar = "",
  size = 68
}) {
  const avatarObj = AVATARS_CATALOG.find((a) => a.id === avatarId) || AVATARS_CATALOG[0];
  const frameObj = FRAMES_CATALOG.find((f) => f.id === frameId) || FRAMES_CATALOG[0];

  const glowMap = {
    fr_none: "none",
    fr_s1_gold: "0 0 16px rgba(245, 158, 11, 0.65)",
    fr_cyber_pulse: "0 0 16px rgba(6, 182, 212, 0.75)",
    fr_phantom_violet: "0 0 16px rgba(168, 85, 247, 0.75)",
    fr_crimson_overlord: "0 0 18px rgba(239, 68, 68, 0.8)"
  };

  const strokeGradientMap = {
    fr_none: ["#334155", "#475569"],
    fr_s1_gold: ["#fef08a", "#f59e0b", "#b45309"],
    fr_cyber_pulse: ["#67e8f9", "#06b6d4", "#2563eb"],
    fr_phantom_violet: ["#e9d5ff", "#a855f7", "#4c1d95"],
    fr_crimson_overlord: ["#fca5a5", "#ef4444", "#7f1d1d"]
  };

  const colors = strokeGradientMap[frameId] || strokeGradientMap.fr_none;
  const gradId = `frame_grad_${frameId}_${size}`;
  const pad = Math.round(size * 0.12);
  const innerSize = size - pad * 2;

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
        filter: glowMap[frameId] ? `drop-shadow(${glowMap[frameId]})` : "none"
      }}
    >
      {/* Zamonaviy SVG bezak ramka */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2 }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={colors[0]} />
            <stop offset="50%" stopColor={colors[1]} />
            <stop offset="100%" stopColor={colors[2] || colors[1]} />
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
          strokeWidth={frameId === "fr_none" ? "3" : "5.5"}
        />

        {frameId !== "fr_none" && (
          <>
            {/* Yuqori o'tkir qanot/cho'qqi naqshi */}
            <path
              d="M22 10 L36 3 L50 13 L64 3 L78 10 L68 17 L50 10 L32 17 Z"
              fill={`url(#${gradId})`}
            />
            {/* Yon burchak aksentlari */}
            <path d="M5 32 L11 26 L11 40 L5 34 Z" fill={`url(#${gradId})`} />
            <path d="M95 32 L89 26 L89 40 L95 34 Z" fill={`url(#${gradId})`} />
          </>
        )}
      </svg>

      {/* Avatar rasm yoki stiker */}
      <div
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: Math.round(innerSize * 0.26),
          overflow: "hidden",
          background: "#0f172a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1
        }}
      >
        {customAvatar ? (
          <img src={customAvatar} alt="avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <span style={{ fontSize: Math.round(innerSize * 0.56) }}>{avatarObj.icon}</span>
        )}
      </div>

      {/* Pastki chap burchakda S1 / PRO / VIP belgisi */}
      {frameObj.tag && (
        <div
          style={{
            position: "absolute",
            bottom: -3,
            left: -3,
            background: `linear-gradient(135deg, ${colors[0]}, ${colors[2] || colors[1]})`,
            color: "#090d16",
            fontWeight: 900,
            fontSize: Math.max(9, Math.round(size * 0.16)),
            padding: "2px 6px",
            borderRadius: 6,
            border: "1px solid rgba(255,255,255,0.65)",
            zIndex: 3,
            lineHeight: 1.1
          }}
        >
          {frameObj.tag}
        </div>
      )}
    </div>
  );
}
