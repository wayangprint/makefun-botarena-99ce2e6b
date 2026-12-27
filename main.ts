// BotArena entry program (Node 22, standard library only).
// Copies game/ (the static, offline BotArena app) and screenshots/ into the
// output directory and writes dossier.json with make.fun's vendored
// buildDossier library, unchanged. Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail loudly before copying anything if the game payload is incomplete,
// instead of emitting a dossier that points at a missing entry page.
for (const required of ['game/index.html', 'game/style.css', 'game/src/app-screens.js']) {
  if (!existsSync(join(here, required))) {
    console.error('BotArena entry: missing required file ' + required);
    process.exit(1);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log('BotArena dossier written to ' + join(out, 'dossier.json'));
