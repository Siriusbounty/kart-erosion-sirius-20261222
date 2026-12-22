// CRACKLINE GP — make.fun entry builder.
// Copies the static game + screenshots into the output directory and
// writes dossier.json via the vendored make.fun game helper.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outputDir, { recursive: true });

for (const part of ["game", "screenshots"]) {
  const source = join(root, part);
  if (!existsSync(source)) {
    throw new Error(`Missing required directory: ${part}`);
  }
  cpSync(source, join(outputDir, part), { recursive: true });
}

const dossier = buildDossier(root, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`CRACKLINE GP dossier written to ${join(outputDir, "dossier.json")}`);
