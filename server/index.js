import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

const DAY_MS = 24 * 60 * 60 * 1000;
const BAD_WORDS = ["haqorat1", "so'kinish", "qamash", "18+", "porno", "narkotik"];

function sanitizeText(text = "", maxLen = 300) {
  let clean = String(text).slice(0, maxLen).trim();
  for (const w of BAD_WORDS) {
    clean = clean.replace(new RegExp(w, "gi"), "***");
  }
  return clean;
}

let waitingQueue = [];
const socketRoom = new Map();
const userProfiles = new Map();
const leaderboardMap = new Map();

let publicFeed = [
  {
    id: "welcome_post_1",
    authorSocketId: "system",
    authorName: "Anonim",
    age: 19,
    gender: "male",
    country: "UZ",
    bio: "GHOST ROULETTE — 24 soatlik tasma, RESPECT, Reyting va Mega Yashik.",
    interests: ["⚽ Futbol", "🛹 Skeyt"],
    gifts: [],
    avatarId: "av_ghost",
    frameId: "fr_none",
    customAvatar: "",
    respect: 15,
    rating: 1100,
    text: "24 soatlik postlar ishga tushdi! Kayfiyatingizni yozing, yoqsa post muddatini Stars bilan uzaytiring.",
    image: "",
    likes: [],
    comments: [],
    reports: [],
    createdAt: Date.now(),
    expiresAt: Date.now() + DAY_MS
  }
];

function purgeExpiredFeed() {
  const now = Date.now();
  const before = publicFeed.length;
  publicFeed = publicFeed.filter((p) => (p.expiresAt || 0) > now && (p.reports?.length || 0) < 3);
  if (publicFeed.length !== before) {
    io.emit("feed:init", publicFeed);
  }
}

setInterval(purgeExpiredFeed, 60 * 1000);

function getSharedInterests(a = [], b = []) {
  const setB = new Set(b);
  return a.filter((item) => setB.has(item));
}

function syncLeaderboard(socketId, prof = {}) {
  const respect = Number(prof.respect) || 0;
  const rating = Number(prof.rating) || 500;
  const country = String(prof.country || "UZ").toUpperCase();
  leaderboardMap.set(socketId, {
    id: socketId,
    name: `Anonim #${String(socketId).slice(-4)}`,
    country,
    rating,
    respect,
    badge: respect >= 10 ? "🏅" : "👻"
  });
}

function getLeaderboard(mode = "global", country = "UZ") {
  const all = Array.from(leaderboardMap.values());
  const list =
    mode === "local"
      ? all.filter((u) => (u.country || "UZ").toUpperCase() === String(country || "UZ").toUpperCase())
      : all;
  return list.sort((a, b) => b.rating - a.rating).slice(0, 50);
}

function clearSocketRoom(socket) {
  const oldRoom = socketRoom.get(socket.id);
  if (oldRoom) {
    socket.to(oldRoom).emit("partner_left");
    socket.leave(oldRoom);
    socketRoom.delete(socket.id);
  }
}

function tryMatchUsers() {
  while (waitingQueue.length >= 2) {
    const userA = waitingQueue.shift();
    const sockA = io.sockets.sockets.get(userA.socketId);
    if (!sockA) continue;

    const blockedByA = new Set(userA.profile.blockedIds || []);
    let bestIdx = -1;
    let bestScore = -999;

    for (let i = 0; i < waitingQueue.length; i++) {
      const candidate = waitingQueue[i];
      const sockB = io.sockets.sockets.get(candidate.socketId);
      if (!sockB) continue;

      const blockedByB = new Set(candidate.profile.blockedIds || []);
      if (blockedByA.has(candidate.socketId) || blockedByB.has(userA.socketId)) {
        continue;
      }

      const ageA = Number(userA.profile.age) || 18;
      const ageB = Number(candidate.profile.age) || 18;
      const ageDiff = Math.abs(ageA - ageB);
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
    sockA.emit("partner_found", { roomId, partnerProfile: { ...userB.profile, id: sockB.id }, sharedInterests: shared });
    sockB.emit("partner_found", { roomId, partnerProfile: { ...userA.profile, id: sockA.id }, sharedInterests: shared });
  }
}

io.on("connection", (socket) => {
  purgeExpiredFeed();
  socket.emit("feed:init", publicFeed);
  syncLeaderboard(socket.id, { respect: 0, rating: 500, country: "UZ" });

  socket.on("leaderboard:get", ({ mode = "global", country = "UZ" } = {}) => {
    socket.emit("leaderboard:data", { mode, list: getLeaderboard(mode, country) });
  });

  socket.on("profile:update", (prof) => {
    if (!prof) return;
    const cleanProf = { ...prof, bio: sanitizeText(prof.bio || "", 140), id: socket.id };
    userProfiles.set(socket.id, cleanProf);
    syncLeaderboard(socket.id, cleanProf);
  });

  socket.on("find_partner", (profile) => {
    waitingQueue = waitingQueue.filter((u) => u.socketId !== socket.id);
    clearSocketRoom(socket);

    const cleanProfile = { ...profile, bio: sanitizeText(profile?.bio || "", 140), id: socket.id };
    userProfiles.set(socket.id, cleanProfile);
    syncLeaderboard(socket.id, cleanProfile);

    waitingQueue.push({ socketId: socket.id, profile: cleanProfile, joinedAt: Date.now() });
    socket.emit("waiting");
    tryMatchUsers();
  });

  socket.on("stop_search", () => {
    waitingQueue = waitingQueue.filter((u) => u.socketId !== socket.id);
    clearSocketRoom(socket);
    socket.emit("idle");
  });

  socket.on("send_message", ({ roomId, text }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    const clean = sanitizeText(text, 400);
    if (!clean) return;
    socket.to(roomId).emit("receive_message", {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      text: clean
    });
  });

  socket.on("typing", ({ roomId, isTyping }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    socket.to(roomId).emit("partner_typing", { roomId, isTyping: Boolean(isTyping) });
  });

  socket.on("send_reaction", ({ roomId, msgId, emoji }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    socket.to(roomId).emit("receive_reaction", { roomId, msgId, emoji });
  });

  socket.on("respect:send", ({ roomId }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    const room = io.sockets.adapter.rooms.get(roomId);
    if (!room) return;
    for (const memberId of room) {
      if (memberId !== socket.id) {
        const cur = userProfiles.get(memberId) || { respect: 0, rating: 500, country: "UZ" };
        const next = {
          ...cur,
          respect: (Number(cur.respect) || 0) + 1,
          rating: (Number(cur.rating) || 500) + 10
        };
        userProfiles.set(memberId, next);
        syncLeaderboard(memberId, next);
        io.to(memberId).emit("respect:received", { respect: next.respect, rating: next.rating });
      }
    }
  });

  socket.on("feed:create", (postData) => {
    purgeExpiredFeed();
    const cleanText = sanitizeText(postData?.text || "", 240);
    const hasImage = typeof postData?.image === "string" && postData.image.startsWith("data:image/");
    if (!cleanText && !hasImage) return;

    const prof = userProfiles.get(socket.id) || postData?.profile || {};
    const now = Date.now();
    const newPost = {
      id: `post_${now}_${Math.random().toString(36).slice(2, 6)}`,
      authorSocketId: socket.id,
      authorName: "Anonim",
      age: Number(prof.age) || 18,
      gender: prof.gender || "male",
      country: prof.country || "UZ",
      bio: sanitizeText(prof.bio || "", 140),
      interests: Array.isArray(prof.interests) ? prof.interests.slice(0, 5) : [],
      gifts: Array.isArray(prof.gifts) ? prof.gifts : [],
      avatarId: prof.avatarId || "av_ghost",
      frameId: prof.frameId || "fr_none",
      customAvatar: prof.customAvatar || "",
      respect: Number(prof.respect) || 0,
      rating: Number(prof.rating) || 500,
      text: cleanText,
      image: hasImage ? postData.image : "",
      likes: [],
      comments: [],
      reports: [],
      createdAt: now,
      expiresAt: now + DAY_MS
    };

    publicFeed = [newPost, ...publicFeed].slice(0, 50);
    io.emit("feed:new", newPost);
  });

  socket.on("feed:extend", ({ postId, extraMs }) => {
    purgeExpiredFeed();
    const post = publicFeed.find((p) => p.id === postId);
    if (!post || post.authorSocketId !== socket.id) return;
    const addTime = Math.min(Math.max(Number(extraMs) || DAY_MS, DAY_MS), 3 * DAY_MS);
    const baseTime = Math.max(Date.now(), Number(post.expiresAt) || Date.now());
    post.expiresAt = baseTime + addTime;
    io.emit("feed:extended", { postId, expiresAt: post.expiresAt });
  });

  socket.on("feed:like", ({ postId }) => {
    const post = publicFeed.find((p) => p.id === postId);
    if (!post) return;
    post.likes = post.likes.includes(socket.id)
      ? post.likes.filter((id) => id !== socket.id)
      : [...post.likes, socket.id];
    io.emit("feed:updated", { postId, likes: post.likes, comments: post.comments });
  });

  socket.on("feed:comment", ({ postId, text }) => {
    const post = publicFeed.find((p) => p.id === postId);
    if (!post) return;
    const cleanComment = sanitizeText(text || "", 180);
    if (!cleanComment) return;
    post.comments = [
      ...(post.comments || []),
      { id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, text: cleanComment, createdAt: Date.now() }
    ].slice(-30);
    io.emit("feed:updated", { postId, likes: post.likes, comments: post.comments });
  });

  socket.on("feed:report", ({ postId }) => {
    const post = publicFeed.find((p) => p.id === postId);
    if (!post) return;
    if (!post.reports.includes(socket.id)) post.reports.push(socket.id);
    if (post.reports.length >= 3) {
      publicFeed = publicFeed.filter((p) => p.id !== postId);
      io.emit("feed:removed", { postId });
    }
  });

  socket.on("gift:send", ({ targetSocketId, roomId, gift }) => {
    if (!gift?.id || !targetSocketId) return;
    const recipientSock = io.sockets.sockets.get(targetSocketId);
    const giftPayload = {
      id: gift.id,
      icon: gift.icon || "🎁",
      name: gift.name || "Sovg'a",
      starsRank: Number(gift.starsRank) || 1,
      priceStars: Number(gift.priceStars) || 0,
      sentAt: Date.now()
    };

    if (recipientSock) {
      const targetProf = userProfiles.get(targetSocketId) || {};
      const updatedGifts = [...(targetProf.gifts || []), giftPayload];
      const nextRating = (Number(targetProf.rating) || 500) + 15;
      const updated = { ...targetProf, gifts: updatedGifts, rating: nextRating };
      userProfiles.set(targetSocketId, updated);
      syncLeaderboard(targetSocketId, updated);
      recipientSock.emit("gift:received", { gift: giftPayload, gifts: updatedGifts, rating: nextRating });
    }

    if (roomId && socketRoom.get(socket.id) === roomId) {
      io.to(roomId).emit("gift:room_event", { roomId, fromSocketId: socket.id, gift: giftPayload });
    }
    socket.emit("gift:sent_ok", { gift: giftPayload });
  });

  socket.on("disconnect", () => {
    waitingQueue = waitingQueue.filter((u) => u.socketId !== socket.id);
    clearSocketRoom(socket);
    userProfiles.delete(socket.id);
    leaderboardMap.delete(socket.id);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Ghost Roulette MVP server running on ${PORT}`));
