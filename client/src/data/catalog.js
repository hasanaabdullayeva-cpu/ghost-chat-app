export const FRAMES_CATALOG = [
  { id: "fr_none", name: "Ghost Classic", tag: "", priceStars: 0 },
  { id: "fr_s1_gold", name: "S1 Legend Gold", tag: "S1", priceStars: 0 },
  { id: "fr_cyber_pulse", name: "Cyber Pulse Neon", tag: "PRO", priceStars: 50 },
  { id: "fr_phantom_violet", name: "Phantom Eclipse", tag: "ELITE", priceStars: 95 },
  { id: "fr_crimson_overlord", name: "Crimson Overlord", tag: "VIP", priceStars: 150 }
];

export const AVATARS_CATALOG = [
  { id: "av_ghost", name: "Ghost Rider", icon: "👻", priceStars: 0 },
  { id: "av_ninja", name: "Shadow Striker", icon: "🥷", priceStars: 0 },
  { id: "av_cyber", name: "Cyber Core", icon: "🤖", priceStars: 40 },
  { id: "av_crown", name: "Crown Legend", icon: "👑", priceStars: 85 }
];

export const GIFTS_CATALOG = [
  { id: "gift_rose", icon: "🌹", name: "Atirgul", priceStars: 15, badge: "ROMANTIC" },
  { id: "gift_heart", icon: "❤️", name: "Yurakcha", priceStars: 20, badge: "LOVE" },
  { id: "gift_fire", icon: "🔥", name: "Olov", priceStars: 25, badge: "VIBE" },
  { id: "gift_bear", icon: "🧸", name: "Ayiqcha", priceStars: 35, badge: "CUTE" },
  { id: "gift_headphones", icon: "🎧", name: "Naushnik", priceStars: 45, badge: "MUSIC" },
  { id: "gift_skate", icon: "🛹", name: "Skeyt", priceStars: 55, badge: "STREET" },
  { id: "gift_ring", icon: "💍", name: "Uzuk", priceStars: 75, badge: "RARE" },
  { id: "gift_lightning", icon: "⚡", name: "Yashin", priceStars: 90, badge: "POWER" },
  { id: "gift_trophy", icon: "🏆", name: "Chempion Kubogi", priceStars: 110, badge: "SPORT" },
  { id: "gift_diamond", icon: "💎", name: "Olmos", priceStars: 135, badge: "LUXURY" },
  { id: "gift_rocket", icon: "🚀", name: "Raketa", priceStars: 150, badge: "BOOST" },
  { id: "gift_crown", icon: "👑", name: "Qirollik Toji", priceStars: 175, badge: "VIP" }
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
