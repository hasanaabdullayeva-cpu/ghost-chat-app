import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  AVATARS_CATALOG,
  FRAMES_CATALOG,
  GIFTS_CATALOG,
  ICEBREAKERS,
  INTEREST_TAGS
} from "./data/catalog";
import { AvatarWithFrame } from "./components/AvatarWithFrame";
import { GhostLogo } from "./components/GhostLogo";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3001";
const socket = io(SOCKET_URL);

const STORAGE_KEY = "ghost_roulette_mvp_v1";
const BLOCKED_KEY = "ghost_roulette_blocked_v1";
const LANG_KEY = "ghost_roulette_lang_v1";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

const DEFAULT_PROFILE = {
  age: 18,
  nearAgeOnly: true,
  gender: "male",
  country: "UZ",
  bio: "",
  interests: ["⚽ Futbol", "🛹 Skeyt"],
  avatarId: "av_ghost",
  frameId: "fr_none",
  customAvatar: "",
  ownedIds: ["av_ghost", "fr_none"],
  stars: 200,
  gifts: [],
  respect: 0,
  rating: 500,
  lastFreeBoxAt: 0
};

const I18N = {
  uz: {
    online: "ONLINE",
    offline: "OFFLINE",
    tabs: { chat: "💬 Chat", feed: "📸 Tasma", rank: "🏆 Reyting", shop: "🛍️ Magazin" },
    respectBtn: "🤝 RESPECT",
    respectSent: "✓ RESPECT berildi",
    extendDay: "+24s • 10 ⭐",
    extendThreeDays: "+3 kun • 25 ⭐",
    expiredLabel: "Tugagan",
    leftTime: "qoldi",
    localRank: "🇺🇿 Mahalliy",
    globalRank: "🌍 Global",
    weeklyBox: "🎁 Haftalik Mega Yashik",
    openFree: "Bepul ochish (7 kunda 1)",
    buyBox: "20 ⭐ ga ochish"
  },
  ru: {
    online: "ОНЛАЙН",
    offline: "ОФФЛАЙН",
    tabs: { chat: "💬 Чат", feed: "📸 Лента", rank: "🏆 Рейтинг", shop: "🛍️ Магазин" },
    respectBtn: "🤝 RESPECT",
    respectSent: "✓ RESPECT отправлен",
    extendDay: "+24ч • 10 ⭐",
    extendThreeDays: "+3д • 25 ⭐",
    expiredLabel: "Истек",
    leftTime: "осталось",
    localRank: "🇺🇿 Локальный",
    globalRank: "🌍 Глобальный",
    weeklyBox: "🎁 Недельный Мега Ящик",
    openFree: "Открыть бесплатно (1 в 7д)",
    buyBox: "Открыть за 20 ⭐"
  },
  en: {
    online: "ONLINE",
    offline: "OFFLINE",
    tabs: { chat: "💬 Chat", feed: "📸 Feed", rank: "🏆 Rank", shop: "🛍️ Shop" },
    respectBtn: "🤝 RESPECT",
    respectSent: "✓ RESPECT sent",
    extendDay: "+24h • 10 ⭐",
    extendThreeDays: "+3d • 25 ⭐",
    expiredLabel: "Expired",
    leftTime: "left",
    localRank: "🇺🇿 Local",
    globalRank: "🌍 Global",
    weeklyBox: "🎁 Weekly Mega Box",
    openFree: "Open Free (1 / 7d)",
    buyBox: "Open for 20 ⭐"
  }
};

function detectLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && I18N[saved]) return saved;
  } catch {}
  const tgLang = (window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code || "").toLowerCase();
  if (tgLang.startsWith("ru")) return "ru";
  if (tgLang.startsWith("en")) return "en";
  return "uz";
}

function formatRemaining(expiresAt, expiredLabel, leftLabel) {
  const diff = (Number(expiresAt) || 0) - Date.now();
  if (diff <= 0) return expiredLabel;
  const totalHours = Math.ceil(diff / (60 * 60 * 1000));
  if (totalHours >= 24) {
    const days = Math.floor(totalHours / 24);
    const hrs = totalHours % 24;
    return `${days}k ${hrs}s ${leftLabel}`;
  }
  return `${totalHours}s ${leftLabel}`;
}

function compressImage(file, maxSize = 480) {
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
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function groupGifts(gifts = []) {
  const map = new Map();
  for (const g of gifts) {
    const prev = map.get(g.id);
    if (prev) prev.count += g.count || 1;
    else map.set(g.id, { ...g, count: g.count || 1 });
  }
  return Array.from(map.values());
}

function renderStars(rank = 1) {
  const n = Math.min(6, Math.max(1, Number(rank) || 1));
  return (
    <div style={{ fontSize: 12, color: "#fbbf24" }}>
      {"★".repeat(n)}
      <span style={{ color: "#475569" }}>{"★".repeat(6 - n)}</span>
    </div>
  );
}

const cardStyle = {
  background: "#131a2a",
  border: "1px solid #23304a",
  borderRadius: 14,
  padding: 14
};

export default function App() {
  const [lang, setLang] = useState(detectLang);
  const t = I18N[lang] || I18N.uz;

  const [tab, setTab] = useState("chat"); // 'chat' | 'feed' | 'rank' | 'shop'
  const [shopTab, setShopTab] = useState("box"); // 'box' | 'frames' | 'gifts' | 'avatars'
  const [rankMode, setRankMode] = useState("local"); // 'local' | 'global'
  const [leaderboard, setLeaderboard] = useState([]);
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

  const [blockedIds, setBlockedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BLOCKED_KEY) || "[]");
    } catch {
      return [];
    }
  });

  const [feedPosts, setFeedPosts] = useState([]);
  const [newPostText, setNewPostText] = useState("");
  const [newPostImage, setNewPostImage] = useState("");
  const [openCommentsId, setOpenCommentsId] = useState(null);
  const [commentInputs, setCommentInputs] = useState({});
  const [boxReward, setBoxReward] = useState(null);

  const [roomId, setRoomId] = useState(null);
  const [partner, setPartner] = useState(null);
  const [sharedInterests, setSharedInterests] = useState([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [notice, setNotice] = useState("");
  const [respectSent, setRespectSent] = useState(false);

  const roomIdRef = useRef(null);
  const chatEndRef = useRef(null);
  const avatarFileRef = useRef(null);
  const postFileRef = useRef(null);

  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {}
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    if (socket.connected) {
      socket.emit("profile:update", { ...profile, blockedIds });
    }
  }, [profile, blockedIds]);

  useEffect(() => {
    localStorage.setItem(BLOCKED_KEY, JSON.stringify(blockedIds));
  }, [blockedIds]);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("profile:update", { ...profile, blockedIds });
    });
    socket.on("disconnect", () => setConnected(false));

    socket.on("feed:init", (posts) => {
      if (Array.isArray(posts)) setFeedPosts(posts);
    });

    socket.on("feed:new", (post) => {
      setFeedPosts((prev) => [post, ...prev.filter((p) => p.id !== post.id)]);
    });

    socket.on("feed:extended", ({ postId, expiresAt }) => {
      setFeedPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, expiresAt } : p)));
    });

    socket.on("feed:updated", ({ postId, likes, comments }) => {
      setFeedPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likes: likes ?? p.likes, comments: comments ?? p.comments } : p))
      );
    });

    socket.on("feed:removed", ({ postId }) => {
      setFeedPosts((prev) => prev.filter((p) => p.id !== postId));
    });

    socket.on("leaderboard:data", ({ list }) => {
      if (Array.isArray(list)) setLeaderboard(list);
    });

    socket.on("respect:received", ({ respect, rating }) => {
      setProfile((prev) => ({
        ...prev,
        respect: typeof respect === "number" ? respect : (prev.respect || 0) + 1,
        rating: typeof rating === "number" ? rating : (prev.rating || 500) + 10
      }));
      setNotice("🤝 Sizga RESPECT berildi! (+10 reyting)");
    });

    socket.on("waiting", () => {
      setChatStatus("searching");
      setNotice("Suhbatdosh qidirilmoqda...");
    });

    socket.on("partner_found", (data) => {
      setRoomId(data.roomId);
      setPartner(data.partnerProfile);
      setSharedInterests(data.sharedInterests || []);
      setMessages([]);
      setRespectSent(false);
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
        prev.map((m) =>
          m.id === msgId ? { ...m, reactions: Array.from(new Set([...(m.reactions || []), emoji])) } : m
        )
      );
    });

    socket.on("gift:received", ({ gift, gifts, rating }) => {
      setProfile((prev) => ({
        ...prev,
        gifts: Array.isArray(gifts) ? gifts : [...(prev.gifts || []), gift],
        rating: typeof rating === "number" ? rating : (prev.rating || 500) + 15
      }));
      setNotice(`🎁 Sizga "${gift.icon} ${gift.name}" sovg'asi keldi!`);
    });

    socket.on("gift:room_event", ({ roomId: r, fromSocketId, gift }) => {
      if (r !== roomIdRef.current) return;
      setMessages((prev) => [
        ...prev,
        {
          id: `gift_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          from: fromSocketId === socket.id ? "me" : "partner",
          text: `🎁 ${gift.icon} ${gift.name}`,
          reactions: []
        }
      ]);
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
      socket.off("feed:extended");
      socket.off("feed:updated");
      socket.off("feed:removed");
      socket.off("leaderboard:data");
      socket.off("respect:received");
      socket.off("waiting");
      socket.off("partner_found");
      socket.off("receive_message");
      socket.off("partner_typing");
      socket.off("receive_reaction");
      socket.off("gift:received");
      socket.off("gift:room_event");
      socket.off("partner_left");
    };
  }, []);

  useEffect(() => {
    if (tab === "rank" && socket.connected) {
      socket.emit("leaderboard:get", { mode: rankMode, country: profile.country || "UZ" });
    }
  }, [tab, rankMode, profile.country, profile.rating, profile.respect]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, partnerTyping]);

  const startSearch = () => {
    socket.emit("find_partner", { ...profile, blockedIds });
  };

  const stopSearchOrLeave = () => {
    socket.emit("stop_search");
    setRoomId(null);
    setPartner(null);
    setChatStatus("idle");
  };

  const blockCurrentPartner = () => {
    if (!partner?.id) return;
    setBlockedIds((prev) => Array.from(new Set([...prev, partner.id])));
    stopSearchOrLeave();
    setNotice("Foydalanuvchi bloklandi.");
  };

  const sendRespect = () => {
    if (!roomId || respectSent) return;
    setRespectSent(true);
    setProfile((prev) => ({ ...prev, rating: (prev.rating || 500) + 5 }));
    socket.emit("respect:send", { roomId });
  };

  const publishPost = (e) => {
    e.preventDefault();
    if (!newPostText.trim() && !newPostImage) {
      setNotice("Matn yoki rasm kiriting (post 24 soat turadi).");
      return;
    }
    socket.emit("feed:create", { text: newPostText, image: newPostImage, profile });
    setNewPostText("");
    setNewPostImage("");
    setNotice("Post 24 soatga joylandi!");
  };

  const extendPostDuration = (postId, costStars, extraMs) => {
    if ((profile.stars || 0) < costStars) {
      setNotice(`⭐ Yetarli Stars yo'q (${costStars} ⭐ kerak).`);
      return;
    }
    setProfile((prev) => ({ ...prev, stars: (prev.stars || 0) - costStars }));
    socket.emit("feed:extend", { postId, extraMs });
    setNotice("✅ Post muddati uzaytirildi!");
  };

  const sendComment = (e, postId) => {
    e.preventDefault();
    const txt = (commentInputs[postId] || "").trim();
    if (!txt) return;
    socket.emit("feed:comment", { postId, text: txt });
    setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
    setOpenCommentsId(postId);
  };

  const lastFreeBox = Number(profile.lastFreeBoxAt || 0);
  const canOpenFreeBox = !lastFreeBox || Date.now() - lastFreeBox >= WEEK_MS;
  const daysLeftForBox = Math.max(1, Math.ceil((WEEK_MS - (Date.now() - lastFreeBox)) / DAY_MS));

  const openMegaBox = (isFree) => {
    if (isFree) {
      if (!canOpenFreeBox) return;
      setProfile((prev) => ({ ...prev, lastFreeBoxAt: Date.now() }));
    } else {
      if ((profile.stars || 0) < 20) {
        setNotice("⭐ Yetarli Stars yo'q (20 ⭐ kerak).");
        return;
      }
      setProfile((prev) => ({ ...prev, stars: (prev.stars || 0) - 20 }));
    }

    const r = Math.random();
    if (r < 0.55) {
      setProfile((prev) => ({ ...prev, rating: (prev.rating || 500) + 30 }));
      setBoxReward({ icon: "🏆", title: "+30 Reyting", rarity: "1★–2★" });
    } else if (r < 0.88) {
      const g = GIFTS_CATALOG.find((x) => x.id === "gift_trophy") || GIFTS_CATALOG[0];
      setProfile((prev) => ({
        ...prev,
        rating: (prev.rating || 500) + 45,
        gifts: [...(prev.gifts || []), g]
      }));
      setBoxReward({ icon: g.icon, title: g.name, rarity: "4★–5★" });
    } else {
      const fr = FRAMES_CATALOG.find((x) => x.id === "fr_frost_crystal") || FRAMES_CATALOG[1];
      setProfile((prev) => ({
        ...prev,
        rating: (prev.rating || 500) + 90,
        ownedIds: Array.from(new Set([...(prev.ownedIds || []), fr.id])),
        frameId: fr.id
      }));
      setBoxReward({ icon: "❄️", title: fr.name, rarity: "5★–6★" });
    }
  };

  const handleFrameAction = (fr) => {
    const owned = profile.ownedIds?.includes(fr.id) || fr.priceStars === 0;
    if (owned) {
      setProfile((prev) => ({ ...prev, frameId: fr.id }));
      return;
    }
    if ((profile.stars || 0) < fr.priceStars) {
      setNotice(`⭐ ${fr.priceStars} Stars kerak.`);
      return;
    }
    setProfile((prev) => ({
      ...prev,
      stars: (prev.stars || 0) - fr.priceStars,
      ownedIds: Array.from(new Set([...(prev.ownedIds || []), fr.id])),
      frameId: fr.id,
      rating: (prev.rating || 500) + 15
    }));
  };

  const handleAvatarAction = (av) => {
    const owned = profile.ownedIds?.includes(av.id) || av.priceStars === 0;
    if (owned) {
      setProfile((prev) => ({ ...prev, avatarId: av.id, customAvatar: "" }));
      return;
    }
    if ((profile.stars || 0) < av.priceStars) {
      setNotice(`⭐ ${av.priceStars} Stars kerak.`);
      return;
    }
    setProfile((prev) => ({
      ...prev,
      stars: (prev.stars || 0) - av.priceStars,
      ownedIds: Array.from(new Set([...(prev.ownedIds || []), av.id])),
      avatarId: av.id,
      customAvatar: "",
      rating: (prev.rating || 500) + 15
    }));
  };

  const handleGiftAction = (g) => {
    if ((profile.stars || 0) < g.priceStars) {
      setNotice(`⭐ ${g.priceStars} Stars kerak.`);
      return;
    }
    setProfile((prev) => ({
      ...prev,
      stars: (prev.stars || 0) - g.priceStars,
      gifts: [...(prev.gifts || []), g],
      rating: (prev.rating || 500) + 10
    }));
    if (chatStatus === "chatting" && partner?.id) {
      socket.emit("gift:send", { targetSocketId: partner.id, roomId, gift: g });
    }
  };

  // --- CHAT EKRANI ---
  if (chatStatus === "chatting" && partner) {
    return (
      <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 14, fontFamily: "sans-serif" }}>
        <div style={{ maxWidth: 460, margin: "0 auto" }}>
          <div style={{ ...cardStyle, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <AvatarWithFrame avatarId={partner.avatarId} frameId={partner.frameId} customAvatar={partner.customAvatar} size={58} />
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>
                  Anonim • {partner.age} yosh {(partner.respect || 0) >= 10 ? "🏅" : ""}
                </div>
                <div style={{ fontSize: 11, color: "#94a3b8" }}>{partner.interests?.join(" • ")}</div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <button
                onClick={sendRespect}
                disabled={respectSent}
                style={{
                  background: respectSent ? "#1e293b" : "#f59e0b",
                  color: respectSent ? "#fbbf24" : "#0b0f17",
                  border: "none",
                  padding: "6px 9px",
                  borderRadius: 8,
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: respectSent ? "default" : "pointer"
                }}
              >
                {respectSent ? t.respectSent : t.respectBtn}
              </button>
              <div style={{ display: "flex", gap: 4 }}>
                <button onClick={startSearch} style={{ background: "#1e293b", color: "#fff", border: "1px solid #334155", padding: "5px 8px", borderRadius: 7, fontSize: 11 }}>
                  Keyingisi
                </button>
                <button onClick={stopSearchOrLeave} style={{ background: "#450a0a", color: "#fca5a5", border: "1px solid #7f1d1d", padding: "5px 8px", borderRadius: 7, fontSize: 11 }}>
                  Chiqish
                </button>
              </div>
            </div>
          </div>

          <div style={{ ...cardStyle, height: 320, overflowY: "auto", marginTop: 10, display: "flex", flexDirection: "column", gap: 10 }}>
            {messages.length === 0 && (
              <div style={{ textAlign: "center", color: "#64748b", marginTop: 25, fontSize: 12 }}>
                {ICEBREAKERS.slice(0, 3).map((q, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      socket.emit("send_message", { roomId, text: q });
                      setMessages((p) => [...p, { id: `m_${Date.now()}_${i}`, from: "me", text: q, reactions: [] }]);
                    }}
                    style={{ display: "block", width: "100%", marginBottom: 6, background: "#0e1422", color: "#cbd5e1", border: "1px solid #23304a", borderRadius: 8, padding: 8, fontSize: 12 }}
                  >
                    💬 {q}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} style={{ alignSelf: m.from === "me" ? "flex-end" : "flex-start", maxWidth: "82%" }}>
                <div style={{ background: m.from === "me" ? "#2563eb" : "#1e293b", padding: "9px 12px", borderRadius: 12, fontSize: 14 }}>
                  {m.text}
                </div>
                {m.from === "partner" && (
                  <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                    {["🔥", "😂", "❤️"].map((em) => (
                      <button
                        key={em}
                        onClick={() => {
                          socket.emit("send_reaction", { roomId, msgId: m.id, emoji: em });
                          setMessages((prev) =>
                            prev.map((x) => (x.id === m.id ? { ...x, reactions: Array.from(new Set([...(x.reactions || []), em])) } : x))
                          );
                        }}
                        style={{ background: "transparent", border: "1px solid #1e293b", borderRadius: 6, padding: "1px 5px", fontSize: 11 }}
                      >
                        {em}
                      </button>
                    ))}
                    {m.reactions?.length > 0 && <span style={{ fontSize: 12 }}>{m.reactions.join(" ")}</span>}
                  </div>
                )}
              </div>
            ))}
            {partnerTyping && <div style={{ fontSize: 12, color: "#94a3b8" }}>Yozmoqda...</div>}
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
              placeholder="Xabar..."
              style={{ flex: 1, padding: "11px 12px", borderRadius: 10, border: "1px solid #23304a", background: "#131a2a", color: "#fff" }}
            />
            <button type="submit" style={{ padding: "11px 15px", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", fontWeight: 700 }}>
              ➤
            </button>
          </form>

          <div style={{ marginTop: 8, textAlign: "right" }}>
            <button onClick={blockCurrentPartner} style={{ background: "transparent", border: "none", color: "#f87171", fontSize: 12 }}>
              🚫 Bloklash
            </button>
          </div>
        </div>
      </div>
    );
  }

  const visibleFeed = feedPosts.filter((p) => !blockedIds.includes(p.authorSocketId));
  const rankingList = [...leaderboard.filter((x) => x.id !== socket.id), {
    id: socket.id || "me",
    name: "Siz (Anonim)",
    country: profile.country || "UZ",
    rating: profile.rating || 500,
    respect: profile.respect || 0,
    badge: (profile.respect || 0) >= 10 ? "🏅" : "👻"
  }]
    .filter((u) => rankMode === "global" || (u.country || "UZ") === (profile.country || "UZ"))
    .sort((a, b) => b.rating - a.rating);

  const groupedGifts = groupGifts(profile.gifts || []);

  return (
    <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 14, fontFamily: "sans-serif" }}>
      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        {/* HEADER */}
        <div style={{ ...cardStyle, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
          <GhostLogo size={32} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              style={{ background: "#0e1422", color: "#38bdf8", border: "1px solid #23304a", borderRadius: 7, padding: "3px 6px", fontSize: 11, fontWeight: 800 }}
            >
              <option value="uz">UZ</option>
              <option value="ru">RU</option>
              <option value="en">EN</option>
            </select>
            <span style={{ fontSize: 12, color: "#fbbf24", fontWeight: 800 }}>⭐ {profile.stars || 0}</span>
            <span style={{ fontSize: 11, color: connected ? "#4ade80" : "#f87171", fontWeight: 700 }}>
              ● {connected ? t.online : t.offline}
            </span>
          </div>
        </div>

        {/* 4 TA ASOSIY TAB */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 6, marginTop: 10 }}>
          {Object.entries(t.tabs).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              style={{
                padding: "9px 4px",
                borderRadius: 10,
                border: tab === key ? "1px solid #38bdf8" : "1px solid #23304a",
                background: tab === key ? "#1d4ed8" : "#131a2a",
                color: "#fff",
                fontWeight: 700,
                fontSize: 11,
                cursor: "pointer"
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {notice && (
          <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 10, background: "#172554", border: "1px solid #1d4ed8", color: "#93c5fd", fontSize: 12 }}>
            {notice}
          </div>
        )}

        {/* 1. CHAT + PROFIL */}
        {tab === "chat" && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={cardStyle}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div>
                  <AvatarWithFrame avatarId={profile.avatarId} frameId={profile.frameId} customAvatar={profile.customAvatar} size={74} />
                  <input
                    ref={avatarFileRef}
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const img = await compressImage(file, 220);
                      setProfile((p) => ({ ...p, customAvatar: img }));
                    }}
                  />
                  <button
                    onClick={() => avatarFileRef.current?.click()}
                    style={{ marginTop: 5, width: "100%", padding: 3, borderRadius: 6, border: "1px solid #334155", background: "#1e293b", color: "#cbd5e1", fontSize: 10 }}
                  >
                    📷 Rasm
                  </button>
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    Anonim • {profile.age} yosh {(profile.respect || 0) >= 10 ? "🏅" : ""}
                  </div>
                  <div style={{ fontSize: 11, color: "#fbbf24", fontWeight: 700, marginTop: 2 }}>
                    🏆 {profile.rating || 500} • 🤝 {profile.respect || 0} RESPECT
                  </div>
                  <input
                    value={profile.bio}
                    onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value.slice(0, 120) }))}
                    placeholder="Qisqa bio..."
                    style={{ width: "100%", marginTop: 6, padding: "7px 9px", borderRadius: 8, border: "1px solid #23304a", background: "#0e1422", color: "#fff", fontSize: 12, boxSizing: "border-box" }}
                  />
                </div>
              </div>

              {groupedGifts.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  {groupedGifts.map((g) => (
                    <span key={g.id} style={{ fontSize: 11, background: "#1e293b", padding: "3px 8px", borderRadius: 7 }}>
                      {g.icon} {g.name} x{g.count}
                    </span>
                  ))}
                </div>
              )}

              <div style={{ marginTop: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span>Yosh: <strong>{profile.age}</strong></span>
                  <label style={{ fontSize: 11, color: "#94a3b8" }}>
                    <input
                      type="checkbox"
                      checked={profile.nearAgeOnly}
                      onChange={(e) => setProfile((p) => ({ ...p, nearAgeOnly: e.target.checked }))}
                    />{" "}
                    Yaqin yosh (±3)
                  </label>
                </div>
                <input
                  type="range"
                  min={14}
                  max={45}
                  value={profile.age}
                  onChange={(e) => setProfile((p) => ({ ...p, age: Number(e.target.value) }))}
                  style={{ width: "100%", marginTop: 4 }}
                />
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                {INTEREST_TAGS.slice(0, 8).map((item) => {
                  const label = `${item.icon} ${item.label}`;
                  const active = profile.interests.includes(label);
                  return (
                    <button
                      key={item.id}
                      onClick={() =>
                        setProfile((prev) => {
                          if (prev.interests.includes(label)) {
                            return { ...prev, interests: prev.interests.filter((x) => x !== label) };
                          }
                          if (prev.interests.length >= 4) return prev;
                          return { ...prev, interests: [...prev.interests, label] };
                        })
                      }
                      style={{
                        padding: "6px 9px",
                        borderRadius: 8,
                        border: active ? "1px solid #06b6d4" : "1px solid #23304a",
                        background: active ? "#164e63" : "#0e1422",
                        color: "#fff",
                        fontSize: 11
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {chatStatus === "searching" ? (
              <button
                onClick={stopSearchOrLeave}
                style={{ width: "100%", padding: 14, borderRadius: 12, border: "1px solid #b45309", background: "#451a03", color: "#fde68a", fontWeight: 800 }}
              >
                Qidirilmoqda... (Bekor qilish)
              </button>
            ) : (
              <button
                onClick={startSearch}
                style={{ width: "100%", padding: 14, borderRadius: 12, border: "none", background: "linear-gradient(90deg, #2563eb, #06b6d4)", color: "#fff", fontWeight: 900, fontSize: 14, cursor: "pointer" }}
              >
                🚀 SUHBATDOSH TOPISH
              </button>
            )}
          </div>
        )}

        {/* 2. 24 SOATLIK TASMA + STARS UZAYTIRISH */}
        {tab === "feed" && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
            <form onSubmit={publishPost} style={cardStyle}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#38bdf8", marginBottom: 6 }}>
                ⏳ Post 24 soat turadi (Stars bilan uzaytirish mumkin)
              </div>
              <textarea
                value={newPostText}
                onChange={(e) => setNewPostText(e.target.value.slice(0, 220))}
                placeholder="Nimadir yozing..."
                rows={2}
                style={{ width: "100%", padding: 8, borderRadius: 9, border: "1px solid #23304a", background: "#0e1422", color: "#fff", fontSize: 12, boxSizing: "border-box" }}
              />
              {newPostImage && (
                <img src={newPostImage} alt="preview" style={{ width: "100%", maxHeight: 180, objectFit: "cover", borderRadius: 9, marginTop: 8 }} />
              )}
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                <input
                  ref={postFileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const img = await compressImage(file, 500);
                    setNewPostImage(img);
                  }}
                />
                <button type="button" onClick={() => postFileRef.current?.click()} style={{ padding: "7px 11px", borderRadius: 8, border: "1px solid #334155", background: "#1e293b", color: "#fff", fontSize: 11 }}>
                  🖼️ Rasm
                </button>
                <button type="submit" style={{ padding: "7px 14px", borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontWeight: 700, fontSize: 12 }}>
                  Joylashtirish (24s)
                </button>
              </div>
            </form>

            {visibleFeed.map((post) => {
              const liked = post.likes?.includes(socket.id);
              const isMine = post.authorSocketId === socket.id;
              const comments = post.comments || [];
              const commentsOpen = openCommentsId === post.id;

              return (
                <div key={post.id} style={cardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                      <AvatarWithFrame avatarId={post.avatarId} frameId={post.frameId} customAvatar={post.customAvatar} size={46} />
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 13 }}>
                          {post.authorName} • {post.age} yosh {(post.respect || 0) >= 10 ? "🏅" : ""}
                        </div>
                        <div style={{ fontSize: 10, color: "#fbbf24" }}>
                          ⏳ {formatRemaining(post.expiresAt, t.expiredLabel, t.leftTime)}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        socket.emit("feed:report", { postId: post.id });
                        setNotice("Shikoyat yuborildi.");
                      }}
                      style={{ background: "transparent", border: "none", color: "#64748b", fontSize: 12 }}
                    >
                      🚩
                    </button>
                  </div>

                  {post.text && <div style={{ marginTop: 9, fontSize: 13 }}>{post.text}</div>}
                  {post.image && (
                    <img src={post.image} alt="post" style={{ width: "100%", maxHeight: 240, objectFit: "cover", borderRadius: 10, marginTop: 9 }} />
                  )}

                  {isMine && (
                    <div style={{ display: "flex", gap: 6, marginTop: 9 }}>
                      <button
                        onClick={() => extendPostDuration(post.id, 10, DAY_MS)}
                        style={{ flex: 1, padding: "6px", borderRadius: 8, border: "1px solid #d97706", background: "#451a03", color: "#fde68a", fontSize: 11, fontWeight: 700 }}
                      >
                        {t.extendDay}
                      </button>
                      <button
                        onClick={() => extendPostDuration(post.id, 25, 3 * DAY_MS)}
                        style={{ flex: 1, padding: "6px", borderRadius: 8, border: "1px solid #f59e0b", background: "#78350f", color: "#fef08a", fontSize: 11, fontWeight: 800 }}
                      >
                        {t.extendThreeDays}
                      </button>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 8, marginTop: 10, paddingTop: 8, borderTop: "1px solid #1e293b" }}>
                    <button
                      onClick={() => socket.emit("feed:like", { postId: post.id })}
                      style={{ padding: "5px 10px", borderRadius: 8, border: "1px solid #334155", background: liked ? "#450a0a" : "#0e1422", color: "#fff", fontSize: 11 }}
                    >
                      ❤️ {post.likes?.length || 0}
                    </button>
                    <button
                      onClick={() => setOpenCommentsId(commentsOpen ? null : post.id)}
                      style={{ padding: "5px 10px", borderRadius: 8, border: "1px solid #334155", background: "#0e1422", color: "#fff", fontSize: 11 }}
                    >
                      💬 {comments.length}
                    </button>
                  </div>

                  {commentsOpen && (
                    <div style={{ marginTop: 8 }}>
                      {comments.map((c) => (
                        <div key={c.id} style={{ padding: "5px 8px", borderRadius: 7, background: "#0e1422", fontSize: 12, marginBottom: 4 }}>
                          {c.text}
                        </div>
                      ))}
                      <form onSubmit={(e) => sendComment(e, post.id)} style={{ display: "flex", gap: 6, marginTop: 6 }}>
                        <input
                          value={commentInputs[post.id] || ""}
                          onChange={(e) => setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value.slice(0, 160) }))}
                          placeholder="Sharh..."
                          style={{ flex: 1, padding: "6px 8px", borderRadius: 7, border: "1px solid #23304a", background: "#0e1422", color: "#fff", fontSize: 12 }}
                        />
                        <button type="submit" style={{ padding: "6px 10px", borderRadius: 7, border: "none", background: "#0284c7", color: "#fff", fontSize: 11, fontWeight: 700 }}>
                          ➤
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 3. REYTING (MAHALLIY / GLOBAL) */}
        {tab === "rank" && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button
                onClick={() => setRankMode("local")}
                style={{ padding: 9, borderRadius: 9, border: "1px solid #334155", background: rankMode === "local" ? "#0284c7" : "#131a2a", color: "#fff", fontWeight: 700, fontSize: 12 }}
              >
                {t.localRank}
              </button>
              <button
                onClick={() => setRankMode("global")}
                style={{ padding: 9, borderRadius: 9, border: "1px solid #334155", background: rankMode === "global" ? "#7e22ce" : "#131a2a", color: "#fff", fontWeight: 700, fontSize: 12 }}
              >
                {t.globalRank}
              </button>
            </div>

            {rankingList.map((u, i) => (
              <div key={u.id} style={{ ...cardStyle, padding: 11, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13 }}>
                    #{i + 1} {u.name} {u.badge}
                  </div>
                  <div style={{ fontSize: 11, color: "#94a3b8" }}>
                    {u.country} • 🤝 {u.respect} RESPECT
                  </div>
                </div>
                <div style={{ fontWeight: 900, color: "#fbbf24" }}>🏆 {u.rating}</div>
              </div>
            ))}
          </div>
        )}

        {/* 4. MAGAZIN + HAFTALIK MEGA YASHIK */}
        {tab === "shop" && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 5 }}>
              {[
                { id: "box", label: "🎁 Yashik" },
                { id: "frames", label: "🖼️ Ramka" },
                { id: "gifts", label: "🏆 Sovg'a" },
                { id: "avatars", label: "🎭 Avatar" }
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setShopTab(s.id)}
                  style={{ padding: 7, borderRadius: 8, border: "1px solid #23304a", background: shopTab === s.id ? "#d97706" : "#131a2a", color: "#fff", fontWeight: 700, fontSize: 11 }}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {shopTab === "box" && (
              <div style={{ ...cardStyle, border: "1px solid #f59e0b", textAlign: "center", padding: 18 }}>
                <div style={{ fontSize: 48 }}>🎁</div>
                <div style={{ fontWeight: 900, fontSize: 17, color: "#fbbf24", marginTop: 6 }}>{t.weeklyBox}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 14 }}>
                  <button
                    onClick={() => openMegaBox(true)}
                    disabled={!canOpenFreeBox}
                    style={{ padding: 12, borderRadius: 10, border: "none", background: canOpenFreeBox ? "#10b981" : "#1e293b", color: canOpenFreeBox ? "#06131a" : "#94a3b8", fontWeight: 800 }}
                  >
                    {canOpenFreeBox ? t.openFree : `⏳ ${daysLeftForBox} kun qoldi`}
                  </button>
                  <button
                    onClick={() => openMegaBox(false)}
                    style={{ padding: 12, borderRadius: 10, border: "none", background: "#f59e0b", color: "#0b0f17", fontWeight: 900 }}
                  >
                    {t.buyBox}
                  </button>
                </div>
              </div>
            )}

            {shopTab === "frames" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {FRAMES_CATALOG.map((fr) => {
                  const owned = profile.ownedIds?.includes(fr.id) || fr.priceStars === 0;
                  const active = profile.frameId === fr.id;
                  return (
                    <div key={fr.id} style={{ ...cardStyle, textAlign: "center" }}>
                      <div style={{ display: "flex", justifyContent: "center" }}>
                        <AvatarWithFrame avatarId={profile.avatarId} frameId={fr.id} customAvatar={profile.customAvatar} size={56} />
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 12, marginTop: 6 }}>{fr.name}</div>
                      {renderStars(fr.starsRank)}
                      <button
                        onClick={() => handleFrameAction(fr)}
                        style={{ width: "100%", marginTop: 8, padding: 7, borderRadius: 8, border: "none", background: active ? "#16a34a" : owned ? "#2563eb" : "#d97706", color: "#fff", fontWeight: 700, fontSize: 11 }}
                      >
                        {active ? "✓ Taqilgan" : owned ? "Taqish" : `${fr.priceStars} ⭐`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {shopTab === "gifts" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {GIFTS_CATALOG.map((g) => (
                  <div key={g.id} style={cardStyle}>
                    <div style={{ fontSize: 24 }}>{g.icon}</div>
                    <div style={{ fontWeight: 700, fontSize: 12 }}>{g.name}</div>
                    {renderStars(g.starsRank)}
                    <button
                      onClick={() => handleGiftAction(g)}
                      style={{ width: "100%", marginTop: 8, padding: 7, borderRadius: 8, border: "none", background: "#d97706", color: "#fff", fontWeight: 700, fontSize: 11 }}
                    >
                      Olish • {g.priceStars} ⭐
                    </button>
                  </div>
                ))}
              </div>
            )}

            {shopTab === "avatars" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {AVATARS_CATALOG.map((av) => {
                  const owned = profile.ownedIds?.includes(av.id) || av.priceStars === 0;
                  const active = !profile.customAvatar && profile.avatarId === av.id;
                  return (
                    <div key={av.id} style={{ ...cardStyle, textAlign: "center" }}>
                      <div style={{ fontSize: 28 }}>{av.icon}</div>
                      <div style={{ fontWeight: 700, fontSize: 12 }}>{av.name}</div>
                      {renderStars(av.starsRank)}
                      <button
                        onClick={() => handleAvatarAction(av)}
                        style={{ width: "100%", marginTop: 8, padding: 7, borderRadius: 8, border: "none", background: active ? "#16a34a" : owned ? "#2563eb" : "#d97706", color: "#fff", fontWeight: 700, fontSize: 11 }}
                      >
                        {active ? "✓ Tanlangan" : owned ? "Tanlash" : `${av.priceStars} ⭐`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {boxReward && (
          <div
            onClick={() => setBoxReward(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 70 }}
          >
            <div onClick={(e) => e.stopPropagation()} style={{ ...cardStyle, maxWidth: 320, width: "100%", textAlign: "center", border: "1px solid #fbbf24" }}>
              <div style={{ fontSize: 11, color: "#fbbf24", fontWeight: 800 }}>{boxReward.rarity}</div>
              <div style={{ fontSize: 48, margin: "10px 0" }}>{boxReward.icon}</div>
              <div style={{ fontWeight: 900, fontSize: 16 }}>{boxReward.title}</div>
              <button
                onClick={() => setBoxReward(null)}
                style={{ width: "100%", marginTop: 12, padding: 9, borderRadius: 8, border: "none", background: "#fbbf24", color: "#0b0f17", fontWeight: 800 }}
              >
                OK
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
