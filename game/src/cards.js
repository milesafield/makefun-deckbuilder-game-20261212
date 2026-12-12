// Card pool for Night Market Showdown. Every card is plain data; the battle
// engine in battle.js interprets the effect fields:
// dmg/hits, block, draw, energy, poison, weak, vuln, str, thorns, heal,
// self (self damage), exhaust (removed for the rest of the battle).
export const CARDS = {
  // --- starter deck ---
  skewer:   { name: "Skewer Jab", art: "🍢", type: "attack", cost: 1, rarity: "starter", dmg: 6,
              text: "Deal 6 damage." },
  apron:    { name: "Canvas Apron", art: "🧺", type: "skill", cost: 1, rarity: "starter", block: 5,
              text: "Gain 5 Block." },
  wok:      { name: "Wok Slam", art: "🍳", type: "attack", cost: 2, rarity: "starter", dmg: 11,
              text: "Deal 11 damage." },
  // --- common ---
  chili:    { name: "Chili Toss", art: "🌶️", type: "attack", cost: 1, rarity: "common", dmg: 4, vuln: 2,
              text: "Deal 4 damage. Apply 2 Vulnerable." },
  pepper:   { name: "Pepper Dust", art: "🧂", type: "skill", cost: 1, rarity: "common", weak: 2, draw: 1,
              text: "Apply 2 Weak. Draw 1 card." },
  dumpling: { name: "Steamed Dumpling", art: "🥟", type: "skill", cost: 1, rarity: "common", block: 6, heal: 2,
              text: "Gain 6 Block. Heal 2 HP." },
  lantern:  { name: "Paper Lantern", art: "🏮", type: "skill", cost: 0, rarity: "common", draw: 2, exhaust: true,
              text: "Draw 2 cards. Exhaust." },
  firecracker: { name: "Firecracker", art: "🧨", type: "attack", cost: 1, rarity: "common", dmg: 3, hits: 3,
              text: "Deal 3 damage 3 times." },
  bubbleTea: { name: "Bubble Tea", art: "🧋", type: "skill", cost: 1, rarity: "common", energy: 1, draw: 1, exhaust: true,
              text: "Gain 1 Energy. Draw 1 card. Exhaust." },
  fan:      { name: "Folding Fan", art: "🪭", type: "skill", cost: 1, rarity: "common", block: 8,
              text: "Gain 8 Block." },
  noodle:   { name: "Noodle Whip", art: "🍜", type: "attack", cost: 1, rarity: "common", dmg: 7,
              text: "Deal 7 damage." },
  sauce:    { name: "Mystery Sauce", art: "🫙", type: "skill", cost: 1, rarity: "common", poison: 5,
              text: "Apply 5 Poison." },
  coinToss: { name: "Coin Toss", art: "🪙", type: "attack", cost: 0, rarity: "common", dmg: 4,
              text: "Deal 4 damage." },
  // --- uncommon ---
  cleaver:  { name: "Butcher Cleaver", art: "🔪", type: "attack", cost: 2, rarity: "uncommon", dmg: 14, vuln: 1,
              text: "Deal 14 damage. Apply 1 Vulnerable." },
  stinkyTofu: { name: "Stinky Tofu", art: "🧈", type: "skill", cost: 1, rarity: "uncommon", poison: 4, weak: 1,
              text: "Apply 4 Poison and 1 Weak." },
  ironGate: { name: "Iron Gate", art: "🚪", type: "skill", cost: 2, rarity: "uncommon", block: 14,
              text: "Gain 14 Block." },
  sugarRush: { name: "Sugar Rush", art: "🍬", type: "power", cost: 1, rarity: "uncommon", str: 2,
              text: "Gain 2 Strength for this battle." },
  spikyShell: { name: "Chestnut Shell", art: "🌰", type: "power", cost: 1, rarity: "uncommon", thorns: 3,
              text: "Gain 3 Thorns: attackers take 3 damage." },
  feast:    { name: "Midnight Feast", art: "🍲", type: "skill", cost: 2, rarity: "uncommon", heal: 8, draw: 1,
              text: "Heal 8 HP. Draw 1 card." },
  drumBeat: { name: "Drum Beat", art: "🥁", type: "skill", cost: 1, rarity: "uncommon", draw: 3,
              text: "Draw 3 cards." },
  skewerStorm: { name: "Skewer Storm", art: "🎯", type: "attack", cost: 2, rarity: "uncommon", dmg: 5, hits: 3,
              text: "Deal 5 damage 3 times." },
  hotOil:   { name: "Hot Oil Splash", art: "🫕", type: "attack", cost: 1, rarity: "uncommon", dmg: 5, poison: 3,
              text: "Deal 5 damage. Apply 3 Poison." },
  // --- rare ---
  dragonDance: { name: "Dragon Dance", art: "🐲", type: "power", cost: 2, rarity: "rare", str: 3, draw: 1,
              text: "Gain 3 Strength. Draw 1 card." },
  goldenWok: { name: "Golden Wok", art: "👑", type: "attack", cost: 3, rarity: "rare", dmg: 24,
              text: "Deal 24 damage." },
  moonCake: { name: "Moon Cake", art: "🥮", type: "skill", cost: 2, rarity: "rare", block: 12, heal: 6,
              text: "Gain 12 Block. Heal 6 HP." },
  venomBroth: { name: "Venom Broth", art: "🧪", type: "skill", cost: 2, rarity: "rare", poison: 11,
              text: "Apply 11 Poison." },
  neonFury: { name: "Neon Fury", art: "💥", type: "attack", cost: 2, rarity: "rare", dmg: 9, hits: 2, self: 3,
              text: "Deal 9 damage twice. Take 3 damage." },
  grandOpening: { name: "Grand Opening", art: "🎆", type: "skill", cost: 1, rarity: "rare", energy: 2, draw: 2, exhaust: true,
              text: "Gain 2 Energy. Draw 2 cards. Exhaust." },
};
export const STARTER_DECK = [
  "skewer", "skewer", "skewer", "skewer", "skewer",
  "apron", "apron", "apron", "apron", "wok",
];
export const RARITY_MARK = { starter: "·", common: "●", uncommon: "◆", rare: "★" };
// Weighted reward pool: commons are frequent, rares are a treat.
export function rewardChoices(rng, count = 3, elite = false) {
  const pool = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== "starter");
  const weight = (id) => {
    const r = CARDS[id].rarity;
    if (elite) return r === "rare" ? 5 : r === "uncommon" ? 5 : 2;
    return r === "rare" ? 1 : r === "uncommon" ? 3 : 6;
  };
  const picked = [];
  while (picked.length < count && picked.length < pool.length) {
    let total = 0;
    for (const id of pool) if (!picked.includes(id)) total += weight(id);
    let roll = rng() * total;
    for (const id of pool) {
      if (picked.includes(id)) continue;
      roll -= weight(id);
      if (roll <= 0) { picked.push(id); break; }
    }
  }
  return picked;
}
export function shopStock(rng) {
  const ids = rewardChoices(rng, 3);
  const price = { common: 45, uncommon: 75, rare: 130 };
  return ids.map((id) => ({ id, price: price[CARDS[id].rarity] + Math.floor(rng() * 16) }));
}
