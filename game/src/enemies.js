// Enemy roster: night-market troublemakers with readable intent patterns.
// Each move: { kind: attack|block|buff|debuff|multi, amount, hits, label }.
// `pattern` cycles; `opening` (optional) is always the first move.
export const ENEMIES = {
  pickpocket: { name: "Pickpocket Pip", art: "🦝", hp: 30, tier: "normal",
    pattern: [
      { kind: "attack", amount: 6, label: "Quick Snatch" },
      { kind: "attack", amount: 8, label: "Shiv Poke" },
      { kind: "block", amount: 7, label: "Duck Behind Stall" },
    ] },
  drunk: { name: "Drunken Uncle", art: "🥴", hp: 38, tier: "normal",
    pattern: [
      { kind: "attack", amount: 9, label: "Bottle Swing" },
      { kind: "debuff", weak: 1, label: "Slurred Insult" },
      { kind: "attack", amount: 7, label: "Stumbling Punch" },
    ] },
  strayCat: { name: "Alley Cat Gang", art: "🐈‍⬛", hp: 27, tier: "normal",
    pattern: [
      { kind: "multi", amount: 3, hits: 2, label: "Scratch Flurry" },
      { kind: "attack", amount: 7, label: "Pounce" },
      { kind: "multi", amount: 2, hits: 3, label: "Kitten Swarm" },
    ] },
  tofuGolem: { name: "Tofu Golem", art: "🧊", hp: 46, tier: "normal",
    pattern: [
      { kind: "block", amount: 10, label: "Firm Up" },
      { kind: "attack", amount: 10, label: "Bean Curd Slam" },
      { kind: "attack", amount: 8, label: "Soy Splash" },
    ] },
  fortuneTeller: { name: "Madame Mirage", art: "🔮", hp: 34, tier: "normal",
    opening: { kind: "debuff", vuln: 2, label: "Ill Omen" },
    pattern: [
      { kind: "attack", amount: 8, label: "Crystal Bolt" },
      { kind: "buff", str: 2, label: "Fate Weaving" },
      { kind: "attack", amount: 9, label: "Tarot Slash" },
    ] },
  scooter: { name: "Scooter Bandit", art: "🛵", hp: 40, tier: "normal",
    pattern: [
      { kind: "attack", amount: 11, label: "Drive-By Grab" },
      { kind: "block", amount: 8, label: "Rev Engine" },
      { kind: "multi", amount: 4, hits: 2, label: "Exhaust Puffs" },
    ] },
  // --- elites ---
  grillMaster: { name: "Grill Master Gao", art: "🧌", hp: 60, tier: "elite",
    opening: { kind: "buff", str: 2, label: "Stoke the Coals" },
    pattern: [
      { kind: "attack", amount: 11, label: "Flaming Skewer" },
      { kind: "multi", amount: 5, hits: 2, label: "Charcoal Toss" },
      { kind: "block", amount: 12, label: "Iron Apron" },
      { kind: "attack", amount: 13, label: "Inferno Wok" },
    ] },
  lanternWitch: { name: "Lantern Witch", art: "🧙‍♀️", hp: 54, tier: "elite",
    opening: { kind: "debuff", weak: 2, label: "Dim the Lights" },
    pattern: [
      { kind: "attack", amount: 10, label: "Soul Lantern" },
      { kind: "buff", str: 3, label: "Harvest Glow" },
      { kind: "multi", amount: 4, hits: 3, label: "Ember Wisps" },
      { kind: "attack", amount: 12, label: "Paper Curse" },
    ] },
  // --- boss: two phases, enrages below half health ---
  marketKing: { name: "The Night Market King", art: "🦁", hp: 108, tier: "boss",
    opening: { kind: "buff", str: 2, label: "Royal Decree" },
    pattern: [
      { kind: "attack", amount: 13, label: "Golden Abacus" },
      { kind: "multi", amount: 5, hits: 3, label: "Coin Rain" },
      { kind: "block", amount: 16, label: "Throne of Crates" },
      { kind: "debuff", vuln: 2, label: "Price Gouging" },
    ],
    enragedPattern: [
      { kind: "attack", amount: 16, label: "Lion Dance Rampage" },
      { kind: "multi", amount: 5, hits: 3, label: "Firework Barrage" },
      { kind: "buff", str: 3, label: "Market Frenzy" },
      { kind: "attack", amount: 15, label: "Final Feast" },
    ] },
};
export const NORMAL_POOL = Object.keys(ENEMIES).filter((id) => ENEMIES[id].tier === "normal");
export const ELITE_POOL = Object.keys(ENEMIES).filter((id) => ENEMIES[id].tier === "elite");
// Enemy health grows a little with each row of the market.
export function scaledHp(id, row) {
  const base = ENEMIES[id].hp;
  if (ENEMIES[id].tier === "boss") return base;
  return Math.round(base * (1 + row * 0.035));
}
export function intentText(move, strBonus) {
  if (!move) return "";
  switch (move.kind) {
    case "attack": return `⚔ ${move.label}: ${move.amount + strBonus} dmg`;
    case "multi": return `⚔ ${move.label}: ${move.amount + strBonus}×${move.hits} dmg`;
    case "block": return `🛡 ${move.label}: +${move.amount} Block`;
    case "buff": return `💪 ${move.label}: +${move.str} Strength`;
    case "debuff": return `🌀 ${move.label}: ${move.weak ? move.weak + " Weak" : move.vuln + " Vulnerable"} on you`;
    default: return move.label;
  }
}
