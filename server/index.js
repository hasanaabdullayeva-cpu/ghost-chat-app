import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

let waitingQueue = [];
const socketRoom = new Map();
const profiles = new Map();
const leaderboardMap = new Map();

function syncLeaderboard(socketId, prof = {}) {
  leaderboardMap.set(socketId, {
    id: socketId,
    name: `Anonim #${String(socketId).slice(-4)}`,
    respect: Number(prof.respect) || 0,
    avatarId: prof.avatarId || "av_ghost",
    frameId: prof.frameId || "fr_none",
    customAvatar: prof.customAvatar || ""
  });
}

function getLeaderboard() {
  return Array.from(leaderboardMap.values())
    .sort((a, b) => (b.respect || 0) - (a.respect || 0))
    .slice(0, 50);
}

function broadcastLeaderboard() {
  io.emit("leaderboard:data", { list: getLeaderboard() });
}

function clearRoom(socket) {
  const roomId = socketRoom.get(socket.id);
  if (roomId) {
    socket.to(roomId).emit("partner_left");
    socket.leave(roomId);
    socketRoom.delete(socket.id);
  }
}

function tryMatch() {
  while (waitingQueue.length >= 2) {
    const a = waitingQueue.shift();
    const sockA = io.sockets.sockets.get(a.id);
    if (!sockA) continue;

    const blockedA = new Set(a.profile.blockedIds || []);
    let idx = -1;

    for (let i = 0; i < waitingQueue.length; i++) {
      const b = waitingQueue[i];
      const sockB = io.sockets.sockets.get(b.id);
      if (!sockB) continue;

      const blockedB = new Set(b.profile.blockedIds || []);
      if (blockedA.has(b.id) || blockedB.has(a.id)) continue;

      idx = i;
      break;
    }

    if (idx === -1) {
      waitingQueue.unshift(a);
      break;
    }

    const [b] = waitingQueue.splice(idx, 1);
    const sockB = io.sockets.sockets.get(b.id);
    if (!sockB) {
      waitingQueue.unshift(a);
      continue;
    }

    const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    sockA.join(roomId);
    sockB.join(roomId);
    socketRoom.set(sockA.id, roomId);
    socketRoom.set(sockB.id, roomId);

    sockA.emit("partner_found", { roomId, partner: { ...b.profile, id: sockB.id } });
    sockB.emit("partner_found", { roomId, partner: { ...a.profile, id: sockA.id } });
  }
}

io.on("connection", (socket) => {
  const initialProfile = {
    respect: 0,
    avatarId: "av_ghost",
    frameId: "fr_none",
    customAvatar: ""
  };
  profiles.set(socket.id, initialProfile);
  syncLeaderboard(socket.id, initialProfile);
  broadcastLeaderboard();

  socket.on("leaderboard:get", () => {
    socket.emit("leaderboard:data", { list: getLeaderboard() });
  });

  socket.on("profile:update", (prof = {}) => {
    const prev = profiles.get(socket.id) || initialProfile;
    const merged = {
      ...prev,
      ...prof,
      id: socket.id,
      respect: Number(prof.respect ?? prev.respect ?? 0)
    };
    profiles.set(socket.id, merged);
    syncLeaderboard(socket.id, merged);
    broadcastLeaderboard();
  });

  socket.on("find_partner", (profile = {}) => {
    waitingQueue = waitingQueue.filter((x) => x.id !== socket.id);
    clearRoom(socket);

    const prev = profiles.get(socket.id) || initialProfile;
    const cleanProfile = {
      ...prev,
      ...profile,
      id: socket.id,
      respect: Number(prev.respect ?? profile.respect ?? 0)
    };
    profiles.set(socket.id, cleanProfile);
    syncLeaderboard(socket.id, cleanProfile);
    broadcastLeaderboard();

    waitingQueue.push({ id: socket.id, profile: cleanProfile });
    socket.emit("waiting");
    tryMatch();
  });

  socket.on("stop_search", () => {
    waitingQueue = waitingQueue.filter((x) => x.id !== socket.id);
    clearRoom(socket);
    socket.emit("idle");
  });

  socket.on("send_message", ({ roomId, text }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    const clean = String(text || "").trim().slice(0, 400);
    if (!clean) return;
    socket.to(roomId).emit("receive_message", {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      text: clean
    });
  });

  socket.on("respect:send", ({ roomId }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    const room = io.sockets.adapter.rooms.get(roomId);
    if (!room) return;

    for (const memberId of room) {
      if (memberId !== socket.id) {
        const cur = profiles.get(memberId) || initialProfile;
        const nextRespect = (Number(cur.respect) || 0) + 1;
        const updated = { ...cur, respect: nextRespect };
        profiles.set(memberId, updated);
        syncLeaderboard(memberId, updated);
        broadcastLeaderboard();
        io.to(memberId).emit("respect:received", { respect: nextRespect });
      }
    }
  });

  socket.on("disconnect", () => {
    waitingQueue = waitingQueue.filter((x) => x.id !== socket.id);
    clearRoom(socket);
    profiles.delete(socket.id);
    leaderboardMap.delete(socket.id);
    broadcastLeaderboard();
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Server started on ${PORT}`));
