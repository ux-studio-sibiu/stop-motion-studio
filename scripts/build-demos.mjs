// Builds the demo animations' file, public/demos/demos.zip (src/projects/demos.ts), from backups
// (the projects page's Download, one .zip per animation), in the order the home page should show
// them:
//   npm run demos -- "Arlequin.zip" "Arlequin (beta).zip" "Names.zip" "Paper animation.zip"
// Each animation is named after its file ("Arlequin (beta).zip" is "Arlequin (beta)"). Photos are
// made lighter (JPEG quality 75, mozjpeg: about half the size, no difference to see), unless that
// saves less than a tenth, so a backup taken from the demos isn't compressed twice. Thumbnails stay.
// The backups go in reverse: the last restored is the newest, so the first in the list.
// Also writes demos.json beside it: each demo's name and picture count, in the order shown, which the
// home page shows as placeholder cards while the zip downloads.
// To change one demo: unzip public/demos/demos.zip, replace its backup, run this with all of them.
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const QUALITY = 75;
const studio = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(studio, "public", "demos", "demos.zip");

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Give the backups in the order to show them: npm run demos -- "First.zip" "Second.zip" ...');
  process.exit(1);
}
let sharp;
try {
  sharp = (await import("sharp")).default;   // comes with Next
} catch {
  console.error("sharp is missing: npm install --no-save sharp");
  process.exit(1);
}

const stored = (bytes) => [bytes, { level: 0 }];   // JPEGs don't shrink in a zip
const demos = [];
const list = [];   // demos.json
for (const file of files) {
  const name = basename(file).replace(/\.zip$/i, "");
  const entries = unzipSync(new Uint8Array(readFileSync(file)));
  if (!entries["project.json"]) throw new Error(`${file}: not a backup of one animation`);
  const manifest = JSON.parse(strFromU8(entries["project.json"]));
  manifest.project.name = name;
  let before = 0;
  let after = 0;
  const packed = { "project.json": strToU8(JSON.stringify(manifest)) };
  for (const [path, bytes] of Object.entries(entries)) {
    if (path === "project.json") continue;
    let kept = bytes;
    if (path.startsWith("images/") && /\.jpe?g$/i.test(path)) {
      const lighter = new Uint8Array(await sharp(bytes).jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer());
      if (lighter.length < bytes.length * 0.9) kept = lighter;
      before += bytes.length;
      after += kept.length;
    }
    packed[path] = stored(kept);
  }
  demos.push([`${name}.zip`, zipSync(packed)]);
  list.push({ file: `${name}.zip`, name, pictures: manifest.frames.length });
  console.log(`${name}: photos ${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB`);
}

const all = zipSync(Object.fromEntries(demos.reverse().map(([name, bytes]) => [name, stored(bytes)])));
writeFileSync(out, all);
writeFileSync(join(dirname(out), "demos.json"), `${JSON.stringify(list, null, 2)}\n`);
console.log(`${out}: ${(all.length / 1024 / 1024).toFixed(1)} MB, ${demos.length} animations`);
