export const FRAMES_CATALOG = [
  { id: "fr_none", name: "Ghost Classic", tag: "", starsRank: 1, priceStars: 0, theme: "classic" },
  { id: "fr_s1_gold", name: "S1 Legend Gold", tag: "S1", starsRank: 2, priceStars: 25, theme: "gold" },
  { id: "fr_cyber_pulse", name: "Cyber Pulse Neon", tag: "PRO", starsRank: 3, priceStars: 50, theme: "cyber" },
  { id: "fr_inferno_flame", name: "Olovli Ramka", tag: "FIRE", starsRank: 4, priceStars: 95, theme: "fire" },
  { id: "fr_frost_crystal", name: "Muzli Kristall Ramka", tag: "FROST", starsRank: 5, priceStars: 150, theme: "ice" },
  { id: "fr_crimson_overlord", name: "Crimson Overlord", tag: "VIP 6★", starsRank: 6, priceStars: 240, theme: "crimson" }
];

export const AVATARS_CATALOG = [
  { id: "av_ghost", name: "Ghost Rider", icon: "👻", starsRank: 1, priceStars: 0 },
  { id: "av_ninja", name: "Shadow Striker", icon: "🥷", starsRank: 2, priceStars: 30 },
  { id: "av_cyber", name: "Cyber Core", icon: "🤖", starsRank: 3, priceStars: 60 },
  { id: "av_phoenix", name: "Olov Ruhi", icon: "🔥", starsRank: 4, priceStars: 110 },
  { id: "av_yeti", name: "Muz Qo'riqchisi", icon: "🧊", starsRank: 5, priceStars: 165 },
  { id: "av_crown", name: "Crown Legend", icon: "👑", starsRank: 6, priceStars: 250 }
];

export const GIFTS_CATALOG = [
  { id: "gift_rose", icon: "🌹", name: "Atirgul", starsRank: 1, priceStars: 15, badge: "1★ HAMYONBOP" },
  { id: "gift_heart", icon: "❤️", name: "Yurakcha", starsRank: 1, priceStars: 20, badge: "1★ HAMYONBOP" },
  { id: "gift_fire", icon: "🔥", name: "Olov", starsRank: 2, priceStars: 30, badge: "2★ VIBE" },
  { id: "gift_ice", icon: "🧊", name: "Muz Bo'lagi", starsRank: 2, priceStars: 35, badge: "2★ CHILL" },
  { id: "gift_bear", icon: "🧸", name: "Ayiqcha", starsRank: 3, priceStars: 50, badge: "3★ CUTE" },
  { id: "gift_headphones", icon: "🎧", name: "Naushnik", starsRank: 3, priceStars: 65, badge: "3★ MUSIC" },
  { id: "gift_skate", icon: "🛹", name: "Skeyt", starsRank: 4, priceStars: 85, badge: "4★ STREET" },
  { id: "gift_ring", icon: "💍", name: "Uzuk", starsRank: 4, priceStars: 110, badge: "4★ RARE" },
  { id: "gift_lightning", icon: "⚡", name: "Yashin", starsRank: 5, priceStars: 140, badge: "5★ POWER" },
  { id: "gift_trophy", icon: "🏆", name: "Chempion Kubogi", starsRank: 5, priceStars: 175, badge: "5★ SPORT" },
  { id: "gift_diamond", icon: "💎", name: "Olmos", starsRank: 6, priceStars: 220, badge: "6★ LUXURY" },
  { id: "gift_crown", icon: "👑", name: "Qirollik Toji", starsRank: 6, priceStars: 300, badge: "6★ VIP" }
];

export const INTEREST_TAGS = [
  { id: "football", icon: "⚽", label: "Futbol" },
  { id: "basketball", icon: "🏀", label: "Basketbol" },
  { id: "volleyball", icon: "🏐", label: "Voleybol" },
  { id: "boxing", icon: "🥊", label: "Boks / MMA" },
  { id: "skate", icon: "🛹", label: "Skeyt" },
  { id: "swimming", icon: "🏊", label: "Suzish" },
  { id: "judo", icon: "🥋", label: "Dzyudo" },
  { id: "esports", icon: "🎮", label: "Kiber-sport" },
  { id: "gym", icon: "🏋️", label: "Trenajyor" },
  { id: "running", icon: "🏃", label: "Yugurish" },
  { id: "cycling", icon: "🚴", label: "Velosport" },
  { id: "shooting", icon: "🎯", label: "Merganlik" },
  { id: "music", icon: "🎧", label: "Musiqa" },
  { id: "movies", icon: "🎬", label: "Kino" },
  { id: "books", icon: "📚", label: "Kitoblar" }
];

export const ICEBREAKERS = [
  "Salom! Qaysi sport turiga ko'proq qiziqasan?",
  "Bugun kayfiyat qalay? Qayerdansan?",
  "Oxirgi marta qaysi kino yoki o'yin yoqdi?",
  "Kechki payt nimalar bilan band bo'lasan?"
];

const REGION_CODES = [
  "UZ", "KZ", "KG", "TJ", "TM", "RU", "TR", "US", "GB", "DE", "FR", "ES", "IT",
  "PL", "NL", "SE", "NO", "UA", "BY", "AZ", "GE", "AM", "AE", "SA", "QA", "EG",
  "IN", "PK", "CN", "JP", "KR", "BR", "AR", "MX", "CA", "AU"
];

export function countryCodeToFlag(code = "UZ") {
  const upper = String(code).toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return "🌍";
  return String.fromCodePoint(...[...upper].map((ch) => 127397 + ch.charCodeAt(0)));
}

export function getAllCountries(locale = "uz") {
  let displayNames = null;
  try {
    displayNames = new Intl.DisplayNames([locale, "en"], { type: "region" });
  } catch {
    displayNames = null;
  }

  return REGION_CODES.map((code) => {
    const name = displayNames?.of(code) || code;
    const flag = countryCodeToFlag(code);
    return { code, name, flag, label: `${flag} ${name}` };
  }).sort((a, b) => a.name.localeCompare(b.name, locale));
}
