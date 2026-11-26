// Catalogue des poissons.
// basePrice = prix (en pièces) d'un poisson de poids moyen.
// Le prix réel dépend du poids attrapé et du cours du marché du jour.

// Zones de pêche. La haute mer nécessite un bateau (voir shop.js).
const ZONES = {
  cotier: { label: 'Côtier', emoji: '🏞️' },
  haute_mer: { label: 'Haute mer', emoji: '🌊' },
};

const RARITIES = {
  dechet:     { label: 'Déchet',     emoji: '🗑️', color: 0x7f8c8d, weight: 8,  tier: -1 },
  commun:     { label: 'Commun',     emoji: '⚪', color: 0xbdc3c7, weight: 60, tier: 0 },
  peu_commun: { label: 'Peu commun', emoji: '🟢', color: 0x2ecc71, weight: 25, tier: 1 },
  rare:       { label: 'Rare',       emoji: '🔵', color: 0x3498db, weight: 10, tier: 2 },
  epique:     { label: 'Épique',     emoji: '🟣', color: 0x9b59b6, weight: 3,  tier: 3 },
  legendaire: { label: 'Légendaire', emoji: '🟡', color: 0xf1c40f, weight: 0.15, tier: 4 },
};

// zone : 'cotier' (rivières et lacs, par défaut) ou 'haute_mer' (nécessite un bateau, voir shop.js).
const FISH = [
  // Déchets
  { id: 'botte',      name: 'Vieille botte',     emoji: '🥾', rarity: 'dechet',     basePrice: 1,    minKg: 0.5, maxKg: 1.5, zone: 'cotier' },
  { id: 'canette',    name: 'Canette rouillée',  emoji: '🥫', rarity: 'dechet',     basePrice: 2,    minKg: 0.1, maxKg: 0.3, zone: 'cotier' },
  // Communs
  { id: 'ablette',    name: 'Ablette',           emoji: '🐟', rarity: 'commun',     basePrice: 4,    minKg: 0.05, maxKg: 0.2, zone: 'cotier' },
  { id: 'gardon',     name: 'Gardon',            emoji: '🐟', rarity: 'commun',     basePrice: 6,    minKg: 0.1, maxKg: 0.6, zone: 'cotier' },
  { id: 'perche',     name: 'Perche',            emoji: '🐟', rarity: 'commun',     basePrice: 10,   minKg: 0.2, maxKg: 1.5, zone: 'cotier' },
  // Peu communs
  { id: 'truite',     name: 'Truite',            emoji: '🐠', rarity: 'peu_commun', basePrice: 22,   minKg: 0.5, maxKg: 3, zone: 'cotier' },
  { id: 'carpe',      name: 'Carpe',             emoji: '🐠', rarity: 'peu_commun', basePrice: 28,   minKg: 2,   maxKg: 15, zone: 'cotier' },
  { id: 'brochet',    name: 'Brochet',           emoji: '🐠', rarity: 'peu_commun', basePrice: 35,   minKg: 1.5, maxKg: 12, zone: 'cotier' },
  // Rares
  { id: 'sandre',     name: 'Sandre',            emoji: '🐡', rarity: 'rare',       basePrice: 65,   minKg: 1,   maxKg: 8, zone: 'cotier' },
  { id: 'anguille',   name: 'Anguille',          emoji: '🐍', rarity: 'rare',       basePrice: 75,   minKg: 0.5, maxKg: 4, zone: 'cotier' },
  { id: 'saumon',     name: 'Saumon',            emoji: '🐡', rarity: 'rare',       basePrice: 90,   minKg: 3,   maxKg: 18, zone: 'cotier' },
  // Épiques
  { id: 'silure',     name: 'Silure',            emoji: '🦈', rarity: 'epique',     basePrice: 180,  minKg: 10,  maxKg: 90, zone: 'cotier' },
  { id: 'esturgeon',  name: 'Esturgeon',         emoji: '🦈', rarity: 'epique',     basePrice: 260,  minKg: 8,   maxKg: 60, zone: 'cotier' },
  // Légendaires
  { id: 'carpe_koi',  name: 'Carpe koï dorée',   emoji: '✨', rarity: 'legendaire', basePrice: 900,  minKg: 4,   maxKg: 20, zone: 'cotier' },
  { id: 'coelacanthe',name: 'Cœlacanthe',        emoji: '🐉', rarity: 'legendaire', basePrice: 2000, minKg: 30,  maxKg: 120, zone: 'cotier' },

  // ===== Haute mer : nécessite un bateau (voir !boutique) =====
  // Commun
  { id: 'maquereau',  name: 'Maquereau',         emoji: '🐟', rarity: 'commun',     basePrice: 9,    minKg: 0.3, maxKg: 1.2, zone: 'haute_mer' },
  // Peu communs
  { id: 'bonite',     name: 'Bonite',            emoji: '🐠', rarity: 'peu_commun', basePrice: 32,   minKg: 2,   maxKg: 10, zone: 'haute_mer' },
  { id: 'poisson_lune', name: 'Poisson-lune',    emoji: '🌕', rarity: 'peu_commun', basePrice: 55,   minKg: 40,  maxKg: 350, zone: 'haute_mer' },
  // Rares
  { id: 'thon_rouge', name: 'Thon rouge',        emoji: '🐟', rarity: 'rare',       basePrice: 145,  minKg: 20,  maxKg: 220, zone: 'haute_mer' },
  { id: 'espadon',    name: 'Espadon',           emoji: '🗡️', rarity: 'rare',       basePrice: 165,  minKg: 30,  maxKg: 280, zone: 'haute_mer' },
  // Épiques
  { id: 'marlin',     name: 'Marlin bleu',       emoji: '🐟', rarity: 'epique',     basePrice: 300,  minKg: 50,  maxKg: 400, zone: 'haute_mer' },
  { id: 'requin_marteau', name: 'Requin-marteau', emoji: '🦈', rarity: 'epique',     basePrice: 350,  minKg: 60,  maxKg: 350, zone: 'haute_mer' },
  { id: 'raie_manta', name: 'Raie manta',        emoji: '🐡', rarity: 'epique',     basePrice: 280,  minKg: 80,  maxKg: 450, zone: 'haute_mer' },
  // Légendaires
  { id: 'calmar_geant', name: 'Calmar géant',    emoji: '🦑', rarity: 'legendaire', basePrice: 2800, minKg: 40,  maxKg: 180, zone: 'haute_mer' },
  { id: 'requin_blanc', name: 'Grand requin blanc', emoji: '🦈', rarity: 'legendaire', basePrice: 4200, minKg: 150, maxKg: 580, zone: 'haute_mer' },
];

const FISH_BY_ID = Object.fromEntries(FISH.map((f) => [f.id, f]));

module.exports = { ZONES, RARITIES, FISH, FISH_BY_ID };
