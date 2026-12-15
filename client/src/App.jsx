import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { AVATARS, FRAMES, ICEBREAKERS, INTEREST_TAGS } from "./data/catalog";
import { AvatarWithFrame } from "./components/AvatarWithFrame";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3001";
const socket = io(SOCKET_URL);
const STORAGE_KEY = "ghost_roulette_state_v2";

const DEFAULT_PROFILE = {
  age: "17",
  interests: ["Futbol", "Skeyt"],
  avatarId: "av_default",
  frameId: "fr_none",
  customAvatar: "",
  ownedIds: ["av_default", "fr_none"],
  stars: 100,
  lastClaimDate: ""
};

function loadInitialProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function compressImageToDataUrl(file, maxSize = 200) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext("2d");

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;

        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const cardStyle = {
  background: "#131a2a",
  border: "1px solid #23304a",
  borderRadius: 14,
  padding: 14
};

export default function App() {
  const [screen, setScreen] = useState("home"); // 'home' | 'shop'
  const [chatStatus, setChatStatus] = useState("idle"); // 'idle' | 'searching' | 'chatting'
  const [connected, setConnected] = useState(socket.connected);

  const [profile, setProfile] = useState(loadInitialProfile);
  const [roomId, setRoomId] = useState(null);
  const [partner, setPartner] = useState(null);
  const [sharedInterests, setSharedInterests] = useState([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [notice, setNotice] = useState("");

  const roomIdRef = useRef(null);
  const chatEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // storage cheklansa e'tiborsiz qoldiramiz
    }
  }, [profile]);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    socket.on("waiting", () => {
      setRoomId(null);
      setPartner(null);
      setSharedInterests([]);
      setPartnerTyping(false);
      setChatStatus("searching");
      setNotice("Suhbatdosh qidirilmoqda...");
    });

    socket.on("partner_found", (data) => {
      setRoomId(data.roomId);
      setPartner(data.partnerProfile);
      setSharedInterests(Array.isArray(data.sharedInterests) ? data.sharedInterests : []);
      setPartnerTyping(false);
      setMessages([]);
      setChatStatus("chatting");
      setNotice("");
    });

    socket.on("receive_message", (msg) => {
      if (!msg?.roomId || msg.roomId !== roomIdRef.current) return;
      setPartnerTyping(false);
      setMessages((prev) => [
        ...prev,
        { id: msg.id, from: "partner", text: msg.text, reactions: [] }
      ]);
    });

    socket.on("partner_typing", ({ roomId: tRoom, isTyping }) => {
      if (tRoom !== roomIdRef.current) return;
      setPartnerTyping(Boolean(isTyping));
    });

    socket.on("receive_reaction", ({ roomId: rRoom, msgId, emoji }) => {
      if (rRoom !== roomIdRef.current) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, reactions: Array.from(new Set([...(m.reactions || []), emoji])) }
            : m
        )
      );
    });

    socket.on("partner_left", () => {
      setRoomId(null);
      setPartner(null);
      setSharedInterests([]);
      setPartnerTyping(false);
      setMessages([]);
      setChatStatus("idle");
      setNotice("Suhbatdosh suhbatdan chiqdi.");
    });

    socket.on("idle", () => {
      setRoomId(null);
      setPartner(null);
      setSharedInterests([]);
      setPartnerTyping(false);
      setChatStatus("idle");
      setNotice("");
    });

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("waiting");
      socket.off("partner_found");
      socket.off("receive_message");
      socket.off("partner_typing");
      socket.off("receive_reaction");
      socket.off("partner_left");
      socket.off("idle");
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, partnerTyping]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Faqat rasm fayl tanlang.");
      return;
    }

    try {
      const compressed = await compressImageToDataUrl(file, 200);
      setProfile((prev) => ({ ...prev, customAvatar: compressed }));
      setNotice("Rasm avatarga o'rnatildi!");
    } catch {
      setNotice("Rasmni o'qishda xato chiqdi.");
    } finally {
      e.target.value = "";
    }
  };

  const removeCustomAvatar = () => {
    setProfile((prev) => ({ ...prev, customAvatar: "" }));
    setNotice("O'z rasm o'chirildi, standart avatar qoldi.");
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const canClaimDaily = profile.lastClaimDate !== todayStr;

  const claimDailyBonus = () => {
    if (!canClaimDaily) return;
    setProfile((prev) => ({
      ...prev,
      stars: prev.stars + 15,
      lastClaimDate: todayStr
    }));
    setNotice("Kunlik bonus: +15 ⭐ hisobingizga qo'shildi!");
  };

  const toggleInterest = (tag) => {
    setProfile((prev) => {
      const exists = prev.interests.includes(tag);
      if (exists) {
        return { ...prev, interests: prev.interests.filter((t) => t !== tag) };
      }
      if (prev.interests.length >= 3) return prev;
      return { ...prev, interests: [...prev.interests, tag] };
    });
  };

  const getOutboundProfile = () => ({
    age: profile.age,
    interests: profile.interests,
    avatarId: profile.avatarId,
    frameId: profile.frameId,
    customAvatar: profile.customAvatar
  });

  const startSearch = () => {
    if (!socket.connected) {
      setNotice("Serverga ulanmagan! Server manzili yoki ulanishni tekshir.");
      return;
    }
    setNotice("");
    socket.emit("find_partner", getOutboundProfile());
  };

  const cancelSearch = () => {
    socket.emit("stop_search");
    setRoomId(null);
    setPartner(null);
    setChatStatus("idle");
    setNotice("");
  };

  const handleNext = () => {
    setRoomId(null);
    setPartner(null);
    setSharedInterests([]);
    setPartnerTyping(false);
    setMessages([]);
    socket.emit("find_partner", getOutboundProfile());
  };

  const handleLeave = () => {
    socket.emit("stop_search");
    setRoomId(null);
    setPartner(null);
    setSharedInterests([]);
    setPartnerTyping(false);
    setMessages([]);
    setChatStatus("idle");
  };

  const emitText = (raw) => {
    const clean = (raw || "").trim();
    if (!clean || chatStatus !== "chatting" || !roomId) return;

    const localId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    socket.emit("send_message", { roomId, text: clean });
    setMessages((prev) => [...prev, { id: localId, from: "me", text: clean, reactions: [] }]);
  };

  const sendMessage = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    emitText(inputText);
    setInputText("");
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setInputText(val);
    if (chatStatus === "chatting" && roomId) {
      socket.emit("typing", { roomId, isTyping: val.trim().length > 0 });
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit("typing", { roomId, isTyping: false });
      }, 1200);
    }
  };

  const sendReaction = (msgId, emoji) => {
    if (!roomId || !msgId) return;
    socket.emit("send_reaction", { roomId, msgId, emoji });
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, reactions: Array.from(new Set([...(m.reactions || []), emoji])) }
          : m
      )
    );
  };

  const buyOrEquip = (item, type) => {
    const owned = profile.ownedIds.includes(item.id);
    if (owned) {
      setProfile((prev) => ({
        ...prev,
        ...(type === "avatar" ? { avatarId: item.id, customAvatar: "" } : { frameId: item.id })
      }));
      setNotice(`${item.name} faollashtirildi.`);
      return;
    }

    if (profile.stars < item.priceStars) {
      setNotice("Stars yetarli emas!");
      return;
    }

    setProfile((prev) => ({
      ...prev,
      stars: prev.stars - item.priceStars,
      ownedIds: [...prev.ownedIds, item.id],
      ...(type === "avatar" ? { avatarId: item.id, customAvatar: "" } : { frameId: item.id })
    }));
    setNotice(`${item.name} ochildi va faollashtirildi!`);
  };

  // --- 2-EKRAN: CHAT ---
  if (chatStatus === "chatting" && partner) {
    return (
      <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 16, fontFamily: "sans-serif" }}>
        <div style={{ maxWidth: 460, margin: "0 auto" }}>
          <div style={{ ...cardStyle, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <AvatarWithFrame
                avatarId={partner.avatarId}
                frameId={partner.frameId}
                customAvatar={partner.customAvatar}
                size={56}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Anonim • {partner.age}</div>
                <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
                  {partner.interests?.length ? partner.interests.join(" • ") : "Qiziqish yo'q"}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: 6 }}>
              <button
                onClick={handleNext}
                style={{ background: "#1e293b", color: "#f8fafc", border: "1px solid #334155", padding: "8px 10px", borderRadius: 8, cursor: "pointer" }}
              >
                Next
              </button>
              <button
                onClick={handleLeave}
                style={{ background: "#2a1215", color: "#fca5a5", border: "1px solid #7f1d1d", padding: "8px 10px", borderRadius: 8, cursor: "pointer" }}
              >
                Chiqish
              </button>
            </div>
          </div>

          {sharedInterests.length > 0 && (
            <div
              style={{
                marginTop: 8,
                padding: "7px 12px",
                borderRadius: 10,
                background: "#0f293a",
                border: "1px solid #164e63",
                fontSize: 12,
                color: "#67e8f9"
              }}
            >
              ✨ Umumiy qiziqish: <strong>{sharedInterests.join(", ")}</strong>
            </div>
          )}

          <div
            style={{
              ...cardStyle,
              height: 330,
              overflowY: "auto",
              marginTop: 10,
              display: "flex",
              flexDirection: "column",
              gap: 10
            }}
          >
            {messages.length === 0 && (
              <div style={{ textAlign: "center", color: "#64748b", marginTop: 35, fontSize: 13 }}>
                <div style={{ marginBottom: 12 }}>Suhbat boshlandi! Tayyor savol bilan gap boshla:</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {ICEBREAKERS.slice(0, 3).map((q, idx) => (
                    <button
                      key={idx}
                      onClick={() => emitText(q)}
                      style={{
                        background: "#0e1422",
                        color: "#cbd5e1",
                        border: "1px solid #23304a",
                        borderRadius: 9,
                        padding: "8px 10px",
                        fontSize: 12,
                        cursor: "pointer"
                      }}
                    >
                      💬 {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.from === "me" ? "flex-end" : "flex-start",
                  maxWidth: "82%"
                }}
              >
                <div
                  style={{
                    background: m.from === "me" ? "#2563eb" : "#1e293b",
                    color: "#fff",
                    padding: "9px 13px",
                    borderRadius: 12,
                    fontSize: 14
                  }}
                >
                  {m.text}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
                  {m.from === "partner" &&
                    ["🔥", "😂", "👏", "👻"].map((em) => (
                      <button
                        key={em}
                        onClick={() => sendReaction(m.id, em)}
                        style={{
                          background: "transparent",
                          border: "1px solid #1e293b",
                          borderRadius: 6,
                          padding: "1px 5px",
                          fontSize: 11,
                          cursor: "pointer"
                        }}
                      >
                        {em}
                      </button>
                    ))}
                  {(m.reactions || []).length > 0 && (
                    <span style={{ fontSize: 12, marginLeft: 2 }}>{m.reactions.join(" ")}</span>
                  )}
                </div>
              </div>
            ))}

            {partnerTyping && (
              <div style={{ fontSize: 12, color: "#94a3b8", fontStyle: "italic" }}>
                Suhbatdosh yozmoqda...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendMessage} style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <input
              value={inputText}
              onChange={handleInputChange}
              placeholder="Xabar yozing..."
              style={{
                flex: 1,
                padding: "11px 13px",
                borderRadius: 10,
                border: "1px solid #23304a",
                background: "#131a2a",
                color: "#fff",
                outline: "none"
              }}
            />
            <button
              type="submit"
              style={{
                padding: "11px 16px",
                borderRadius: 10,
                border: "none",
                background: "#2563eb",
                color: "#fff",
                fontWeight: 700,
                cursor: "pointer"
              }}
            >
              Yuborish
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- 3-EKRAN: DO'KON ---
  if (screen === "shop") {
    return (
      <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 16, fontFamily: "sans-serif" }}>
        <div style={{ maxWidth: 460, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button
              onClick={() => setScreen("home")}
              style={{ background: "#131a2a", color: "#f1f5f9", border: "1px solid #23304a", padding: "8px 12px", borderRadius: 10, cursor: "pointer" }}
            >
              ← Ortga
            </button>
            <div style={{ ...cardStyle, padding: "7px 12px", fontWeight: 700 }}>⭐ {profile.stars} Stars</div>
          </div>

          <div style={{ ...cardStyle, textAlign: "center", marginTop: 14 }}>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <AvatarWithFrame
                avatarId={profile.avatarId}
                frameId={profile.frameId}
                customAvatar={profile.customAvatar}
                size={86}
              />
            </div>
            <div style={{ marginTop: 10, fontSize: 13, color: "#94a3b8" }}>Joriy ko'rinish (Preview)</div>
          </div>

          {notice && <div style={{ marginTop: 10, color: "#4ade80", fontSize: 13 }}>{notice}</div>}

          <h3 style={{ marginTop: 16, marginBottom: 10, fontSize: 15 }}>PUBG Uslubidagi Ramkalar</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {FRAMES.map((fr) => {
              const owned = profile.ownedIds.includes(fr.id);
              const active = profile.frameId === fr.id;
              return (
                <div key={fr.id} style={cardStyle}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {fr.tag ? `[${fr.tag}] ` : ""}{fr.name}
                  </div>
                  <div style={{ fontSize: 12, color: "#94a3b8", margin: "5px 0 10px" }}>
                    {fr.priceStars === 0 ? "Bepul" : `⭐ ${fr.priceStars} Stars`}
                  </div>
                  <button
                    onClick={() => buyOrEquip(fr, "frame")}
                    style={{
                      width: "100%",
                      padding: "8px 6px",
                      borderRadius: 8,
                      border: "1px solid #334155",
                      background: active ? "#2563eb" : "#1e293b",
                      color: "#fff",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    {active ? "Faol" : owned ? "Kiyish" : "Ochish"}
                  </button>
                </div>
              );
            })}
          </div>

          <h3 style={{ marginTop: 18, marginBottom: 10, fontSize: 15 }}>Eksklyuziv Avatarlar</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {AVATARS.map((av) => {
              const owned = profile.ownedIds.includes(av.id);
              const active = !profile.customAvatar && profile.avatarId === av.id;
              return (
                <div key={av.id} style={cardStyle}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{av.icon} {av.name}</div>
                  <div style={{ fontSize: 12, color: "#94a3b8", margin: "5px 0 10px" }}>
                    {av.priceStars === 0 ? "Bepul" : `⭐ ${av.priceStars} Stars`}
                  </div>
                  <button
                    onClick={() => buyOrEquip(av, "avatar")}
                    style={{
                      width: "100%",
                      padding: "8px 6px",
                      borderRadius: 8,
                      border: "1px solid #334155",
                      background: active ? "#2563eb" : "#1e293b",
                      color: "#fff",
                      fontWeight: 600,
                      cursor: "pointer"
                    }}
                  >
                    {active ? "Faol" : owned ? "Kiyish" : "Ochish"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- 1-EKRAN: ASOSIY ---
  return (
    <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 16, fontFamily: "sans-serif" }}>
      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        <div style={{ ...cardStyle, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <AvatarWithFrame
              avatarId={profile.avatarId}
              frameId={profile.frameId}
              customAvatar={profile.customAvatar}
              size={64}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: 17 }}>GHOST ROULETTE</div>
              <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
                ⭐ {profile.stars} Stars • {connected ? "Online" : "Server offline"}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={claimDailyBonus}
              disabled={!canClaimDaily}
              style={{
                background: canClaimDaily ? "#14532d" : "#1e293b",
                color: canClaimDaily ? "#86efac" : "#64748b",
                border: canClaimDaily ? "1px solid #166534" : "1px solid #334155",
                padding: "8px 10px",
                borderRadius: 10,
                fontSize: 12,
                fontWeight: 700,
                cursor: canClaimDaily ? "pointer" : "default"
              }}
            >
              {canClaimDaily ? "+15 ⭐" : "Olindi"}
            </button>

            <button
              onClick={() => setScreen("shop")}
              style={{
                background: "#1e293b",
                color: "#f8fafc",
                border: "1px solid #334155",
                padding: "8px 11px",
                borderRadius: 10,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              Do'kon
            </button>
          </div>
        </div>

        <div style={{ ...cardStyle, marginTop: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#cbd5e1" }}>Avatar rasmi</div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              style={{ display: "none" }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              style={{
                background: "#1e293b",
                color: "#f8fafc",
                border: "1px solid #334155",
                padding: "7px 11px",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              Rasm yuklash
            </button>
            {profile.customAvatar && (
              <button
                onClick={removeCustomAvatar}
                style={{
                  background: "#2a1215",
                  color: "#fca5a5",
                  border: "1px solid #7f1d1d",
                  padding: "7px 10px",
                  borderRadius: 8,
                  fontSize: 12,
                  cursor: "pointer"
                }}
              >
                O'chirish
              </button>
            )}
          </div>
        </div>

        <div style={{ ...cardStyle, marginTop: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#cbd5e1" }}>Yoshingiz</div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            {["Sirli", "15-17", "18-21", "22+"].map((ageOpt) => {
              const selected = profile.age === ageOpt;
              return (
                <button
                  key={ageOpt}
                  onClick={() => setProfile((prev) => ({ ...prev, age: ageOpt }))}
                  style={{
                    padding: "7px 13px",
                    borderRadius: 9,
                    border: selected ? "1px solid #3b82f6" : "1px solid #23304a",
                    background: selected ? "#1d4ed8" : "#0e1422",
                    color: "#fff",
                    fontWeight: selected ? 700 : 400,
                    cursor: "pointer"
                  }}
                >
                  {ageOpt}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ ...cardStyle, marginTop: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#cbd5e1" }}>Qiziqishlar (maks. 3 ta)</div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            {INTEREST_TAGS.map((tag) => {
              const selected = profile.interests.includes(tag);
              return (
                <button
                  key={tag}
                  onClick={() => toggleInterest(tag)}
                  style={{
                    padding: "7px 12px",
                    borderRadius: 9,
                    border: selected ? "1px solid #3b82f6" : "1px solid #23304a",
                    background: selected ? "#1d4ed8" : "#0e1422",
                    color: "#fff",
                    fontWeight: selected ? 700 : 400,
                    cursor: "pointer"
                  }}
                >
                  {selected ? "✓ " : ""}{tag}
                </button>
              );
            })}
          </div>
        </div>

        {notice && <div style={{ marginTop: 12, fontSize: 13, color: "#93c5fd" }}>{notice}</div>}

        <div style={{ marginTop: 16 }}>
          {chatStatus === "searching" ? (
            <button
              onClick={cancelSearch}
              style={{
                width: "100%",
                padding: 15,
                fontSize: 15,
                fontWeight: 700,
                borderRadius: 12,
                border: "1px solid #b45309",
                background: "#451a03",
                color: "#fde68a",
                cursor: "pointer"
              }}
            >
              Qidirilmoqda... (Bekor qilish)
            </button>
          ) : (
            <button
              onClick={startSearch}
              style={{
                width: "100%",
                padding: 15,
                fontSize: 16,
                fontWeight: 800,
                borderRadius: 12,
                border: "none",
                background: "linear-gradient(90deg, #2563eb, #06b6d4)",
                color: "#fff",
                cursor: "pointer"
              }}
            >
              Suhbatdosh topish
            </button>
          )}
        </div>
      </div>
    </div>
  );
}