// Entrypoint for the make.fun word-game entry.
//
// Hand the game in: copy game/ and screenshots/ from this repository into
// the output directory and write dossier.json there, exactly as buildDossier
// from vendor/makefun-game.ts writes it.
//
// Runs on Node 22 with the standard library only. No network access.
// The output directory is $MAKEFUN_OUTPUT_DIR, or /output when unset.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDossier } from "./vendor/makefun-game.ts";

// The repository root is the directory this file lives in.
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));

// The grader hands us a writable /output; outside it, MAKEFUN_OUTPUT_DIR
// stands in for /output.
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

// The dossier house's caps for this bounty (RULES.txt): the dossier text is
// capped at 160 KiB, at most 4 screenshots of at most 256 KiB each, game/ at
// most 993 files and directories and 48 MiB in all, every game path at most
// 1000 UTF-8 bytes.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, "game"), join(outputDir, "game"), { recursive: true });
cpSync(join(repoRoot, "screenshots"), join(outputDir, "screenshots"), {
  recursive: true,
});

const dossier = buildDossier(repoRoot, dossierCaps);
writeFileSync(join(outputDir, "dossier.json"), dossier);
