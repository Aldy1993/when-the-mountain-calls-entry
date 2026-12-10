// When the Mountain Calls — the hand-in program.
//
// Node 22, standard library only. It stages this entry for the grader: the
// static game under game/ and the screenshots under screenshots/ are copied
// from beside this file into the output directory, and the dossier the judge
// reads is written there with make.fun's vendored library, untouched. To see
// the same output the grader gets from /output, point it at a scratch dir:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The game itself is served with `node serve.ts` (http://127.0.0.1:8080).

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps. Only the text budget shapes the dossier's bytes; the
// rest refuse what the scorer would refuse — more than four screenshots, one
// over 256 KiB, more than 993 entries or 48 MiB under game/, a game path over
// 1000 bytes.
const limits: DossierCaps = {
  text_max_bytes: 163840, // dossier source-text budget
  screenshots: { max: 4, max_bytes: 262144 }, // count and size of each shot
  game_max_files: 993, // entries under game/, files and directories together
  game_max_bytes: 50331648, // 48 MiB of game files in all
  game_path_max_bytes: 1000, // longest path under game/, in bytes
};

function stageEntry(): void {
  fs.mkdirSync(outputDir, { recursive: true });
  fs.cpSync(path.join(repoRoot, 'game'), path.join(outputDir, 'game'), { recursive: true });
  fs.mkdirSync(path.join(outputDir, 'screenshots'), { recursive: true });
  const shots = path.join(repoRoot, 'screenshots');
  if (fs.existsSync(shots)) {
    fs.cpSync(shots, path.join(outputDir, 'screenshots'), { recursive: true });
  }
}

function countTree(dir: string): { entries: number; bytes: number; names: string[] } {
  let entries = 0;
  let bytes = 0;
  const names: string[] = [];
  const walk = (d: string): void => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      entries += 1;
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.isFile()) {
        bytes += fs.lstatSync(p).size;
        names.push(path.relative(dir, p));
      } else {
        names.push(`${path.relative(dir, p)} (not a plain file)`);
      }
    }
  };
  walk(dir);
  return { entries, bytes, names };
}

function describeRefusal(err: Error): string {
  const lines: string[] = [`main.ts: no dossier.json written: ${err.message}`];
  try {
    const gameDir = path.join(outputDir, 'game');
    if (!fs.existsSync(gameDir)) {
      lines.push('  game/ is missing from the staged output');
    } else {
      const tree = countTree(gameDir);
      if (tree.entries > 993) lines.push(`  game/ holds ${tree.entries} entries (max 993)`);
      if (tree.bytes > 50331648) lines.push(`  game/ holds ${tree.bytes} bytes (max 48 MiB)`);
      const index = path.join(gameDir, 'index.html');
      if (!fs.existsSync(index)) lines.push('  game/index.html is missing (the page a browser opens)');
      else if (fs.lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
        lines.push(`  game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
      }
      for (const name of tree.names) {
        if (Buffer.byteLength(name) > GAME_PATH_MAX_BYTES) {
          lines.push(`  game/${name} is a path over ${GAME_PATH_MAX_BYTES} bytes`);
        }
      }
    }
    const shotsDir = path.join(outputDir, 'screenshots');
    if (!fs.existsSync(shotsDir)) {
      lines.push('  screenshots/ is missing from the staged output');
    } else {
      const shots = fs.readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
      if (shots.length === 0) lines.push('  screenshots/ holds no image (the first by name is the cover)');
      if (shots.length > DOSSIER_MAX_IMAGES) {
        lines.push(`  screenshots/ holds ${shots.length} images (max ${DOSSIER_MAX_IMAGES})`);
      }
      for (const name of shots) {
        const size = fs.lstatSync(path.join(shotsDir, name)).size;
        if (size > DOSSIER_MAX_BYTES) lines.push(`  screenshots/${name} is ${size} bytes (max ${DOSSIER_MAX_BYTES})`);
      }
    }
  } catch {
    // The staged tree went away mid-read; the library's own words above stand.
  }
  return lines.join('\n');
}

// Stage first, dossier second: buildDossier reads the staged output, so
// the game and its screenshots must already be in place when it runs.
stageEntry();
try {
  fs.writeFileSync(path.join(outputDir, 'dossier.json'), buildDossier(outputDir, limits));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first thing it refuses; the walk above names
  // every cap the staged entry breaks, so a local run shows the whole list.
  console.error(describeRefusal(err));
  process.exitCode = 1;
}
