import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "3mb" }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

const BAD_WORDS = ["haqorat1", "so'kinish", "qamash", "18+", "porno", "narkotik"];
function sanitizeText(text = "", maxLen = 300) {
  let clean = String(text).slice(0, maxLen).trim();
  for (const w of BAD_WORDS) {
    const reg = new RegExp(w, "gi");
    clean = clean.replace(reg, "***");
  }
  return clean;
}

let waitingQueue = [];
const socketRoom = new Map();
const userProfiles = new Map();
const leaderboardMap = new Map(); // socketId -> { id, name, country, rating, respect, badge }

let publicFeed = [
  {
    id: "welcome_post_1",
    authorSocketId: "system",
    authorName: "Anonim",
    age: 19,
    gender: "male",
    statusTag: "💬 Suhbatga tayyor",
    bio: "GHOST ROULETTE rasmiy tasmasi! Rasm joylang, like bosing, anonim gap yozing va profillarga kiring.",
    interests: ["⚽ Futbol", "🏀 Basketbol", "🛹 Skeyt"],
    gifts: [{ id: "gift_trophy", icon: "🏆", name: "Chempion Kubogi", count: 2 }],
    avatarId: "av_ghost",
    frameId: "fr_s1_gold",
    customAvatar: "",
    respect: 24,
    rating: 1250,
    text: "Kechki kayfiyat qalay? Kim qaysi sport yoki o'yinga qiziqadi — pastga anonim gap yozing!",
    image: "",
    likes: [],
    comments: [
      {
        id: "c_1",
        text: "Zo'r g'oya, kechki payt futbol va suhbatga tayyorman!",
        createdAt: Date.now() - 120000
      }
    ],
    reports: [],
    createdAt: Date.now() - 300000
  }
];

function getSharedInterests(a = [], b = []) {
  const setB = new Set(b);
  return a.filter((item) => setB.has(item));
}

function syncLeaderboardEntry(socketId, prof = {}) {
  const respect = Number(prof.respect) || 0;
  const rating = Number(prof.rating) || 500;
  const country = String(prof.country || "UZ").toUpperCase();
  const badge = respect >= 10 ? "🤝" : prof.avatarId === "av_crown" ? "👑" : "👻";

  leaderboardMap.set(socketId, {
    id: socketId,
    name: `Anonim #${String(socketId).slice(-4)}`,
    country,
    rating,
    respect,
    badge
  });
}

function getLeaderboardData(mode = "global", country = "UZ") {
  const all = Array.from(leaderboardMap.values());
  const filtered =
    mode === "local"
      ? all.filter((u) => (u.country || "UZ").toUpperCase() === String(country || "UZ").toUpperCase())
      : all;
  return filtered.sort((a, b) => b.rating - a.rating).slice(0, 50);
}

function tryMatchUsers() {
  while (waitingQueue.length >= 2) {
    const userA = waitingQueue.shift();
    const sockA = io.sockets.sockets.get(userA.socketId);
    if (!sockA) continue;

    let bestIdx = -1;
    let bestScore = -999;

    for (let i = 0; i < waitingQueue.length; i++) {
      const candidate = waitingQueue[i];
      const sockB = io.sockets.sockets.get(candidate.socketId);
      if (!sockB) continue;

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
  socket.emit("feed:init", publicFeed.filter((p) => (p.reports?.length || 0) < 3));
  syncLeaderboardEntry(socket.id, { respect: 0, rating: 500, country: "UZ" });

  socket.on("leaderboard:get", ({ mode = "global", country = "UZ" } = {}) => {
    socket.emit("leaderboard:data", {
      mode,
      list: getLeaderboardData(mode, country)
    });
  });

  socket.on("profile:update", (prof) => {
    if (!prof) return;
    const cleanProf = {
      ...prof,
      bio: sanitizeText(prof.bio || "", 140),
      id: socket.id
    };
    userProfiles.set(socket.id, cleanProf);
    syncLeaderboardEntry(socket.id, cleanProf);

    let updatedAny = false;
    publicFeed = publicFeed.map((p) => {
      if (p.authorSocketId === socket.id) {
        updatedAny = true;
        return {
          ...p,
          age: Number(cleanProf.age) || p.age,
          gender: cleanProf.gender || p.gender,
          statusTag: cleanProf.statusTag || p.statusTag,
          bio: cleanProf.bio,
          interests: Array.isArray(cleanProf.interests) ? cleanProf.interests.slice(0, 5) : p.interests,
          gifts: Array.isArray(cleanProf.gifts) ? cleanProf.gifts : p.gifts,
          avatarId: cleanProf.avatarId || p.avatarId,
          frameId: cleanProf.frameId || p.frameId,
          customAvatar: cleanProf.customAvatar ?? p.customAvatar,
          respect: Number(cleanProf.respect) ?? p.respect,
          rating: Number(cleanProf.rating) ?? p.rating
        };
      }
      return p;
    });

    if (updatedAny) {
      io.emit("feed:init", publicFeed.filter((p) => (p.reports?.length || 0) < 3));
    }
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
      bio: sanitizeText(profile?.bio || "", 140),
      id: socket.id
    };
    userProfiles.set(socket.id, cleanProfile);
    syncLeaderboardEntry(socket.id, cleanProfile);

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
    const clean = sanitizeText(text, 400);
    if (!clean) return;
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    socket.to(roomId).emit("receive_message", { id: msgId, roomId, text: clean });
  });

  // RESPECT tugmasi (pulga sotilmaydi, faqat suhbatda beriladi)
  socket.on("respect:send", ({ roomId }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    const room = io.sockets.adapter.rooms.get(roomId);
    if (!room) return;

    for (const memberId of room) {
      if (memberId !== socket.id) {
        const targetProf = userProfiles.get(memberId) || { respect: 0, rating: 500, country: "UZ" };
        const nextRespect = (Number(targetProf.respect) || 0) + 1;
        const nextRating = (Number(targetProf.rating) || 500) + 10;
        const updated = { ...targetProf, respect: nextRespect, rating: nextRating };
        userProfiles.set(memberId, updated);
        syncLeaderboardEntry(memberId, updated);

        io.to(memberId).emit("respect:received", {
          roomId,
          respect: nextRespect,
          rating: nextRating
        });
      }
    }
  });

  socket.on("typing", ({ roomId, isTyping }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    socket.to(roomId).emit("partner_typing", { roomId, isTyping: Boolean(isTyping) });
  });

  socket.on("send_reaction", ({ roomId, msgId, emoji }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    socket.to(roomId).emit("receive_reaction", { roomId, msgId, emoji });
  });

  socket.on("friend:request", ({ roomId }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    socket.to(roomId).emit("friend:incoming", { roomId, fromId: socket.id });
  });

  socket.on("friend:respond", ({ roomId, accepted }) => {
    if (!roomId || socketRoom.get(socket.id) !== roomId) return;
    io.to(roomId).emit("friend:result", { accepted: Boolean(accepted) });
  });

  socket.on("feed:create", (postData) => {
    const cleanText = sanitizeText(postData?.text || "", 240);
    const hasImage = typeof postData?.image === "string" && postData.image.startsWith("data:image/");
    if (!cleanText && !hasImage) return;

    const prof = userProfiles.get(socket.id) || postData?.profile || {};
    const nextRating = (Number(prof.rating) || 500) + 5;
    userProfiles.set(socket.id, { ...prof, rating: nextRating });
    syncLeaderboardEntry(socket.id, { ...prof, rating: nextRating });

    const newPost = {
      id: `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorSocketId: socket.id,
      authorName: "Anonim",
      age: Number(prof.age) || 18,
      gender: prof.gender || "male",
      statusTag: prof.statusTag || "💬 Suhbatga tayyor",
      bio: sanitizeText(prof.bio || "", 140),
      interests: Array.isArray(prof.interests) ? prof.interests.slice(0, 5) : [],
      gifts: Array.isArray(prof.gifts) ? prof.gifts : [],
      avatarId: prof.avatarId || "av_ghost",
      frameId: prof.frameId || "fr_s1_gold",
      customAvatar: prof.customAvatar || "",
      respect: Number(prof.respect) || 0,
      rating: nextRating,
      text: cleanText,
      image: hasImage ? postData.image : "",
      likes: [],
      comments: [],
      reports: [],
      createdAt: Date.now()
    };

    publicFeed = [newPost, ...publicFeed].slice(0, 60);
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
    io.emit("feed:updated", { postId, likes: post.likes, comments: post.comments });
  });

  socket.on("feed:comment", ({ postId, text }) => {
    const post = publicFeed.find((p) => p.id === postId);
    if (!post) return;
    const cleanComment = sanitizeText(text || "", 180);
    if (!cleanComment) return;

    const newComment = {
      id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      text: cleanComment,
      createdAt: Date.now()
    };
    post.comments = [...(post.comments || []), newComment].slice(-40);
    io.emit("feed:updated", { postId, likes: post.likes, comments: post.comments });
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

  socket.on("feed:dm_start", ({ targetSocketId, senderProfile }) => {
    const targetSock = io.sockets.sockets.get(targetSocketId);
    if (!targetSock || targetSocketId === socket.id) {
      socket.emit("dm:unavailable");
      return;
    }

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

  socket.on("gift:send", ({ targetSocketId, roomId, gift }) => {
    if (!gift || !gift.id) return;
    const targetId = targetSocketId || null;
    const recipientSock = targetId ? io.sockets.sockets.get(targetId) : null;

    const giftPayload = {
      id: gift.id,
      icon: gift.icon || "🎁",
      name: gift.name || "Sovg'a",
      starsRank: Number(gift.starsRank) || 1,
      priceStars: Number(gift.priceStars) || 0,
      fromSocketId: socket.id,
      sentAt: Date.now()
    };

    if (recipientSock) {
      const targetProf = userProfiles.get(targetId) || {};
      const updatedGifts = [...(targetProf.gifts || []), giftPayload];
      const nextRating = (Number(targetProf.rating) || 500) + 15;
      const updatedProf = { ...targetProf, gifts: updatedGifts, rating: nextRating };
      userProfiles.set(targetId, updatedProf);
      syncLeaderboardEntry(targetId, updatedProf);

      recipientSock.emit("gift:received", {
        gift: giftPayload,
        gifts: updatedGifts,
        rating: nextRating
      });

      publicFeed = publicFeed.map((p) =>
        p.authorSocketId === targetId ? { ...p, gifts: updatedGifts, rating: nextRating } : p
      );
      io.emit("feed:init", publicFeed.filter((p) => (p.reports?.length || 0) < 3));
    }

    if (roomId && socketRoom.get(socket.id) === roomId) {
      io.to(roomId).emit("gift:room_event", {
        roomId,
        fromSocketId: socket.id,
        gift: giftPayload
      });
    }

    socket.emit("gift:sent_ok", { targetSocketId: targetId, gift: giftPayload });
  });

  socket.on("disconnect", () => {
    waitingQueue = waitingQueue.filter((u) => u.socketId !== socket.id);
    const oldRoom = socketRoom.get(socket.id);
    if (oldRoom) {
      socket.to(oldRoom).emit("partner_left");
      socketRoom.delete(socket.id);
    }
    userProfiles.delete(socket.id);
    leaderboardMap.delete(socket.id);
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Ghost Roulette server running on ${PORT}`));
