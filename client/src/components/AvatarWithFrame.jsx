import { AVATARS } from "../data/catalog";

export function AvatarWithFrame({ avatarId = "av_default", frameId = "fr_none", customAvatar = "", size = 64 }) {
  const avatarObj = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];

  const frameStyles = {
    fr_none: {
      border: "2px solid #2a3954",
      boxShadow: "none",
      badge: null
    },
    fr_s1_gold: {
      border: "3px solid #f59e0b",
      boxShadow: "0 0 14px rgba(245, 158, 11, 0.65), inset 0 0 8px rgba(251, 191, 36, 0.45)",
      badge: "S1",
      badgeBg: "linear-gradient(135deg, #fbbf24, #b45309)"
    },
    fr_neon_cyan: {
      border: "3px solid #06b6d4",
      boxShadow: "0 0 14px rgba(6, 182, 212, 0.7)",
      badge: "PRO",
      badgeBg: "linear-gradient(135deg, #22d3ee, #0284c7)"
    },
    fr_crimson: {
      border: "3px solid #ef4444",
      boxShadow: "0 0 15px rgba(239, 68, 68, 0.75)",
      badge: "VIP",
      badgeBg: "linear-gradient(135deg, #f87171, #991b1b)"
    }
  };

  const currentFrame = frameStyles[frameId] || frameStyles.fr_none;

  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      {frameId === "fr_s1_gold" && (
        <div
          style={{
            position: "absolute",
            top: -6,
            left: "50%",
            transform: "translateX(-50%)",
            fontSize: Math.max(10, Math.round(size * 0.2)),
            filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.8))",
            zIndex: 2
          }}
        >
          👑
        </div>
      )}

      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 16,
          overflow: "hidden",
          background: "#0f172a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: currentFrame.border,
          boxShadow: currentFrame.boxShadow
        }}
      >
        {customAvatar ? (
          <img
            src={customAvatar}
            alt="avatar"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <span style={{ fontSize: Math.round(size * 0.48) }}>{avatarObj.icon}</span>
        )}
      </div>

      {currentFrame.badge && (
        <div
          style={{
            position: "absolute",
            bottom: -4,
            left: -4,
            background: currentFrame.badgeBg,
            color: "#fff",
            fontWeight: 900,
            fontSize: Math.max(9, Math.round(size * 0.17)),
            padding: "2px 6px",
            borderRadius: 6,
            border: "1px solid #fef08a",
            boxShadow: "0 2px 6px rgba(0,0,0,0.7)",
            zIndex: 3
          }}
        >
          {currentFrame.badge}
        </div>
      )}
    </div>
  );
}