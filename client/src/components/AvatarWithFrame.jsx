import { AVATARS, FRAMES } from "../data/catalog";

const CUT_CLIP =
  "polygon(12% 0%, 88% 0%, 100% 12%, 100% 88%, 88% 100%, 12% 100%, 0% 88%, 0% 12%)";

export function AvatarWithFrame({
  avatarId = "av_default",
  frameId = "fr_none",
  customAvatar = "",
  size = 68
}) {
  const avatar = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];
  const frame = FRAMES.find((f) => f.id === frameId) || FRAMES[0];
  const hasFrame = frame.id !== "fr_none";

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        flexShrink: 0,
        filter: hasFrame ? `drop-shadow(${frame.glow})` : "none"
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          background: frame.accent,
          clipPath: CUT_CLIP,
          padding: hasFrame ? 3 : 1.5,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxSizing: "border-box"
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            background: avatar.bg,
            clipPath: CUT_CLIP,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: Math.round(size * 0.44),
            userSelect: "none",
            overflow: "hidden"
          }}
        >
          {customAvatar ? (
            <img
              src={customAvatar}
              alt="Avatar"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block"
              }}
            />
          ) : (
            avatar.icon
          )}
        </div>
      </div>

      {frame.tag && (
        <span
          style={{
            position: "absolute",
            top: -7,
            right: -6,
            background: frame.accent,
            color: "#090d16",
            fontWeight: 800,
            fontSize: Math.max(9, Math.round(size * 0.14)),
            padding: "1px 5px",
            borderRadius: 4,
            letterSpacing: 0.5,
            pointerEvents: "none"
          }}
        >
          {frame.tag}
        </span>
      )}
    </div>
  );
}