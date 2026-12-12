// Night Market Showdown — a roguelike deckbuilder.
// Cross nine rows of lantern-lit stalls, build your deck card by card,
// and dethrone the Night Market King. All state lives in `run` / `battle`.
import { CARDS, STARTER_DECK, RARITY_MARK, rewardChoices, shopStock } from "./cards.js";
import { ENEMIES, NORMAL_POOL, ELITE_POOL, scaledHp, intentText } from "./enemies.js";
import { sfx, toggleMute, isMuted } from "./audio.js";

const stage = document.getElementById("stage");
const overlay = document.getElementById("overlay");
const params = new URLSearchParams(location.search);

// ---------- seeded rng so a run (and a screenshot) is reproducible ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(1);
const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- run state ----------
let run = null;    // the whole run: hp, gold, deck, map
let battle = null; // current battle, or null between stalls
let screen = "title";

const NODE_META = {
  battle: { icon: "⚔️", label: "Stall Fight" },
  elite:  { icon: "👹", label: "Elite" },
  rest:   { icon: "🍵", label: "Tea House" },
  shop:   { icon: "🛍️", label: "Vendor" },
  event:  { icon: "🎲", label: "Curiosity" },
  boss:   { icon: "🦁", label: "Market King" },
};
const ROWS = 9; // 8 rows of stalls + the boss row

function nodeType(row, col, count) {
  if (row === ROWS - 1) return "boss";
  if (row === 0) return "battle";
  if (row === ROWS - 2) return col % 2 === 0 ? "rest" : "shop"; // catch your breath
  const roll = rng();
  if (row >= 3 && roll < 0.16) return "elite";
  if (roll < 0.30) return "rest";
  if (roll < 0.44) return "shop";
  if (roll < 0.58) return "event";
  return "battle";
}
function generateMap() {
  const rows = [];
  for (let r = 0; r < ROWS; r++) {
    const count = r === ROWS - 1 ? 1 : randInt(3, 4);
    const row = [];
    for (let c = 0; c < count; c++) {
      const type = nodeType(r, c, count);
      row.push({
        row: r, col: c, type, done: false,
        x: count === 1 ? 0.5 : 0.14 + (0.72 * c) / (count - 1) + (rng() - 0.5) * 0.05,
        y: 0.91 - (0.85 * r) / (ROWS - 1),
        next: [],
        enemyId: type === "boss" ? "marketKing"
          : type === "elite" ? pick(ELITE_POOL)
          : type === "battle" ? pick(NORMAL_POOL) : null,
      });
    }
    rows.push(row);
  }
  for (let r = 0; r < ROWS - 1; r++) {
    for (const node of rows[r]) {
      const sorted = [...rows[r + 1]].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].col);
      if (sorted[1] && rng() < 0.55) node.next.push(sorted[1].col);
    }
    for (const up of rows[r + 1]) { // every stall must be reachable
      if (!rows[r].some((n) => n.next.includes(up.col))) {
        const nearest = [...rows[r]].sort((a, b) => Math.abs(a.x - up.x) - Math.abs(b.x - up.x))[0];
        nearest.next.push(up.col);
      }
    }
  }
  return rows;
}
function newRun(seed) {
  rng = mulberry32(seed);
  run = {
    seed, hp: 70, maxHp: 70, gold: 60, deck: [...STARTER_DECK],
    map: generateMap(), pos: null,
    stats: { battles: 0, cardsTaken: 0, goldEarned: 0 },
  };
  battle = null;
}
function reachableNodes() {
  if (!run.pos) return run.map[0];
  const here = run.map[run.pos.row][run.pos.col];
  if (here.row === ROWS - 1) return [];
  return here.next.map((c) => run.map[here.row + 1][c]);
}
function currentNode() { return run.pos ? run.map[run.pos.row][run.pos.col] : null; }

// ---------- small ui helpers ----------
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
function syncTopbar() {
  document.getElementById("hp-num").textContent = `${Math.max(0, run.hp)}/${run.maxHp}`;
  document.getElementById("gold-num").textContent = run.gold;
  document.getElementById("deck-num").textContent = run.deck.length;
  document.getElementById("floor-num").textContent =
    run.pos ? `Row ${run.pos.row + 1} / ${ROWS}` : "Market Gate";
}
let toastTimer = null;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2400);
}
function cardEl(id, opts = {}) {
  const c = CARDS[id];
  const e = el("div", `card ${c.type}${opts.unplayable ? " unplayable" : ""}`);
  e.innerHTML =
    `<div class="cost">${c.cost}</div>` +
    `<div class="card-name">${c.name}</div>` +
    `<div class="card-art">${c.art}</div>` +
    `<div class="card-type">${c.type}</div>` +
    `<div class="card-text">${c.text}</div>` +
    `<div class="rarity" title="${c.rarity}">${RARITY_MARK[c.rarity]}</div>` +
    (opts.keyHint ? `<div class="key-hint">[${opts.keyHint}]</div>` : "");
  if (opts.onClick) e.addEventListener("click", opts.onClick);
  return e;
}
function floatNum(hostId, text, color) {
  const host = document.getElementById(hostId);
  if (!host) return;
  const f = el("div", "float-num", text);
  f.style.color = color;
  f.style.left = `${38 + Math.random() * 24}%`;
  f.style.top = "18%";
  host.appendChild(f);
  setTimeout(() => f.remove(), 1100);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- screens: title & map ----------
function showTitle() {
  screen = "title";
  stage.innerHTML = "";
  const s = el("div", "screen");
  s.innerHTML = `
    <div class="lantern-row"><div class="lantern"></div><div class="lantern pink"></div>
      <div class="lantern teal"></div><div class="lantern"></div><div class="lantern pink"></div></div>
    <h1>🏮 Night Market Showdown 🏮</h1>
    <p class="sub">A roguelike deckbuilder. Nine rows of stalls, one deck of skewers and secrets,<br>
      and the Night Market King waiting at the top. Every run, a different deck.</p>
    <div class="howto">
      <div><b>🗺️ Pick your path</b>Choose which stall to visit next — fights, elites, tea houses, vendors and curiosities.</div>
      <div><b>🂡 Play your hand</b>Spend 3 Energy each turn. Watch the enemy intent above its head before you commit.</div>
      <div><b>🎴 Build the deck</b>After every fight, draft 1 of 3 cards. Poison, Strength, Thorns — find your combo.</div>
    </div>`;
  const btn = el("button", "big-btn", "Enter the Market ▶");
  btn.addEventListener("click", () => { sfx.coin(); showMap(); });
  s.appendChild(btn);
  stage.appendChild(s);
  syncTopbar();
}
function showMap() {
  screen = "map";
  battle = null;
  stage.innerHTML = "";
  const s = el("div", "screen");
  s.appendChild(el("h1", "", run.pos ? "🗺️ Choose your next stall" : "🗺️ The market stretches ahead…"));
  s.appendChild(el("p", "sub", "Glowing stalls are reachable. The 🦁 Night Market King waits at the top row."));
  const wrap = el("div", "");
  wrap.id = "map-wrap";
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.id = "map-svg";
  svg.setAttribute("viewBox", "0 0 1000 1000");
  svg.setAttribute("preserveAspectRatio", "none");
  const reach = new Set(reachableNodes().map((n) => `${n.row}:${n.col}`));
  for (const row of run.map) for (const node of row) {
    for (const c of node.next) {
      const up = run.map[node.row + 1][c];
      const line = document.createElementNS(NS, "line");
      line.setAttribute("x1", node.x * 1000); line.setAttribute("y1", node.y * 1000);
      line.setAttribute("x2", up.x * 1000); line.setAttribute("y2", up.y * 1000);
      const walked = node.done && run.pos && up.row === run.pos.row && up.col === run.pos.col;
      const open = run.pos && node.row === run.pos.row && node.col === run.pos.col;
      line.setAttribute("stroke", walked || open ? "#ffc94d" : "#8a6bb8");
      line.setAttribute("stroke-width", walked || open ? 7 : 4);
      line.setAttribute("stroke-dasharray", walked || open ? "" : "3 12");
      line.setAttribute("stroke-linecap", "round");
      line.setAttribute("opacity", walked || open ? 0.95 : 0.55);
      svg.appendChild(line);
    }
  }
  wrap.appendChild(svg);
  for (const row of run.map) for (const node of row) {
    const meta = NODE_META[node.type];
    const isReach = reach.has(`${node.row}:${node.col}`);
    const isHere = run.pos && node.row === run.pos.row && node.col === run.pos.col;
    const d = el("div",
      `map-node ${node.type}${node.done ? " done" : ""}${isReach ? " reachable" : ""}${isHere ? " current" : ""}`,
      `${meta.icon}<span class="node-label">${isHere ? "📍 you" : meta.label}</span>`);
    d.style.left = `${node.x * 100}%`;
    d.style.top = `${node.y * 100}%`;
    d.title = meta.label + (node.enemyId ? `: ${ENEMIES[node.enemyId].name}` : "");
    if (isReach) d.addEventListener("click", () => enterNode(node));
    wrap.appendChild(d);
  }
  s.appendChild(wrap);
  s.appendChild(el("div", "map-legend",
    "<span>⚔️ Fight</span><span>👹 Elite (better loot)</span><span>🍵 Tea House (heal)</span>" +
    "<span>🛍️ Vendor</span><span>🎲 Curiosity</span><span>🦁 Boss</span>"));
  stage.appendChild(s);
  syncTopbar();
}
function enterNode(node) {
  run.pos = { row: node.row, col: node.col };
  node.done = true;
  sfx.click();
  if (node.type === "battle" || node.type === "elite" || node.type === "boss") startBattle(node);
  else if (node.type === "rest") showRest();
  else if (node.type === "shop") showShop();
  else showEvent();
  syncTopbar();
}

// ---------- battle engine ----------
function startBattle(node) {
  const def = ENEMIES[node.enemyId];
  const hp = scaledHp(node.enemyId, node.row);
  battle = {
    node, def, turn: 1, energy: 3, log: `${def.name} blocks your path!`, over: false, busy: false,
    enemy: { hp, maxHp: hp, block: 0, str: 0, weak: 0, vuln: 0, poison: 0, moveIdx: 0, enraged: false },
    player: { block: 0, str: 0, thorns: 0, weak: 0, vuln: 0 },
    drawPile: shuffled(run.deck), hand: [], discard: [], exhausted: [],
    move: def.opening || def.pattern[0],
  };
  run.stats.battles++;
  if (node.type === "boss") sfx.boss();
  drawCards(5);
  screen = "battle";
  renderBattle();
}
function drawCards(n) {
  for (let i = 0; i < n; i++) {
    if (battle.drawPile.length === 0) {
      if (battle.discard.length === 0) return;
      battle.drawPile = shuffled(battle.discard);
      battle.discard = [];
      battle.log = "Discard shuffled back into your deck.";
    }
    if (battle.hand.length < 10) battle.hand.push(battle.drawPile.pop());
  }
}
// Damage after Strength, Weak (attacker) and Vulnerable (defender).
function attackDamage(base, attacker, defender) {
  let dmg = base + (attacker.str || 0);
  if (attacker.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (defender.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}
function hurtEnemy(amount) {
  const e = battle.enemy;
  const blocked = Math.min(e.block, amount);
  e.block -= blocked;
  const dealt = amount - blocked;
  e.hp -= dealt;
  return dealt;
}
function hurtPlayer(amount) {
  const p = battle.player;
  const blocked = Math.min(p.block, amount);
  p.block -= blocked;
  const dealt = amount - blocked;
  run.hp -= dealt;
  return dealt;
}
function checkBossEnrage() {
  const e = battle.enemy;
  if (battle.def.tier === "boss" && !e.enraged && e.hp > 0 && e.hp <= e.maxHp / 2) {
    e.enraged = true;
    e.moveIdx = 0;
    battle.move = battle.def.enragedPattern[0];
    battle.log = "🦁 The King is ENRAGED! His moves grow fiercer!";
    sfx.boss();
    toast("🦁 The Night Market King is enraged!");
  }
}
function playCard(handIdx) {
  if (!battle || battle.over || battle.busy) return;
  const id = battle.hand[handIdx];
  const card = CARDS[id];
  if (!card || card.cost > battle.energy) { sfx.click(); return; }
  battle.energy -= card.cost;
  battle.hand.splice(handIdx, 1);
  const e = battle.enemy, p = battle.player;
  const notes = [];
  sfx.card();
  if (card.dmg) {
    let total = 0;
    for (let h = 0; h < (card.hits || 1); h++) {
      total += hurtEnemy(attackDamage(card.dmg, p, e));
      if (e.hp <= 0) break;
    }
    notes.push(`dealt ${total} damage`);
    sfx.hit();
    setTimeout(() => floatNum("enemy-fighter", `-${total}`, "#ff6b5a"), 30);
  }
  if (card.block) { p.block += card.block; notes.push(`gained ${card.block} Block`); sfx.block(); }
  if (card.poison) { e.poison += card.poison; notes.push(`applied ${card.poison} Poison`); sfx.poison(); }
  if (card.weak) { e.weak += card.weak; notes.push(`applied ${card.weak} Weak`); }
  if (card.vuln) { e.vuln += card.vuln; notes.push(`applied ${card.vuln} Vulnerable`); }
  if (card.str) { p.str += card.str; notes.push(`gained ${card.str} Strength`); sfx.power(); }
  if (card.thorns) { p.thorns += card.thorns; notes.push(`gained ${card.thorns} Thorns`); sfx.power(); }
  if (card.heal) {
    const healed = Math.min(card.heal, run.maxHp - run.hp);
    run.hp += healed; notes.push(`healed ${healed}`); sfx.heal();
    setTimeout(() => floatNum("player-fighter", `+${healed} ❤`, "#8affc1"), 30);
  }
  if (card.energy) { battle.energy += card.energy; notes.push(`gained ${card.energy} Energy`); }
  if (card.self) { run.hp -= card.self; notes.push(`took ${card.self} damage`); sfx.hurt(); }
  if (card.draw) drawCards(card.draw);
  (card.exhaust || card.type === "power" ? battle.exhausted : battle.discard).push(id);
  battle.log = `${card.art} ${card.name}: ${notes.join(", ")}.`;
  checkBossEnrage();
  renderBattle();
  document.getElementById("enemy-fighter")?.classList.add("hit");
  if (e.hp <= 0) return winBattle();
  if (run.hp <= 0) return loseRun();
}
async function endTurn() {
  if (!battle || battle.over || battle.busy) return;
  battle.busy = true;
  sfx.turn();
  battle.discard.push(...battle.hand);
  battle.hand = [];
  if (battle.player.weak > 0) battle.player.weak--;
  if (battle.player.vuln > 0) battle.player.vuln--;
  renderBattle();
  await sleep(520);
  const e = battle.enemy, p = battle.player;
  e.block = 0; // enemy Block expires as its turn begins
  if (e.poison > 0) {
    e.hp -= e.poison;
    battle.log = `☠️ Poison deals ${e.poison} damage to ${battle.def.name}.`;
    sfx.poison();
    e.poison--;
    renderBattle();
    floatNum("enemy-fighter", "☠️", "#9be15d");
    await sleep(620);
    checkBossEnrage();
    if (e.hp <= 0) return winBattle();
  }
  const move = battle.move;
  if (move.kind === "attack" || move.kind === "multi") {
    let total = 0;
    for (let h = 0; h < (move.hits || 1); h++) {
      total += hurtPlayer(attackDamage(move.amount, e, p));
      if (p.thorns > 0 && e.hp > 0) hurtEnemy(p.thorns);
      if (run.hp <= 0 || e.hp <= 0) break;
    }
    battle.log = `${battle.def.art} ${move.label}! You take ${total} damage` +
      (p.thorns > 0 ? `, thorns sting back.` : ".");
    sfx.hurt();
    renderBattle();
    document.getElementById("player-fighter")?.classList.add("hit");
    floatNum("player-fighter", `-${total}`, "#ff6b5a");
  } else if (move.kind === "block") {
    e.block += move.amount;
    battle.log = `${battle.def.art} ${move.label}: gains ${move.amount} Block.`;
    sfx.block(); renderBattle();
  } else if (move.kind === "buff") {
    e.str += move.str;
    battle.log = `${battle.def.art} ${move.label}: +${move.str} Strength!`;
    sfx.power(); renderBattle();
  } else if (move.kind === "debuff") {
    if (move.weak) p.weak += move.weak;
    if (move.vuln) p.vuln += move.vuln;
    battle.log = `${battle.def.art} ${move.label}: you are ${move.weak ? "Weakened" : "Vulnerable"}!`;
    sfx.poison(); renderBattle();
  }
  await sleep(680);
  if (e.hp <= 0) return winBattle();
  if (run.hp <= 0) return loseRun();
  if (e.weak > 0) e.weak--;
  if (e.vuln > 0) e.vuln--;
  const pattern = e.enraged ? battle.def.enragedPattern : battle.def.pattern;
  e.moveIdx = (e.moveIdx + 1) % pattern.length;
  battle.move = pattern[e.moveIdx];
  battle.turn++;
  battle.energy = 3;
  p.block = 0; // your Block expires as your turn begins
  drawCards(5);
  battle.busy = false;
  renderBattle();
}

function statusChips(who, isPlayer) {
  const chips = [];
  if (who.block > 0) chips.push(`<span class="chip block">🛡 ${who.block} Block</span>`);
  if (who.str > 0) chips.push(`<span class="chip strength">💪 ${who.str} Strength</span>`);
  if (isPlayer && who.thorns > 0) chips.push(`<span class="chip thorns">🌰 ${who.thorns} Thorns</span>`);
  if (!isPlayer && who.poison > 0) chips.push(`<span class="chip poison">☠️ ${who.poison} Poison</span>`);
  if (who.weak > 0) chips.push(`<span class="chip weak">🌀 ${who.weak} Weak</span>`);
  if (who.vuln > 0) chips.push(`<span class="chip vuln">🎯 ${who.vuln} Vulnerable</span>`);
  return chips.join("") || `<span class="chip" style="opacity:.55">no effects</span>`;
}
function renderBattle() {
  screen = "battle";
  const e = battle.enemy, p = battle.player, def = battle.def;
  stage.innerHTML = "";
  const wrap = el("div", "");
  wrap.id = "battle";
  const arena = el("div", "");
  arena.id = "arena";
  const intent = battle.move;
  const hostile = intent.kind === "attack" || intent.kind === "multi";
  arena.innerHTML = `
    <div class="fighter" id="player-fighter">
      <div class="name">🧑‍🍳 You, the Stall Runner</div>
      <div class="sprite">🧑‍🍳</div>
      <div class="hpbar player"><div class="fill" style="width:${Math.max(0, run.hp / run.maxHp * 100)}%"></div>
        <span>❤ ${Math.max(0, run.hp)} / ${run.maxHp}</span></div>
      <div class="status-row">${statusChips(p, true)}</div>
    </div>
    <div class="fighter enemy${def.tier === "boss" ? " boss" : ""}" id="enemy-fighter">
      <div class="intent${hostile ? "" : " calm"}">Intent: ${intentText(intent, e.str)}</div>
      <div class="name">${def.name}${e.enraged ? " 🔥 ENRAGED" : ""}</div>
      <div class="sprite">${def.art}</div>
      <div class="hpbar"><div class="fill" style="width:${Math.max(0, e.hp / e.maxHp * 100)}%"></div>
        <span>❤ ${Math.max(0, e.hp)} / ${e.maxHp}</span></div>
      <div class="status-row">${statusChips(e, false)}</div>
    </div>`;
  wrap.appendChild(arena);
  const log = el("div", "", battle.log);
  log.id = "battle-log";
  wrap.appendChild(log);
  const zone = el("div", "");
  zone.id = "hand-zone";
  zone.innerHTML = `
    <div class="pile"><span class="pile-icon">🂠</span>Draw<br><b>${battle.drawPile.length}</b></div>
    <div id="energy"><div>${battle.energy}<small>ENERGY</small></div></div>`;
  const hand = el("div", "");
  hand.id = "hand";
  battle.hand.forEach((id, i) => {
    const c = cardEl(id, {
      unplayable: CARDS[id].cost > battle.energy || battle.busy,
      keyHint: i + 1,
      onClick: () => playCard(i),
    });
    const tilt = (i - (battle.hand.length - 1) / 2) * 3.2;
    c.style.transform = `rotate(${tilt}deg) translateY(${Math.abs(tilt) * 1.6}px)`;
    hand.appendChild(c);
  });
  zone.appendChild(hand);
  const endBtn = el("button", "big-btn", battle.busy ? "Enemy turn…" : "End Turn ⏎");
  endBtn.id = "btn-endturn";
  endBtn.disabled = battle.busy || battle.over;
  endBtn.addEventListener("click", endTurn);
  zone.appendChild(endBtn);
  zone.insertAdjacentHTML("beforeend",
    `<div class="pile"><span class="pile-icon">🗑️</span>Discard<br><b>${battle.discard.length}</b></div>`);
  wrap.appendChild(zone);
  stage.appendChild(wrap);
  syncTopbar();
}
function winBattle() {
  battle.over = true;
  const tier = battle.def.tier;
  if (tier === "boss") return showEnd(true);
  const gold = tier === "elite" ? randInt(45, 65) : randInt(18, 30);
  run.gold += gold;
  run.stats.goldEarned += gold;
  sfx.win(); sfx.coin();
  showReward(gold, tier === "elite");
}
function showReward(gold, elite) {
  screen = "reward";
  const choices = rewardChoices(rng, 3, elite);
  stage.innerHTML = "";
  const s = el("div", "screen");
  s.innerHTML = `<div class="big-emoji">${elite ? "👑" : "🎉"}</div>
    <h1>${elite ? "Elite defeated!" : "Stall cleared!"}</h1>
    <p class="sub">You pocket <b style="color:var(--gold)">🪙 ${gold} gold</b>. Draft a card for your deck — or skip to keep it lean.</p>`;
  const row = el("div", "pick-row");
  for (const id of choices) {
    row.appendChild(cardEl(id, {
      onClick: () => {
        run.deck.push(id);
        run.stats.cardsTaken++;
        sfx.power();
        toast(`🎴 Added ${CARDS[id].name} to your deck (${run.deck.length} cards)`);
        showMap();
      },
    }));
  }
  s.appendChild(row);
  const skip = el("button", "ghost-btn", "Skip — no card");
  skip.addEventListener("click", () => { sfx.click(); showMap(); });
  s.appendChild(skip);
  stage.appendChild(s);
  syncTopbar();
}

// ---------- rest / shop / event ----------
function choiceScreen(emoji, title, sub, choices) {
  stage.innerHTML = "";
  const s = el("div", "screen");
  s.innerHTML = `<div class="big-emoji">${emoji}</div><h1>${title}</h1><p class="sub">${sub}</p>`;
  const list = el("div", "choice-list");
  for (const ch of choices) {
    const b = el("button", "choice", ch.html);
    b.disabled = !!ch.disabled;
    b.addEventListener("click", ch.onClick);
    list.appendChild(b);
  }
  s.appendChild(list);
  stage.appendChild(s);
  syncTopbar();
}
function showRest() {
  screen = "rest";
  const heal = Math.round(run.maxHp * 0.3);
  choiceScreen("🍵", "Tea House", "Steam, jasmine, and a moment to breathe. Choose one:", [
    { html: `<b>🍵 Rest</b> — heal <b>${heal} HP</b> (now ${run.hp}/${run.maxHp})`,
      onClick: () => { run.hp = Math.min(run.maxHp, run.hp + heal); sfx.heal(); toast(`🍵 Healed to ${run.hp}/${run.maxHp}`); showMap(); } },
    { html: `<b>✂️ Trim the deck</b> — remove one card from your deck for good`,
      onClick: () => pickCardToRemove(() => showMap()) },
    { html: `<b>💪 Train</b> — gain <b>+4 max HP</b> and heal 4`,
      onClick: () => { run.maxHp += 4; run.hp += 4; sfx.power(); toast(`💪 Max HP now ${run.maxHp}`); showMap(); } },
  ]);
}
function showShop() {
  screen = "shop";
  const stock = shopStock(rng);
  let removeUsed = false;
  const render = () => {
    stage.innerHTML = "";
    const s = el("div", "screen");
    s.innerHTML = `<h1>🛍️ Vendor's Stall</h1>
      <p class="sub">"Finest cards in the market, friend!" You have <b style="color:var(--gold)">🪙 ${run.gold}</b>.</p>`;
    const row = el("div", "pick-row");
    for (const item of stock) {
      const cell = el("div", "shop-item");
      if (item.sold) {
        cell.innerHTML = `<div class="big-emoji" style="font-size:64px">✅</div><div class="price">SOLD</div>`;
      } else {
        cell.appendChild(cardEl(item.id, {
          unplayable: run.gold < item.price,
          onClick: () => {
            if (run.gold < item.price) { toast("🪙 Not enough gold!"); return; }
            run.gold -= item.price;
            run.deck.push(item.id);
            run.stats.cardsTaken++;
            item.sold = true;
            sfx.coin();
            toast(`🎴 Bought ${CARDS[item.id].name}`);
            render();
          },
        }));
        cell.appendChild(el("div", `price${run.gold < item.price ? " cant" : ""}`, `🪙 ${item.price}`));
      }
      row.appendChild(cell);
    }
    s.appendChild(row);
    const list = el("div", "choice-list");
    const rm = el("button", "choice",
      `<b>✂️ Card removal — 🪙 50</b> ${removeUsed ? "(already used here)" : "the vendor burns one card from your deck"}`);
    rm.disabled = removeUsed || run.gold < 50;
    rm.addEventListener("click", () => pickCardToRemove(() => {
      run.gold -= 50; removeUsed = true; sfx.coin(); render();
    }));
    list.appendChild(rm);
    const leave = el("button", "big-btn", "Leave the stall ▶");
    leave.addEventListener("click", () => { sfx.click(); showMap(); });
    list.appendChild(leave);
    s.appendChild(list);
    stage.appendChild(s);
    syncTopbar();
  };
  render();
}
const EVENTS = [
  { emoji: "🎰", title: "Lucky Wheel", sub: "A gaudy wheel spins by itself. The keeper grins: “One spin, friend?”",
    choices: (done) => [
      { html: `<b>🎡 Spin (🪙 25)</b> — win 🪙 70, or lose 6 HP to a rigged spring`,
        disabled: run.gold < 25,
        onClick: () => { run.gold -= 25;
          if (rng() < 0.55) { run.gold += 70; sfx.coin(); toast("🎉 Jackpot! +70 gold"); }
          else { run.hp -= 6; sfx.hurt(); toast("💥 Rigged! You take 6 damage"); }
          done(); } },
      { html: `<b>🚶 Walk away</b> — keep your gold and your dignity`, onClick: done },
    ] },
  { emoji: "🐉", title: "Dragon Shrine", sub: "Incense curls around a tiny dragon statue. An offering bowl waits.",
    choices: (done) => [
      { html: `<b>🪙 Offer 40 gold</b> — gain a random rare card`,
        disabled: run.gold < 40,
        onClick: () => { run.gold -= 40;
          const rares = Object.keys(CARDS).filter((id) => CARDS[id].rarity === "rare");
          const id = pick(rares); run.deck.push(id); run.stats.cardsTaken++;
          sfx.power(); toast(`🐉 The dragon grants ${CARDS[id].name}!`); done(); } },
      { html: `<b>🙏 Pray</b> — heal 12 HP`, onClick: () => {
          run.hp = Math.min(run.maxHp, run.hp + 12); sfx.heal(); toast("🙏 Healed 12 HP"); done(); } },
      { html: `<b>🚶 Walk away</b>`, onClick: done },
    ] },
  { emoji: "🍜", title: "Mystery Soup", sub: "An old cook ladles a glowing broth. “Taste of destiny, only 🪙 15.”",
    choices: (done) => [
      { html: `<b>🥣 Drink (🪙 15)</b> — heal 16 HP, but the spice burns for 4`,
        disabled: run.gold < 15,
        onClick: () => { run.gold -= 15;
          run.hp = Math.min(run.maxHp, run.hp + 16) - 4; sfx.heal();
          toast("🥣 Delicious! Healed, minus a little burn"); done(); } },
      { html: `<b>🚶 Walk away</b> — destiny can wait`, onClick: done },
    ] },
];
function showEvent() {
  screen = "event";
  const ev = pick(EVENTS);
  const done = () => { if (run.hp <= 0) loseRun(); else showMap(); };
  choiceScreen(ev.emoji, ev.title, ev.sub, ev.choices(done));
}

// ---------- end of run ----------
function showEnd(won) {
  screen = "end";
  battle = null;
  if (won) sfx.win(); else sfx.lose();
  stage.innerHTML = "";
  const s = el("div", "screen");
  s.innerHTML = `
    <div class="big-emoji">${won ? "👑" : "🌧️"}</div>
    <h1>${won ? "The market is yours!" : "The lanterns go dark…"}</h1>
    <p class="sub">${won
      ? "The Night Market King bows and hands you the golden abacus. Tonight, every stall knows your name."
      : "Your skewers clatter to the cobblestones. But the market reopens tomorrow night…"}</p>
    <div class="end-stats">
      <div><b>${run.stats.battles}</b>battles fought</div>
      <div><b>${run.deck.length}</b>cards in deck</div>
      <div><b>${run.stats.cardsTaken}</b>cards drafted</div>
      <div><b>🪙 ${run.gold}</b>gold in pocket</div>
      <div><b>${Math.max(0, run.hp)}/${run.maxHp}</b>health left</div>
    </div>`;
  const btn = el("button", "big-btn", "🔁 New run, new deck");
  btn.addEventListener("click", () => {
    newRun(Math.floor(Math.random() * 1e9));
    sfx.coin();
    showTitle();
  });
  s.appendChild(btn);
  stage.appendChild(s);
  syncTopbar();
}
function loseRun() { if (battle) battle.over = true; showEnd(false); }

// ---------- overlays: deck viewer, rules, card removal ----------
function openSheet(html) {
  overlay.innerHTML = "";
  const sheet = el("div", "sheet", html);
  const close = el("button", "big-btn", "Close (Esc)");
  close.style.marginTop = "14px";
  close.addEventListener("click", closeOverlay);
  sheet.appendChild(close);
  overlay.appendChild(sheet);
  overlay.hidden = false;
  return sheet;
}
function closeOverlay() { overlay.hidden = true; overlay.innerHTML = ""; }
overlay.addEventListener("click", (ev) => { if (ev.target === overlay) closeOverlay(); });
function showDeck() {
  const sheet = openSheet(`<h2>🂡 Your deck (${run.deck.length} cards)</h2>
    <p>● common &nbsp; ◆ uncommon &nbsp; ★ rare. A lean deck draws its best cards more often.</p>`);
  const grid = el("div", "deck-grid");
  const counts = {};
  for (const id of run.deck) counts[id] = (counts[id] || 0) + 1;
  for (const id of Object.keys(counts).sort((a, b) => CARDS[a].cost - CARDS[b].cost)) {
    const wrap = el("div", "");
    wrap.appendChild(cardEl(id));
    wrap.appendChild(el("div", "", `<center><b>× ${counts[id]}</b></center>`));
    grid.appendChild(wrap);
  }
  sheet.insertBefore(grid, sheet.lastChild);
}
function showHelp() {
  openSheet(`<h2>🏮 How to play Night Market Showdown</h2>
    <p><b>Goal:</b> cross 9 rows of market stalls and defeat the 🦁 Night Market King on the top row.
    If your HP hits 0, the run ends — start a fresh run with a fresh deck.</p>
    <ul>
      <li><b>Map:</b> click a glowing stall to visit it. ⚔️ fight, 👹 elite (harder, better loot),
        🍵 tea house (heal / trim deck / train), 🛍️ vendor (buy &amp; remove cards), 🎲 curiosity (a gamble).</li>
      <li><b>Battle:</b> each turn you gain <b>3 Energy</b> and draw <b>5 cards</b>. Click a card (or press
        <b>1–9</b>) to play it if you can pay its cost. <b>Space</b> ends your turn; unplayed cards are discarded.</li>
      <li><b>Intent:</b> the banner above the enemy shows exactly what it will do next — plan your Block around it.</li>
      <li><b>Block</b> absorbs damage, then expires at the start of your next turn.</li>
      <li><b>Poison</b> damages the enemy at the start of its turn, then fades by 1.
        <b>Weak</b> cuts attack damage by 25%. <b>Vulnerable</b> makes attacks hit 50% harder.
        <b>Strength</b> adds damage to every attack hit. <b>Thorns</b> sting attackers back.</li>
      <li><b>Drafting:</b> after each fight pick 1 of 3 cards (or skip). Elites offer rarer cards.
        Removing weak starter cards at tea houses and vendors makes your deck stronger.</li>
      <li><b>Boss:</b> below half health the King enrages and his moves change — save your best cards.</li>
    </ul>
    <p>Keys: <b>1–9</b> play card · <b>Space/Enter</b> end turn · <b>D</b> deck · <b>H</b> rules · <b>M</b> mute · <b>Esc</b> close.</p>`);
}
function pickCardToRemove(onDone) {
  const sheet = openSheet(`<h2>✂️ Remove one card</h2><p>Click a card to remove it from your deck forever.</p>`);
  const grid = el("div", "deck-grid");
  run.deck.forEach((id, i) => {
    const c = cardEl(id, {
      onClick: () => {
        run.deck.splice(i, 1);
        sfx.click();
        toast(`✂️ Removed ${CARDS[id].name} (${run.deck.length} cards left)`);
        closeOverlay();
        onDone();
      },
    });
    c.classList.add("removable");
    grid.appendChild(c);
  });
  sheet.insertBefore(grid, sheet.lastChild);
}

// ---------- input & boot ----------
document.getElementById("btn-deck").addEventListener("click", () => { sfx.click(); showDeck(); });
document.getElementById("btn-help").addEventListener("click", () => { sfx.click(); showHelp(); });
const muteBtn = document.getElementById("btn-mute");
function refreshMute() { muteBtn.textContent = isMuted() ? "🔇" : "🔊"; }
muteBtn.addEventListener("click", () => { toggleMute(); refreshMute(); });
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") { closeOverlay(); return; }
  if (!overlay.hidden) return;
  const k = ev.key.toLowerCase();
  if (k === "m") { toggleMute(); refreshMute(); return; }
  if (k === "d") { showDeck(); return; }
  if (k === "h") { showHelp(); return; }
  if (screen === "battle" && battle && !battle.busy) {
    if (ev.key >= "1" && ev.key <= "9") playCard(Number(ev.key) - 1);
    else if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); endTurn(); }
  }
});

// Deterministic showcase states for screenshots (?shot=battle|map|reward|boss&seed=7).
// These drive the real game logic, just fast-forwarded to an interesting moment.
function setupShot(kind) {
  run.gold = 132;
  run.deck = [...STARTER_DECK, "firecracker", "chili", "sauce", "sugarRush", "fan", "bubbleTea", "cleaver"];
  run.stats.cardsTaken = 7;
  if (kind === "map") {
    run.pos = { row: 3, col: 1 };
    for (let r = 0; r <= 3; r++) run.map[r].forEach((n) => { n.done = r < 3 || n.col === 1; });
    run.hp = 54;
    showMap();
  } else if (kind === "reward") {
    run.hp = 47;
    run.pos = { row: 2, col: 0 };
    showReward(26, false);
  } else {
    const boss = kind === "boss";
    const node = boss ? run.map[ROWS - 1][0]
      : { row: 4, col: 1, type: "elite", enemyId: "grillMaster" };
    run.pos = { row: node.row, col: node.col };
    run.hp = boss ? 38 : 52;
    startBattle(node);
    // a lively mid-battle moment: poison ticking, block up, enemy dented
    battle.enemy.hp = Math.round(battle.enemy.maxHp * (boss ? 0.44 : 0.62));
    battle.enemy.poison = 6;
    battle.enemy.vuln = 2;
    battle.player.block = 8;
    battle.player.str = 2;
    battle.turn = boss ? 6 : 3;
    battle.hand = ["firecracker", "chili", "fan", "sauce", "bubbleTea"];
    battle.log = boss
      ? "🦁 The King is ENRAGED! His moves grow fiercer!"
      : "🌶️ Chili Toss: dealt 6 damage, applied 2 Vulnerable.";
    if (boss) { battle.enemy.enraged = true; battle.move = battle.def.enragedPattern[1]; }
    renderBattle();
  }
}
const seedParam = Number(params.get("seed")) || Math.floor(Math.random() * 1e9);
newRun(seedParam);
if (params.get("shot")) setupShot(params.get("shot"));
else showTitle();
// Exposed for automated play-testing in a headless browser.
window.__game = { get run() { return run; }, get battle() { return battle; },
  get screen() { return screen; }, playCard, endTurn, enterNode, reachableNodes, newRun, showMap };
