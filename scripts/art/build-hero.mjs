// Renders the vector hero characters to transparent PNGs.
//   node scripts/art/build-hero.mjs   (requires `sharp`)
import sharp from "sharp";
import { readFileSync } from "node:fs";
for (const name of ["movies", "anime"]) {
  const svg = readFileSync(new URL(`./${name}-character.svg`, import.meta.url));
  await sharp(svg, { density: 192 }).resize({ height: 2000 }).png({ compressionLevel: 9 }).toFile(new URL(`../../public/assets/hero/${name}-character.png`, import.meta.url).pathname);
  console.log("wrote", name);
}
