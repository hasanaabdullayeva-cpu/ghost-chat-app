import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { AvatarWithFrame } from "./components/AvatarWithFrame";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3001";
const socket = io(SOCKET_URL);

export default function App() {
  const [tab, setTab] = useState("chat"); // 'chat' | 'rank'
  const [status, setStatus] = useState("idle"); // 'idle' | 'searching' | 'chatting'
  const [roomId, setRoomId] = useState(null);
  const [partner, setPartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [respect, setRespect] = useState(0);
  const [respectSent, setRespectSent] = useState(false);
  const [blockedIds, setBlockedIds] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [note, setNote] = useState("");

  const avatarId = "av_ghost";
  const frameId = "fr_none";
  const customAvatar = "";

  const roomRef = useRef(null);
  useEffect(() => {
    roomRef.current = roomId;
  }, [roomId]);

  useEffect(() => {
    socket.on("connect", () => {
      socket.emit("profile:update", { respect, avatarId, frameId, customAvatar, blockedIds });
      socket.emit("leaderboard:get");
    });

    socket.on("leaderboard:data", ({ list }) => {
      if (Array.isArray(list)) setLeaderboard(list);
    });

    socket.on("waiting", () => {
      setStatus("searching");
      setNote("Suhbatdosh qidirilmoqda...");
    });

    socket.on("partner_found", (data) => {
      setRoomId(data.roomId);
      setPartner(data.partner);
      setMessages([]);
      setRespectSent(false);
      setStatus("chatting");
      setNote("");
    });

    socket.on("receive_message", (msg) => {
      setMessages((prev) => [...prev, { id: msg.id, from: "partner", text: msg.text }]);
    });

    socket.on("respect:received", ({ respect: next }) => {
      setRespect(next);
      setNote("Sizga +1 RESPECT berildi!");
    });

    socket.on("partner_left", () => {
      setRoomId(null);
      setPartner(null);
      setStatus("idle");
      setNote("Suhbatdosh chiqib ketdi.");
    });

    return () => {
      socket.off("connect");
      socket.off("leaderboard:data");
      socket.off("waiting");
      socket.off("partner_found");
      socket.off("receive_message");
      socket.off("respect:received");
      socket.off("partner_left");
    };
  }, []);

  useEffect(() => {
    if (socket.connected) {
      socket.emit("profile:update", { respect, avatarId, frameId, customAvatar, blockedIds });
    }
  }, [respect, blockedIds]);

  const findPartner = () => {
    socket.emit("find_partner", { respect, avatarId, frameId, customAvatar, blockedIds });
  };

  const leaveChat = () => {
    socket.emit("stop_search");
    setRoomId(null);
    setPartner(null);
    setStatus("idle");
  };

  const blockPartner = () => {
    if (!partner?.id) return;
    setBlockedIds((prev) => Array.from(new Set([...prev, partner.id])));
    leaveChat();
    setNote("Foydalanuvchi bloklandi.");
  };

  const giveRespect = () => {
    if (!roomId || respectSent) return;
    setRespectSent(true);
    socket.emit("respect:send", { roomId });
  };

  const sendMsg = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !roomRef.current) return;
    socket.emit("send_message", { roomId: roomRef.current, text: clean });
    setMessages((prev) => [...prev, { id: Date.now(), from: "me", text: clean }]);
    setText("");
  };

  const meRankItem = {
    id: socket.id || "me",
    name: "Siz (Anonim)",
    respect,
    avatarId,
    frameId,
    customAvatar
  };

  const rankedList = [...leaderboard.filter((u) => u.id !== socket.id), meRankItem].sort(
    (a, b) => (b.respect || 0) - (a.respect || 0)
  );
  const myPosition = rankedList.findIndex((u) => u.id === meRankItem.id) + 1;

  return (
    <div style={{ minHeight: "100vh", background: "#0b0f17", color: "#f1f5f9", padding: 16, fontFamily: "sans-serif" }}>
      <div style={{ maxWidth: 440, margin: "0 auto", background: "#131a2a", border: "1px solid #23304a", borderRadius: 14, padding: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong>GHOST CHAT</strong>
          <span style={{ color: "#fbbf24", fontWeight: 800 }}>RESPECT: {respect}</span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
          <button
            onClick={() => setTab("chat")}
            style={{
              padding: 9,
              borderRadius: 9,
              border: "1px solid #334155",
              background: tab === "chat" ? "#2563eb" : "#0e1422",
              color: "#fff",
              fontWeight: 700,
              fontSize: 12
            }}
          >
            💬 Chat
          </button>
          <button
            onClick={() => setTab("rank")}
            style={{
              padding: 9,
              borderRadius: 9,
              border: "1px solid #334155",
              background: tab === "rank" ? "#2563eb" : "#0e1422",
              color: "#fff",
              fontWeight: 700,
              fontSize: 12
            }}
          >
            🏆 Reyting
          </button>
        </div>

        {note && <div style={{ marginTop: 10, padding: 8, borderRadius: 8, background: "#172554", fontSize: 12 }}>{note}</div>}

        {tab === "chat" && status !== "chatting" && (
          <div style={{ marginTop: 16, textAlign: "center" }}>
            {status === "searching" ? (
              <button onClick={leaveChat} style={{ width: "100%", padding: 12, borderRadius: 10, border: "none", background: "#b45309", color: "#fff", fontWeight: 800 }}>
                Qidiruvni bekor qilish
              </button>
            ) : (
              <button onClick={findPartner} style={{ width: "100%", padding: 12, borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", fontWeight: 800 }}>
                Suhbatdosh topish
              </button>
            )}
          </div>
        )}

        {tab === "chat" && status === "chatting" && partner && (
          <div style={{ marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 8, borderBottom: "1px solid #23304a", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <AvatarWithFrame
                  avatarId={partner.avatarId || "av_ghost"}
                  frameId={partner.frameId || "fr_none"}
                  customAvatar={partner.customAvatar || ""}
                  size={44}
                />
                <span style={{ fontSize: 13, fontWeight: 700 }}>Anonim #{String(partner.id).slice(-4)}</span>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button onClick={giveRespect} disabled={respectSent} style={{ padding: "5px 8px", borderRadius: 7, border: "none", background: respectSent ? "#334155" : "#f59e0b", color: "#0b0f17", fontWeight: 800, fontSize: 11 }}>
                  {respectSent ? "Berildi" : "+1 RESPECT"}
                </button>
                <button onClick={blockPartner} style={{ padding: "5px 8px", borderRadius: 7, border: "none", background: "#7f1d1d", color: "#fecaca", fontSize: 11 }}>
                  Blok
                </button>
                <button onClick={leaveChat} style={{ padding: "5px 8px", borderRadius: 7, border: "none", background: "#1e293b", color: "#fff", fontSize: 11 }}>
                  Chiqish
                </button>
              </div>
            </div>

            <div style={{ height: 280, overflowY: "auto", marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
              {messages.map((m) => (
                <div key={m.id} style={{ alignSelf: m.from === "me" ? "flex-end" : "flex-start", background: m.from === "me" ? "#2563eb" : "#1e293b", padding: "8px 11px", borderRadius: 10, fontSize: 13 }}>
                  {m.text}
                </div>
              ))}
            </div>

            <form onSubmit={sendMsg} style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Xabar yozing..." style={{ flex: 1, padding: 10, borderRadius: 9, border: "1px solid #23304a", background: "#0e1422", color: "#fff" }} />
              <button type="submit" style={{ padding: "10px 14px", borderRadius: 9, border: "none", background: "#2563eb", color: "#fff", fontWeight: 800 }}>
                ➤
              </button>
            </form>
          </div>
        )}

        {tab === "rank" && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ padding: 10, borderRadius: 10, background: "#0e1422", border: "1px solid #f59e0b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "#cbd5e1" }}>Sizning o'rningiz: <strong>#{myPosition || 1}</strong></span>
              <span style={{ fontSize: 13, fontWeight: 900, color: "#fbbf24" }}>{respect} RESPECT</span>
            </div>

            {rankedList.map((u, i) => {
              const isMe = u.id === meRankItem.id;
              return (
                <div
                  key={u.id}
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: isMe ? "#172036" : "#0e1422",
                    border: isMe ? "1px solid #fbbf24" : "1px solid #23304a",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontWeight: 900, fontSize: 12, color: "#94a3b8", minWidth: 22 }}>#{i + 1}</span>
                    <AvatarWithFrame
                      avatarId={u.avatarId || "av_ghost"}
                      frameId={u.frameId || "fr_none"}
                      customAvatar={u.customAvatar || ""}
                      size={42}
                    />
                    <span style={{ fontWeight: 800, fontSize: 13 }}>{u.name}</span>
                  </div>
                  <span style={{ fontWeight: 900, color: "#fbbf24", fontSize: 13 }}>{u.respect || 0} RESPECT</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
