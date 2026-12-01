import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const sourceRoot = dirname(fileURLToPath(import.meta.url));
const outputRoot = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const sourceDirectories = ['game', 'screenshots'].map(directory => join(sourceRoot, directory));
if (outputRoot === sourceRoot || sourceDirectories.some(directory => outputRoot === directory || outputRoot.startsWith(directory + '/'))) {
  throw new Error('Choose an output directory outside the game source.');
}

mkdirSync(outputRoot, { recursive: true });
for (const directory of ['game', 'screenshots']) {
  rmSync(join(outputRoot, directory), { recursive: true, force: true });
  cpSync(join(sourceRoot, directory), join(outputRoot, directory), {
    recursive: true,
    force: true,
    dereference: false,
  });
}

const dossier = buildDossier(outputRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputRoot, 'dossier.json'), dossier);
console.log(`Emberfall Isle: dossier written (${dossier.byteLength} bytes).`);
