// Night Market Showdown — hand-in program for the make.fun roguelike
// deckbuilder bounty. Copies game/ and screenshots/ from this repository
// into the output directory and writes dossier.json with the kit library.
//
// Grader notes: /output is owned by root and this program runs as an
// unprivileged user, so the output directory itself is never removed,
// renamed or chmodded — only the entries inside it are cleared. Every
// file written is explicitly chmodded 0644 and every directory 0755 so
// the scorer can read them regardless of umask or source permissions.
import { buildDossier } from "./vendor/makefun-game.ts";
import {
  chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync,
  rmSync, statSync, writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function clearEntries(dir: string): void {
  // Empty the directory's contents only; never touch `dir` itself.
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  chmodSync(dest, 0o755);
  for (const name of readdirSync(src).sort()) {
    const from = join(src, name);
    const to = join(dest, name);
    if (statSync(from).isDirectory()) {
      copyTree(from, to);
    } else {
      copyFileSync(from, to);
      chmodSync(to, 0o644);
    }
  }
}

function main(): void {
  for (const required of ["game/index.html", "screenshots"]) {
    if (!existsSync(join(repoDir, required))) {
      throw new Error(`missing ${required} in repository`);
    }
  }
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  clearEntries(outDir);
  copyTree(join(repoDir, "game"), join(outDir, "game"));
  copyTree(join(repoDir, "screenshots"), join(outDir, "screenshots"));
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  const dossierPath = join(outDir, "dossier.json");
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
  console.log(`handed in game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outDir}`);
}

main();
