import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  AVATARS_CATALOG,
  FRAMES_CATALOG,
  GIFTS_CATALOG,
  ICEBREAKERS,
  INTEREST_TAGS,
  getAllCountries
} from "./data/catalog";
import { AvatarWithFrame } from "./components/AvatarWithFrame";
import { GhostLogo } from "./components/GhostLogo";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3001";
const socket = io(SOCKET_URL);

const STORAGE_KEY = "ghost_roulette_master_v1";
const FRIENDS_KEY = "ghost_roulette_friends_v1";
const BLOCKED_KEY = "ghost_roulette_blocked_v1";
const RECENT_KEY = "ghost_roulette_recent_v1";
const LANG_KEY = "ghost_roulette_lang_v1";

const STATUS_OPTIONS = [
  "💬 Suhbatga tayyor",
  "🔥 Kayfiyat zo'r",
  "⚽ Futbol vaqti",
  "🛹 Skeyt / Ko'cha",
  "🎧 Musiqa eshityapman"
];

const DEFAULT_PROFILE = {
  age: 18,
  nearAgeOnly: true,
  gender: "male",
  countryCode: "UZ",
  countryName: "O'zbekiston",
  countryFlag: "🇺🇿",
  countryMatchMode: "any", // 'same' | 'any'
  statusTag: "💬 Suhbatga tayyor",
  bio: "",
  interests: ["⚽ Futbol", "🏀 Basketbol", "🛹 Skeyt"],
  avatarId: "av_ghost",
  frameId: "fr_s1_gold",
  customAvatar: "",
  ownedIds: ["av_ghost", "av_ninja", "fr_none", "fr_s1_gold"],
  stars: 250,
  gifts: []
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

function groupGiftsByCount(gifts = []) {
  const map = new Map();
  for (const g of gifts) {
    const prev = map.get(g.id);
    if (prev) {
      prev.count += g.count || 1;
    } else {
      map.set(g.id, { ...g, count: g.count || 1 });
    }
  }
  return Array.from(map.values());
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
  const [shopTab, setShopTab] = useState("frames"); // 'frames' | 'gifts' | 'avatars'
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

  const [recentSeen, setRecentSeen] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    } catch {
      return [];
    }
  });

  const [feedPosts, setFeedPosts] = useState([]);
  const [newPostText, setNewPostText] = useState("");
  const [newPostImage, setNewPostImage] = useState("");
  const [openCommentsPostId, setOpenCommentsPostId] = useState(null);
  const [commentInputs, setCommentInputs] = useState({});
  const [selectedUserModal, setSelectedUserModal] = useState(null);
  const [giftTargetModal, setGiftTargetModal] = useState(null);
  const [customTagInput, setCustomTagInput] = useState("");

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

  const countries = getAllCountries(lang);

  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  useEffect(() => {
    partnerRef.current = partner;
  }, [partner]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    if (socket.connected) socket.emit("profile:update", profile);
  }, [profile]);

  useEffect(() => {
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
  }, [friends]);

  useEffect(() => {
    localStorage.setItem(BLOCKED_KEY, JSON.stringify(blockedIds));
  }, [blockedIds]);

  useEffect(() => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentSeen));
  }, [recentSeen]);

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  const recordRecentPerson = (person) => {
    const targetId = person?.authorSocketId || person?.id;
    if (!targetId || targetId === "system" || targetId === socket.id) return;
    const entry = {
      id: targetId,
      age: person.age || 18,
      gender: person.gender || "male",
      countryCode: person.countryCode || "UZ",
      countryName: person.countryName || "O'zbekiston",
      countryFlag: person.countryFlag || "🇺🇿",
      statusTag: person.statusTag || "💬 Suhbatga tayyor",
      bio: person.bio || "",
      interests: person.interests || [],
      gifts: person.gifts || [],
      avatarId: person.avatarId || "av_ghost",
      frameId: person.frameId || "fr_s1_gold",
      customAvatar: person.customAvatar || "",
      seenAt: Date.now()
    };
    setRecentSeen((prev) => [entry, ...prev.filter((x) => x.id !== targetId)].slice(0, 8));
  };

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

    socket.on("feed:updated", ({ postId, likes, comments }) => {
      setFeedPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likes: likes ?? p.likes, comments: comments ?? p.comments } : p))
      );
    });

    socket.on("feed:removed", ({ postId }) => {
      setFeedPosts((prev) => prev.filter((p) => p.id !== postId));
    });

    socket.on("dm:unavailable", () => {
      setNotice("Foydalanuvchi hozir offline, lekin postiga like yoki anonim gap yuborishingiz mumkin.");
    });

    socket.on("waiting", () => {
      setChatStatus("searching");
      setNotice("Tanlangan davlat, yosh va qiziqishlaringiz bo'yicha suhbatdosh qidirilmoqda...");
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
      recordRecentPerson(data.partnerProfile);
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
        prev.map((m) =>
          m.id === msgId ? { ...m, reactions: Array.from(new Set([...(m.reactions || []), emoji])) } : m
        )
      );
    });

    socket.on("friend:incoming", (payload) => setIncomingFriendReq(payload));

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

    socket.on("gift:received", ({ gift, gifts }) => {
      setProfile((prev) => ({
        ...prev,
        gifts: Array.isArray(gifts) ? gifts : [...(prev.gifts || []), gift]
      }));
      setNotice(`🎁 Sizga "${gift.icon} ${gift.name}" sovg'asi yuborildi va profilingizga saqlandi!`);
    });

    socket.on("gift:room_event", ({ roomId: r, fromSocketId, gift }) => {
      if (r !== roomIdRef.current) return;
      const isMe = fromSocketId === socket.id;
      setMessages((prev) => [
        ...prev,
        {
          id: `gift_msg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          from: isMe ? "me" : "partner",
          text: isMe
            ? `🎁 Sovg'a yubordingiz: ${gift.icon} ${gift.name}`
            : `🎁 Sovg'a oldingiz: ${gift.icon} ${gift.name}`,
          reactions: []
        }
      ]);
    });

    socket.on("gift:sent_ok", ({ gift }) => {
      setNotice(`✅ "${gift.icon} ${gift.name}" sovg'asi muvaffaqiyatli yuborildi!`);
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
      socket.off("gift:received");
      socket.off("gift:room_event");
      socket.off("gift:sent_ok");
      socket.off("partner_left");
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, partnerTyping]);

  const handleSelectOrBuyFrame = (frame) => {
    const owned = profile.ownedIds?.includes(frame.id) || frame.priceStars === 0;
    if (owned) {
      setProfile((prev) => ({ ...prev, frameId: frame.id }));
      setNotice(`✨ "${frame.name}" ramkasi taqildi!`);
      return;
    }
    if ((profile.stars || 0) < frame.priceStars) {
      setNotice(`⭐ Yetarli Stars yo'q (${frame.priceStars} ⭐ kerak).`);
      return;
    }
    setProfile((prev) => ({
      ...prev,
      stars: (prev.stars || 0) - frame.priceStars,
      ownedIds: Array.from(new Set([...(prev.ownedIds || []), frame.id])),
      frameId: frame.id
    }));
    setNotice(`🏆 "${frame.name}" ramkasi sotib olindi va taqildi!`);
  };

  const handleSelectOrBuyAvatar = (av) => {
    const owned = profile.ownedIds?.includes(av.id) || av.priceStars === 0;
    if (owned) {
      setProfile((prev) => ({ ...prev, avatarId: av.id, customAvatar: "" }));
      setNotice(`🎭 "${av.name}" avatari tanlandi!`);
      return;
    }
    if ((profile.stars || 0) < av.priceStars) {
      setNotice(`⭐ Yetarli Stars yo'q (${av.priceStars} ⭐ kerak).`);
      return;
    }
    setProfile((prev) => ({
      ...prev,
      stars: (prev.stars || 0) - av.priceStars,
      ownedIds: Array.from(new Set([...(prev.ownedIds || []), av.id])),
      avatarId: av.id,
      customAvatar: ""
    }));
    setNotice(`🎭 "${av.name}" avatari sotib olindi va o'rnatildi!`);
  };

  const buyAndSendGift = (gift) => {
    if ((profile.stars || 0) < gift.priceStars) {
      setNotice(`⭐ Yetarli Stars yo'q (${gift.priceStars} ⭐ kerak).`);
      return;
    }

    setProfile((prev) => ({
      ...prev,
      stars: (prev.stars || 0) - gift.priceStars
    }));

    if (giftTargetModal?.socketId) {
      socket.emit("gift:send", {
        targetSocketId: giftTargetModal.socketId,
        roomId: giftTargetModal.roomId || roomIdRef.current,
        gift
      });
      setGiftTargetModal(null);
    } else {
      setProfile((prev) => ({
        ...prev,
        gifts: [...(prev.gifts || []), { ...gift, sentAt: Date.now() }]
      }));
      setNotice(`🎁 "${gift.icon} ${gift.name}" sotib olindi va profilingizga saqlandi!`);
    }
  };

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
    toggleInterest(`✨ ${clean.slice(0, 18)}`);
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
    socket.emit("feed:create", { text: newPostText, image: newPostImage, profile });
    setNewPostText("");
    setNewPostImage("");
    setNotice("Postingiz ilovadagi barcha foydalanuvchilar tasmasi ga joylandi!");
  };

  const sendAnonymousComment = (e, postId) => {
    e.preventDefault();
    const txt = (commentInputs[postId] || "").trim();
    if (!txt) return;
    socket.emit("feed:comment", { postId, text: txt });
    setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
    setOpenCommentsPostId(postId);
  };

  const startDirectMessageToId = (targetSocketId) => {
    if (!targetSocketId || targetSocketId === socket.id || targetSocketId === "system") {
      setNotice("Bu foydalanuvchiga hozir yozib bo'lmaydi.");
      return;
    }
    socket.emit("feed:dm_start", { targetSocketId, senderProfile: profile });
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
    setNotice("Foydalanuvchi bloklandi.");
  };

  const myGroupedGifts = groupGiftsByCount(profile.gifts || []);

  // --- CHAT EKRANI ---
  if (chatStatus === "chatting" && partner) {
    const partnerGifts = groupGiftsByCount(partner.gifts || []);
    return (
      <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 14, fontFamily: "sans-serif" }}>
        <div style={{ maxWidth: 460, margin: "0 auto" }}>
          <div style={{ ...cardStyle, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <AvatarWithFrame avatarId={partner.avatarId} frameId={partner.frameId} customAvatar={partner.customAvatar} size={62} />
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>
                  Anonim • {partner.age} yosh • {partner.countryFlag || "🌍"} {partner.countryName || ""}
                </div>
                {partner.statusTag && <div style={{ fontSize: 11, color: "#38bdf8", marginTop: 1 }}>{partner.statusTag}</div>}
                {partner.bio && <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 2 }}>{partner.bio}</div>}
                {partnerGifts.length > 0 && (
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>
                    {partnerGifts.map((g) => (
                      <span key={g.id} style={{ fontSize: 11, background: "#1e293b", padding: "2px 6px", borderRadius: 6 }}>
                        {g.icon} x{g.count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <button
                onClick={() => setGiftTargetModal({ socketId: partner.id, roomId, label: `Anonim (${partner.age} yosh)` })}
                style={{ background: "#d97706", color: "#fff", border: "none", padding: "6px 9px", borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: "pointer" }}
              >
                🎁 Sovg'a
              </button>
              <button
                onClick={() => {
                  setFriendStatus("pending");
                  socket.emit("friend:request", { roomId });
                }}
                disabled={friendStatus === "pending" || friendStatus === "accepted"}
                style={{ background: "#1d4ed8", color: "#fff", border: "none", padding: "6px 9px", borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: "pointer" }}
              >
                {friendStatus === "accepted" ? "✓ Do'st" : friendStatus === "pending" ? "Kutilmoqda..." : "🤝 Do'st"}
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

          <div style={{ ...cardStyle, height: 310, overflowY: "auto", marginTop: 10, display: "flex", flexDirection: "column", gap: 10 }}>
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
                          setMessages((prev) =>
                            prev.map((x) =>
                              x.id === m.id ? { ...x, reactions: Array.from(new Set([...(x.reactions || []), em])) } : x
                            )
                          );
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

        {giftTargetModal && (
          <div
            onClick={() => setGiftTargetModal(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 60 }}
          >
            <div onClick={(e) => e.stopPropagation()} style={{ ...cardStyle, width: "100%", maxWidth: 380, border: "1px solid #f59e0b" }}>
              <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>🎁 Sovg'a yuborish: {giftTargetModal.label}</div>
              <div style={{ fontSize: 12, color: "#fbbf24", marginBottom: 10 }}>Balansingiz: ⭐ {profile.stars || 0} Stars</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxHeight: 320, overflowY: "auto" }}>
                {GIFTS_CATALOG.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => buyAndSendGift(g)}
                    style={{ padding: 10, borderRadius: 10, border: "1px solid #334155", background: "#0e1422", color: "#fff", cursor: "pointer", textAlign: "left" }}
                  >
                    <div style={{ fontSize: 22 }}>{g.icon}</div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{g.name}</div>
                    <div style={{ fontSize: 11, color: "#fbbf24" }}>⭐ {g.priceStars} Stars</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const visibleFeed = feedPosts.filter((p) => !blockedIds.includes(p.authorSocketId));

  return (
    <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 14, fontFamily: "sans-serif", paddingBottom: 80 }}>
      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        {/* HEADER */}
        <div style={{ ...cardStyle, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
          <GhostLogo size={34} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 12, color: "#fbbf24", fontWeight: 800, background: "#291d06", padding: "4px 8px", borderRadius: 8 }}>
              ⭐ {profile.stars || 0}
            </span>
            <div style={{ display: "flex", gap: 2 }}>
              {["uz", "en", "ru"].map((c) => (
                <button
                  key={c}
                  onClick={() => setLang(c)}
                  style={{
                    padding: "4px 6px",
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
            <span style={{ fontSize: 10, color: connected ? "#4ade80" : "#f87171", fontWeight: 700 }}>
              ● {connected ? "LIVE" : "OFF"}
            </span>
          </div>
        </div>

        {/* NAVIGATION TABS */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 5, marginTop: 10 }}>
          {[
            { id: "home", label: "👤 Profil" },
            { id: "feed", label: `📸 Tasma (${visibleFeed.length})` },
            { id: "friends", label: `🤝 Do'stlar (${friends.length})` },
            { id: "shop", label: "🛍️ Magazin" }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setScreen(tab.id)}
              style={{
                padding: "9px 4px",
                borderRadius: 10,
                border: screen === tab.id ? "1px solid #3b82f6" : "1px solid #23304a",
                background: screen === tab.id ? "#1d4ed8" : "#131a2a",
                color: "#fff",
                fontWeight: 700,
                fontSize: 11,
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

        {/* TAB 1: PROFIL */}
        {screen === "home" && (
          <>
            <div style={{ ...cardStyle, marginTop: 12 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div style={{ position: "relative" }}>
                  <AvatarWithFrame avatarId={profile.avatarId} frameId={profile.frameId} customAvatar={profile.customAvatar} size={80} />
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
                    Anonim • {profile.age} yosh • {profile.countryFlag} {profile.countryName}
                  </div>
                  <div style={{ fontSize: 11, color: "#38bdf8", marginTop: 2 }}>{profile.statusTag}</div>
                  <textarea
                    value={profile.bio}
                    onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value.slice(0, 140) }))}
                    placeholder="O'zingiz haqingizda yozing... (Bio)"
                    rows={2}
                    style={{
                      width: "100%",
                      marginTop: 6,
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

              {/* DAVLAT TANLASH */}
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 5 }}>Davlatingiz:</div>
                <select
                  value={profile.countryCode || "UZ"}
                  onChange={(e) => {
                    const found = countries.find((c) => c.code === e.target.value);
                    if (found) {
                      setProfile((p) => ({
                        ...p,
                        countryCode: found.code,
                        countryName: found.name,
                        countryFlag: found.flag
                      }));
                    }
                  }}
                  style={{
                    width: "100%",
                    padding: "9px 10px",
                    borderRadius: 9,
                    border: "1px solid #23304a",
                    background: "#0e1422",
                    color: "#f8fafc",
                    fontSize: 12,
                    fontWeight: 700
                  }}
                >
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* PROFILGA SAQLANGAN SOVG'ALAR */}
              <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: "#0e1422", border: "1px solid #1e293b" }}>
                <div style={{ fontSize: 11, color: "#fbbf24", fontWeight: 700, marginBottom: 6 }}>
                  🎁 Profilimdagi sovg'alar ({profile.gifts?.length || 0})
                </div>
                {myGroupedGifts.length === 0 ? (
                  <div style={{ fontSize: 11, color: "#64748b" }}>
                    Hali sovg'a yo'q. Magazindan sovg'a oling yoki boshqalardan sovg'a qabul qiling!
                  </div>
                ) : (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {myGroupedGifts.map((g) => (
                      <span
                        key={g.id}
                        style={{
                          padding: "5px 9px",
                          borderRadius: 8,
                          background: "#172036",
                          border: "1px solid #334155",
                          fontSize: 12,
                          fontWeight: 700
                        }}
                      >
                        {g.icon} {g.name} {g.count > 1 ? `x${g.count}` : ""}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* TEKIN STATUS */}
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 5 }}>Holatingiz (tekin):</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                  {STATUS_OPTIONS.map((st) => (
                    <button
                      key={st}
                      onClick={() => setProfile((p) => ({ ...p, statusTag: st }))}
                      style={{
                        padding: "5px 9px",
                        borderRadius: 8,
                        border: profile.statusTag === st ? "1px solid #38bdf8" : "1px solid #23304a",
                        background: profile.statusTag === st ? "#0c4a6e" : "#0e1422",
                        color: "#fff",
                        fontSize: 11,
                        cursor: "pointer"
                      }}
                    >
                      {st}
                    </button>
                  ))}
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
                  <span>
                    Yoshingiz: <span style={{ color: "#38bdf8" }}>{profile.age} yosh</span>
                  </span>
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

            {/* SPORT STIKERLARI */}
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
                  placeholder="Yana qiziqish yozing..."
                  style={{ flex: 1, padding: "8px 10px", borderRadius: 8, border: "1px solid #23304a", background: "#0e1422", color: "#fff", fontSize: 12 }}
                />
                <button type="submit" style={{ padding: "8px 12px", borderRadius: 8, border: "none", background: "#1e293b", color: "#38bdf8", fontWeight: 700, fontSize: 12 }}>
                  + Qo'shish
                </button>
              </form>
            </div>

            {/* BOG'LANISHDAN OLDIN DAVLAT REJIMI TUGMALARI */}
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 6, fontWeight: 700 }}>
                Kim bilan bog'lanaylik?
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
                <button
                  onClick={() => setProfile((p) => ({ ...p, countryMatchMode: "same" }))}
                  style={{
                    padding: "10px 8px",
                    borderRadius: 10,
                    border: profile.countryMatchMode === "same" ? "1px solid #38bdf8" : "1px solid #23304a",
                    background: profile.countryMatchMode === "same" ? "#0c4a6e" : "#131a2a",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                >
                  {profile.countryFlag || "🇺🇿"} O'z davlatimdan
                </button>

                <button
                  onClick={() => setProfile((p) => ({ ...p, countryMatchMode: "any" }))}
                  style={{
                    padding: "10px 8px",
                    borderRadius: 10,
                    border: profile.countryMatchMode === "any" ? "1px solid #22c55e" : "1px solid #23304a",
                    background: profile.countryMatchMode === "any" ? "#14532d" : "#131a2a",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                >
                  🌍 Istalgan davlatdan
                </button>
              </div>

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
                  onClick={() => socket.emit("find_partner", profile)}
                  style={{ width: "100%", padding: 15, borderRadius: 12, border: "none", background: "linear-gradient(90deg, #2563eb, #06b6d4)", color: "#fff", fontWeight: 900, fontSize: 15, cursor: "pointer" }}
                >
                  🚀 SUHBATDOSH TOPISH ({profile.countryMatchMode === "same" ? profile.countryFlag : "🌍"} {profile.age} yosh)
                </button>
              )}
            </div>
          </>
        )}

        {/* TAB 2: UMUMIY TASMA (HAMMA KO'RADI, LIKE, SHARH, PROFILGA KIRISH, YOZISH) */}
        {screen === "feed" && (
          <div style={{ marginTop: 12 }}>
            <form onSubmit={publishFeedPost} style={cardStyle}>
              <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>📸 Rasm va post joylash (barcha kirganlar ko'radi)</div>
              <textarea
                value={newPostText}
                onChange={(e) => setNewPostText(e.target.value.slice(0, 240))}
                placeholder="Biror narsa yozing yoki rasm joylang..."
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
                    ✕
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
                  🖼️ Rasm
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
                const comments = post.comments || [];
                const isCommentsOpen = openCommentsPostId === post.id;

                return (
                  <div key={post.id} style={cardStyle}>
                    <div
                      onClick={() => {
                        recordRecentPerson(post);
                        setSelectedUserModal(post);
                      }}
                      style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}
                    >
                      <AvatarWithFrame avatarId={post.avatarId} frameId={post.frameId} customAvatar={post.customAvatar} size={52} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: 14 }}>
                          {post.authorName} • {post.age} yosh • {post.countryFlag || "🌍"}
                        </div>
                        <div style={{ fontSize: 11, color: "#38bdf8" }}>{post.statusTag || post.interests?.slice(0, 2).join(" • ")}</div>
                      </div>
                      <span style={{ fontSize: 11, color: "#93c5fd", fontWeight: 700 }}>Profil →</span>
                    </div>

                    {post.text && <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.4 }}>{post.text}</div>}
                    {post.image && (
                      <img
                        src={post.image}
                        alt="post"
                        style={{ width: "100%", maxHeight: 280, objectFit: "cover", borderRadius: 10, marginTop: 10 }}
                      />
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 10, paddingTop: 8, borderTop: "1px solid #1e293b" }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          onClick={() => socket.emit("feed:like", { postId: post.id })}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 8,
                            border: liked ? "1px solid #ef4444" : "1px solid #334155",
                            background: liked ? "#450a0a" : "#0e1422",
                            color: liked ? "#fca5a5" : "#cbd5e1",
                            fontWeight: 700,
                            fontSize: 11,
                            cursor: "pointer"
                          }}
                        >
                          ❤️ {post.likes?.length || 0}
                        </button>

                        <button
                          onClick={() => setOpenCommentsPostId(isCommentsOpen ? null : post.id)}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 8,
                            border: "1px solid #334155",
                            background: "#0e1422",
                            color: "#e2e8f0",
                            fontWeight: 700,
                            fontSize: 11,
                            cursor: "pointer"
                          }}
                        >
                          💬 Sharh ({comments.length})
                        </button>

                        <button
                          onClick={() => startDirectMessageToId(post.authorSocketId)}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 8,
                            border: "1px solid #1d4ed8",
                            background: "#172554",
                            color: "#93c5fd",
                            fontWeight: 700,
                            fontSize: 11,
                            cursor: "pointer"
                          }}
                        >
                          ✉️ Yozish
                        </button>

                        {post.authorSocketId && post.authorSocketId !== "system" && post.authorSocketId !== socket.id && (
                          <button
                            onClick={() =>
                              setGiftTargetModal({
                                socketId: post.authorSocketId,
                                roomId: null,
                                label: `${post.authorName} (${post.age} yosh)`
                              })
                            }
                            style={{
                              padding: "6px 10px",
                              borderRadius: 8,
                              border: "1px solid #b45309",
                              background: "#451a03",
                              color: "#fde68a",
                              fontWeight: 700,
                              fontSize: 11,
                              cursor: "pointer"
                            }}
                          >
                            🎁
                          </button>
                        )}
                      </div>

                      <button
                        onClick={() => {
                          socket.emit("feed:report", { postId: post.id });
                          setNotice("Shikoyat yuborildi.");
                        }}
                        style={{ background: "transparent", border: "none", color: "#64748b", fontSize: 11, cursor: "pointer" }}
                      >
                        🚩
                      </button>
                    </div>

                    {isCommentsOpen && (
                      <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px dashed #23304a" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 160, overflowY: "auto" }}>
                          {comments.length === 0 ? (
                            <div style={{ fontSize: 11, color: "#64748b" }}>Hali sharh yo'q. Birinchi bo'lib yozing!</div>
                          ) : (
                            comments.map((c) => (
                              <div key={c.id} style={{ padding: "6px 9px", borderRadius: 8, background: "#0e1422", fontSize: 12, color: "#e2e8f0" }}>
                                <span style={{ color: "#94a3b8", fontSize: 10, marginRight: 6 }}>Anonim:</span>
                                {c.text}
                              </div>
                            ))
                          )}
                        </div>

                        <form onSubmit={(e) => sendAnonymousComment(e, post.id)} style={{ display: "flex", gap: 6, marginTop: 8 }}>
                          <input
                            value={commentInputs[post.id] || ""}
                            onChange={(e) => setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value.slice(0, 180) }))}
                            placeholder="Sharh / anonim gap yozing..."
                            style={{ flex: 1, padding: "7px 9px", borderRadius: 8, border: "1px solid #23304a", background: "#0e1422", color: "#fff", fontSize: 12 }}
                          />
                          <button type="submit" style={{ padding: "7px 12px", borderRadius: 8, border: "none", background: "#0284c7", color: "#fff", fontWeight: 700, fontSize: 11 }}>
                            Yuborish
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: DO'STLAR + OXIRGI KO'RILGANLAR */}
        {screen === "friends" && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>🤝 Do'stlar ({friends.length})</div>
              {friends.length === 0 ? (
                <div style={{ ...cardStyle, color: "#94a3b8", fontSize: 12 }}>
                  Hali do'stlar yo'q. Suhbatda ikki tomonlama rozilik bilan do'stlashing!
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {friends.map((f) => (
                    <div key={f.id} style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 10 }}>
                      <AvatarWithFrame avatarId={f.avatarId} frameId={f.frameId} customAvatar={f.customAvatar} size={52} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>
                          Anonim • {f.age} yosh • {f.countryFlag || "🌍"}
                        </div>
                        <div style={{ fontSize: 11, color: "#94a3b8" }}>{f.bio || f.interests?.join(" • ")}</div>
                      </div>
                      <button
                        onClick={() => startDirectMessageToId(f.id)}
                        style={{ padding: "6px 10px", borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                      >
                        Yozish
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>👀 Oxirgi ko'rilgan profillar</div>
              {recentSeen.length === 0 ? (
                <div style={{ ...cardStyle, color: "#94a3b8", fontSize: 12 }}>
                  Tasmada yoki chatda ko'rgan odamlaringiz shu yerda ko'rinadi.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {recentSeen.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => setSelectedUserModal(item)}
                      style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}
                    >
                      <AvatarWithFrame avatarId={item.avatarId} frameId={item.frameId} customAvatar={item.customAvatar} size={50} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>
                          Anonim • {item.age} yosh • {item.countryFlag || "🌍"}
                        </div>
                        <div style={{ fontSize: 11, color: "#38bdf8" }}>{item.statusTag}</div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startDirectMessageToId(item.id);
                        }}
                        style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #1d4ed8", background: "#172554", color: "#93c5fd", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                      >
                        Yozish
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: MAGAZIN */}
        {screen === "shop" && (
          <div style={{ marginTop: 12 }}>
            <div style={{ ...cardStyle, border: "1px solid #f59e0b" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontWeight: 900, fontSize: 15 }}>🛍️ GHOST ROULETTE Magazini</div>
                <span style={{ color: "#fbbf24", fontWeight: 800, fontSize: 13 }}>⭐ {profile.stars || 0} Stars</span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginTop: 10 }}>
                {[
                  { id: "frames", label: "🖼️ Ramkalar" },
                  { id: "gifts", label: `🎁 Sovg'alar (${GIFTS_CATALOG.length})` },
                  { id: "avatars", label: "🎭 Avatarlar" }
                ].map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => setShopTab(sub.id)}
                    style={{
                      padding: "7px",
                      borderRadius: 8,
                      border: shopTab === sub.id ? "1px solid #f59e0b" : "1px solid #23304a",
                      background: shopTab === sub.id ? "#451a03" : "#0e1422",
                      color: shopTab === sub.id ? "#fde68a" : "#cbd5e1",
                      fontWeight: 700,
                      fontSize: 11,
                      cursor: "pointer"
                    }}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {shopTab === "frames" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
                  {FRAMES_CATALOG.map((fr) => {
                    const isEquipped = profile.frameId === fr.id;
                    const isOwned = profile.ownedIds?.includes(fr.id) || fr.priceStars === 0;
                    return (
                      <div
                        key={fr.id}
                        style={{
                          padding: 12,
                          borderRadius: 12,
                          background: "#0e1422",
                          border: isEquipped ? "1px solid #f59e0b" : "1px solid #23304a",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          textAlign: "center",
                          gap: 8
                        }}
                      >
                        <AvatarWithFrame avatarId={profile.avatarId} frameId={fr.id} customAvatar={profile.customAvatar} size={64} />
                        <div style={{ fontWeight: 800, fontSize: 12 }}>{fr.name}</div>
                        <div style={{ fontSize: 11, color: fr.priceStars === 0 ? "#4ade80" : "#fbbf24", fontWeight: 700 }}>
                          {fr.priceStars === 0 ? "Bepul" : `⭐ ${fr.priceStars} Stars`}
                        </div>
                        <button
                          onClick={() => handleSelectOrBuyFrame(fr)}
                          style={{
                            width: "100%",
                            padding: "7px",
                            borderRadius: 8,
                            border: "none",
                            background: isEquipped ? "#16a34a" : isOwned ? "#2563eb" : "#d97706",
                            color: "#fff",
                            fontWeight: 800,
                            fontSize: 11,
                            cursor: "pointer"
                          }}
                        >
                          {isEquipped ? "✓ Taqilgan" : isOwned ? "Taqish" : "Sotib olish"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopTab === "gifts" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
                  {GIFTS_CATALOG.map((g) => (
                    <div
                      key={g.id}
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        background: "#0e1422",
                        border: "1px solid #23304a",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        gap: 8
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 28 }}>{g.icon}</div>
                        <div style={{ fontWeight: 800, fontSize: 13, marginTop: 4 }}>{g.name}</div>
                        <div style={{ fontSize: 10, color: "#38bdf8", fontWeight: 700 }}>{g.badge}</div>
                        <div style={{ fontSize: 12, color: "#fbbf24", fontWeight: 700, marginTop: 2 }}>⭐ {g.priceStars} Stars</div>
                      </div>
                      <button
                        onClick={() => buyAndSendGift(g)}
                        style={{
                          width: "100%",
                          padding: "8px",
                          borderRadius: 8,
                          border: "none",
                          background: "#d97706",
                          color: "#fff",
                          fontWeight: 800,
                          fontSize: 11,
                          cursor: "pointer"
                        }}
                      >
                        Sotib olish
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {shopTab === "avatars" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
                  {AVATARS_CATALOG.map((av) => {
                    const isEquipped = !profile.customAvatar && profile.avatarId === av.id;
                    const isOwned = profile.ownedIds?.includes(av.id) || av.priceStars === 0;
                    return (
                      <div
                        key={av.id}
                        style={{
                          padding: 12,
                          borderRadius: 12,
                          background: "#0e1422",
                          border: isEquipped ? "1px solid #38bdf8" : "1px solid #23304a",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          textAlign: "center",
                          gap: 8
                        }}
                      >
                        <div style={{ fontSize: 30 }}>{av.icon}</div>
                        <div style={{ fontWeight: 800, fontSize: 12 }}>{av.name}</div>
                        <div style={{ fontSize: 11, color: av.priceStars === 0 ? "#4ade80" : "#fbbf24", fontWeight: 700 }}>
                          {av.priceStars === 0 ? "Bepul" : `⭐ ${av.priceStars} Stars`}
                        </div>
                        <button
                          onClick={() => handleSelectOrBuyAvatar(av)}
                          style={{
                            width: "100%",
                            padding: "7px",
                            borderRadius: 8,
                            border: "none",
                            background: isEquipped ? "#16a34a" : isOwned ? "#2563eb" : "#d97706",
                            color: "#fff",
                            fontWeight: 800,
                            fontSize: 11,
                            cursor: "pointer"
                          }}
                        >
                          {isEquipped ? "✓ Tanlangan" : isOwned ? "Tanlash" : "Sotib olish"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* FOYDALANUVCHI PROFILI MODALI */}
        {selectedUserModal && (
          <div
            onClick={() => setSelectedUserModal(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 50 }}
          >
            <div onClick={(e) => e.stopPropagation()} style={{ ...cardStyle, width: "100%", maxWidth: 380, border: "1px solid #38bdf8" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <AvatarWithFrame avatarId={selectedUserModal.avatarId} frameId={selectedUserModal.frameId} customAvatar={selectedUserModal.customAvatar} size={72} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>
                    {selectedUserModal.authorName || "Anonim"} • {selectedUserModal.age} yosh
                  </div>
                  <div style={{ fontSize: 12, color: "#94a3b8" }}>
                    {selectedUserModal.countryFlag || "🌍"} {selectedUserModal.countryName || ""} •{" "}
                    {selectedUserModal.gender === "female" ? "♀ Qiz" : "♂ Yigit"}
                  </div>
                  {selectedUserModal.statusTag && <div style={{ fontSize: 11, color: "#38bdf8", marginTop: 2 }}>{selectedUserModal.statusTag}</div>}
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

              <div style={{ marginTop: 10, padding: 8, borderRadius: 8, background: "#0e1422", border: "1px solid #1e293b" }}>
                <div style={{ fontSize: 11, color: "#fbbf24", fontWeight: 700, marginBottom: 4 }}>🎁 Sovg'alari</div>
                {groupGiftsByCount(selectedUserModal.gifts || []).length === 0 ? (
                  <div style={{ fontSize: 11, color: "#64748b" }}>Hali sovg'alar yo'q</div>
                ) : (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {groupGiftsByCount(selectedUserModal.gifts || []).map((g) => (
                      <span key={g.id} style={{ fontSize: 12, background: "#172036", padding: "3px 7px", borderRadius: 6 }}>
                        {g.icon} x{g.count}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
                <button
                  onClick={() => startDirectMessageToId(selectedUserModal.authorSocketId || selectedUserModal.id)}
                  style={{ flex: 1, padding: 10, borderRadius: 9, border: "none", background: "#2563eb", color: "#fff", fontWeight: 800, fontSize: 12, cursor: "pointer" }}
                >
                  💬 Yozish
                </button>
                <button
                  onClick={() => {
                    const targetId = selectedUserModal.authorSocketId || selectedUserModal.id;
                    const label = `${selectedUserModal.authorName || "Anonim"} (${selectedUserModal.age} yosh)`;
                    setSelectedUserModal(null);
                    setGiftTargetModal({ socketId: targetId, roomId: null, label });
                  }}
                  style={{ padding: 10, borderRadius: 9, border: "none", background: "#d97706", color: "#fff", fontWeight: 800, fontSize: 12, cursor: "pointer" }}
                >
                  🎁 Sovg'a
                </button>
                <button
                  onClick={() => blockUser(selectedUserModal.authorSocketId || selectedUserModal.id)}
                  style={{ padding: 10, borderRadius: 9, border: "1px solid #7f1d1d", background: "#450a0a", color: "#fca5a5", fontSize: 12, cursor: "pointer" }}
                >
                  🚫
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SOVG'A TANLASH MODALI */}
        {giftTargetModal && (
          <div
            onClick={() => setGiftTargetModal(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 60 }}
          >
            <div onClick={(e) => e.stopPropagation()} style={{ ...cardStyle, width: "100%", maxWidth: 380, border: "1px solid #f59e0b" }}>
              <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>🎁 Sovg'a yuborish: {giftTargetModal.label}</div>
              <div style={{ fontSize: 12, color: "#fbbf24", marginBottom: 10 }}>Balansingiz: ⭐ {profile.stars || 0} Stars</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxHeight: 320, overflowY: "auto" }}>
                {GIFTS_CATALOG.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => buyAndSendGift(g)}
                    style={{ padding: 10, borderRadius: 10, border: "1px solid #334155", background: "#0e1422", color: "#fff", cursor: "pointer", textAlign: "left" }}
                  >
                    <div style={{ fontSize: 22 }}>{g.icon}</div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{g.name}</div>
                    <div style={{ fontSize: 11, color: "#fbbf24" }}>⭐ {g.priceStars} Stars</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
