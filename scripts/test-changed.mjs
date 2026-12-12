// npm run test:changed: runs only the tests that cover what changed, instead of everything.
//
//   npm run test:changed                     what's changed since the last commit (and new files)
//   npm run test:changed -- src/a.ts e2e/b   these files only (what one edit touched)
//   npm run test:changed -- --since main     what's changed since a branch or commit
//   npm run test:changed -- --dry            only say what would run, and why
//
// Unit and browser tests: Vitest's own `related`, which follows the imports, so a changed file
// runs exactly the tests that import it (directly or not). End-to-end: the AREAS map below, from
// where a file lives to the specs of the flows it changes. A spec that changed runs itself. Code
// every flow goes through (the studio's shell, the store, the test fixtures) runs the smoke group:
// one main-flow test of each spec (tagged @smoke), not every spec whole. Styles, copy and docs
// run nothing (CLAUDE.md: pure CSS and copy changes need no tests).
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

// Where a file lives (a path pattern) → the specs of the flows it changes. First match wins, so
// the narrow ones go first. "smoke": the smoke group. Keep it in step with CLAUDE.md's spec list.
const AREAS = [
  // Only one place reads these, and they need no browser run.
  [/^src\/core\/offline\/|^scripts\/build-offline|^public\/sw\.js/, ["offline"]],
  [/^src\/design-system\//, ["design"]],
  [/^src\/projects\/|^src\/core\/archive\/|^src\/adapters\/archive\/|^src\/adapters\/share\//, ["projects"]],
  [/^src\/capture\//, ["capture"]],
  [/SafeZone|safeZone/, ["stage", "export"]],
  [/^src\/core\/export\/|^src\/adapters\/export\/|^src\/features\/(gif|video|picture)-export\/|^src\/studio\/(useExport|SaveMenu)/, ["export"]],
  [/^src\/adapters\/camera\/|^src\/features\/camera\/|^src\/studio\/(useCamera|useCapture|CameraView|CameraMessage)/, ["camera", "capture"]],
  [/^src\/features\/photo-import\/|^src\/adapters\/images\/photo|^src\/core\/photos\//, ["photos"]],
  [/^src\/features\/draw\/|^src\/core\/model\/drawing|^src\/core\/render\/drawing|^src\/studio\/useCanvasDraw/, ["draw"]],
  [/^src\/features\/sounds\/|^src\/core\/sound\/|^src\/adapters\/sound\/|^src\/core\/model\/sound|^src\/studio\/(soundEditing|timeline\/SoundTrack|timeline\/LayersMenu)/, ["sounds"]],
  [/^src\/core\/model\/overlay|^src\/studio\/(overlayEditing|timeline\/OverlayTrack|timeline\/useBarDrag)/, ["overlays"]],
  [/^src\/features\/objects\/|^src\/core\/model\/(element|objectKinds|clipboard|lanes)|^src\/core\/render\/(bubble|elements|lettering|shape|text)|^src\/studio\/(pictureObjects|useObjectClipboard|ObjectIcon|Swatches)/, ["objects"]],
  [/^src\/features\/picture\/|^src\/core\/model\/(transform|snap)|^src\/core\/render\/(adjust|fit)|^src\/studio\/stagePointer/, ["picture"]],
  [/^src\/features\/onion-skin\/|^src\/studio\/(StagePicture|SidePanel|HelpButton)|^src\/core\/render\//, ["stage"]],
  [/^src\/studio\/timeline\/useResize|^src\/core\/model\/timing/, ["resize", "timeline"]],
  [/^src\/studio\/timeline\/useReorder|^src\/core\/model\/order/, ["reorder"]],
  [/^src\/studio\/timeline\//, ["timeline", "frames"]],
  [/^src\/core\/playback\/|^src\/studio\/(usePlayback|PlaybackBar)/, ["playback"]],
  [/^src\/core\/commands\/|^src\/studio\/useHistory/, ["history", "frames"]],
  [/^src\/adapters\/storage\/|^src\/studio\/(useProject|useStorageWatch|StorageNotice|saveSoon|media)|^src\/adapters\/preferences\/|^src\/studio\/remembered/, ["persistence", "storage"]],
  // Everything goes through these: the smoke group.
  [/^src\/studio\/|^src\/store\/|^src\/core\/|^src\/adapters\/|^src\/app\/|^src\/features\/|^e2e\/(fixtures|fake-camera)|^playwright|^next\.config|^package\.json/, ["smoke"]],
];

const NO_TESTS = /\.(s?css|md|html|txt|svg|png|jpe?g|webp|zip|json)$/;   // styles, copy, docs, assets (package.json is matched above first)
const NOT_IN_DEV = new Set(["offline"]);   // needs the production build: npm run test:e2e -- e2e/offline.spec.ts

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const since = args.includes("--since") ? args[args.indexOf("--since") + 1] : null;
const given = args.filter((arg, i) => !arg.startsWith("--") && args[i - 1] !== "--since");

const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).split("\n").map((line) => line.trim()).filter(Boolean);
const changed = (given.length > 0 ? given : [...git("diff", "--name-only", since ?? "HEAD"), ...git("ls-files", "--others", "--exclude-standard")])
  .map((file) => file.replace(/\\/g, "/").replace(/^\.\//, ""));
const files = [...new Set(changed)];

if (files.length === 0) { console.log("Nothing changed: no tests to run."); process.exit(0); }

// End-to-end: which specs, and why.
const specs = new Map();   // spec → the first file that asked for it
let smoke = null;
const quiet = [];
for (const file of files) {
  const own = file.match(/^e2e\/(\w[\w-]*)\.spec\.ts$/);
  if (own) { if (!specs.has(own[1])) specs.set(own[1], file); continue; }
  if (NO_TESTS.test(file) && file !== "package.json") { quiet.push(file); continue; }
  const area = AREAS.find(([pattern]) => pattern.test(file));
  if (!area) { quiet.push(file); continue; }
  for (const spec of area[1]) {
    if (spec === "smoke") smoke ??= file;
    else if (!specs.has(spec)) specs.set(spec, file);
  }
}

// Unit and browser tests: the ones importing a changed source file, or the changed tests themselves.
const sources = files.filter((file) => /^src\/.*\.tsx?$/.test(file));
const touchesBrowser = sources.some((file) => /^src\/core\/render\/|^src\/core\/export\/|^src\/adapters\/(export|render|sound|images)\/|\.browser\.test\.ts$/.test(file));

const devSpecs = [...specs.keys()].filter((spec) => !NOT_IN_DEV.has(spec)).sort();
console.log(`Changed: ${files.length} file${files.length === 1 ? "" : "s"}`);
if (sources.length) console.log(`  unit tests: those importing ${sources.length} changed source file${sources.length === 1 ? "" : "s"}${touchesBrowser ? " (and the browser tests)" : ""}`);
for (const spec of devSpecs) console.log(`  e2e ${spec}.spec  (${specs.get(spec)})`);
if (smoke) console.log(`  e2e smoke group, one main-flow test per spec  (${smoke})`);
for (const spec of [...specs.keys()].filter((spec) => NOT_IN_DEV.has(spec))) console.log(`  not run: ${spec}.spec needs the production build: npm run test:e2e -- e2e/${spec}.spec.ts`);
if (quiet.length) console.log(`  no tests for: ${quiet.length > 4 ? `${quiet.slice(0, 4).join(", ")} and ${quiet.length - 4} more` : quiet.join(", ")}`);
if (dry) process.exit(0);

const run = (command, commandArgs) => {
  console.log(`\n> ${command} ${commandArgs.join(" ")}`);
  return spawnSync(command, commandArgs, { stdio: "inherit", shell: process.platform === "win32" }).status ?? 1;
};
let failed = 0;
if (sources.length) {
  failed ||= run("npx", ["vitest", "related", "--run", "--project", "unit", "--passWithNoTests", ...sources]);
  if (touchesBrowser) failed ||= run("npx", ["vitest", "related", "--run", "--project", "browser", "--passWithNoTests", ...sources]);
}
// End-to-end, on the dev server: the specs asked for, whole; then, for shared code, the smoke
// tests of every other spec (not offline's or performance's: the production build, and slow).
const e2e = ["playwright", "test", "--config", "playwright.dev.config.ts", "--project=chromium"];
if (devSpecs.length) failed ||= run("npx", [...e2e, ...devSpecs.map((spec) => `e2e/${spec}.spec.ts`)]);
if (smoke) {
  const others = readdirSync("e2e").map((file) => file.match(/^([\w-]+)\.spec\.ts$/)?.[1]).filter((spec) => spec && !specs.has(spec) && !["offline", "performance"].includes(spec));
  if (others.length) failed ||= run("npx", [...e2e, "--grep", "@smoke", ...others.map((spec) => `e2e/${spec}.spec.ts`)]);
}
process.exit(failed);
