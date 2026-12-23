// Suncrest GP — entry packaging script for make.fun (best-kart-racer-game-20261222-1600).
//
// Suncrest GP is an offline, deterministic pseudo-3D coastal kart racer built with vanilla
// HTML5 Canvas and ES modules. Race 3 laps of Suncrest Circuit against 7 AI opponents using
// drift mini-turbos and 4 pickup items (Turbo Boost, Banana Peel, Homing Shell, Aegis Shield).
//
// Run locally:
//   - Package output & dossier: `MAKEFUN_OUTPUT_DIR=/tmp/kart-out node main.ts`
//     (defaults to `/output` when `MAKEFUN_OUTPUT_DIR` is unset; Node 22+ stdlib only, no build).
//   - Play in a browser: open `game/index.html` directly or serve `game/` with a static server.
//     Controls: WASD/Arrows drive, Shift/Z drift, Space/E item, P/Esc pause, M mute, R restart.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectory(src: string, dest: string): void {
  if (resolve(src) === resolve(dest)) {
    return;
  }
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true, force: true });
}

function main(): void {
  const entryDir = dirname(fileURLToPath(import.meta.url));
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

  mkdirSync(outputDir, { recursive: true });
  copyDirectory(join(entryDir, 'game'), join(outputDir, 'game'));
  copyDirectory(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'));

  try {
    const dossierBytes = buildDossier(outputDir, DOSSIER_CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
  } catch (err) {
    if (err instanceof DossierError) {
      const limitNote = err.limit === null ? '' : ` [limit: ${err.limit}]`;
      process.stderr.write(`Error building dossier${limitNote}: ${err.message}\n`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
