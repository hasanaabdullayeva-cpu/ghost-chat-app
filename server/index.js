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

// --- XAVFSIZLIK: SO'KINISH VA SPAM FILTRI ---
const BAD_WORDS = ["haqorat1", "so'kinish", "qamash", "18+", "porno", "narkotik"]; // o'zing kengaytirishing mumkin
function sanitizeText(text = "") {
  let clean = String(text).slice(0, 500).trim();
  for (const w of BAD_WORDS) {
    const reg = new RegExp(w, "gi");
    clean = clean.replace(reg, "***");
  }
  return clean;
}

// --- XOTIRA ---
let waitingQueue = []; // { socketId, profile, joinedAt }
const socketRoom = new Map();
const userProfiles = new Map();
let publicFeed = [
  {
    id: "welcome_post_1",
    authorSocketId: "system",
    authorName: "Ghost Admin",
    age: 19,
    gender: "male",
    bio: "GHOST ROULETTE rasmiy tasmasi! Sport va qiziqishlaringiz bilan bo'lishing.",
    interests: ["⚽ Futbol", "🏀 Basketbol", "🛹 Skeyt"],
    avatarId: "av_default",
    frameId: "fr_s1_gold",
    customAvatar: "",
    text: "Kechki Toshkent 🌆 Bugun kim sport yoki suhbatga tayyor?",
    image: "",
    likes: [],
    reports: [],
    createdAt: Date.now() - 300000
  }
];

function getSharedInterests(a = [], b = []) {
  const setB = new Set(b);
  return a.filter((item) => setB.has(item));
}

function tryMatchUsers() {
  while (waitingQueue.length >= 2) {
    const userA = waitingQueue.shift();
    const sockA = io.sockets.sockets.get(userA.socketId);
    if (!sockA) continue;

    // Eng yaxshi mos keladigan suhbatdoshni qidiramiz:
    // 1. Yosh farqi (±2 yoki ±3 yosh)
    // 2. Umumiy qiziqishlar soni
    let bestIdx = -1;
    let bestScore = -999;

    for (let i = 0; i < waitingQueue.length; i++) {
      const candidate = waitingQueue[i];
      const sockB = io.sockets.sockets.get(candidate.socketId);
      if (!sockB) continue;

      const ageA = Number(userA.profile.age) || 18;
      const ageB = Number(candidate.profile.age) || 18;
      const ageDiff = Math.abs(ageA - ageB);

      // Agar foydalanuvchi "Yaqin yoshdagilar"ni yoqqan bo'lsa, farq 3 yoshdan oshmasin (agar navbatda uzoq kutmagan bo'lsa)
      const waitedSec = (Date.now() - userA.joinedAt) / 1000;
      if (userA.profile.nearAgeOnly && ageDiff > 3 && waitedSec < 8) {
        continue;
      }

      const shared = getSharedInterests(userA.profile.interests, candidate.profile.interests);
      const score = shared.length * 10 - ageDiff * 2;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) {
      // Hozircha mos yosh topilmadi, navbat boshiga qaytaramiz
      waitingQueue.unshift(userA);
      break;
    }

    const [userB] = waitingQueue.splice(bestIdx, 1);
    const sockB = io.sockets.sockets.get(userB.socketId);
    if (!sockB) {
      waitingQueue.unshift(userA);
      continue;
    }

    const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    sockA.join(roomId);
    sockB.join(roomId);
    socketRoom.set(sockA.id, roomId);
    socketRoom.set(sockB.id, roomId);

    const shared = getSharedInterests(userA.profile.interests, userB.profile.interests);

    sockA.emit("partner_found", {
      roomId,
      partnerProfile: { ...userB.profile, id: sockB.id },
      sharedInterests: shared
    });
    sockB.emit("partner_found", {
      roomId,
      partnerProfile: { ...userA.profile, id: sockA.id },
      sharedInterests: shared
    });
  }
}

io.on("connection", (socket) => {
  // Ulanganda joriy tasma (feed) ni yuboramiz
  socket.emit("feed:init", publicFeed.filter((p) => (p.reports?.length || 0) < 3));

  socket.on("profile:update", (prof) => {
    if (!prof) return;
    userProfiles.set(socket.id, {
      ...prof,
      bio: sanitizeText(prof.bio || "").slice(0, 140),
      id: socket.id
    });
  });

  socket.on("find_partner", (profile) => {
    waitingQueue = waitingQueue.filter((u) => u.socketId !== socket.id);
    const oldRoom = socketRoom.get(socket.id);
    if (oldRoom) {
      socket.to(oldRoom).emit("partner_left");
      socket.leave(oldRoom);
      socketRoom.delete(socket.id);
    }

    const cleanProfile = {
      ...profile,
      bio: sanitizeText(profile?.bio || "").slice(0, 140),
      id: socket.id
    };
    userProfiles.set(socket.id, cleanProfile);

    waitingQueue.push({ socketId: socket.id, profile: cleanProfile, joinedAt: Date.now() });
    socket.emit("waiting");
    tryMatchUsers();
  });

  socket.on("stop_search", () => {
    waitingQueue = waitingQueue.filter((u) => u.socketId !== socket.id);
    const oldRoom = socketRoom.get(socket.id);
    if (oldRoom) {
      socket.to(oldRoom).emit("partner_left");
      socket.leave(oldRoom);
      socketRoom.delete(socket.id);
    }
    socket.emit("idle");
  });

  socket.on("send_message", ({ roomId, text }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    const clean = sanitizeText(text);
    if (!clean) return;
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    socket.to(roomId).emit("receive_message", { id: msgId, roomId, text: clean });
  });

  socket.on("typing", ({ roomId, isTyping }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    socket.to(roomId).emit("partner_typing", { roomId, isTyping: Boolean(isTyping) });
  });

  socket.on("send_reaction", ({ roomId, msgId, emoji }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    socket.to(roomId).emit("receive_reaction", { roomId, msgId, emoji });
  });

  // --- DO'STLASHISH ---
  socket.on("friend:request", ({ roomId }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    socket.to(roomId).emit("friend:incoming", { roomId, fromId: socket.id });
  });

  socket.on("friend:respond", ({ roomId, accepted }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    io.to(roomId).emit("friend:result", { accepted: Boolean(accepted) });
  });

  // --- HAMMAGA KO'RINADIGAN POST VA RASM TASMASI ---
  socket.on("feed:create", (postData) => {
    const cleanText = sanitizeText(postData?.text || "").slice(0, 240);
    const hasImage = typeof postData?.image === "string" && postData.image.startsWith("data:image/");
    if (!cleanText && !hasImage) return;

    const prof = userProfiles.get(socket.id) || postData?.profile || {};
    const newPost = {
      id: `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorSocketId: socket.id,
      authorName: "Anonim",
      age: Number(prof.age) || 18,
      gender: prof.gender || "male",
      bio: sanitizeText(prof.bio || "").slice(0, 140),
      interests: Array.isArray(prof.interests) ? prof.interests.slice(0, 5) : [],
      avatarId: prof.avatarId || "av_default",
      frameId: prof.frameId || "fr_s1_gold",
      customAvatar: prof.customAvatar || "",
      text: cleanText,
      image: hasImage ? postData.image : "",
      likes: [],
      reports: [],
      createdAt: Date.now()
    };

    publicFeed = [newPost, ...publicFeed].slice(0, 60); // Oxirgi 60 ta post saqlanadi
    io.emit("feed:new", newPost);
  });

  socket.on("feed:like", ({ postId }) => {
    const post = publicFeed.find((p) => p.id === postId);
    if (!post) return;
    if (post.likes.includes(socket.id)) {
      post.likes = post.likes.filter((id) => id !== socket.id);
    } else {
      post.likes.push(socket.id);
    }
    io.emit("feed:updated", { postId, likes: post.likes });
  });

  socket.on("feed:report", ({ postId }) => {
    const post = publicFeed.find((p) => p.id === postId);
    if (!post) return;
    if (!post.reports.includes(socket.id)) {
      post.reports.push(socket.id);
    }
    if (post.reports.length >= 3) {
      io.emit("feed:removed", { postId });
    }
  });

  // --- POST MUALLIFIGA TO'G'RIDAN-TO'G'RI YOZISH ---
  socket.on("feed:dm_start", ({ targetSocketId, senderProfile }) => {
    const targetSock = io.sockets.sockets.get(targetSocketId);
    if (!targetSock || targetSocketId === socket.id) {
      socket.emit("dm:unavailable");
      return;
    }

    // Agar hozir biror chatda bo'lsa, chiqaramiz
    const oldRoom = socketRoom.get(socket.id);
    if (oldRoom) {
      socket.to(oldRoom).emit("partner_left");
      socket.leave(oldRoom);
    }

    const roomId = `dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    socket.join(roomId);
    targetSock.join(roomId);
    socketRoom.set(socket.id, roomId);
    socketRoom.set(targetSock.id, roomId);

    const pA = userProfiles.get(socket.id) || senderProfile || {};
    const pB = userProfiles.get(targetSock.id) || {};
    const shared = getSharedInterests(pA.interests, pB.interests);

    socket.emit("partner_found", { roomId, partnerProfile: { ...pB, id: targetSock.id }, sharedInterests: shared });
    targetSock.emit("partner_found", { roomId, partnerProfile: { ...pA, id: socket.id }, sharedInterests: shared });
  });

  socket.on("disconnect", () => {
    waitingQueue = waitingQueue.filter((u) => u.socketId !== socket.id);
    const oldRoom = socketRoom.get(socket.id);
    if (oldRoom) {
      socket.to(oldRoom).emit("partner_left");
      socketRoom.delete(socket.id);
    }
    userProfiles.delete(socket.id);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Ghost Roulette server running on ${PORT}`));