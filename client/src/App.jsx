import React, { useState, useEffect, useMemo } from "react";

// 1. AVTOMATIK TIL LUG'ATI (UZ / RU / EN)
const I18N = {
  uz: {
    appTitle: "GHOST ROULETTE",
    tabs: { chat: "Chat", rank: "Reyting", box: "Yashik", shop: "Magazin", profile: "Profil" },
    online: "onlayn",
    findPartner: "Suhbatdosh topish",
    searching: "Qidirilmoqda...",
    next: "Keyingisi",
    respectBtn: "RESPECT",
    respectSent: "Respect berildi!",
    typeMsg: "Xabar yozing...",
    send: "Yuborish",
    rankLocal: "Mahalliy",
    rankGlobal: "Global",
    freeBoxTitle: "Haftalik Mega Yashik",
    freeBoxDesc: "10 ta suhbat yoki 7 kunda 1 ta bepul",
    openFree: "Bepul ochish",
    buyBox: "Ochish • 20 ⭐",
    boxOpened: "Yashikdan tushdi!",
    close: "Yopish",
    shopTitle: "Ramka va Sovrinlar",
    buy: "Olish",
    owned: "Olingan",
    profileTitle: "Mening Profilim",
    respects: "Respect",
    rating: "Reyting",
    badges: "Nishonlar",
    feedbackTitle: "Taklif va xatolar",
    feedbackPlaceholder: "Nima qo'shaylik yoki qayerda xato bor?",
    feedbackSent: "Rahmat! Fikringiz yuborildi.",
  },
  ru: {
    appTitle: "GHOST ROULETTE",
    tabs: { chat: "Чат", rank: "Рейтинг", box: "Ящик", shop: "Магазин", profile: "Профиль" },
    online: "онлайн",
    findPartner: "Найти собеседника",
    searching: "Поиск...",
    next: "Дальше",
    respectBtn: "RESPECT",
    respectSent: "Респект отправлен!",
    typeMsg: "Напишите сообщение...",
    send: "Отправить",
    rankLocal: "Локальный",
    rankGlobal: "Глобальный",
    freeBoxTitle: "Недельный Мега Ящик",
    freeBoxDesc: "Бесплатно раз в 7 дней",
    openFree: "Открыть бесплатно",
    buyBox: "Открыть • 20 ⭐",
    boxOpened: "Выпало из ящика!",
    close: "Закрыть",
    shopTitle: "Рамки и Трофеи",
    buy: "Купить",
    owned: "Куплено",
    profileTitle: "Мой Профиль",
    respects: "Респект",
    rating: "Рейтинг",
    badges: "Значки",
    feedbackTitle: "Идеи и баги",
    feedbackPlaceholder: "Что добавить или исправить?",
    feedbackSent: "Спасибо! Отзыв отправлен.",
  },
  en: {
    appTitle: "GHOST ROULETTE",
    tabs: { chat: "Chat", rank: "Rank", box: "Box", shop: "Shop", profile: "Profile" },
    online: "online",
    findPartner: "Find Partner",
    searching: "Searching...",
    next: "Next",
    respectBtn: "RESPECT",
    respectSent: "Respect sent!",
    typeMsg: "Type a message...",
    send: "Send",
    rankLocal: "Local",
    rankGlobal: "Global",
    freeBoxTitle: "Weekly Mega Box",
    freeBoxDesc: "Free once every 7 days",
    openFree: "Open Free",
    buyBox: "Open • 20 ⭐",
    boxOpened: "Box Reward!",
    close: "Close",
    shopTitle: "Frames & Trophies",
    buy: "Buy",
    owned: "Owned",
    profileTitle: "My Profile",
    respects: "Respect",
    rating: "Rating",
    badges: "Badges",
    feedbackTitle: "Ideas & Bugs",
    feedbackPlaceholder: "What should we add or fix?",
    feedbackSent: "Thanks! Feedback sent.",
  },
};

// 2. MAGAZIN VA YASHIK MA'LUMOTLARI (Keyinchalik img ga AI rasmlaringni qo'yasan)
const CATALOG = [
  { id: "heart_1", name: "Yurak Sovrini", tier: "1★", stars: 10, icon: "❤️", rarity: "common" },
  { id: "frame_ice", name: "Muz Ramka", tier: "3★", stars: 25, icon: "❄️", rarity: "rare" },
  { id: "frame_fire", name: "Olov Ramka", tier: "4★", stars: 40, icon: "🔥", rarity: "rare" },
  { id: "ball_gold", name: "Oltin To'p", tier: "5★", stars: 75, icon: "⚽🏆", rarity: "epic" },
  { id: "cup_world", name: "Jahon Kubogi", tier: "6★", stars: 120, icon: "🏆👑", rarity: "epic" },
];

const MOCK_LEADERBOARD = [
  { id: 1, name: "GhostKing", country: "UZ", rating: 1420, respect: 38, badge: "🔥" },
  { id: 2, name: "ShadowX", country: "RU", rating: 1380, respect: 31, badge: "👑" },
  { id: 3, name: "NeoRider", country: "UZ", rating: 1290, respect: 25, badge: "⚽" },
  { id: 4, name: "SkyWalker", country: "EN", rating: 1180, respect: 19, badge: "❤️" },
];

export default function App() {
  // Telegram WebApp foydalanuvchisi va avtomatik til aniqlash
  const tgUser = useMemo(() => {
    const u = window.Telegram?.WebApp?.initDataUnsafe?.user;
    return {
      id: u?.id || 10001,
      name: u?.first_name || "Guest",
      langCode: (u?.language_code || "uz").toLowerCase(),
    };
  }, []);

  const langKey = tgUser.langCode.startsWith("ru")
    ? "ru"
    : tgUser.langCode.startsWith("en")
    ? "en"
    : "uz";
  const t = I18N[langKey];

  const [tab, setTab] = useState("chat");
  const [rankMode, setRankMode] = useState("local");
  const [chatState, setChatState] = useState("idle"); // idle | searching | active
  const [messages, setMessages] = useState([]);
  const [msgInput, setMsgInput] = useState("");
  const [respectGiven, setRespectGiven] = useState(false);

  // Profil va o'yin ma'lumotlari
  const [myRespect, setMyRespect] = useState(10);
  const [myRating, setMyRating] = useState(540);
  const [ownedIds, setOwnedIds] = useState(["heart_1"]);
  const [boxReward, setBoxReward] = useState(null);
  const [freeBoxAvailable, setFreeBoxAvailable] = useState(true);

  // Feedback
  const [feedback, setFeedback] = useState("");
  const [feedbackDone, setFeedbackDone] = useState(false);

  useEffect(() => {
    window.Telegram?.WebApp?.ready?.();
    window.Telegram?.WebApp?.expand?.();
  }, []);

  // Chat qidirish (Socket.io ga ulash joyi)
  const startSearch = () => {
    setChatState("searching");
    setRespectGiven(false);
    setMessages([]);
    setTimeout(() => {
      setChatState("active");
      setMessages([{ from: "peer", text: "Salom! Qayerdansan? 👋" }]);
    }, 900);
  };

  const sendMessage = () => {
    if (!msgInput.trim()) return;
    setMessages((prev) => [...prev, { from: "me", text: msgInput.trim() }]);
    setMsgInput("");
  };

  const sendRespect = () => {
    if (respectGiven) return;
    setRespectGiven(true);
    setMyRating((r) => r + 5);
    // Backendga socket.emit('send_respect', ...) qilinadi
  };

  // Mega Yashik ochish (ehtimollik bilan)
  const openMegaBox = (isFree) => {
    if (isFree) {
      setFreeBoxAvailable(false);
    } else {
      // Bu yerda backenddan XTR invoice yaratiladi
    }
    const roll = Math.random();
    let reward;
    if (roll < 0.55) {
      reward = { name: "+25 Reyting + Yurak", icon: "❤️✨", rarity: "Oddiy" };
      setMyRating((r) => r + 25);
    } else if (roll < 0.9) {
      reward = { name: "Muz Ramka (3★)", icon: "❄️🔥", rarity: "Nodir" };
      setOwnedIds((ids) => (ids.includes("frame_ice") ? ids : [...ids, "frame_ice"]));
    } else {
      reward = { name: "Oltin To'p (5★)", icon: "⚽🏆", rarity: "EPIK!" };
      setOwnedIds((ids) => (ids.includes("ball_gold") ? ids : [...ids, "ball_gold"]));
    }
    setBoxReward(reward);
  };

  const buyItem = (item) => {
    if (ownedIds.includes(item.id)) return;
    // Bu yerda Telegram Stars (XTR) to'lov chaqiriladi
    setOwnedIds((prev) => [...prev, item.id]);
    setMyRating((r) => r + 15);
  };

  const submitFeedback = () => {
    if (!feedback.trim()) return;
    setFeedbackDone(true);
    setFeedback("");
    setTimeout(() => setFeedbackDone(false), 3000);
  };

  return (
    <div className="min-h-screen bg-[#070914] text-white font-sans pb-24">
      {/* HEADER */}
      <header className="sticky top-0 z-20 bg-[#0b1022]/90 backdrop-blur border-b border-cyan-500/20 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-extrabold tracking-wider bg-gradient-to-r from-cyan-400 via-purple-400 to-amber-300 bg-clip-text text-transparent">
            {t.appTitle}
          </h1>
          <p className="text-[11px] text-emerald-400 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            128 {t.online} • {langKey.toUpperCase()}
          </p>
        </div>
        <div className="bg-slate-900/90 border border-amber-400/30 rounded-xl px-3 py-1.5 text-xs font-bold text-amber-300">
          🏆 {myRating}
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="p-4 max-w-md mx-auto space-y-4">
        {/* 1. CHAT BO'LIMI */}
        {tab === "chat" && (
          <div className="space-y-3">
            {chatState === "idle" && (
              <div className="bg-gradient-to-b from-slate-900 to-[#0e132b] border border-cyan-500/30 rounded-2xl p-6 text-center shadow-lg shadow-cyan-500/10">
                <div className="text-5xl mb-3">👻💬</div>
                <h2 className="text-xl font-bold mb-1">Global Anonim Chat</h2>
                <p className="text-xs text-slate-400 mb-5">
                  Tasodifiy odamlar bilan gaplash va RESPECT yig'
                </p>
                <button
                  onClick={startSearch}
                  className="w-full py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-cyan-500 to-purple-600 hover:opacity-95 active:scale-95 transition shadow-lg shadow-purple-500/25"
                >
                  {t.findPartner}
                </button>
              </div>
            )}

            {chatState === "searching" && (
              <div className="bg-slate-900/80 border border-purple-500/30 rounded-2xl p-8 text-center">
                <div className="w-12 h-12 mx-auto mb-3 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                <p className="font-semibold text-cyan-300">{t.searching}</p>
              </div>
            )}

            {chatState === "active" && (
              <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl overflow-hidden flex flex-col h-[62vh]">
                {/* Chat tepa paneli + RESPECT tugmasi */}
                <div className="px-3 py-2.5 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between">
                  <button
                    onClick={sendRespect}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition active:scale-95 ${
                      respectGiven
                        ? "bg-amber-500/20 text-amber-300 border border-amber-400/50"
                        : "bg-gradient-to-r from-amber-400 to-orange-500 text-black shadow-md shadow-amber-500/30"
                    }`}
                  >
                    <span>🤝</span>
                    <span>{respectGiven ? t.respectSent : t.respectBtn}</span>
                  </button>
                  <button
                    onClick={startSearch}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300"
                  >
                    {t.next} →
                  </button>
                </div>

                {/* Xabarlar */}
                <div className="flex-1 p-3 space-y-2 overflow-y-auto">
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-sm ${
                        m.from === "me"
                          ? "ml-auto bg-gradient-to-r from-cyan-600 to-blue-600 text-white"
                          : "bg-slate-800 text-slate-100"
                      }`}
                    >
                      {m.text}
                    </div>
                  ))}
                </div>

                {/* Xabar yozish */}
                <div className="p-2.5 bg-slate-950/80 border-t border-slate-800 flex gap-2">
                  <input
                    value={msgInput}
                    onChange={(e) => setMsgInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                    placeholder={t.typeMsg}
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm outline-none focus:border-cyan-400"
                  />
                  <button
                    onClick={sendMessage}
                    className="px-4 py-2 rounded-xl bg-cyan-500 text-black font-bold text-sm"
                  >
                    ➤
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. REYTING BO'LIMI */}
        {tab === "rank" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setRankMode("local")}
                className={`py-2 rounded-lg text-xs font-bold ${
                  rankMode === "local" ? "bg-cyan-500 text-black" : "text-slate-400"
                }`}
              >
                🇺🇿 {t.rankLocal}
              </button>
              <button
                onClick={() => setRankMode("global")}
                className={`py-2 rounded-lg text-xs font-bold ${
                  rankMode === "global" ? "bg-purple-500 text-white" : "text-slate-400"
                }`}
              >
                🌍 {t.rankGlobal}
              </button>
            </div>

            <div className="space-y-2">
              {MOCK_LEADERBOARD.filter((u) => rankMode === "global" || u.country === "UZ").map(
                (u, idx) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between bg-slate-900/90 border border-slate-800 rounded-xl p-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center font-black text-amber-300 text-xs">
                        #{idx + 1}
                      </span>
                      <div>
                        <p className="font-bold text-sm flex items-center gap-1">
                          {u.name} <span>{u.badge}</span>
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {u.country} • 🤝 {u.respect}
                        </p>
                      </div>
                    </div>
                    <span className="font-black text-cyan-300 text-sm">🏆 {u.rating}</span>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {/* 3. MEGA YASHIK BO'LIMI */}
        {tab === "box" && (
          <div className="space-y-3">
            <div className="bg-gradient-to-br from-purple-900/50 via-slate-900 to-amber-900/40 border border-amber-400/40 rounded-2xl p-6 text-center shadow-lg shadow-amber-500/10">
              <div className="text-6xl mb-2 animate-bounce">🎁</div>
              <h2 className="text-xl font-extrabold text-amber-300">{t.freeBoxTitle}</h2>
              <p className="text-xs text-slate-300 mt-1 mb-5">{t.freeBoxDesc}</p>

              <div className="space-y-2.5">
                {freeBoxAvailable && (
                  <button
                    onClick={() => openMegaBox(true)}
                    className="w-full py-3 rounded-xl font-extrabold text-sm bg-gradient-to-r from-emerald-400 to-cyan-500 text-black active:scale-95 transition"
                  >
                    {t.openFree}
                  </button>
                )}
                <button
                  onClick={() => openMegaBox(false)}
                  className="w-full py-3 rounded-xl font-extrabold text-sm bg-gradient-to-r from-amber-400 to-orange-500 text-black active:scale-95 transition shadow-lg shadow-amber-500/20"
                >
                  {t.buyBox}
                </button>
              </div>
            </div>

            {boxReward && (
              <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-slate-900 border border-amber-400 rounded-2xl p-6 text-center max-w-xs w-full shadow-2xl">
                  <p className="text-xs font-bold text-amber-400 uppercase tracking-widest mb-1">
                    {boxReward.rarity}
                  </p>
                  <div className="text-6xl my-3">{boxReward.icon}</div>
                  <h3 className="text-lg font-extrabold mb-4">{boxReward.name}</h3>
                  <button
                    onClick={() => setBoxReward(null)}
                    className="w-full py-2.5 rounded-xl bg-amber-400 text-black font-bold"
                  >
                    {t.close}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. MAGAZIN BO'LIMI */}
        {tab === "shop" && (
          <div className="space-y-3">
            <h2 className="font-extrabold text-base text-cyan-300">{t.shopTitle}</h2>
            <div className="grid grid-cols-2 gap-3">
              {CATALOG.map((item) => {
                const isOwned = ownedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-3 flex flex-col items-center text-center"
                  >
                    <span className="self-end text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-amber-300">
                      {item.tier}
                    </span>
                    <div className="text-4xl my-2">{item.icon}</div>
                    <p className="font-bold text-xs mb-3">{item.name}</p>
                    <button
                      disabled={isOwned}
                      onClick={() => buyItem(item)}
                      className={`w-full py-1.5 rounded-xl text-xs font-extrabold ${
                        isOwned
                          ? "bg-slate-800 text-emerald-400"
                          : "bg-gradient-to-r from-cyan-500 to-purple-500 text-white active:scale-95"
                      }`}
                    >
                      {isOwned ? t.owned : `${t.buy} • ${item.stars} ⭐`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. PROFIL & TAKLIF/XATO (FEEDBACK) */}
        {tab === "profile" && (
          <div className="space-y-3">
            <div className="bg-slate-900/90 border border-cyan-500/30 rounded-2xl p-4 flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 flex items-center justify-center text-2xl font-black">
                {tgUser.name[0]?.toUpperCase()}
              </div>
              <div>
                <h2 className="font-extrabold text-lg">{tgUser.name}</h2>
                <p className="text-xs text-slate-400">ID: {tgUser.id}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-900 border border-amber-400/30 rounded-2xl p-3 text-center">
                <p className="text-xs text-slate-400">{t.respects}</p>
                <p className="text-xl font-black text-amber-300">🤝 {myRespect}</p>
              </div>
              <div className="bg-slate-900 border border-cyan-400/30 rounded-2xl p-3 text-center">
                <p className="text-xs text-slate-400">{t.rating}</p>
                <p className="text-xl font-black text-cyan-300">🏆 {myRating}</p>
              </div>
            </div>

            {/* Taklif va xatolar */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-2">
              <h3 className="font-bold text-sm">{t.feedbackTitle}</h3>
              <textarea
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder={t.feedbackPlaceholder}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-sm outline-none focus:border-cyan-400"
              />
              <button
                onClick={submitFeedback}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 font-bold text-sm"
              >
                {t.send}
              </button>
              {feedbackDone && (
                <p className="text-xs text-emerald-400 text-center font-semibold">
                  {t.feedbackSent}
                </p>
              )}
            </div>
          </div>
        )}
      </main>

      {/* PASTKI NAVIGATSIYA */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#0b1022]/95 backdrop-blur border-t border-slate-800 px-2 py-2 flex justify-around">
        {[
          { key: "chat", icon: "💬" },
          { key: "rank", icon: "🏆" },
          { key: "box", icon: "🎁" },
          { key: "shop", icon: "🛒" },
          { key: "profile", icon: "👤" },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition ${
              tab === item.key ? "text-cyan-400 scale-105" : "text-slate-500"
            }`}
          >
            <span className="text-lg">{item.icon}</span>
            <span className="text-[10px] font-bold">{t.tabs[item.key]}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
