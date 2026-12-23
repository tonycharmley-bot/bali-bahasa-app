#!/usr/bin/env node
// Kawani — make the recorded audio with Google Cloud Text-to-Speech.
//
// Run from your project folder (needs Node 18 or newer):
//   node scripts/make-audio.mjs --sample     try a few clips in each voice first (WaveNet and, if offered, Chirp 3 HD)
//   node scripts/make-audio.mjs --hd         use Google's newest Chirp 3 HD voices instead of WaveNet
//   node scripts/make-audio.mjs              make every clip (safe to stop and re-run: it skips files it already made)
//   node scripts/make-audio.mjs --list       show the Indonesian voices Google offers
//   node scripts/make-audio.mjs --find "Selamat pagi"   show the file name for a phrase (for your own recordings)
//
// Your API key is read from the GOOGLE_TTS_KEY environment variable. It is never written to any file.
// Optional: --female id-ID-Wavenet-D --male id-ID-Wavenet-C to choose exact voices.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, "..", "public", "audio");
const TEXTS = path.join(here, "audio-texts.json");
const SPEAKING_RATE = 0.9; // a touch slower than natural, like the app's normal speed
// Google's HD voices sometimes return silence for a very short word (about a quarter of a second of nothing).
// Real speech is never this small, so a clip under this size is treated as silent and made again.
const SILENT_BYTES = 1600;
const CONCURRENCY = 4;

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : null; };

// Same file name the app uses for a piece of text (keep in step with audioKey in App.js).
const audioText = (t) => String(t || "").replace(/\s+/g, " ").trim();
function audioKey(text) {
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (const ch of audioText(text)) {
    const c = ch.codePointAt(0);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
    b = (b ^ (b >>> 13)) >>> 0;
  }
  return a.toString(36).padStart(7, "0") + b.toString(36).padStart(7, "0");
}

if (flag("find")) {
  const text = option("find") || "";
  console.log(`"${audioText(text)}"\n  female: public/audio/female/${audioKey(text)}.mp3\n  male:   public/audio/male/${audioKey(text)}.mp3`);
  process.exit(0);
}

const KEY = process.env.GOOGLE_TTS_KEY;
if (!KEY) {
  console.error("\nNo API key found. Set it first, then run this again:\n  Mac/Linux:  export GOOGLE_TTS_KEY=your-key\n  Windows:    set GOOGLE_TTS_KEY=your-key   (PowerShell: $env:GOOGLE_TTS_KEY=\"your-key\")\n");
  process.exit(1);
}
const API = "https://texttospeech.googleapis.com/v1";

async function listVoices() {
  const r = await fetch(`${API}/voices?languageCode=id-ID&key=${KEY}`);
  if (!r.ok) throw new Error(`Couldn't list voices (${r.status}): ${await r.text()}`);
  return ((await r.json()).voices || []).filter((v) => v.languageCodes.includes("id-ID"));
}

// Best natural voice per gender: Neural2, then WaveNet, then Standard — or Chirp 3 HD with --hd.
function pickVoice(voices, gender, hd = false) {
  const rank = hd ? (n) => (/Chirp3-HD/.test(n) ? 0 : 3) : (n) => (/Neural2/.test(n) ? 0 : /Wavenet/.test(n) ? 1 : /Standard/.test(n) ? 2 : 3);
  const list = voices.filter((v) => v.ssmlGender === gender && rank(v.name) < 3).sort((x, y) => rank(x.name) - rank(y.name) || x.name.localeCompare(y.name));
  return list[0]?.name || null;
}

const noRate = new Set(); // voices that refused a speaking rate
async function synth(text, voice) {
  for (let attempt = 1; ; attempt++) {
    const audioConfig = { audioEncoding: "MP3", sampleRateHertz: 24000 };
    if (!noRate.has(voice)) audioConfig.speakingRate = SPEAKING_RATE;
    const body = { input: { text }, voice: { languageCode: "id-ID", name: voice }, audioConfig };
    const r = await fetch(`${API}/text:synthesize?key=${KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) return Buffer.from((await r.json()).audioContent, "base64");
    const msg = await r.text();
    if (r.status === 400 && !noRate.has(voice) && /rate|sample/i.test(msg)) { noRate.add(voice); continue; }
    if ((r.status === 429 || r.status >= 500) && attempt < 6) { await new Promise((res) => setTimeout(res, 1500 * attempt)); continue; }
    throw new Error(`Google said ${r.status}: ${msg.slice(0, 300)}`);
  }
}

// Make a clip that actually has speech in it: try as is, then with a full stop, then with the WaveNet voice.
let fixedShort = 0;
async function synthSafe(text, gender, voices) {
  let audio = await synth(text, chosen[gender]);
  if (audio.length >= SILENT_BYTES) return audio;
  if (!/[.!?]$/.test(text)) {
    audio = await synth(`${text}.`, chosen[gender]);
    if (audio.length >= SILENT_BYTES) { fixedShort++; return audio; }
  }
  const backup = pickVoice(voices, gender === "female" ? "FEMALE" : "MALE", false);
  if (backup && backup !== chosen[gender]) {
    audio = await synth(text, backup);
    if (audio.length >= SILENT_BYTES) { fixedShort++; return audio; }
  }
  throw new Error("Google returned silence for this one");
}

function writeManifest(voices) {
  const list = (g) => (fs.existsSync(path.join(OUT, g)) ? fs.readdirSync(path.join(OUT, g)).filter((f) => f.endsWith(".mp3")).map((f) => f.slice(0, -4)).sort() : []);
  const manifest = { made: new Date().toISOString(), voices, female: list("female"), male: list("male") };
  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest));
  return manifest;
}

const voices = await listVoices();
if (flag("list")) {
  voices.sort((a, b) => a.name.localeCompare(b.name)).forEach((v) => console.log(`${v.name.padEnd(24)} ${v.ssmlGender}`));
  process.exit(0);
}
const HD = flag("hd");
const chosen = { female: option("female") || pickVoice(voices, "FEMALE", HD), male: option("male") || pickVoice(voices, "MALE", HD) };
if (!chosen.female || !chosen.male) { console.error("Couldn't find both a female and a male Indonesian voice. Run with --list to see what's available."); process.exit(1); }
console.log(`Voices: female ${chosen.female}, male ${chosen.male}`);

if (flag("sample")) {
  const dir = path.resolve(here, "..", "audio-samples");
  fs.mkdirSync(dir, { recursive: true });
  const lines = ["Selamat pagi! Apa kabar?", "Berapa harganya?", "Saya mau nasi goreng, tidak pedas.", "Udah makan belum?", "Bisa bantu saya?"];
  const sets = [["", chosen]];
  const hd = { female: pickVoice(voices, "FEMALE", true), male: pickVoice(voices, "MALE", true) };
  if (!HD && hd.female && hd.male) sets.push(["hd-", hd]);
  for (const [tag, set] of sets) {
    for (const g of ["female", "male"]) for (const [i, t] of lines.entries()) fs.writeFileSync(path.join(dir, `${tag}${g}-${i + 1}.mp3`), await synth(t, set[g]));
    console.log(`${tag ? "Chirp 3 HD" : "Main"} samples: ${set.female} / ${set.male}`);
  }
  if (sets.length > 1) console.log("Files starting hd- are Google's newest voices. Prefer them? Run the full job with --hd.");
  console.log(`\nSamples saved in ${dir} — have a listen. If you like them, run again without --sample.\n`);
  process.exit(0);
}

const texts = JSON.parse(fs.readFileSync(TEXTS, "utf8"));
const jobs = [];
let silentRedo = 0;
for (const g of ["female", "male"]) {
  fs.mkdirSync(path.join(OUT, g), { recursive: true });
  for (const { t } of texts) {
    const file = path.join(OUT, g, `${audioKey(t)}.mp3`);
    // A clip that's too small to hold speech (made by an earlier run) is made again.
    if (fs.existsSync(file) && fs.statSync(file).size < SILENT_BYTES) { fs.unlinkSync(file); silentRedo++; }
    if (!fs.existsSync(file)) jobs.push({ g, t, file });
  }
}
if (silentRedo) console.log(`${silentRedo} silent clips from an earlier run will be made again.`);
console.log(`${texts.length} texts × 2 voices — ${jobs.length} clips to make (${texts.length * 2 - jobs.length} already done).`);
let done = 0;
let failed = 0;
const retry = [];
const started = Date.now();
async function worker() {
  while (jobs.length) {
    const job = jobs.shift();
    try {
      fs.writeFileSync(job.file, await synthSafe(job.t, job.g, voices));
    } catch (e) {
      failed++;
      retry.push(job);
      console.error(`\n  ✗ ${job.g}: "${job.t}" — ${e.message}`);
      if (/40[13]/.test(e.message)) { console.error("\nYour key was refused — check it, and that the Text-to-Speech API is enabled.\n"); process.exit(1); }
    }
    done++;
    if (done % 25 === 0 || !jobs.length) process.stdout.write(`\r  ${done} made, ${jobs.length} to go (${Math.round((Date.now() - started) / 1000)}s)   `);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
// Anything that failed gets one more go, one at a time and slowly.
if (retry.length) {
  console.log(`\n\nTrying the ${retry.length} that failed once more…`);
  for (const job of retry.splice(0)) {
    await new Promise((res) => setTimeout(res, 800));
    try { fs.writeFileSync(job.file, await synthSafe(job.t, job.g, voices)); failed--; } catch (e) { console.error(`  ✗ still failing: ${job.g} "${job.t}" — ${e.message}`); }
  }
}
const m = writeManifest(chosen);
console.log(`\n\nDone. ${m.female.length} female and ${m.male.length} male clips in public/audio${failed ? ` — ${failed} failed; run again to retry them` : ""}.`);
if (fixedShort) console.log(`${fixedShort} very short words came back silent and were remade (with a full stop or the WaveNet voice).`);
console.log("Next: deploy as usual. The app plays these automatically.");
