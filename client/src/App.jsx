import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { AVATARS, FRAMES, ICEBREAKERS, INTEREST_TAGS } from "./data/catalog";
import { AvatarWithFrame } from "./components/AvatarWithFrame";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3001";
const socket = io(SOCKET_URL);
const STORAGE_KEY = "ghost_roulette_state_v3";
const FRIENDS_KEY = "ghost_roulette_friends_v1";
const BLOCKED_KEY = "ghost_roulette_blocked_v1";
const LANG_KEY = "ghost_roulette_lang_v1";

const DEFAULT_PROFILE = {
  age: 18,
  nearAgeOnly: true,
  gender: "male", // 'male' | 'female'
  bio: "",
  interests: ["⚽ Futbol", "🏀 Basketbol", "🛹 Skeyt"],
  avatarId: "av_default",
  frameId: "fr_s1_gold",
  customAvatar: "",
  ownedIds: ["av_default", "fr_none", "fr_s1_gold"],
  stars: 100,
  lastClaimDate: ""
};

function compressImageToDataUrl(file, maxSize = 480) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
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
  const [lang, setLang] = useState(() => localStorage.getItem(LANG_KEY) || "uz");
  const [screen, setScreen] = useState("home"); // 'home' | 'feed' | 'friends' | 'shop'
  const [chatStatus, setChatStatus] = useState("idle"); // 'idle' | 'searching' | 'chatting'
  const [connected, setConnected] = useState(socket.connected);

  const [profile, setProfile] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  const [friends, setFriends] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(FRIENDS_KEY) || "[]");
    } catch {
      return [];
    }
  });

  const [blockedIds, setBlockedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BLOCKED_KEY) || "[]");
    } catch {
      return [];
    }
  });

  // Feed (Hammaga ko'rinadigan rasm va postlar)
  const [feedPosts, setFeedPosts] = useState([]);
  const [newPostText, setNewPostText] = useState("");
  const [newPostImage, setNewPostImage] = useState("");
  const [selectedUserModal, setSelectedUserModal] = useState(null);

  // Custom interest input
  const [customTagInput, setCustomTagInput] = useState("");

  // Chat states
  const [roomId, setRoomId] = useState(null);
  const [partner, setPartner] = useState(null);
  const [sharedInterests, setSharedInterests] = useState([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [notice, setNotice] = useState("");
  const [friendStatus, setFriendStatus] = useState("idle");
  const [incomingFriendReq, setIncomingFriendReq] = useState(null);

  const roomIdRef = useRef(null);
  const partnerRef = useRef(null);
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const postFileRef = useRef(null);

  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  useEffect(() => {
    partnerRef.current = partner;
  }, [partner]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    if (socket.connected) {
      socket.emit("profile:update", profile);
    }
  }, [profile]);

  useEffect(() => {
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
  }, [friends]);

  useEffect(() => {
    localStorage.setItem(BLOCKED_KEY, JSON.stringify(blockedIds));
  }, [blockedIds]);

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("profile:update", profile);
    });
    socket.on("disconnect", () => setConnected(false));

    socket.on("feed:init", (posts) => {
      if (Array.isArray(posts)) setFeedPosts(posts);
    });

    socket.on("feed:new", (post) => {
      setFeedPosts((prev) => [post, ...prev.filter((p) => p.id !== post.id)]);
    });

    socket.on("feed:updated", ({ postId, likes }) => {
      setFeedPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, likes } : p)));
    });

    socket.on("feed:removed", ({ postId }) => {
      setFeedPosts((prev) => prev.filter((p) => p.id !== postId));
    });

    socket.on("dm:unavailable", () => {
      setNotice("Bu foydalanuvchi hozir offline, lekin postiga like bosishingiz mumkin.");
    });

    socket.on("waiting", () => {
      setChatStatus("searching");
      setNotice("Yoshingiz va qiziqishlaringizga mos suhbatdosh qidirilmoqda...");
    });

    socket.on("partner_found", (data) => {
      setRoomId(data.roomId);
      setPartner(data.partnerProfile);
      setSharedInterests(data.sharedInterests || []);
      setMessages([]);
      setFriendStatus("idle");
      setIncomingFriendReq(null);
      setSelectedUserModal(null);
      setChatStatus("chatting");
      setNotice("");
    });

    socket.on("receive_message", (msg) => {
      if (msg?.roomId !== roomIdRef.current) return;
      setPartnerTyping(false);
      setMessages((prev) => [...prev, { id: msg.id, from: "partner", text: msg.text, reactions: [] }]);
    });

    socket.on("partner_typing", ({ roomId: r, isTyping }) => {
      if (r === roomIdRef.current) setPartnerTyping(Boolean(isTyping));
    });

    socket.on("receive_reaction", ({ roomId: r, msgId, emoji }) => {
      if (r !== roomIdRef.current) return;
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, reactions: Array.from(new Set([...(m.reactions || []), emoji])) } : m))
      );
    });

    socket.on("friend:incoming", (payload) => {
      setIncomingFriendReq(payload);
    });

    socket.on("friend:result", ({ accepted }) => {
      setIncomingFriendReq(null);
      if (accepted) {
        setFriendStatus("accepted");
        const p = partnerRef.current;
        if (p) {
          setFriends((prev) => [{ ...p, addedAt: Date.now() }, ...prev.filter((x) => x.id !== p.id)]);
        }
        setNotice("🤝 Siz do'stlashdingiz! Do'stlar ro'yxatiga saqlandi.");
      } else {
        setFriendStatus("declined");
        setNotice("Do'stlik taklifi rad etildi.");
      }
    });

    socket.on("partner_left", () => {
      setRoomId(null);
      setPartner(null);
      setChatStatus("idle");
      setNotice("Suhbatdosh suhbatdan chiqdi.");
    });

    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.off("feed:init");
      socket.off("feed:new");
      socket.off("feed:updated");
      socket.off("feed:removed");
      socket.off("dm:unavailable");
      socket.off("waiting");
      socket.off("partner_found");
      socket.off("receive_message");
      socket.off("partner_typing");
      socket.off("receive_reaction");
      socket.off("friend:incoming");
      socket.off("friend:result");
      socket.off("partner_left");
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, partnerTyping]);

  const toggleInterest = (label) => {
    setProfile((prev) => {
      const exists = prev.interests.includes(label);
      if (exists) return { ...prev, interests: prev.interests.filter((x) => x !== label) };
      if (prev.interests.length >= 5) {
        setNotice("Maksimum 5 ta qiziqish tanlash mumkin.");
        return prev;
      }
      return { ...prev, interests: [...prev.interests, label] };
    });
  };

  const addCustomInterest = (e) => {
    e.preventDefault();
    const clean = customTagInput.trim();
    if (!clean) return;
    const formatted = `✨ ${clean.slice(0, 18)}`;
    toggleInterest(formatted);
    setCustomTagInput("");
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file, 220);
    setProfile((prev) => ({ ...prev, customAvatar: compressed }));
    setNotice("Avatar rasmi yangilandi!");
  };

  const handlePostImageSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file, 520);
    setNewPostImage(compressed);
  };

  const publishFeedPost = (e) => {
    e.preventDefault();
    if (!newPostText.trim() && !newPostImage) {
      setNotice("Rasm tanlang yoki biror matn yozing.");
      return;
    }
    socket.emit("feed:create", {
      text: newPostText,
      image: newPostImage,
      profile
    });
    setNewPostText("");
    setNewPostImage("");
    setNotice("Postingiz hammaga ko'rinadigan tasmaga joylandi!");
  };

  const startDirectMessageFromPost = (post) => {
    if (!post?.authorSocketId || post.authorSocketId === socket.id) {
      setNotice("Bu o'zingizning postingiz!");
      return;
    }
    socket.emit("feed:dm_start", {
      targetSocketId: post.authorSocketId,
      senderProfile: profile
    });
  };

  const blockUser = (targetId) => {
    if (!targetId) return;
    setBlockedIds((prev) => Array.from(new Set([...prev, targetId])));
    setSelectedUserModal(null);
    if (chatStatus === "chatting") {
      socket.emit("stop_search");
      setChatStatus("idle");
      setPartner(null);
    }
    setNotice("Foydalanuvchi bloklandi va yashirildi.");
  };

  const startSearch = () => {
    if (!socket.connected) {
      setNotice("Serverga ulanmagan!");
      return;
    }
    socket.emit("find_partner", profile);
  };

  // --- CHAT EKRANI ---
  if (chatStatus === "chatting" && partner) {
    return (
      <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 14, fontFamily: "sans-serif" }}>
        <div style={{ maxWidth: 460, margin: "0 auto" }}>
          <div style={{ ...cardStyle, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <AvatarWithFrame avatarId={partner.avatarId} frameId={partner.frameId} customAvatar={partner.customAvatar} size={54} />
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>
                  Anonim • {partner.age} yosh • {partner.gender === "female" ? "♀ Qiz" : "♂ Yigit"}
                </div>
                {partner.bio && <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 2 }}>{partner.bio}</div>}
                <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>
                  {partner.interests?.join(" • ")}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <button
                onClick={() => {
                  setFriendStatus("pending");
                  socket.emit("friend:request", { roomId });
                }}
                disabled={friendStatus === "pending" || friendStatus === "accepted"}
                style={{ background: "#1d4ed8", color: "#fff", border: "none", padding: "6px 9px", borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: "pointer" }}
              >
                {friendStatus === "accepted" ? "✓ Do'st" : friendStatus === "pending" ? "Kutilmoqda..." : "🤝 Do'stlashish"}
              </button>
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  onClick={() => socket.emit("find_partner", profile)}
                  style={{ flex: 1, background: "#1e293b", color: "#fff", border: "1px solid #334155", padding: "6px", borderRadius: 8, fontSize: 11, cursor: "pointer" }}
                >
                  Next
                </button>
                <button
                  onClick={() => {
                    socket.emit("stop_search");
                    setChatStatus("idle");
                  }}
                  style={{ flex: 1, background: "#450a0a", color: "#fca5a5", border: "1px solid #7f1d1d", padding: "6px", borderRadius: 8, fontSize: 11, cursor: "pointer" }}
                >
                  Chiqish
                </button>
              </div>
            </div>
          </div>

          {incomingFriendReq && (
            <div style={{ ...cardStyle, marginTop: 8, border: "1px solid #38bdf8", background: "#172036" }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>🤝 Suhbatdoshingiz siz bilan do'stlashmoqchi. Rozimisiz?</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => {
                    socket.emit("friend:respond", { roomId, accepted: true });
                    setIncomingFriendReq(null);
                  }}
                  style={{ flex: 1, background: "#16a34a", color: "#fff", border: "none", padding: 8, borderRadius: 8, fontWeight: 700 }}
                >
                  Ha, roziman
                </button>
                <button
                  onClick={() => {
                    socket.emit("friend:respond", { roomId, accepted: false });
                    setIncomingFriendReq(null);
                  }}
                  style={{ flex: 1, background: "#334155", color: "#fff", border: "none", padding: 8, borderRadius: 8 }}
                >
                  Yo'q
                </button>
              </div>
            </div>
          )}

          {sharedInterests.length > 0 && (
            <div style={{ marginTop: 8, padding: "7px 12px", borderRadius: 10, background: "#0f293a", border: "1px solid #164e63", fontSize: 12, color: "#67e8f9" }}>
              ✨ Umumiy qiziqish: <strong>{sharedInterests.join(", ")}</strong>
            </div>
          )}

          <div style={{ ...cardStyle, height: 320, overflowY: "auto", marginTop: 10, display: "flex", flexDirection: "column", gap: 10 }}>
            {messages.length === 0 && (
              <div style={{ textAlign: "center", color: "#64748b", marginTop: 25, fontSize: 13 }}>
                <div style={{ marginBottom: 10 }}>Suhbat boshlandi! Tayyor savol bilan boshlang:</div>
                {ICEBREAKERS.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      socket.emit("send_message", { roomId, text: q });
                      setMessages((p) => [...p, { id: `m_${Date.now()}_${i}`, from: "me", text: q, reactions: [] }]);
                    }}
                    style={{ display: "block", width: "100%", marginBottom: 6, background: "#0e1422", color: "#cbd5e1", border: "1px solid #23304a", borderRadius: 8, padding: 8, fontSize: 12, cursor: "pointer" }}
                  >
                    💬 {q}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} style={{ alignSelf: m.from === "me" ? "flex-end" : "flex-start", maxWidth: "82%" }}>
                <div style={{ background: m.from === "me" ? "#2563eb" : "#1e293b", color: "#fff", padding: "9px 13px", borderRadius: 12, fontSize: 14 }}>
                  {m.text}
                </div>
                {m.from === "partner" && (
                  <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                    {["🔥", "😂", "👏", "❤️"].map((em) => (
                      <button
                        key={em}
                        onClick={() => {
                          socket.emit("send_reaction", { roomId, msgId: m.id, emoji: em });
                          setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, reactions: Array.from(new Set([...(x.reactions || []), em])) } : x)));
                        }}
                        style={{ background: "transparent", border: "1px solid #1e293b", borderRadius: 6, padding: "1px 5px", fontSize: 11, cursor: "pointer" }}
                      >
                        {em}
                      </button>
                    ))}
                    {m.reactions?.length > 0 && <span style={{ fontSize: 12 }}>{m.reactions.join(" ")}</span>}
                  </div>
                )}
              </div>
            ))}
            {partnerTyping && <div style={{ fontSize: 12, color: "#94a3b8", fontStyle: "italic" }}>Suhbatdosh yozmoqda...</div>}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!inputText.trim()) return;
              socket.emit("send_message", { roomId, text: inputText.trim() });
              setMessages((prev) => [...prev, { id: `m_${Date.now()}`, from: "me", text: inputText.trim(), reactions: [] }]);
              setInputText("");
            }}
            style={{ display: "flex", gap: 8, marginTop: 10 }}
          >
            <input
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                socket.emit("typing", { roomId, isTyping: e.target.value.length > 0 });
              }}
              placeholder="Xabar yozing..."
              style={{ flex: 1, padding: "11px 13px", borderRadius: 10, border: "1px solid #23304a", background: "#131a2a", color: "#fff" }}
            />
            <button type="submit" style={{ padding: "11px 16px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", fontWeight: 700 }}>
              Yuborish
            </button>
          </form>

          <div style={{ marginTop: 10, textAlign: "right" }}>
            <button
              onClick={() => blockUser(partner.id)}
              style={{ background: "transparent", border: "none", color: "#f87171", fontSize: 12, cursor: "pointer" }}
            >
              🚫 Foydalanuvchini bloklash
            </button>
          </div>
        </div>
      </div>
    );
  }

  const visibleFeed = feedPosts.filter((p) => !blockedIds.includes(p.authorSocketId));

  // --- ASOSIY EKRAN (PROFIL + SPORT STIKERLARI + UMUMIY TASMA) ---
  return (
    <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 14, fontFamily: "sans-serif", paddingBottom: 80 }}>
      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        {/* HEADER */}
        <div style={{ ...cardStyle, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontWeight: 900, fontSize: 16, letterSpacing: 0.5 }}>👻 GHOST ROULETTE</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ display: "flex", gap: 3 }}>
              {["uz", "en", "ru"].map((c) => (
                <button
                  key={c}
                  onClick={() => setLang(c)}
                  style={{
                    padding: "4px 7px",
                    borderRadius: 6,
                    border: lang === c ? "1px solid #38bdf8" : "1px solid #23304a",
                    background: lang === c ? "#0284c7" : "#0e1422",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 700,
                    textTransform: "uppercase"
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 11, color: connected ? "#4ade80" : "#f87171", fontWeight: 700 }}>
              ● {connected ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
        </div>

        {/* NAVIGATION TABS */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginTop: 10 }}>
          {[
            { id: "home", label: "👤 Profil & Chat" },
            { id: "feed", label: `📸 Tasma (${visibleFeed.length})` },
            { id: "friends", label: `🤝 Do'stlar (${friends.length})` }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setScreen(tab.id)}
              style={{
                padding: "10px 6px",
                borderRadius: 10,
                border: screen === tab.id ? "1px solid #3b82f6" : "1px solid #23304a",
                background: screen === tab.id ? "#1d4ed8" : "#131a2a",
                color: "#fff",
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer"
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {notice && (
          <div style={{ marginTop: 10, padding: "9px 12px", borderRadius: 10, background: "#172554", border: "1px solid #1d4ed8", color: "#93c5fd", fontSize: 12 }}>
            {notice}
          </div>
        )}

        {/* TAB 1: PROFIL, BIO, JINS, YOSH VA SPORT STIKERLARI */}
        {screen === "home" && (
          <>
            <div style={{ ...cardStyle, marginTop: 12 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div style={{ position: "relative" }}>
                  <AvatarWithFrame avatarId={profile.avatarId} frameId={profile.frameId} customAvatar={profile.customAvatar} size={74} />
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: "none" }} />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    style={{ marginTop: 6, width: "100%", padding: "4px", borderRadius: 6, border: "1px solid #334155", background: "#1e293b", color: "#cbd5e1", fontSize: 10, cursor: "pointer" }}
                  >
                    📷 Rasm
                  </button>
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    Anonim • {profile.age} yosh • {profile.gender === "female" ? "♀ Qiz" : "♂ Yigit"}
                  </div>
                  <textarea
                    value={profile.bio}
                    onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value.slice(0, 140) }))}
                    placeholder="O'zingiz haqingizda yozing... (Bio: Masalan, sportni yaxshi ko'raman, kechki payt suhbatga tayyorman)"
                    rows={3}
                    style={{
                      width: "100%",
                      marginTop: 8,
                      padding: 8,
                      borderRadius: 9,
                      border: "1px solid #23304a",
                      background: "#0e1422",
                      color: "#f1f5f9",
                      fontSize: 12,
                      resize: "none",
                      boxSizing: "border-box"
                    }}
                  />
                </div>
              </div>

              {/* JINS VA YOSH SLAYDERI */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
                <button
                  onClick={() => setProfile((p) => ({ ...p, gender: "male" }))}
                  style={{
                    padding: "9px",
                    borderRadius: 9,
                    border: profile.gender === "male" ? "1px solid #3b82f6" : "1px solid #23304a",
                    background: profile.gender === "male" ? "#1e3a8a" : "#0e1422",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                >
                  ♂ Yigit (Erkak)
                </button>
                <button
                  onClick={() => setProfile((p) => ({ ...p, gender: "female" }))}
                  style={{
                    padding: "9px",
                    borderRadius: 9,
                    border: profile.gender === "female" ? "1px solid #ec4899" : "1px solid #23304a",
                    background: profile.gender === "female" ? "#831843" : "#0e1422",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                >
                  ♀ Qiz (Ayol)
                </button>
              </div>

              <div style={{ marginTop: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700 }}>
                  <span>Yoshingiz: <span style={{ color: "#38bdf8" }}>{profile.age} yosh</span></span>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", color: "#94a3b8" }}>
                    <input
                      type="checkbox"
                      checked={profile.nearAgeOnly}
                      onChange={(e) => setProfile((p) => ({ ...p, nearAgeOnly: e.target.checked }))}
                    />
                    Yaqin yoshdagilar (±3)
                  </label>
                </div>
                <input
                  type="range"
                  min={14}
                  max={45}
                  value={profile.age}
                  onChange={(e) => setProfile((p) => ({ ...p, age: Number(e.target.value) }))}
                  style={{ width: "100%", marginTop: 6 }}
                />
              </div>
            </div>

            {/* SPORT STIKERLARI VA QIZIQISHLAR */}
            <div style={{ ...cardStyle, marginTop: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>
                Qiziqishlar & Sport turlari (maks. 5 ta)
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {INTEREST_TAGS.map((item) => {
                  const fullLabel = `${item.icon} ${item.label}`;
                  const selected = profile.interests.includes(fullLabel);
                  return (
                    <button
                      key={item.id}
                      onClick={() => toggleInterest(fullLabel)}
                      style={{
                        padding: "7px 10px",
                        borderRadius: 9,
                        border: selected ? "1px solid #06b6d4" : "1px solid #23304a",
                        background: selected ? "#164e63" : "#0e1422",
                        color: "#fff",
                        fontSize: 12,
                        fontWeight: selected ? 700 : 400,
                        cursor: "pointer"
                      }}
                    >
                      {fullLabel} {selected ? "✓" : ""}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={addCustomInterest} style={{ display: "flex", gap: 6, marginTop: 10 }}>
                <input
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  placeholder="Yana qiziqish yozing (masalan: Shaxmat)..."
                  style={{ flex: 1, padding: "8px 10px", borderRadius: 8, border: "1px solid #23304a", background: "#0e1422", color: "#fff", fontSize: 12 }}
                />
                <button type="submit" style={{ padding: "8px 12px", borderRadius: 8, border: "none", background: "#1e293b", color: "#38bdf8", fontWeight: 700, fontSize: 12 }}>
                  + Qo'shish
                </button>
              </form>
            </div>

            {/* XAVFSIZLIK ESLATMASI */}
            <div style={{ ...cardStyle, marginTop: 12, background: "#0f172a", border: "1px solid #1e293b", fontSize: 11, color: "#94a3b8" }}>
              🔒 <strong>Xavfsizlik va Maxfiylik:</strong> Haqorat, so'kinish va taqiqlangan kontent avtomatik filtrlanadi. Istalgan foydalanuvchini bloklashingiz yoki shikoyat qilishingiz mumkin. Barcha imkoniyatlar <strong>100% tekin</strong>.
            </div>

            {/* SUHBATDOSH TOPISH TUGMASI */}
            <div style={{ marginTop: 14 }}>
              {chatStatus === "searching" ? (
                <button
                  onClick={() => {
                    socket.emit("stop_search");
                    setChatStatus("idle");
                  }}
                  style={{ width: "100%", padding: 15, borderRadius: 12, border: "1px solid #b45309", background: "#451a03", color: "#fde68a", fontWeight: 800, fontSize: 15 }}
                >
                  Qidirilmoqda... (Bekor qilish)
                </button>
              ) : (
                <button
                  onClick={startSearch}
                  style={{ width: "100%", padding: 15, borderRadius: 12, border: "none", background: "linear-gradient(90deg, #2563eb, #06b6d4)", color: "#fff", fontWeight: 900, fontSize: 15, cursor: "pointer" }}
                >
                  🚀 SUHBATDOSH TOPISH ({profile.age} yoshga mos)
                </button>
              )}
            </div>
          </>
        )}

        {/* TAB 2: HAMMAGA KO'RINADIGAN RASM VA POST TASMASI */}
        {screen === "feed" && (
          <div style={{ marginTop: 12 }}>
            <form onSubmit={publishFeedPost} style={cardStyle}>
              <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>📸 Hammaga ko'rinadigan rasm va izoh joylash</div>
              <textarea
                value={newPostText}
                onChange={(e) => setNewPostText(e.target.value.slice(0, 240))}
                placeholder="Nimalar bilan bandsiz? Yozing va rasm joylang (hamma ko'radi)..."
                rows={2}
                style={{ width: "100%", padding: 9, borderRadius: 9, border: "1px solid #23304a", background: "#0e1422", color: "#fff", fontSize: 12, boxSizing: "border-box" }}
              />
              {newPostImage && (
                <div style={{ position: "relative", marginTop: 8 }}>
                  <img src={newPostImage} alt="preview" style={{ width: "100%", maxHeight: 200, objectFit: "cover", borderRadius: 10 }} />
                  <button
                    type="button"
                    onClick={() => setNewPostImage("")}
                    style={{ position: "absolute", top: 6, right: 6, background: "#000000aa", color: "#fff", border: "none", borderRadius: 6, padding: "4px 8px", fontSize: 11 }}
                  >
                    ✕ O'chirish
                  </button>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                <input ref={postFileRef} type="file" accept="image/*" onChange={handlePostImageSelect} style={{ display: "none" }} />
                <button
                  type="button"
                  onClick={() => postFileRef.current?.click()}
                  style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #334155", background: "#1e293b", color: "#cbd5e1", fontSize: 12, cursor: "pointer" }}
                >
                  🖼️ Rasm tanlash
                </button>
                <button
                  type="submit"
                  style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                >
                  Joylashtirish
                </button>
              </div>
            </form>

            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
              {visibleFeed.map((post) => {
                const liked = post.likes?.includes(socket.id);
                return (
                  <div key={post.id} style={cardStyle}>
                    <div
                      onClick={() => setSelectedUserModal(post)}
                      style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}
                    >
                      <AvatarWithFrame avatarId={post.avatarId} frameId={post.frameId} customAvatar={post.customAvatar} size={46} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: 14 }}>
                          {post.authorName} • {post.age} yosh • {post.gender === "female" ? "♀" : "♂"}
                        </div>
                        <div style={{ fontSize: 11, color: "#94a3b8" }}>{post.interests?.slice(0, 3).join(" • ")}</div>
                      </div>
                      <span style={{ fontSize: 11, color: "#38bdf8", fontWeight: 700 }}>Profil →</span>
                    </div>

                    {post.text && <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.4 }}>{post.text}</div>}
                    {post.image && (
                      <img
                        src={post.image}
                        alt="post"
                        style={{ width: "100%", maxHeight: 280, objectFit: "cover", borderRadius: 10, marginTop: 10 }}
                      />
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, paddingTop: 8, borderTop: "1px solid #1e293b" }}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          onClick={() => socket.emit("feed:like", { postId: post.id })}
                          style={{
                            padding: "6px 11px",
                            borderRadius: 8,
                            border: liked ? "1px solid #ef4444" : "1px solid #334155",
                            background: liked ? "#450a0a" : "#0e1422",
                            color: liked ? "#fca5a5" : "#cbd5e1",
                            fontWeight: 700,
                            fontSize: 12,
                            cursor: "pointer"
                          }}
                        >
                          ❤️ {post.likes?.length || 0} Likes
                        </button>

                        <button
                          onClick={() => startDirectMessageFromPost(post)}
                          style={{
                            padding: "6px 11px",
                            borderRadius: 8,
                            border: "1px solid #1d4ed8",
                            background: "#172554",
                            color: "#93c5fd",
                            fontWeight: 700,
                            fontSize: 12,
                            cursor: "pointer"
                          }}
                        >
                          💬 Yozish
                        </button>
                      </div>

                      <button
                        onClick={() => {
                          socket.emit("feed:report", { postId: post.id });
                          setNotice("Shikoyat yuborildi. Tekshiriladi.");
                        }}
                        style={{ background: "transparent", border: "none", color: "#64748b", fontSize: 11, cursor: "pointer" }}
                      >
                        🚩 Shikoyat
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: DO'STLAR */}
        {screen === "friends" && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            {friends.length === 0 ? (
              <div style={{ ...cardStyle, textAlign: "center", color: "#94a3b8", fontSize: 13 }}>
                Hali do'stlar yo'q. Chatda yoki tasmada tanishib do'stlashing!
              </div>
            ) : (
              friends.map((f) => (
                <div key={f.id} style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 10 }}>
                  <AvatarWithFrame avatarId={f.avatarId} frameId={f.frameId} customAvatar={f.customAvatar} size={50} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>Anonim • {f.age} yosh</div>
                    <div style={{ fontSize: 11, color: "#94a3b8" }}>{f.bio || f.interests?.join(" • ")}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* FOYDALANUVCHI PROFILI MODALI (TASMADAN BOSILGANDA) */}
        {selectedUserModal && (
          <div
            onClick={() => setSelectedUserModal(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 50 }}
          >
            <div onClick={(e) => e.stopPropagation()} style={{ ...cardStyle, width: "100%", maxWidth: 380, border: "1px solid #38bdf8" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <AvatarWithFrame avatarId={selectedUserModal.avatarId} frameId={selectedUserModal.frameId} customAvatar={selectedUserModal.customAvatar} size={68} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>
                    {selectedUserModal.authorName} • {selectedUserModal.age} yosh
                  </div>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>
                    {selectedUserModal.gender === "female" ? "♀ Qiz (Ayol)" : "♂ Yigit (Erkak)"}
                  </div>
                </div>
              </div>

              {selectedUserModal.bio && (
                <div style={{ marginTop: 12, padding: 10, borderRadius: 8, background: "#0e1422", fontSize: 13 }}>
                  {selectedUserModal.bio}
                </div>
              )}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                {selectedUserModal.interests?.map((tag, idx) => (
                  <span key={idx} style={{ padding: "5px 9px", borderRadius: 8, background: "#164e63", fontSize: 11 }}>
                    {tag}
                  </span>
                ))}
              </div>

              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <button
                  onClick={() => startDirectMessageFromPost(selectedUserModal)}
                  style={{ flex: 1, padding: 10, borderRadius: 9, border: "none", background: "#2563eb", color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer" }}
                >
                  💬 Xabar yozish
                </button>
                <button
                  onClick={() => blockUser(selectedUserModal.authorSocketId)}
                  style={{ padding: 10, borderRadius: 9, border: "1px solid #7f1d1d", background: "#450a0a", color: "#fca5a5", fontSize: 12, cursor: "pointer" }}
                >
                  🚫 Bloklash
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}