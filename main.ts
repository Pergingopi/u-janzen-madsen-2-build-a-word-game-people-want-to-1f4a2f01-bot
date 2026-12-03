// Branchword hand-in: stage the game for the grader.
//
// The grader runs `node main.ts` (Node 22, standard library only) with the
// repository mounted read-only and one writable directory for the output.
// This program copies game/ and screenshots/ into that directory and then
// writes dossier.json from them with the house dossier library, so the
// dossier the judge reads is byte for byte the one the library builds.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR names a scratch directory to use
// instead of /output. The repository root is the directory holding this
// file, so the program works from any working directory.
//
// Output layout:
//   game/         the static game, exactly as it ships in the repository
//   screenshots/  the staged renders of the game running in a browser
//   dossier.json  the canonical dossier for those two directories

import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDossier } from "./vendor/makefun-game.ts";

// Caps from the bounty gate: the dossier text budget, the screenshot count
// and size, and the game tree limits. They match the gate's own numbers, so
// this program refuses exactly where the scorer would refuse.
const DOSSIER_TEXT_BYTES = 163_840;
const SHOT_COUNT_MAX = 4;
const SHOT_BYTES_MAX = 262_144;
const GAME_ENTRIES_MAX = 993;
const GAME_BYTES_MAX = 50_331_648;
const GAME_PATH_BYTES_MAX = 1_000;

// The two trees handed in, in the order the dossier lists them.
const HANDED_IN = ["game", "screenshots"] as const;

function repoRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

function outputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv !== undefined && fromEnv !== "") return fromEnv;
  return "/output";
}

// Clear the contents of a directory without removing the directory itself:
// the grader mounts the output directory, so its mount point must stay.
function emptyDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

interface CopyTotal {
  files: number;
  bytes: number;
}

// Copy a tree file by file. Links and special files are refused rather than
// followed: the gate only accepts plain files and directories.
function copyTree(from: string, to: string): CopyTotal {
  const found = lstatSync(from);
  if (found.isSymbolicLink()) {
    throw new Error(`refusing to copy a symbolic link: ${from}`);
  }
  if (!found.isDirectory()) {
    throw new Error(`expected a directory to copy: ${from}`);
  }
  mkdirSync(to, { recursive: true });
  const total: CopyTotal = { files: 0, bytes: 0 };
  for (const entry of readdirSync(from)) {
    const src = join(from, entry);
    const dst = join(to, entry);
    const info = lstatSync(src);
    if (info.isSymbolicLink()) {
      throw new Error(`refusing to copy a symbolic link: ${src}`);
    }
    if (info.isDirectory()) {
      const sub = copyTree(src, dst);
      total.files += sub.files;
      total.bytes += sub.bytes;
    } else if (info.isFile()) {
      copyFileSync(src, dst);
      total.files += 1;
      total.bytes += info.size;
    } else {
      throw new Error(`refusing to copy a special file: ${src}`);
    }
  }
  return total;
}

function main(): void {
  const root = repoRoot();
  const out = outputDir();
  const index = join(root, "game", "index.html");
  if (!statSync(index, { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`game/index.html is missing under ${root}`);
  }
  mkdirSync(out, { recursive: true });
  const totals = new Map<string, CopyTotal>();
  for (const name of HANDED_IN) {
    const target = join(out, name);
    emptyDir(target);
    totals.set(name, copyTree(join(root, name), target));
  }
  const dossier = buildDossier(out, {
    text_max_bytes: DOSSIER_TEXT_BYTES,
    screenshots: { max: SHOT_COUNT_MAX, max_bytes: SHOT_BYTES_MAX },
    game_max_files: GAME_ENTRIES_MAX,
    game_max_bytes: GAME_BYTES_MAX,
    game_path_max_bytes: GAME_PATH_BYTES_MAX,
  });
  writeFileSync(join(out, "dossier.json"), dossier);
  const lines = [...totals.entries()].map(
    ([name, total]) => `${name}/: ${total.files} files, ${total.bytes} bytes`,
  );
  process.stdout.write(
    `Branchword staged into ${out}\n${lines.join("\n")}\ndossier.json: ${dossier.length} bytes\n`,
  );
}

try {
  main();
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`main.ts: ${message}\n`);
  process.exit(1);
}
