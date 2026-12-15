const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

// Hosting platformalar server tirikligini tekshirishi uchun oddiy javob
app.get("/", (_req, res) => {
  res.status(200).send("Ghost Roulette server is running");
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

let queue = []; // [{ id, profile }]
const activeRooms = new Map(); // socket.id -> { roomId, partnerId }

function removeFromQueue(socketId) {
  queue = queue.filter((item) => item.id !== socketId);
}

function cleanupUser(socket, notifyPartner = true) {
  removeFromQueue(socket.id);

  const session = activeRooms.get(socket.id);
  if (session) {
    const { partnerId } = session;
    activeRooms.delete(socket.id);
    activeRooms.delete(partnerId);

    if (notifyPartner) {
      const partnerSocket = io.sockets.sockets.get(partnerId);
      if (partnerSocket) {
        partnerSocket.emit("partner_left");
      }
    }
  }
}

function getSharedInterests(a = [], b = []) {
  const setB = new Set(b);
  return a.filter((item) => setB.has(item));
}

function sanitizeProfile(raw) {
  const customAvatar =
    typeof raw?.customAvatar === "string" && raw.customAvatar.startsWith("data:image/")
      ? raw.customAvatar
      : "";

  return {
    age: raw?.age || "Sirli",
    interests: Array.isArray(raw?.interests) ? raw.interests.slice(0, 3) : [],
    avatarId: raw?.avatarId || "av_default",
    frameId: raw?.frameId || "fr_none",
    customAvatar
  };
}

io.on("connection", (socket) => {
  console.log("Ulandi:", socket.id);

  socket.on("find_partner", (rawProfile) => {
    cleanupUser(socket, true);
    const profile = sanitizeProfile(rawProfile);

    while (queue.length > 0) {
      const candidate = queue.shift();
      if (!candidate || candidate.id === socket.id) continue;

      const partnerSocket = io.sockets.sockets.get(candidate.id);
      if (!partnerSocket) continue;

      const roomId = `room_${Date.now()}_${socket.id.slice(0, 5)}_${candidate.id.slice(0, 5)}`;
      const sharedInterests = getSharedInterests(profile.interests, candidate.profile.interests);

      activeRooms.set(socket.id, { roomId, partnerId: candidate.id });
      activeRooms.set(candidate.id, { roomId, partnerId: socket.id });

      socket.emit("partner_found", {
        roomId,
        partnerProfile: candidate.profile,
        sharedInterests
      });

      partnerSocket.emit("partner_found", {
        roomId,
        partnerProfile: profile,
        sharedInterests
      });

      return;
    }

    queue.push({ id: socket.id, profile });
    socket.emit("waiting");
  });

  socket.on("send_message", ({ roomId, text }) => {
    const cleanText = typeof text === "string" ? text.trim() : "";
    if (!cleanText || cleanText.length > 1000) return;

    const session = activeRooms.get(socket.id);
    if (!session || session.roomId !== roomId) return;

    const partnerSocket = io.sockets.sockets.get(session.partnerId);
    if (partnerSocket) {
      partnerSocket.emit("partner_typing", { roomId: session.roomId, isTyping: false });
      partnerSocket.emit("receive_message", {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        roomId: session.roomId,
        text: cleanText,
        time: Date.now()
      });
    }
  });

  socket.on("typing", ({ roomId, isTyping }) => {
    const session = activeRooms.get(socket.id);
    if (!session || session.roomId !== roomId) return;

    const partnerSocket = io.sockets.sockets.get(session.partnerId);
    if (partnerSocket) {
      partnerSocket.emit("partner_typing", {
        roomId: session.roomId,
        isTyping: Boolean(isTyping)
      });
    }
  });

  socket.on("send_reaction", ({ roomId, msgId, emoji }) => {
    const allowed = ["🔥", "😂", "👏", "👻"];
    if (!allowed.includes(emoji)) return;

    const session = activeRooms.get(socket.id);
    if (!session || session.roomId !== roomId) return;

    const partnerSocket = io.sockets.sockets.get(session.partnerId);
    if (partnerSocket) {
      partnerSocket.emit("receive_reaction", {
        roomId: session.roomId,
        msgId,
        emoji
      });
    }
  });

  socket.on("stop_search", () => {
    cleanupUser(socket, true);
    socket.emit("idle");
  });

  socket.on("disconnect", () => {
    console.log("Uzildi:", socket.id);
    cleanupUser(socket, true);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server ${PORT} portda ishlayapti`);
});