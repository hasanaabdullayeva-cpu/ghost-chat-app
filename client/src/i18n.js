import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { AVATARS, FRAMES, ICEBREAKERS, INTEREST_TAGS } from "./data/catalog";
import { AvatarWithFrame } from "./components/AvatarWithFrame";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3001";
const socket = io(SOCKET_URL);
const STORAGE_KEY = "ghost_roulette_state_v2";
const FRIENDS_KEY = "ghost_roulette_friends_v1";
const LANG_KEY = "ghost_roulette_lang_v1";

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

const I18N = {
  uz: {
    online: "Online",
    offline: "Server offline",
    claim: "+15 ⭐",
    claimed: "Olindi",
    shop: "Do'kon",
    friends: "Do'stlar",
    back: "← Ortga",
    preview: "Joriy ko'rinish (Preview)",
    pubgFrames: "PUBG Uslubidagi Ramkalar",
    exclusiveAvatars: "Eksklyuziv Avatarlar",
    free: "Bepul",
    active: "Faol",
    equip: "Kiyish",
    unlock: "Ochish",
    avatarPhoto: "Avatar rasmi",
    uploadPhoto: "Rasm yuklash",
    removePhoto: "O'chirish",
    yourAge: "Yoshingiz",
    interestsTitle: "Qiziqishlar (maks. 3 ta)",
    findPartner: "Suhbatdosh topish",
    searchingBtn: "Qidirilmoqda... (Bekor qilish)",
    searchingNotice: "Suhbatdosh qidirilmoqda...",
    partnerLeft: "Suhbatdosh suhbatdan chiqdi.",
    noServer: "Serverga ulanmagan! Server manzili yoki ulanishni tekshir.",
    onlyImage: "Faqat rasm fayl tanlang.",
    photoSet: "Rasm avatarga o'rnatildi!",
    photoErr: "Rasmni o'qishda xato chiqdi.",
    photoRemoved: "O'z rasm o'chirildi, standart avatar qoldi.",
    dailyClaimed: "Kunlik bonus: +15 ⭐ hisobingizga qo'shildi!",
    notEnoughStars: "Stars yetarli emas!",
    equipped: "faollashtirildi.",
    unlocked: "ochildi va faollashtirildi!",
    anon: "Anonim",
    noInterests: "Qiziqish yo'q",
    next: "Next",
    leave: "Chiqish",
    sharedInterest: "Umumiy qiziqish:",
    startPrompt: "Suhbat boshlandi! Tayyor savol bilan gap boshla:",
    typing: "Suhbatdosh yozmoqda...",
    placeholder: "Xabar yozing...",
    send: "Yuborish",
    friendBtn: "Do'stlashish",
    friendPending: "So'rov yuborildi...",
    friendsDone: "Do'stlar",
    friendPrompt: "Suhbatdoshingiz siz bilan do'stlashmoqchi. Rozimisiz?",
    accept: "Ha, roziman",
    decline: "Yo'q",
    friendAccepted: "Siz do'stlashdingiz! Suhbatdosh ro'yxatga saqlandi.",
    friendDeclined: "Do'stlik taklifi rad etildi. Chat davom etaveradi.",
    noFriends: "Hali saqlangan do'stlar yo'q.",
    savedPartner: "Saqlangan suhbatdosh"
  },
  en: {
    online: "Online",
    offline: "Server offline",
    claim: "+15 ⭐",
    claimed: "Claimed",
    shop: "Shop",
    friends: "Friends",
    back: "← Back",
    preview: "Current Look (Preview)",
    pubgFrames: "PUBG-Style Frames",
    exclusiveAvatars: "Exclusive Avatars",
    free: "Free",
    active: "Active",
    equip: "Equip",
    unlock: "Unlock",
    avatarPhoto: "Avatar Photo",
    uploadPhoto: "Upload Photo",
    removePhoto: "Remove",
    yourAge: "Your Age",
    interestsTitle: "Interests (max 3)",
    findPartner: "Find Partner",
    searchingBtn: "Searching... (Cancel)",
    searchingNotice: "Searching for a partner...",
    partnerLeft: "Partner left the chat.",
    noServer: "Not connected to server! Check server URL or connection.",
    onlyImage: "Please select an image file only.",
    photoSet: "Photo set as avatar!",
    photoErr: "Failed to read the image.",
    photoRemoved: "Custom photo removed, default avatar restored.",
    dailyClaimed: "Daily bonus: +15 ⭐ added to your balance!",
    notEnoughStars: "Not enough Stars!",
    equipped: "equipped.",
    unlocked: "unlocked and equipped!",
    anon: "Anonymous",
    noInterests: "No interests",
    next: "Next",
    leave: "Leave",
    sharedInterest: "Shared interest:",
    startPrompt: "Chat started! Break the ice with a quick question:",
    typing: "Partner is typing...",
    placeholder: "Type a message...",
    send: "Send",
    friendBtn: "Add Friend",
    friendPending: "Request sent...",
    friendsDone: "Friends",
    friendPrompt: "Your partner wants to become friends. Do you agree?",
    accept: "Yes, I agree",
    decline: "No",
    friendAccepted: "You are now friends! Partner saved to your list.",
    friendDeclined: "Friend request declined. Chat can continue.",
    noFriends: "No saved friends yet.",
    savedPartner: "Saved partner"
  },
  ru: {
    online: "Online",
    offline: "Сервер оффлайн",
    claim: "+15 ⭐",
    claimed: "Получено",
    shop: "Магазин",
    friends: "Друзья",
    back: "← Назад",
    preview: "Текущий вид (Preview)",
    pubgFrames: "Рамки в стиле PUBG",
    exclusiveAvatars: "Эксклюзивные аватары",
    free: "Бесплатно",
    active: "Активно",
    equip: "Надеть",
    unlock: "Открыть",
    avatarPhoto: "Фото аватара",
    uploadPhoto: "Загрузить фото",
    removePhoto: "Удалить",
    yourAge: "Ваш возраст",
    interestsTitle: "Интересы (макс. 3)",
    findPartner: "Найти собеседника",
    searchingBtn: "Поиск... (Отмена)",
    searchingNotice: "Ищем собеседника...",
    partnerLeft: "Собеседник вышел из чата.",
    noServer: "Нет подключения к серверу! Проверьте адрес или сеть.",
    onlyImage: "Выберите только файл изображения.",
    photoSet: "Фото установлено на аватар!",
    photoErr: "Ошибка при чтении изображения.",
    photoRemoved: "Своё фото удалено, выбран стандартный аватар.",
    dailyClaimed: "Ежедневный бонус: +15 ⭐ начислено!",
    notEnoughStars: "Недостаточно Stars!",
    equipped: "активировано.",
    unlocked: "открыто и активировано!",
    anon: "Аноним",
    noInterests: "Нет интересов",
    next: "Next",
    leave: "Выйти",
    sharedInterest: "Общий интерес:",
    startPrompt: "Чат начался! Начни разговор с готового вопроса:",
    typing: "Собеседник печатает...",
    placeholder: "Введите сообщение...",
    send: "Отправить",
    friendBtn: "Подружиться",
    friendPending: "Запрос отправлен...",
    friendsDone: "Друзья",
    friendPrompt: "Собеседник хочет подружиться. Вы согласны?",
    accept: "Да, согласен",
    decline: "Нет",
    friendAccepted: "Вы подружились! Собеседник сохранён в списке.",
    friendDeclined: "Запрос отклонён. Чат можно продолжать.",
    noFriends: "Сохранённых друзей пока нет.",
    savedPartner: "Сохранённый собеседник"
  }
};

function getInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && I18N[saved]) return saved;
  } catch {
    // e'tiborsiz qoldiramiz
  }
  const tgLang = window?.Telegram?.WebApp?.initDataUnsafe?.user?.language_code?.toLowerCase() || "";
  if (tgLang.startsWith("ru")) return "ru";
  if (tgLang.startsWith("en")) return "en";
  return "uz";
}

function loadInitialProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function loadInitialFriends() {
  try {
    const raw = localStorage.getItem(FRIENDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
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
  const [lang, setLang] = useState(getInitialLang);
  const t = I18N[lang] || I18N.uz;

  const [screen, setScreen] = useState("home"); // 'home' | 'shop' | 'friends'
  const [chatStatus, setChatStatus] = useState("idle"); // 'idle' | 'searching' | 'chatting'
  const [connected, setConnected] = useState(socket.connected);

  const [profile, setProfile] = useState(loadInitialProfile);
  const [friends, setFriends] = useState(loadInitialFriends);
  const [friendStatus, setFriendStatus] = useState("idle"); // 'idle' | 'pending' | 'accepted' | 'declined'
  const [incomingFriendReq, setIncomingFriendReq] = useState(null); // { roomId, fromId } | null

  const [roomId, setRoomId] = useState(null);
  const [partner, setPartner] = useState(null);
  const [sharedInterests, setSharedInterests] = useState([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [notice, setNotice] = useState("");

  const roomIdRef = useRef(null);
  const partnerRef = useRef(null);
  const langRef = useRef(lang);
  const chatEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  useEffect(() => {
    partnerRef.current = partner;
  }, [partner]);

  useEffect(() => {
    langRef.current = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // e'tiborsiz qoldiramiz
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // storage cheklansa e'tiborsiz qoldiramiz
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
    } catch {
      // storage cheklansa e'tiborsiz qoldiramiz
    }
  }, [friends]);

  const saveFriendToList = (friendInfo) => {
    const p = partnerRef.current;
    const id = friendInfo?.id || p?.id || `friend_${Date.now()}`;
    const entry = {
      id,
      age: p?.age || t.anon,
      interests: Array.isArray(p?.interests) ? p.interests : [],
      avatarId: p?.avatarId || "av_default",
      frameId: p?.frameId || "fr_none",
      customAvatar: p?.customAvatar || "",
      lang,
      addedAt: friendInfo?.addedAt || Date.now()
    };

    setFriends((prev) => {
      const exists = prev.some((item) => item.id === entry.id);
      if (exists) {
        return prev.map((item) => (item.id === entry.id ? { ...item, ...entry } : item));
      }
      return [entry, ...prev];
    });
  };

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    socket.on("waiting", () => {
      const cur = I18N[langRef.current] || I18N.uz;
      setRoomId(null);
      setPartner(null);
      setSharedInterests([]);
      setPartnerTyping(false);
      setFriendStatus("idle");
      setIncomingFriendReq(null);
      setChatStatus("searching");
      setNotice(cur.searchingNotice);
    });

    socket.on("partner_found", (data) => {
      setRoomId(data.roomId);
      setPartner(data.partnerProfile);
      setSharedInterests(Array.isArray(data.sharedInterests) ? data.sharedInterests : []);
      setPartnerTyping(false);
      setFriendStatus("idle");
      setIncomingFriendReq(null);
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

    socket.on("friend:incoming", (payload) => {
      if (payload?.roomId && roomIdRef.current && payload.roomId !== roomIdRef.current) return;
      setIncomingFriendReq({
        roomId: payload?.roomId || roomIdRef.current || null,
        fromId: payload?.fromId || null
      });
    });

    socket.on("friend:result", ({ accepted, friend }) => {
      const cur = I18N[langRef.current] || I18N.uz;
      setIncomingFriendReq(null);
      if (accepted) {
        setFriendStatus("accepted");
        saveFriendToList(friend);
        setNotice(cur.friendAccepted);
      } else {
        setFriendStatus("declined");
        setNotice(cur.friendDeclined);
      }
    });

    socket.on("partner_left", () => {
      const cur = I18N[langRef.current] || I18N.uz;
      setRoomId(null);
      setPartner(null);
      setSharedInterests([]);
      setPartnerTyping(false);
      setFriendStatus("idle");
      setIncomingFriendReq(null);
      setMessages([]);
      setChatStatus("idle");
      setNotice(cur.partnerLeft);
    });

    socket.on("idle", () => {
      setRoomId(null);
      setPartner(null);
      setSharedInterests([]);
      setPartnerTyping(false);
      setFriendStatus("idle");
      setIncomingFriendReq(null);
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
      socket.off("friend:incoming");
      socket.off("friend:result");
      socket.off("partner_left");
      socket.off("idle");
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, partnerTyping, incomingFriendReq]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice(t.onlyImage);
      return;
    }

    try {
      const compressed = await compressImageToDataUrl(file, 200);
      setProfile((prev) => ({ ...prev, customAvatar: compressed }));
      setNotice(t.photoSet);
    } catch {
      setNotice(t.photoErr);
    } finally {
      e.target.value = "";
    }
  };

  const removeCustomAvatar = () => {
    setProfile((prev) => ({ ...prev, customAvatar: "" }));
    setNotice(t.photoRemoved);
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
    setNotice(t.dailyClaimed);
  };

  const toggleInterest = (tag) => {
    setProfile((prev) => {
      const exists = prev.interests.includes(tag);
      if (exists) {
        return { ...prev, interests: prev.interests.filter((tItem) => tItem !== tag) };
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
    customAvatar: profile.customAvatar,
    lang
  });

  const startSearch = () => {
    if (!socket.connected) {
      setNotice(t.noServer);
      return;
    }
    setNotice("");
    socket.emit("find_partner", getOutboundProfile());
  };

  const cancelSearch = () => {
    socket.emit("stop_search");
    setRoomId(null);
    setPartner(null);
    setFriendStatus("idle");
    setIncomingFriendReq(null);
    setChatStatus("idle");
    setNotice("");
  };

  const handleNext = () => {
    setRoomId(null);
    setPartner(null);
    setSharedInterests([]);
    setPartnerTyping(false);
    setFriendStatus("idle");
    setIncomingFriendReq(null);
    setMessages([]);
    socket.emit("find_partner", getOutboundProfile());
  };

  const handleLeave = () => {
    socket.emit("stop_search");
    setRoomId(null);
    setPartner(null);
    setSharedInterests([]);
    setPartnerTyping(false);
    setFriendStatus("idle");
    setIncomingFriendReq(null);
    setMessages([]);
    setChatStatus("idle");
  };

  const handleSendFriendRequest = () => {
    if (!socket.connected || friendStatus === "pending" || friendStatus === "accepted") return;
    setFriendStatus("pending");
    socket.emit("friend:request", {
      roomId: roomIdRef.current,
      targetSocketId: partner?.id || null
    });
  };

  const handleRespondFriendRequest = (accepted) => {
    if (!socket.connected || !incomingFriendReq) return;
    socket.emit("friend:respond", {
      roomId: incomingFriendReq.roomId || roomIdRef.current,
      targetSocketId: incomingFriendReq.fromId || partner?.id || null,
      accepted
    });
    setIncomingFriendReq(null);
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
      setNotice(`${item.name} ${t.equipped}`);
      return;
    }

    if (profile.stars < item.priceStars) {
      setNotice(t.notEnoughStars);
      return;
    }

    setProfile((prev) => ({
      ...prev,
      stars: prev.stars - item.priceStars,
      ownedIds: [...prev.ownedIds, item.id],
      ...(type === "avatar" ? { avatarId: item.id, customAvatar: "" } : { frameId: item.id })
    }));
    setNotice(`${item.name} ${t.unlocked}`);
  };

  const renderLangSwitcher = () => (
    <div style={{ display: "flex", gap: 4 }}>
      {["uz", "en", "ru"].map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            onClick={() => setLang(code)}
            style={{
              padding: "5px 8px",
              borderRadius: 8,
              border: active ? "1px solid #38bdf8" : "1px solid #23304a",
              background: active ? "#0284c7" : "#0e1422",
              color: "#fff",
              fontSize: 11,
              fontWeight: 700,
              textTransform: "uppercase",
              cursor: "pointer"
            }}
          >
            {code}
          </button>
        );
      })}
    </div>
  );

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
                <div style={{ fontWeight: 700, fontSize: 15 }}>{t.anon} • {partner.age}</div>
                <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
                  {partner.interests?.length ? partner.interests.join(" • ") : t.noInterests}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
              <button
                onClick={handleSendFriendRequest}
                disabled={friendStatus === "pending" || friendStatus === "accepted"}
                style={{
                  background: friendStatus === "accepted" ? "#14532d" : "#172554",
                  color: friendStatus === "accepted" ? "#86efac" : "#93c5fd",
                  border: friendStatus === "accepted" ? "1px solid #166534" : "1px solid #1d4ed8",
                  padding: "8px 10px",
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: friendStatus === "pending" || friendStatus === "accepted" ? "default" : "pointer"
                }}
              >
                {friendStatus === "accepted"
                  ? `✓ ${t.friendsDone}`
                  : friendStatus === "pending"
                  ? t.friendPending
                  : `🤝 ${t.friendBtn}`}
              </button>
              <button
                onClick={handleNext}
                style={{ background: "#1e293b", color: "#f8fafc", border: "1px solid #334155", padding: "8px 10px", borderRadius: 8, fontSize: 12, cursor: "pointer" }}
              >
                {t.next}
              </button>
              <button
                onClick={handleLeave}
                style={{ background: "#2a1215", color: "#fca5a5", border: "1px solid #7f1d1d", padding: "8px 10px", borderRadius: 8, fontSize: 12, cursor: "pointer" }}
              >
                {t.leave}
              </button>
            </div>
          </div>

          {incomingFriendReq && (
            <div
              style={{
                ...cardStyle,
                marginTop: 8,
                background: "#172036",
                border: "1px solid #38bdf8"
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
                🤝 {t.friendPrompt}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => handleRespondFriendRequest(true)}
                  style={{
                    flex: 1,
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "none",
                    background: "#16a34a",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                >
                  {t.accept}
                </button>
                <button
                  onClick={() => handleRespondFriendRequest(false)}
                  style={{
                    flex: 1,
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid #475569",
                    background: "#1e293b",
                    color: "#e2e8f0",
                    fontWeight: 600,
                    fontSize: 12,
                    cursor: "pointer"
                  }}
                >
                  {t.decline}
                </button>
              </div>
            </div>
          )}

          {notice && (
            <div style={{ marginTop: 8, fontSize: 12, color: "#4ade80", padding: "6px 10px", background: "#0f2419", borderRadius: 8 }}>
              {notice}
            </div>
          )}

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
              ✨ {t.sharedInterest} <strong>{sharedInterests.join(", ")}</strong>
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
                <div style={{ marginBottom: 12 }}>{t.startPrompt}</div>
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
                {t.typing}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendMessage} style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <input
              value={inputText}
              onChange={handleInputChange}
              placeholder={t.placeholder}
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
              {t.send}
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
              {t.back}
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
            <div style={{ marginTop: 10, fontSize: 13, color: "#94a3b8" }}>{t.preview}</div>
          </div>

          {notice && <div style={{ marginTop: 10, color: "#4ade80", fontSize: 13 }}>{notice}</div>}

          <h3 style={{ marginTop: 16, marginBottom: 10, fontSize: 15 }}>{t.pubgFrames}</h3>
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
                    {fr.priceStars === 0 ? t.free : `⭐ ${fr.priceStars} Stars`}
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
                    {active ? t.active : owned ? t.equip : t.unlock}
                  </button>
                </div>
              );
            })}
          </div>

          <h3 style={{ marginTop: 18, marginBottom: 10, fontSize: 15 }}>{t.exclusiveAvatars}</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {AVATARS.map((av) => {
              const owned = profile.ownedIds.includes(av.id);
              const active = !profile.customAvatar && profile.avatarId === av.id;
              return (
                <div key={av.id} style={cardStyle}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{av.icon} {av.name}</div>
                  <div style={{ fontSize: 12, color: "#94a3b8", margin: "5px 0 10px" }}>
                    {av.priceStars === 0 ? t.free : `⭐ ${av.priceStars} Stars`}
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
                    {active ? t.active : owned ? t.equip : t.unlock}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- 4-EKRAN: DO'STLAR ---
  if (screen === "friends") {
    return (
      <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 16, fontFamily: "sans-serif" }}>
        <div style={{ maxWidth: 460, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button
              onClick={() => setScreen("home")}
              style={{ background: "#131a2a", color: "#f1f5f9", border: "1px solid #23304a", padding: "8px 12px", borderRadius: 10, cursor: "pointer" }}
            >
              {t.back}
            </button>
            <div style={{ fontWeight: 700, fontSize: 15 }}>🤝 {t.friends} ({friends.length})</div>
          </div>

          <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            {friends.length === 0 ? (
              <div style={{ ...cardStyle, textAlign: "center", color: "#94a3b8", fontSize: 13 }}>
                {t.noFriends}
              </div>
            ) : (
              friends.map((fr) => (
                <div key={fr.id} style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12 }}>
                  <AvatarWithFrame
                    avatarId={fr.avatarId}
                    frameId={fr.frameId}
                    customAvatar={fr.customAvatar}
                    size={52}
                  />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>
                      {t.savedPartner} • {fr.age || t.anon}
                    </div>
                    <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
                      {fr.interests?.length ? fr.interests.join(" • ") : t.noInterests}
                    </div>
                  </div>
                </div>
              ))
            )}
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
              size={60}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: 16 }}>GHOST ROULETTE</div>
              <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
                ⭐ {profile.stars} Stars • {connected ? t.online : t.offline}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
            {renderLangSwitcher()}
            <div style={{ display: "flex", gap: 6 }}>
              <button
                onClick={claimDailyBonus}
                disabled={!canClaimDaily}
                style={{
                  background: canClaimDaily ? "#14532d" : "#1e293b",
                  color: canClaimDaily ? "#86efac" : "#64748b",
                  border: canClaimDaily ? "1px solid #166534" : "1px solid #334155",
                  padding: "6px 9px",
                  borderRadius: 9,
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: canClaimDaily ? "pointer" : "default"
                }}
              >
                {canClaimDaily ? t.claim : t.claimed}
              </button>

              <button
                onClick={() => setScreen("friends")}
                style={{
                  background: "#172554",
                  color: "#93c5fd",
                  border: "1px solid #1d4ed8",
                  padding: "6px 9px",
                  borderRadius: 9,
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                {t.friends} ({friends.length})
              </button>

              <button
                onClick={() => setScreen("shop")}
                style={{
                  background: "#1e293b",
                  color: "#f8fafc",
                  border: "1px solid #334155",
                  padding: "6px 10px",
                  borderRadius: 9,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                {t.shop}
              </button>
            </div>
          </div>
        </div>

        <div style={{ ...cardStyle, marginTop: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#cbd5e1" }}>{t.avatarPhoto}</div>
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
              {t.uploadPhoto}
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
                {t.removePhoto}
              </button>
            )}
          </div>
        </div>

        <div style={{ ...cardStyle, marginTop: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#cbd5e1" }}>{t.yourAge}</div>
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
          <div style={{ fontSize: 13, fontWeight: 700, color: "#cbd5e1" }}>{t.interestsTitle}</div>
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
              {t.searchingBtn}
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
              {t.findPartner}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}