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

let publicFeed = [
  {
    id: "welcome_post_1",
    authorSocketId: "system",
    authorName: "Anonim",
    age: 19,
    gender: "male",
    countryCode: "UZ",
    countryName: "O'zbekiston",
    countryFlag: "🇺🇿",
    statusTag: "💬 Suhbatga tayyor",
    bio: "GHOST ROULETTE rasmiy tasmasi! Rasm joylang, like bosing, anonim gap yozing va profillarga kiring.",
    interests: ["⚽ Futbol", "🏀 Basketbol", "🛹 Skeyt"],
    gifts: [{ id: "gift_trophy", icon: "🏆", name: "Chempion Kubogi", count: 2 }],
    avatarId: "av_ghost",
    frameId: "fr_s1_gold",
    customAvatar: "",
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

      const modeA = userA.profile.countryMatchMode || "any";
      const modeB = candidate.profile.countryMatchMode || "any";
      const countryA = userA.profile.countryCode || "UZ";
      const countryB = candidate.profile.countryCode || "UZ";

      if ((modeA === "same" || modeB === "same") && countryA !== countryB) {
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
      const sameCountryBonus = countryA === countryB ? 5 : 0;
      const score = shared.length * 10 - ageDiff * 2 + sameCountryBonus;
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

  socket.on("profile:update", (prof) => {
    if (!prof) return;
    const cleanProf = {
      ...prof,
      bio: sanitizeText(prof.bio || "", 140),
      id: socket.id
    };
    userProfiles.set(socket.id, cleanProf);

    // Foydalanuvchining tasmadagi postlaridagi profil ma'lumotlarini ham yangilab turamiz
    let updatedAny = false;
    publicFeed = publicFeed.map((p) => {
      if (p.authorSocketId === socket.id) {
        updatedAny = true;
        return {
          ...p,
          age: Number(cleanProf.age) || p.age,
          gender: cleanProf.gender || p.gender,
          countryCode: cleanProf.countryCode || p.countryCode,
          countryName: cleanProf.countryName || p.countryName,
          countryFlag: cleanProf.countryFlag || p.countryFlag,
          statusTag: cleanProf.statusTag || p.statusTag,
          bio: cleanProf.bio,
          interests: Array.isArray(cleanProf.interests) ? cleanProf.interests.slice(0, 5) : p.interests,
          gifts: Array.isArray(cleanProf.gifts) ? cleanProf.gifts : p.gifts,
          avatarId: cleanProf.avatarId || p.avatarId,
          frameId: cleanProf.frameId || p.frameId,
          customAvatar: cleanProf.customAvatar ?? p.customAvatar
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
    const newPost = {
      id: `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorSocketId: socket.id,
      authorName: "Anonim",
      age: Number(prof.age) || 18,
      gender: prof.gender || "male",
      countryCode: prof.countryCode || "UZ",
      countryName: prof.countryName || "O'zbekiston",
      countryFlag: prof.countryFlag || "🇺🇿",
      statusTag: prof.statusTag || "💬 Suhbatga tayyor",
      bio: sanitizeText(prof.bio || "", 140),
      interests: Array.isArray(prof.interests) ? prof.interests.slice(0, 5) : [],
      gifts: Array.isArray(prof.gifts) ? prof.gifts : [],
      avatarId: prof.avatarId || "av_ghost",
      frameId: prof.frameId || "fr_s1_gold",
      customAvatar: prof.customAvatar || "",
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
      priceStars: Number(gift.priceStars) || 0,
      fromSocketId: socket.id,
      sentAt: Date.now()
    };

    if (recipientSock) {
      const targetProf = userProfiles.get(targetId) || {};
      const updatedGifts = [...(targetProf.gifts || []), giftPayload];
      userProfiles.set(targetId, { ...targetProf, gifts: updatedGifts });

      recipientSock.emit("gift:received", {
        gift: giftPayload,
        gifts: updatedGifts
      });

      publicFeed = publicFeed.map((p) => (p.authorSocketId === targetId ? { ...p, gifts: updatedGifts } : p));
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
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Ghost Roulette server running on ${PORT}`));
