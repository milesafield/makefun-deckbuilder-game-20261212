# makefun-deckbuilder-game-20261212

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/milesafield/makefun-deckbuilder-game-20261212/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/milesafield/makefun-deckbuilder-game-20261212/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**🏮 Night Market Showdown （夜市牌局）** — a roguelike deckbuilder set in a lantern-lit night market.
Cross nine rows of stalls, draft a deck of skewers, chili tosses and mystery sauce card by card,
and dethrone the Night Market King waiting at the top.

## How to play

- **Map:** click a glowing stall to visit it — ⚔️ fights, 👹 elites (harder, better loot),
  🍵 tea houses (heal / trim your deck / train), 🛍️ vendors (buy and remove cards), 🎲 curiosities.
- **Battle:** each turn you gain **3 Energy** and draw **5 cards**. Click a card (or press **1–9**)
  to play it; **Space** ends your turn. The intent banner above each enemy shows exactly what it
  will do next, so plan your Block around it.
- **Effects:** Block absorbs damage then expires; Poison ticks each enemy turn; Weak cuts attack
  damage by 25%; Vulnerable makes attacks hit 50% harder; Strength boosts every hit; Thorns sting back.
- **Deckbuilding:** after every fight, draft 1 of 3 cards (or skip). 26 cards, 9 enemy types,
  elites with opening moves, and a boss who enrages below half health. Every run is a different deck.
- Keys: **1–9** play card · **Space/Enter** end turn · **D** deck · **H** rules · **M** mute · **Esc** close.
  Sound is synthesized with WebAudio — no audio files, no network, fully offline.

## Run it

```sh
# play in a desktop browser (any static server works)
python3 -m http.server 8000 --directory game
# then open http://localhost:8000/

# hand in the entry (copies game/ + screenshots/ to /output, writes dossier.json)
node main.ts
```

Source layout: `game/index.html` + `game/css/style.css`, game logic split by job in
`game/src/` (`cards.js` card pool, `enemies.js` roster & intents, `audio.js` WebAudio synth,
`main.js` map/battle/screens). `main.ts` is the hand-in program; `vendor/makefun-game.ts`
is the make.fun kit library, copied unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=01yssyge&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
