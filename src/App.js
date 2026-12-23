import React, { useEffect, useMemo, useRef, useState } from "react";
import baliBahasaDataset from "./dataset";

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const APP_VERSION = "5.0.0";
const APP_VERSION_LABEL = "Kawani 5.0";
/* Kawani brand colours (Sawah) and heading font */
const BRAND = { green: "#1F6B47", sun: "#F2B33D", paper: "#F7F5EE", ink: "#16231C", muted: "#5B6B61", line: "#E3E0D5", toki: "#4E9A6E", belly: "#BFDCA8", soft: "#EEF4EF" };
const HEADING_FONT = "'Bricolage Grotesque', Inter, system-ui, sans-serif";
// Stable key from now on. Older keys are read once and migrated, so updates never wipe progress.
const STORAGE_KEY = "bali-bahasa-profiles";
const INSTALL_DISMISS_KEY = "bali-bahasa-install-dismissed"; // per device: when "Not now" was tapped
const INSTALL_SNOOZE_DAYS = 7;
const PROGRESS_CODE_PREFIX = "BBX1."; // gzip + base64url
const PROGRESS_CODE_PREFIX_PLAIN = "BBX0."; // base64url only (browsers without compression)

// How was the app opened? Installed on the home screen, in a real browser, or inside another app's browser?
export function installEnvironment(ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "") {
  if (typeof window === "undefined") return { ios: false, android: false, standalone: false, inApp: "", iosOtherBrowser: false };
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  const android = /Android/.test(ua);
  const standalone = window.navigator.standalone === true || Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  const apps = [["WhatsApp", /WhatsApp/i], ["Facebook", /FBAN|FBAV|FB_IAB/], ["Messenger", /Messenger/i], ["Instagram", /Instagram/i], ["LINE", /\bLine\//], ["TikTok", /TikTok|musical_ly|BytedanceWebview/i], ["Snapchat", /Snapchat/i], ["Telegram", /Telegram/i], ["Gmail", /GSA\/|Gmail/i]];
  let inApp = (apps.find(([, re]) => re.test(ua)) || [""])[0];
  // iPhone in-app browsers usually leave "Safari" out of their name; Android ones add "; wv)".
  if (!inApp && !standalone && ((ios && !/Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)) || (android && /; wv\)/.test(ua)))) inApp = "another app";
  const iosOtherBrowser = ios && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return { ios, android, standalone, inApp, iosOtherBrowser };
}

const toBase64Url = (bytes) => {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return window.btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromBase64Url = (text) => {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = window.atob(b64 + "===".slice((b64.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const streamBytes = async (bytes, stream) => new Uint8Array(await new window.Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

// Progress → a copy-and-paste code (moves progress from Safari into the home-screen app, or to a new phone).
export async function makeProgressCode(data) {
  const bytes = new window.TextEncoder().encode(JSON.stringify(data));
  if (typeof window.CompressionStream !== "undefined") {
    try {
      return PROGRESS_CODE_PREFIX + toBase64Url(await streamBytes(bytes, new window.CompressionStream("gzip")));
    } catch {
      /* fall through to the uncompressed code */
    }
  }
  return PROGRESS_CODE_PREFIX_PLAIN + toBase64Url(bytes);
}

export async function readProgressCode(code) {
  const text = String(code || "").replace(/\s+/g, "");
  let bytes;
  if (text.startsWith(PROGRESS_CODE_PREFIX)) {
    if (typeof window.DecompressionStream === "undefined") throw new Error("This browser can't open compressed codes — update iOS or use a backup file.");
    bytes = await streamBytes(fromBase64Url(text.slice(PROGRESS_CODE_PREFIX.length)), new window.DecompressionStream("gzip"));
  } else if (text.startsWith(PROGRESS_CODE_PREFIX_PLAIN)) {
    bytes = fromBase64Url(text.slice(PROGRESS_CODE_PREFIX_PLAIN.length));
  } else throw new Error("not a code");
  return JSON.parse(new window.TextDecoder().decode(bytes));
}
const LEGACY_STORAGE_KEYS = ["bali-bahasa-profiles-v25", "bali-bahasa-profiles-v24", "bali-bahasa-profiles-v23", "bali-bahasa-profiles-v22", "bali-bahasa-profiles-v21", "bali-bahasa-profiles-v2"];

const SESSION_LENGTH = 12;
// Lesson lengths you can pick on Home. The default follows your daily goal.
const LESSON_LENGTHS = [
  { n: 12, label: "Quick", min: 3 },
  { n: 20, label: "Standard", min: 5 },
  { n: 40, label: "Long", min: 10 }
];
const defaultLessonLength = (goal) => (goal <= 100 ? 12 : goal <= 200 ? 20 : 40);
const ADAPT_SKIP_KNOWN = 0.7; // skip multiple choice when you already know 70% of a level's words
const STYLE_EVERY = 3; // every 3rd question: something you already know, in a different style
const PARTICLE_EVERY = 6; // from Level 2, about every 6th question: how locals really talk (kok, dong, sih…)
const FRAME_EVERY = 4; // about every 4th lesson question practises a sentence frame (Ada …? Mau …? …)
const BUILD_EVERY = 4; // in the word steps (1 and 2), about every 4th question puts a short phrase in order
const BUILD_MAX_TILES = 4; // …2–4 words long
const AFFIX_EVERY = 5; // from Level 2, about every 5th question practises a prefix/suffix
const DIALOGUE_EVERY = 8; // in Phrases/Conversation, about every 8th question is a short dialogue
const DIALOGUE_RATE = 1; // dialogues play at natural speed
// Share of a lesson given to revision when reviews are due.
const REVIEW_SHARE = { stretch: 0.25, steady: 0.35, support: 0.5 };
const STYLE_NAMES = { "word-choice": "multiple choice", choice: "multiple choice", listening: "listening", speak: "speaking", builder: "build the sentence", "word-id-en": "type the meaning", "word-en-id": "type it in Bahasa", typing: "type it in Bahasa", conversation: "conversation" };
const STYLE_ICONS = { "word-choice": "target", choice: "target", listening: "headphones", speak: "mic", builder: "puzzle", "word-id-en": "pencil", "word-en-id": "pencil", typing: "pencil", conversation: "chat" };
const TEST_LENGTH = 12;
const TEST_PASS_RATE = 0.75;
const TEST_MIN_PASS = 8; // each failed attempt lowers the bar by one question, never below 8/12
const STREAK_FREEZE_COST = 60;
const MAX_STREAK_FREEZES = 2;
const DAILY_GOAL_OPTIONS = [100, 200, 300, 500, 1000];
const FAST_TRACK_GOAL = 1000; // ~25 minutes a day — the pace of people who learn fastest
const DEFAULT_DAILY_GOAL = 200;
const GOAL_LABELS = { 100: "Casual", 200: "Regular", 300: "Serious", 500: "Intense", 1000: "Fast track" };
const AVG_XP_PER_ANSWER = 12;
// Rough minutes a day for a goal (includes wrong answers and reading feedback).
const goalMinutes = (g) => Math.max(1, Math.round((Math.ceil(g / AVG_XP_PER_ANSWER) * 15 * 1.25) / 60));
const DAILY_GOAL_BONUS_COINS = 10;
const SESSION_BONUS_COINS = 5;
const LEVEL_COMPLETE_COINS = 25;
// Mixed into level sessions so tests, speaking, and reviews are spread out instead of piling up.
const CHECKPOINT_EVERY = 5; // a level-test question every 5th answer during Phrases/Conversation
const MAX_CHECKPOINTS = 6; // up to half the level test can be done early
const SPEAK_EVERY = 6; // a "repeat after me" drill every 6th answer
const REVIEW_EVERY = 4; // a due review every 4th answer
const WORD_MILESTONES = [25, 50, 100, 150, 250, 400, 500, 750, 1000];
// The big goals shown on Home: survival in Bali, then basic conversation with locals.
const GOALS = [
  { words: 500, icon: "", label: "Survival", about: "Enough to handle everyday Bali — food, transport, shopping, the villa, health and small talk." },
  { words: 1000, icon: "", label: "Basic conversation", about: "Enough for simple chats with locals about family, work, plans and how you feel." }
];
const FLASHCARD_XP = 5;
const SPEAK_XP = 12;
const SELF_REPORT_XP = 6;
const WOTD_XP = 20;
const MISSION_XP = 30;
const MISSION_COINS = 10;
const DOUBLE_XP_COST = 40;
const DOUBLE_XP_MINUTES = 15;
const COMBO_SHIELD_COST = 25;
const MAX_COMBO_SHIELDS = 3;
const HINT_TOKEN_COST = 15;
const FREE_HINTS_PER_LESSON = 3; // hints are free up to this many per lesson, then hint tokens
const MAX_HINT_TOKENS = 10;
const THEME_COST = 150;
const SLOW_RATE = 0.5;
const SLOW_WORD_RATE = 0.6; // slow mode reads phrases word by word at this speed
const NORMAL_RATE = 0.92;
const SUPPORT_WINDOW = 10; // look at the last 10 answers…
const SUPPORT_THRESHOLD = 0.6; // …and switch on free hints below 60% correct
const SECONDS_PER_ANSWER = 15; // realistic time per question, incl. reading the answer
const PLACEMENT_LEVELS = 3; // the placement test can skip up to Level 3
const PLACEMENT_PER_LEVEL = 5;
const PLACEMENT_PASS = 4; // 4 of 5 per level to skip it
const ROLEPLAY_XP_PER_TURN = 8;
const SECOND_TRY_XP = 4;
const ONE_PASS_FLOWS = new Set(["focus", "flashcards", "dialogue"]); // each item once, then a summary
// Flows where "I know it" items still appear (you chose to practise them, or it's a test).
const KNOWN_EXEMPT_FLOWS = new Set(["focus", "flashcards", "placement", "topic-flash"]);
const SPOT_CHECK_EVERY = 10; // a "still know it?" check every 10th answer in lessons…
const SPOT_CHECK_DAYS = 7; // …on a word marked "I know it" that hasn't been checked for a week
// "What do you need Indonesian for?" — these topics come up more often.
const PRIORITY_OPTIONS = [
  { id: "food", label: "Food & warungs", topics: ["warung_food", "money_payments"] },
  { id: "transport", label: "Driving & getting around", topics: ["transport_driver", "ride_apps", "road_signs", "directions_locations"] },
  { id: "villa", label: "Villa & staff", topics: ["villa_staff", "problems_help", "whatsapp_messages"] },
  { id: "shopping", label: "Shopping & bargaining", topics: ["shopping_bargaining", "money_payments"] },
  { id: "social", label: "Friends & small talk", topics: ["social_smalltalk", "slang_texting", "address_politeness"] },
  { id: "health", label: "Health & emergencies", topics: ["emergency_health", "problems_help"] },
  { id: "services", label: "Bookings & services", topics: ["appointments_services", "time_numbers"] }
];
// Adaptive difficulty: aim for ~80–85% correct.
const ADAPTIVE = {
  stretch: { label: "Stretch", icon: "", passScale: 0.7, reviewEvery: 6, weakEvery: 9, about: "You're getting nearly everything right, so lessons skip easy steps and ask you to recall more." },
  steady: { label: "Steady", icon: "", passScale: 1, reviewEvery: REVIEW_EVERY, weakEvery: 7, about: "Lessons are pitched about right for you." },
  support: { label: "Support", icon: "", passScale: 1.15, reviewEvery: 3, weakEvery: 5, about: "More practice with words you've seen, free hints, and smaller steps until it clicks." }
};

// Background themes, bought with coins.
const THEMES = {
  night: { name: "Rice paper", cost: 0, bg: "#F7F5EE", swatch: "#F7F5EE" },
  ocean: { name: "Pantai", cost: THEME_COST, bg: "#EAF3F4", swatch: "#7FB7C4" },
  sunset: { name: "Senja", cost: THEME_COST, bg: "#FBF0E4", swatch: "#E8955A" },
  jungle: { name: "Hutan", cost: THEME_COST, bg: "#ECF2E8", swatch: "#6FAE7F" },
  temple: { name: "Batu", cost: THEME_COST, bg: "#F1EEE8", swatch: "#A39582" }
};

const WORD_STATUS = {
  new: { label: "New", color: BRAND.muted },
  learning: { label: "Learning", color: "#8A5A00" },
  known: { label: "Known", color: BRAND.green },
  mastered: { label: "Mastered", color: "#9A6A00" }
};

const STAGES = ["word-choice", "word-typing", "phrases", "conversation", "test"];
const STAGE_LABELS = {
  intro: "Preview",
  "word-choice": "Word Recognition",
  "word-typing": "Word Recall",
  phrases: "Phrases",
  conversation: "Conversation",
  test: "Level Test",
  mastered: "Free Practice"
};
// Share of a stage's items that must be answered correctly at least once to move on.
// Recognition is the slowest way to learn, so it only needs 40%: the rest keep coming back in recall and reviews.
const STAGE_PASS_RATES = { "word-choice": 0.4, "word-typing": 0.7, phrases: 0.6, conversation: 0.8 };

/* ------------------------------------------------------------------ */
/* Text + answer checking                                              */
/* ------------------------------------------------------------------ */

export function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’`]/g, "")
    .replace(/\b([a-z]+)2\b/g, "$1 $1") // texting reduplication: pelan2 -> pelan pelan
    .replace(/-/g, " ") // pelan-pelan -> pelan pelan
    .replace(/[?.!,;:"()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const SWAPS = [
  ["tidak", "nggak"], ["tidak", "gak"], ["tidak", "enggak"], ["nggak", "tidak"], ["gak", "tidak"], ["enggak", "tidak"],
  ["saya", "aku"], ["aku", "saya"], ["mau", "ingin"], ["ingin", "mau"], ["bisa", "boleh"], ["boleh", "bisa"],
  ["sudah", "udah"], ["udah", "sudah"], ["sopir", "supir"], ["supir", "sopir"]
];

function expandVariants(answer) {
  const base = normalize(answer);
  const variants = new Set([base]);
  SWAPS.forEach(([from, to]) => variants.add(base.replace(new RegExp(`\\b${from}\\b`, "g"), to)));
  variants.add(base.replace(/^(saya|aku) /, ""));
  variants.add(base.replace(/ ya$/, ""));
  return Array.from(variants).filter(Boolean);
}

// Only "/" separates alternatives. Commas are part of the phrase ("Pak, bisa pelan-pelan?").
function getAcceptedAnswers(answer) {
  const raw = String(answer || "").trim();
  const noParens = raw.replace(/\([^)]*\)/g, "");
  const parts = noParens.split("/").map(normalize).filter(Boolean);
  const variants = new Set([normalize(noParens), normalize(raw), ...parts]);
  Array.from(variants).forEach((item) => variants.add(item.replace(/^(the|a|an|to) +/, "")));
  return Array.from(variants).filter(Boolean);
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ------------------------------------------------------------------ */
/* Dates (local time, not UTC — the day rolls over at local midnight)  */
/* ------------------------------------------------------------------ */

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function parseKey(key) {
  const [y, m, d] = String(key).split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function todayKey() {
  return dateKey(new Date());
}
export function addDays(days, fromKey) {
  const d = fromKey ? parseKey(fromKey) : new Date();
  d.setDate(d.getDate() + days);
  return dateKey(d);
}
export function daysBetween(a, b) {
  return Math.round((parseKey(b) - parseKey(a)) / 86400000);
}

/* ------------------------------------------------------------------ */
/* Dataset flattening                                                  */
/* ------------------------------------------------------------------ */

function flattenItems(dataset, field) {
  return (dataset?.topics || []).flatMap((topic) =>
    (topic[field] || []).map((item) => ({
      ...item,
      topicId: topic.id,
      category: topic.label,
      topicPriority: topic.priority || 99,
      recogniseOnly: Boolean(item.recogniseOnly ?? topic.recogniseOnly),
      ageGate: Boolean(item.ageGate)
    }))
  );
}

const allTopics = baliBahasaDataset?.topics || [];
export const allWords = flattenItems(baliBahasaDataset, "coreWords");
export const allPhrases = flattenItems(baliBahasaDataset, "phrases");
export const allChains = flattenItems(baliBahasaDataset, "conversationChains");

/* ---------- Sentence practice: each word tested in real sentences ---------- */
const SENTENCES_PER_WORD = 3;
const SENTENCE_GAP_DAYS = [0, 4, 10]; // 1st any time once a word is known, 2nd ~4 days later, 3rd ~10 days after that
const SENTENCE_EVERY = 6; // in lessons, about every 6th question can be a sentence (when one is ready)
const TEXTING_ONLY = new Set(["rb", "jt", "yg", "sdh", "blm", "tdk", "gpp", "bsk", "mksh", "wkwk", "sy", "dmn", "jg", "tp", "utk", "bgt", "skrg", "otw"]);
// Names, places and brands that are fine in any sentence.
const FREE_TOKENS = new Set(["tony", "bali", "ubud", "sanur", "canggu", "seminyak", "uluwatu", "kuta", "jakarta", "perth", "australia", "indonesia", "indomaret", "gojek", "grab", "whatsapp", "qris", "atm", "ac", "wifi", "budi", "andi", "sari", "joko", "nyepi", "lombok", "jawa", "november", "hindu", "natal", "durian"]);

// Every sentence we have: words' example sentences first (written for them), then phrases.
const SENTENCE_BANK = (() => {
  const seen = new Set();
  const out = [];
  const add = (idn, eng, ownerId) => {
    const k = normalize(idn);
    if (!k || seen.has(k)) return;
    seen.add(k);
    out.push({ idn, eng, toks: k.split(" "), ownerId });
  };
  allWords.forEach((w) => (w.sentences || []).forEach(([i, e]) => add(i, e, w.id)));
  allPhrases.filter((p) => !p.ageGate).forEach((p) => add(p.idn, p.eng, null));
  return out;
})();

// Gap drills ("Saya ___ kopi") and listening drills for up to 3 sentences per word.
function makeSentenceDrills(words) {
  const byFirstTok = new Map();
  SENTENCE_BANK.forEach((sn, i) => sn.toks.forEach((t) => { if (!byFirstTok.has(t)) byFirstTok.set(t, new Set()); byFirstTok.get(t).add(i); }));
  return uniqueBy(words.filter((w) => !w.display && !w.ageGate && !OPTIONAL_TOPIC_IDS.has(w.topicId) && !TEXTING_ONLY.has(normalize(w.idn)) && !sameInBothLanguages(w)), (w) => itemKey(w)).flatMap((w) => {
    const key = itemKey(w);
    const wt = normalize(w.idn).split(" ");
    const hits = [...(byFirstTok.get(wt[0]) || [])]
      .map((i) => SENTENCE_BANK[i])
      .filter((sn) => sn.toks.length > wt.length && sn.toks.length <= 10)
      .map((sn) => ({ sn, at: sn.toks.findIndex((t, j) => wt.every((x, q) => sn.toks[j + q] === x)) }))
      .filter((h) => h.at >= 0)
      .sort((a, b) => (a.sn.ownerId === w.id ? 0 : 1) - (b.sn.ownerId === w.id ? 0 : 1) || a.sn.toks.length - b.sn.toks.length)
      .slice(0, SENTENCES_PER_WORD);
    return hits.flatMap(({ sn }, i) => {
      // Blank out the word exactly as written in the sentence (keeps capitals and punctuation around it).
      const re = new RegExp(`(^|[^A-Za-zÀ-ÿ-])(${w.idn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[- ]/g, "[- ]")})(?=$|[^A-Za-zÀ-ÿ-])`, "i");
      const m = sn.idn.match(re);
      const shown = m ? m[2] : w.idn;
      const gapped = m ? sn.idn.replace(re, `$1___`) : sn.idn;
      const common = { sourceKey: `sent-${key}`, wordKey: key, sentenceIdx: i, sentenceToks: sn.toks, targetToks: wt, topicId: w.topicId, category: "Sentence", level: w.level || 1, register: w.register, breakdown: fullBreakdown(sn.idn, [[w.idn, w.eng]], w.topicId), explanation: `${sn.idn} = ${sn.eng}` };
      return i % 2 === 0
        ? [{ ...common, id: `sent-gap-${key}-${i}`, type: "typing", gap: true, scenario: "Word in a sentence", instruction: "Fill the gap", prompt: gapped, gapEng: sn.eng, answers: [shown, w.idn, ...(w.also || [])] }]
        : [{ ...common, id: `sent-listen-${key}-${i}`, type: "listening", scenario: "Sentence listening", instruction: "Listen, then choose the meaning", prompt: sn.idn, answers: [sn.eng], optionSource: "sentence-eng" }];
    });
  });
}

// Sentence drills grouped by the word they test (in order: 1st, 2nd, 3rd sentence).
const SENTENCES_BY_WORD = (() => {
  const m = new Map();
  return { get: (key, all) => {
    if (!m.size) all.forEach((d) => { if (!m.has(d.wordKey)) m.set(d.wordKey, []); m.get(d.wordKey).push(d); });
    return m.get(key) || [];
  } };
})();

// Casual spoken forms and the standard word each stands for (nggak → tidak, udah → sudah).
const CASUAL_TO_STANDARD = new Map(allWords.filter((w) => w.casual && w.standard).map((w) => [normalize(w.idn), normalize(w.standard)]));
// Rewrite casual words as standard ones, so either form counts as the same answer.
export function toStandard(text) {
  return normalize(text).split(" ").map((t) => CASUAL_TO_STANDARD.get(t) || t).join(" ");
}

// A word is its spelling plus (when needed) its meaning: tahu = tofu and tahu#know are two different words.
function wordIdentity(w) {
  return normalize(w.idn) + (w.sense ? `#${w.sense}` : "");
}
// Words that share a spelling: every English meaning for that spelling (either is a right answer).
const MEANINGS_BY_SPELLING = allWords.reduce((m, w) => {
  const k = normalize(w.idn);
  const list = m.get(k) || [];
  if (!list.includes(w.eng)) list.push(w.eng);
  return m.set(k, list);
}, new Map());
const otherMeanings = (w) => (MEANINGS_BY_SPELLING.get(normalize(w.idn)) || []).filter((e) => e !== w.eng);
const OPTIONAL_TOPIC_IDS = new Set(allTopics.filter((t) => t.optional).map((t) => t.id));
// Prefixes & suffixes (ber-, -nya, di-, …) — one root, many words.
const WORD_BUILDING = baliBahasaDataset?.wordBuilding || [];
const AFFIX_BY_ID = new Map(WORD_BUILDING.map((p) => [p.id, p]));
const AFFIX_TOPIC_ID = "word_building";
// Short dialogues at normal speed with comprehension questions.
export const DIALOGUES = baliBahasaDataset?.dialogues || [];

// Every word that exists in the course. A "typo" that is itself a real word (sudah vs susah) is not forgiven.
// Kept per language: "say" is an English word, but as a typo of "saya" in a Bahasa answer it should be forgiven.
const IDN_TOKENS = new Set([...allWords, ...allPhrases].flatMap((x) => normalize(x.idn).split(" ")).filter(Boolean));
const ENG_TOKENS = new Set([...allWords, ...allPhrases].flatMap((x) => normalize(x.eng).split(" ")).filter(Boolean));

// English prompt -> every Bahasa answer that uses it, so "thank you" accepts both terima kasih and suksma.
// The full prompt (including any "(formal)" label) is the key, so labelled prompts stay distinct.
const ALT_BY_PROMPT = (() => {
  const map = new Map();
  [...allWords, ...allPhrases].filter((x) => !x.recogniseOnly && !x.ageGate).forEach((x) => {
    const k = normalize(x.eng);
    if (!map.has(k)) map.set(k, []);
    // x.also: other forms that are just as right (Bu → Ibu, Pak → Bapak)
    [x.idn, ...(x.also || [])].forEach((form) => {
      if (!map.get(k).some((a) => normalize(a) === normalize(form))) map.get(k).push(form);
    });
  });
  return map;
})();
const withAlternatives = (prompt, answer) => [answer, ...(ALT_BY_PROMPT.get(normalize(prompt)) || []).filter((a) => normalize(a) !== normalize(answer))];

/* Where-questions can put the question word at the end or the front:
   "Kamu tinggal di mana?" = "Di mana kamu tinggal?". Not after lagi/mau/posisi, where moving it changes the meaning or sounds wrong. */
const LOWERCASE_WORDS = new Set(allWords.map((w) => w.idn).filter((x) => x === x.toLowerCase()).map((x) => x.toLowerCase()));
const softCap = (s) => (LOWERCASE_WORDS.has(s.split(" ")[0].toLowerCase()) ? s[0].toLowerCase() + s.slice(1) : s);
export function reorderedQuestion(idn) {
  const s = String(idn || "").trim();
  let m = s.match(/^(.+?)\s+(di mana|dari mana)\?$/i);
  if (m && !/^(lagi|mau|posisi)\b/i.test(m[1])) return `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()} ${softCap(m[1])}?`;
  m = s.match(/^di mana\s+(.+?)\?$/i);
  if (m) return `${m[1][0].toUpperCase()}${m[1].slice(1)} di mana?`;
  return null;
}
const withReorder = (answers, idn) => {
  const alt = reorderedQuestion(idn);
  return alt && !answers.some((a) => normalize(a) === normalize(alt)) ? [...answers, alt] : answers;
};

/* Breakdown: every word of a phrase, not just the glosses written into the dataset. */
const WORD_GLOSSES = (() => {
  const m = new Map();
  const SIGNS = new Set(["public_signs", "road_signs"]);
  allWords.forEach((w) => [w.idn, ...(w.also || [])].forEach((f, i) => {
    const k = normalize(f);
    if (!m.has(k)) m.set(k, []);
    // Rank: the word itself before an alternative spelling (Ibu = mother before Bu = Ma'am), and ordinary words before signs.
    const rank = (i === 0 ? 0 : 2) + (SIGNS.has(w.topicId) ? 1 : 0);
    if (!m.get(k).some((g) => g.eng === w.eng)) m.get(k).push({ eng: SIGNS.has(w.topicId) ? w.eng.toLowerCase() : w.eng, topicId: w.topicId, rank });
  }));
  m.forEach((gs) => gs.sort((a, b) => a.rank - b.rank));
  return m;
})();
const glossFor = (k, topicId) => {
  const gs = WORD_GLOSSES.get(k);
  if (!gs) return null;
  return (gs.find((g) => g.topicId === topicId) || gs[0]).eng;
};
export function fullBreakdown(idn, given = [], topicId) {
  const toks = String(idn || "").replace(/[?.!,;:"()]/g, " ").split(/\s+/).filter(Boolean);
  const givenMap = new Map((given || []).map((g) => [normalize(g[0]), g]));
  const out = [];
  const seen = new Set();
  for (let i = 0; i < toks.length;) {
    let step = 1;
    let pair = null;
    for (let n = Math.min(4, toks.length - i); n >= 1; n--) {
      const piece = toks.slice(i, i + n).join(" ");
      const k = normalize(piece);
      if (givenMap.has(k)) { pair = givenMap.get(k); step = n; break; }
      const g = glossFor(k, topicId);
      if (g) { pair = [piece, g]; step = n; break; }
    }
    if (!pair) {
      const k = normalize(toks[i]);
      const root = k.endsWith("nya") ? k.slice(0, -3) : null;
      const g = root && glossFor(root, topicId);
      if (g) pair = [toks[i], `${g} + -nya (the / his / her)`];
    }
    if (pair && !seen.has(normalize(pair[0]))) { out.push(pair); seen.add(normalize(pair[0])); }
    i += step;
  }
  (given || []).forEach((g) => { if (!seen.has(normalize(g[0]))) out.push(g); });
  return out;
}

const stripArticle = (p) => p.replace(/^(the|a|an|to) +/, "");
// The alternatives in a slash answer: "he / she" -> ["he", "she"].
const slashParts = (answers) =>
  answers.flatMap((a) => String(a).replace(/\([^)]*\)/g, "").split("/").map(normalize).filter(Boolean));

export function checkAnswer(input, answers) {
  const value = normalize(input);
  if (!value) return { ok: false };
  const accepted = uniqueBy(answers.flatMap(getAcceptedAnswers).flatMap(expandVariants), (x) => x);
  if (accepted.includes(value)) return { ok: true, typo: false };
  // Casual spoken forms count: "nggak" for "tidak", "udah" for "sudah", and the other way round.
  const std = toStandard(value);
  if (accepted.some((a) => toStandard(a) === std)) return { ok: true, typo: false, casual: true };
  // Several alternatives typed together, in any order: "he/she", "she or he", "he and she", "he, she".
  const parts = slashParts(answers);
  if (parts.length > 1) {
    const allowed = new Set(parts.flatMap((p) => [p, stripArticle(p)]));
    const typed = String(input).toLowerCase().split(/\s*(?:\/|,|&|\bor\b|\band\b)\s*/).map(normalize).filter(Boolean);
    if (typed.length > 1 && typed.every((t) => allowed.has(t) || allowed.has(stripArticle(t)))) return { ok: true, typo: false };
  }
  for (const target of accepted) {
    const allowed = target.length >= 14 ? 2 : target.length >= 7 ? 1 : 0;
    if (!allowed || levenshtein(value, target) > allowed) continue;
    const targetTokens = new Set(target.split(" "));
    const known = [...targetTokens].every((tok) => IDN_TOKENS.has(tok)) ? IDN_TOKENS : ENG_TOKENS;
    const changed = value.split(" ").filter((tok) => !targetTokens.has(tok));
    if (changed.some((tok) => known.has(tok))) continue;
    return { ok: true, typo: true, closest: target };
  }
  return { ok: false };
}

function itemKey(item) {
  return item.id || `${item.topicId}:${normalize(item.idn)}`;
}

function sameInBothLanguages(item) {
  return normalize(item.idn) === normalize(item.eng).replace(/^(the|a|an) /, "");
}

function withNote(text, note) {
  return note ? `${text}\n${note}` : text;
}

/* ------------------------------------------------------------------ */
/* Recorded audio — Google Cloud voices, made once by scripts/make-audio.mjs */
/* Files live at /audio/<female|male>/<key>.mp3; /audio/manifest.json lists them. */
/* Anything without a file is read by the phone's own voice, as before.  */
/* ------------------------------------------------------------------ */
export const audioText = (t) => String(t || "").replace(/\s+/g, " ").trim();
// Stable file name for a piece of text (two 32-bit FNV-style hashes). Must match the script.
export function audioKey(text) {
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
export const VOICE_PREVIEW = "Halo, selamat pagi";
export const VOICE_GENDERS = [{ id: "female", label: "Female" }, { id: "male", label: "Male" }];
let audioManifest = null; // { female: Set, male: Set } once /audio/manifest.json has loaded
const loadAudioManifest = () => {
  try {
    window.fetch("/audio/manifest.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => { if (m && (m.female || m.male)) audioManifest = { female: new Set(m.female || []), male: new Set(m.male || []) }; })
      .catch(() => {});
  } catch { /* no recorded audio */ }
};
// Clip URLs for a text in the chosen voice. A dialogue alternates voices so you can tell the speakers apart.
export function audioClips(text, gender = "female", manifest = audioManifest) {
  if (!manifest) return null;
  const lines = String(text || "").split("\n").map(audioText).filter(Boolean);
  if (!lines.length) return null;
  const main = gender === "male" ? "male" : "female";
  const other = main === "male" ? "female" : "male";
  const urls = lines.map((line, i) => {
    const k = audioKey(line);
    const want = lines.length > 1 && i % 2 ? other : main;
    const v = manifest[want]?.has(k) ? want : manifest[main]?.has(k) ? main : null;
    return v ? `/audio/${v}/${k}.mp3` : null;
  });
  return urls.every(Boolean) ? urls : null;
}
const SILENT_MP3 = "data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAABgAAAykAWlpaWlpaWlpaWlpaWlpaWnt7e3t7e3t7e3t7e3t7e3t7nJycnJycnJycnJycnJycnL29vb29vb29vb29vb29vb293t7e3t7e3t7e3t7e3t7e3t7/////////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQCowAAAAAAAAMpso+sIAAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=";

/* ------------------------------------------------------------------ */
/* Speaking style — polite, casual or a mix                            */
/* ------------------------------------------------------------------ */
export const SPEAKING_STYLES = [
  { id: "casual", label: "Informal", about: "Aku/kamu, nggak, udah — how friends and people your age talk. Formal answers still count." },
  { id: "polite", label: "Formal", about: "Saya, Bapak/Ibu and standard words. Right for shops, staff, officials and anyone older. Informal answers still count." },
  { id: "mix", label: "Both", about: "Formal where it matters, informal where locals are relaxed — how most people actually talk. Either style counts." }
];
const STYLE_TYPES = new Set(["typing", "builder", "choice", "speak"]);
const hashStr = (str) => { let h = 0; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const uniqNorm = (list) => { const seen = new Set(); return list.filter((a) => { const k = normalize(a); if (!a || seen.has(k)) return false; seen.add(k); return true; }); };
// The form a learner with this style is asked to produce.
export function styleForm(styles, style = "mix") {
  if (!styles) return null;
  if (style === "polite") return styles.polite || styles.plain;
  if (style === "casual") return styles.casual || styles.plain;
  return styles.plain;
}
// Re-target a phrase drill at the learner's speaking style. Listening always uses every style.
export function styleDrill(d, style = "mix", seed = 0) {
  const s = d?.styles;
  if (!s) return d;
  const forms = uniqNorm([s.plain, s.polite, s.casual]);
  let main;
  if (d.type === "listening") main = forms[hashStr(`${d.id}|${seed}`) % forms.length];
  else if (STYLE_TYPES.has(d.type)) main = styleForm(s, style);
  else return d;
  const lines = [];
  if (s.polite && normalize(s.polite) !== normalize(main)) lines.push(`Formal: ${s.polite}`);
  if (normalize(s.casual) !== normalize(main)) lines.push(`Informal: ${s.casual}`);
  if (s.noPolite) lines.push("Formal: — (no formal way to say this)");
  const bapak = /\bBapak\b|\bPak\b/.test(main) || lines.some((l) => /\bBapak\b/.test(l));
  const explanation = [`${main} = ${s.eng}`, lines.join(" · "), bapak ? "Say Ibu (Bu) to a woman, Mas or Mbak to someone young." : "", s.note || ""].filter(Boolean).join("\n");
  const out = { ...d, explanation, styleMain: main, styleOthers: forms.filter((f) => normalize(f) !== normalize(main)) };
  if (normalize(main) !== normalize(s.plain)) out.breakdown = fullBreakdown(main, s.given, d.topicId);
  if (d.type === "listening") return { ...out, prompt: main };
  if (d.type === "speak") return { ...out, prompt: main, answers: uniqNorm([main, ...out.styleOthers]) };
  if (d.type === "choice") return { ...out, answers: [main], styleField: style === "polite" ? "polite" : style === "casual" ? "casual" : "idn" };
  if (d.type === "builder") {
    const n = main.split(" ").length;
    if (n < 3 || n > 8 || /[/()]/.test(main)) return d;
    return { ...out, answers: withReorder([main], main), tiles: main.split(" ").map((w) => w.replace(/[?.!,;:]+$/g, "")) };
  }
  return { ...out, answers: uniqNorm([...withReorder(withAlternatives(s.eng, main), main), ...d.answers, ...out.styleOthers]) };
}
// After a right answer: was it the other style? Say so gently.
export function styleNote(d, answer, style = "mix") {
  if (!d?.styleOthers?.length || !answer) return "";
  const a = normalize(answer);
  if (d.styleOthers.some((f) => normalize(f) === a) && normalize(d.styleMain) !== a) {
    const s = d.styles;
    const kind = s.casual && normalize(s.casual) === a ? "informal" : "formal";
    if (style === "mix") return kind === "informal" ? "That's the informal way — good with friends." : "That's the formal way — good with anyone.";
    return `That's the ${kind} way — it counts. You're practising ${style === "polite" ? "formal" : "informal"}.`;
  }
  return "";
}

/* ------------------------------------------------------------------ */
/* Drill builders                                                      */
/* ------------------------------------------------------------------ */

function makeWordDrills(words) {
  return words.flatMap((w) => {
    if (sameInBothLanguages(w)) return [];
    const key = itemKey(w);
    const common = {
      sourceId: w.id,
      sourceKey: key,
      category: w.category,
      topicId: w.topicId,
      level: w.level || 1,
      breakdown: [[w.idn, w.eng]],
      explanation: withNote(`${w.idn} = ${w.eng}`, w.note),
      ageGate: w.ageGate,
      display: w.display,
      signColor: w.signColor,
      register: w.register
    };
    const drills = [
      { ...common, id: `word-choice-${key}`, type: "word-choice", scenario: "Word recognition", instruction: w.display === "sign" ? "What does this sign mean?" : "Choose the meaning", prompt: w.idn, answers: [w.eng], optionSource: "word-eng" },
      { ...common, id: `word-id-en-${key}`, type: "word-id-en", scenario: "Word meaning", instruction: otherMeanings(w).length ? "Type the English meaning (it has more than one — either is right)" : "Type the English meaning", prompt: w.idn, answers: [w.eng, ...otherMeanings(w)] }
    ];
    if (!w.recogniseOnly) {
      drills.push({ ...common, id: `word-en-id-${key}`, type: "word-en-id", scenario: "Word recall", instruction: "Type the Bahasa Indonesia word", prompt: w.eng, answers: withAlternatives(w.eng, w.idn) });
    }
    return drills;
  });
}

// Word building: "what does berjalan mean?" then "jalan + ber- → to walk = ?"
// Sentence frames: say it (build/type) and hear it (listen and pick the meaning), one pair per swapped-in word.
// Particles and fillers: hear a line and say how it sounds; then pick the particle that fits.
const PARTICLES = baliBahasaDataset?.particles || [];
const PARTICLES_BY_ID = new Map(PARTICLES.map((p) => [p.id, p]));
// Where each particle usually sits. Wrong choices come from the same place in the sentence, so only the
// meaning (given in English) tells them apart. gitu is a word more than a particle, so it isn't a choice.
const START_PARTICLES = ["kok", "lho", "anu"];
const END_PARTICLES = ["ya", "kan", "dong", "sih", "deh", "lho", "nih"];
export function makeParticleDrills(list) {
  const feels = list.map((p) => p.feel);
  return list.flatMap((p) =>
    p.lines.flatMap(([idn, eng], i) => {
      const common = {
        particleId: p.id,
        sourceKey: `particle-${p.id}-${i}`,
        topicId: "slang_texting",
        category: "How locals talk",
        scenario: `How locals talk · ${p.word}`,
        level: p.level,
        breakdown: [[p.word, p.gist]],
        explanation: `${idn} = ${eng}\n${p.word}: ${p.feel}. ${p.tip}`
      };
      const otherFeels = feels.filter((f) => f !== p.feel);
      // Fill-the-gap only where the particle stands as its own word; wrong choices sit in a different
      // place in a sentence (start vs end), so only one really fits.
      const gap = new RegExp(`(^|[\\s,])${p.word}(?=[\\s,.!?]|$)`, "i");
      const atStart = normalize(idn).startsWith(normalize(p.word));
      // ya and kan can both mean "…, right?", so neither is offered as the wrong answer for the other.
      const clash = { ya: ["kan"], kan: ["ya"] }[p.id] || [];
      const others = (atStart ? START_PARTICLES : END_PARTICLES).filter((w) => w !== p.word && !clash.includes(w));
      const out = [{ ...common, id: `particle-feel-${p.id}-${i}`, type: "listening", instruction: "Listen — how do they sound?", prompt: idn, answers: [p.feel], optionSource: "fixed", distractors: shuffle(otherFeels).slice(0, 3) }];
      if (p.id !== "gitu" && gap.test(idn) && others.length >= 2) {
        out.push({ ...common, id: `particle-fill-${p.id}-${i}`, type: "choice", instruction: `Which word fits? (“${eng}”)`, prompt: idn.replace(gap, (m, pre) => `${pre}___`), answers: [p.word], optionSource: "fixed", distractors: shuffle(others).slice(0, 3) });
      }
      return out;
    })
  );
}
const FRAMES_BY_ID = new Map((baliBahasaDataset?.sentenceFrames || []).map((f) => [f.id, f]));
export function makeFrameDrills(frames) {
  return (frames || []).flatMap((f) =>
    f.fillers.flatMap(([x, xEng, engOverride], i) => {
      const idn = f.frame.replace("___", x);
      const casual = f.casual ? f.casual.replace("___", x) : null;
      const eng = engOverride || f.eng.replace("{x}", xEng);
      const others = f.fillers.filter((_, j) => j !== i).map(([, e2, o2]) => o2 || f.eng.replace("{x}", e2));
      const frameWords = f.frame.replace(/[?.!]/g, "").replace("___", "").trim();
      const common = {
        frameId: f.id,
        sourceKey: `frame-${f.id}-${i}`,
        topicId: "core_basics",
        category: "Sentence frame",
        scenario: `Pattern · ${f.frame}`,
        level: f.level,
        breakdown: [[frameWords, f.meaning], [x, xEng]],
        explanation: `${idn} = ${eng}\nPattern: ${f.frame} = ${f.meaning}. ${f.tip}`,
        styles: casual ? { plain: idn, polite: idn, casual, eng, note: "", given: [] } : null
      };
      return [
        { ...common, id: `frame-say-${f.id}-${i}`, type: "typing", instruction: `Say it with ${f.frame}`, prompt: eng, answers: withReorder([idn, ...(casual ? [casual] : [])], idn) },
        { ...common, id: `frame-hear-${f.id}-${i}`, type: "listening", instruction: "Listen — what are they saying?", prompt: idn, answers: [eng], optionSource: "fixed", distractors: shuffle(others).slice(0, 3) }
      ];
    })
  );
}

function makeAffixDrills(patterns) {
  return patterns.flatMap((p) =>
    p.examples.flatMap(([root, rootEng, word, eng]) => {
      const common = {
        affixId: p.id,
        sourceKey: `affix-${p.id}-${root}`,
        topicId: AFFIX_TOPIC_ID,
        category: "Word Building",
        scenario: `Word building · ${p.affix}`,
        level: p.level,
        breakdown: [[root, rootEng], [p.affix, p.meaning], [word, eng]],
        explanation: `${word} = ${eng}\nBuilt from ${root} (${rootEng}) + ${p.affix}. ${p.tip}`
      };
      return [
        // The root and its meaning are the hint, not part of the question.
        { ...common, id: `affix-mean-${p.id}-${root}`, type: "choice", instruction: "What does it mean?", prompt: word, answers: [eng], optionSource: "affix-eng", rootHint: `It's built from “${root}” (${rootEng}).` },
        { ...common, id: `affix-build-${p.id}-${root}`, type: "typing", instruction: "Build the word", prompt: `${root} + ${p.affix} → "${eng}"`, answers: [word] }
      ];
    })
  );
}

// Dialogues: listen to the whole exchange (two voices), then answer a question about it.
function makeDialogueDrills(list) {
  return list.flatMap((d) =>
    d.questions.map(([q, answer, wrong], i) => ({
      id: `dlg-${d.id}-q${i + 1}`,
      dialogueId: d.id,
      sourceKey: `dlg-${d.id}-q${i + 1}`,
      type: "listening",
      lines: d.lines,
      topicId: d.topicId,
      category: "Dialogue",
      scenario: `Dialogue · ${d.title}`,
      level: d.level,
      instruction: q,
      prompt: d.lines.map((l) => l[1]).join("\n"),
      answers: [answer],
      distractors: wrong,
      optionSource: "fixed",
      breakdown: d.lines.map((l) => [l[1], l[2]]),
      explanation: `${d.title}: ${d.lines.map((l) => `${l[0]}: ${l[2]}`).join(" / ")}`
    }))
  );
}

// Extra styles for single words: hear it and pick the meaning, or say it out loud.
function makeWordStyleDrills(words) {
  return uniqueBy(words.filter((w) => !sameInBothLanguages(w)), (w) => itemKey(w)).flatMap((w) => {
    const key = itemKey(w);
    const common = { sourceId: w.id, sourceKey: key, category: w.category, topicId: w.topicId, level: w.level || 1, breakdown: [[w.idn, w.eng]], explanation: withNote(`${w.idn} = ${w.eng}`, w.note), ageGate: w.ageGate, register: w.register };
    const out = [{ ...common, id: `word-listen-${key}`, type: "listening", scenario: "Word listening", instruction: "Listen, then choose the meaning", prompt: w.idn, answers: [w.eng], optionSource: "word-eng" }];
    if (!w.recogniseOnly) out.push({ ...common, id: `word-speak-${key}`, type: "speak", scenario: "Say the word", instruction: "Repeat after me", prompt: w.idn, promptEng: w.eng, answers: [w.idn] });
    return out;
  });
}

export function makePhraseDrills(phrases) {
  const base = (p) => ({
    sourceId: p.id,
    sourceKey: itemKey(p),
    category: p.category,
    topicId: p.topicId,
    scenario: p.category,
    explanation: withNote(`${p.idn} = ${p.eng}`, p.note),
    breakdown: fullBreakdown(p.idn, p.breakdown || [], p.topicId),
    level: p.level || 1,
    tags: p.tags || [],
    ageGate: p.ageGate,
    register: p.register,
    styles: p.polite !== p.idn || p.casual !== p.idn || p.noPolite ? { plain: p.idn, polite: p.polite, casual: p.casual, eng: p.eng, note: p.note, given: p.breakdown || [] } : null
  });
  const producible = phrases.filter((p) => !p.recogniseOnly);

  const typing = producible.map((p) => ({ ...base(p), id: `phrase-${itemKey(p)}`, type: "typing", instruction: "Say this in Bahasa Indonesia", prompt: p.eng, answers: withReorder(withAlternatives(p.eng, p.idn), p.idn) }));

  const builder = producible
    .filter((p) => {
      const n = p.idn.split(" ").length;
      return n >= 3 && n <= 8 && !/[/()]/.test(p.idn);
    })
    .map((p) => ({ ...base(p), id: `builder-${itemKey(p)}`, type: "builder", instruction: "Build the sentence", prompt: p.eng, answers: withReorder([p.idn], p.idn), tiles: p.idn.split(" ").map((w) => w.replace(/[?.!,;:]+$/g, "")) }));

  const listening = phrases.map((p) => ({ ...base(p), id: `listen-${itemKey(p)}`, type: "listening", instruction: "Listen, then choose the meaning", prompt: p.idn, answers: [p.eng], optionSource: "phrase-eng" }));

  const choice = producible.map((p) => ({ ...base(p), id: `choice-${itemKey(p)}`, type: "choice", instruction: "Choose the Bahasa phrase", prompt: p.eng, answers: [p.idn], optionSource: "phrase-idn" }));

  // "Repeat after me": hear it, say it. Short phrases only.
  const speak = producible
    .filter((p) => p.idn.split(" ").length <= 8 && !/[/()]/.test(p.idn))
    .map((p) => ({ ...base(p), id: `speak-${itemKey(p)}`, type: "speak", instruction: "Repeat after me", prompt: p.idn, promptEng: p.eng, answers: [p.idn] }));

  return { typing, builder, listening, choice, speak };
}

// Lenient match for speech recognition: most of the words heard, in roughly the right form.
// Small words that don't change the meaning much if dropped or misheard.
const FUNCTION_WORDS = new Set(["saya", "aku", "mau", "ke", "di", "ya", "yang", "ini", "itu", "ada", "bisa", "tolong", "dan", "pak", "bu", "kamu", "sudah", "dulu", "saja", "aja", "dong", "deh", "sih"]);
// Speech recognition often writes numbers as digits ("2 anak"); turn them back into Indonesian words.
const ID_ONES = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan"];
function idNumber(n) {
  if (n < 10) return ID_ONES[n];
  if (n === 10) return "sepuluh";
  if (n === 11) return "sebelas";
  if (n < 20) return `${ID_ONES[n - 10]} belas`;
  if (n < 100) return `${ID_ONES[Math.floor(n / 10)]} puluh${n % 10 ? ` ${ID_ONES[n % 10]}` : ""}`;
  if (n < 1000) return `${n < 200 ? "seratus" : `${ID_ONES[Math.floor(n / 100)]} ratus`}${n % 100 ? ` ${idNumber(n % 100)}` : ""}`;
  if (n < 1000000) return `${n < 2000 ? "seribu" : `${idNumber(Math.floor(n / 1000))} ribu`}${n % 1000 ? ` ${idNumber(n % 1000)}` : ""}`;
  return String(n);
}
// Speech recognisers often write the standard form of what you said (sudah for udah, tidak for nggak)
// or a different spelling (enggak, gak). These count as the same word when scoring speech.
const SPOKEN_SAME = [["sudah", "udah", "dah"], ["saja", "aja"], ["tidak", "nggak", "enggak", "gak", "ga", "ngga", "nggak"], ["begitu", "gitu"], ["begini", "gini"], ["bagaimana", "gimana"], ["mengerti", "ngerti"], ["pakai", "pake"], ["sedikit", "dikit"], ["habis", "abis"], ["tahu", "tau"], ["benar", "bener"], ["ya", "iya"], ["oke", "ok", "okay"], ["lho", "loh"], ["dong", "donk"], ["mi", "mie"]];
const SPOKEN_CANON = new Map(SPOKEN_SAME.flatMap((group) => group.map((w) => [w, group[0]])));
const speechTokens = (text) => normalize(String(text).replace(/\d+(?:[.,]\d{3})*/g, (m) => ` ${idNumber(Number(m.replace(/[.,]/g, "")))} `)).split(" ").filter(Boolean).map((w) => SPOKEN_CANON.get(w) || w);

export const SPEECH_SCORE_LABELS = { 1: "Try again", 2: "Getting there", 3: "Almost", 4: "Good", 5: "Perfect" };
export const SPEECH_SCORE_COLORS = { 1: "#ef4444", 2: "#f97316", 3: "#eab308", 4: "#84cc16", 5: "#22c55e" };
export const SPEECH_PASS_SCORE = 4; // 3 or less = try again

// Pronunciation score 1–5 from the recogniser's transcript.
// Key words count double small words (saya, ya, mau…); saying a DIFFERENT key word costs extra.
export function speechScore(heard, target) {
  const h = speechTokens(heard);
  const t = speechTokens(target);
  const words = t.map((w) => ({ word: w, hit: "miss" }));
  if (!h.length || !t.length) return { score: 1, words };
  const close = (a, b) => (b.length >= 8 ? levenshtein(a, b) <= 2 : b.length >= 4 && levenshtein(a, b) <= 1);
  const weight = (w) => (FUNCTION_WORDS.has(w) ? 0.5 : 1);
  let total = 0;
  let got = 0;
  t.forEach((w, i) => {
    total += weight(w);
    if (h.includes(w)) {
      got += weight(w);
      words[i].hit = "exact";
    } else if (h.some((x) => close(x, w))) {
      got += weight(w) * 0.7;
      words[i].hit = "close";
    }
  });
  const extras = h.filter((x) => !FUNCTION_WORDS.has(x) && !t.some((w) => w === x || close(x, w))).length;
  let ratio = Math.max(0, Math.min(1, (got - extras * 0.5) / total));
  // Words run together or split differently (dimana / di mana, terimakasih): compare without spaces.
  const hj = h.join("");
  const tj = t.join("");
  if (tj.length >= 4) {
    const d = levenshtein(hj, tj);
    if (d === 0) { ratio = 1; words.forEach((w) => { w.hit = "exact"; }); }
    else if (d <= Math.max(1, Math.floor(tj.length * 0.12))) ratio = Math.max(ratio, 0.85);
  }
  const exact = checkAnswer(heard, [target]);
  const score = exact.ok && !exact.typo ? 5 : ratio >= 0.95 ? 5 : ratio >= 0.8 ? 4 : ratio >= 0.6 ? 3 : ratio >= 0.35 ? 2 : 1;
  return { score, words, ratio };
}

// The recogniser's guesses (up to 5) against every accepted answer: the best pairing wins.
export function bestSpeech(heardList, targets) {
  const hs = (heardList || []).filter((x) => normalize(x));
  const ts = (targets || []).filter(Boolean);
  let best = { heard: hs[0] || "", target: ts[0] || "", score: speechScore(hs[0] || "", ts[0] || "") };
  hs.forEach((h) => ts.forEach((t) => {
    const sc = speechScore(h, t);
    if (sc.score > best.score.score || (sc.score === best.score.score && (sc.ratio || 0) > (best.score.ratio || 0))) best = { heard: h, target: t, score: sc };
  }));
  return best;
}

export function speechMatches(heard, target) {
  return speechScore(heard, target).score >= SPEECH_PASS_SCORE;
}

// Flip-card drill. Stats are recorded against the word's "type the meaning" drill so flashcards feed the same progress.
function makeFlashcard(entry) {
  return {
    id: `flash-${entry.key}`,
    statsId: entry.statsId,
    sourceKey: entry.key,
    type: "flashcard",
    category: entry.category || "Flashcards",
    topicId: entry.topicId,
    scenario: "Flashcards",
    instruction: "Do you know this word?",
    prompt: entry.idn,
    answers: [entry.eng],
    explanation: withNote(`${entry.idn} = ${entry.eng}`, entry.note),
    note: entry.note,
    display: entry.display,
    signColor: entry.signColor,
    breakdown: [],
    level: 1
  };
}

// Status of one word, from its drill stats.
export function wordStatus(entry, stats = {}, memory = null) {
  const get = (id) => stats[id] || {};
  if (memory) {
    const ids = entry.custom ? [`pb-${entry.id}`, `pb-en-${entry.id}`] : [`word-en-id-${entry.key}`, `word-id-en-${entry.key}`, `word-choice-${entry.key}`];
    const prodId = entry.custom ? `pb-${entry.id}` : entry.recogniseOnly ? `word-id-en-${entry.key}` : `word-en-id-${entry.key}`;
    const mems = ids.map((id) => memory[id]).filter(Boolean);
    if (mems.length) {
      // Known = remembered for days, not just answered once. Recognition alone counts for "recognise only" words.
      const recallIds = entry.custom ? ids : entry.recogniseOnly ? ids : [`word-en-id-${entry.key}`, `word-id-en-${entry.key}`];
      // …and only once you've remembered it on a later day, not just answered it once.
      const stuck = (m) => m && (m.days ?? 2) >= 2;
      const best = Math.max(0, ...recallIds.map((id) => (stuck(memory[id]) ? memory[id].s : 0)));
      if (stuck(memory[prodId]) && (memory[prodId]?.days ?? 3) >= 3 && memory[prodId].s >= MEMORY_MASTERED_DAYS) return "mastered";
      if (best >= MEMORY_KNOWN_DAYS) return "known";
      return "learning";
    }
  }
  if (entry.custom) {
    const prod = get(`pb-${entry.id}`);
    const rec = get(`pb-en-${entry.id}`);
    if ((prod.streak || 0) >= 3 || (prod.correct || 0) >= 4) return "mastered";
    if ((prod.correct || 0) + (rec.correct || 0) >= 1) return "known";
    if ((prod.seen || 0) + (rec.seen || 0) > 0) return "learning";
    return "new";
  }
  const k = entry.key;
  const enId = get(`word-en-id-${k}`);
  const idEn = get(`word-id-en-${k}`);
  const choice = get(`word-choice-${k}`);
  const prod = entry.recogniseOnly ? idEn : enId;
  if ((prod.streak || 0) >= 3 || (prod.correct || 0) >= 4) return "mastered";
  if ((enId.correct || 0) >= 1 || (idEn.correct || 0) >= 1) return "known";
  if ((choice.seen || 0) + (enId.seen || 0) + (idEn.seen || 0) > 0) return "learning";
  return "new";
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function makeConversationDrills(chains) {
  const userTurns = chains.flatMap((c) => (c.turns || []).filter((t) => t.speaker === "user" && t.idn).map((t) => ({ idn: t.idn, topicId: c.topicId })));
  const out = [];
  chains.forEach((chain) => {
    (chain.turns || []).forEach((turn, idx) => {
      if (turn.speaker !== "user" || !turn.idn) return;
      const previous = chain.turns[idx - 1];
      const opener = !previous;
      if (!opener && (previous.speaker === "user" || !previous.idn)) return;
      out.push({
        id: `conversation-${chain.id}-${idx}`,
        sourceId: chain.id,
        type: "conversation",
        category: chain.category,
        topicId: chain.topicId,
        scenario: chain.title || chain.category,
        instruction: opener ? "Start the conversation" : "Choose the best reply",
        speaker: opener ? "" : previous.speaker,
        theySay: opener ? "" : previous.idn,
        theySayEng: opener ? "" : previous.eng,
        prompt: opener ? `You want to say: "${turn.eng}"` : previous.idn,
        answers: [turn.idn],
        alternatives: {
          same: userTurns.filter((t) => t.topicId === chain.topicId).map((t) => t.idn),
          other: userTurns.filter((t) => t.topicId !== chain.topicId).map((t) => t.idn)
        },
        optionSource: "conversation",
        explanation: `${turn.idn} = ${turn.eng}`,
        breakdown: [],
        level: chain.level || 1,
        ageGate: false
      });
    });
  });
  return out;
}

// Distractors are drawn fresh every time a drill is shown, de-duplicated,
// and never include another answer that would also be marked correct.
const meaningParts = (text) => new Set(String(text).replace(/\([^)]*\)/g, "").split("/").map(normalize).filter(Boolean));
// Replies that would be acceptable in almost any conversation — never offered as a "wrong" option.
const GENERIC_REPLIES = new Set(["terima kasih", "terima kasih banyak", "baik terima kasih", "oke", "ok", "ya", "ya tolong", "baik", "tidak apa apa", "baik saya tunggu", "saya minta maaf", "sama sama", "makasih ya"]);

function pickOptions(drill, same, other) {
  const answer = drill.answers[0];
  const answerParts = meaningParts(answer);
  const seen = new Set([normalize(answer)]);
  const picks = [];
  let fromSame = 0;
  for (const [candidate, isSame] of [...shuffle(same).map((c) => [c, true]), ...shuffle(other).map((c) => [c, false])]) {
    const key = normalize(candidate);
    if (!key || seen.has(key)) continue;
    if (isSame && fromSame >= 2) continue;
    seen.add(key);
    if (checkAnswer(candidate, drill.answers).ok) continue;
    if ([...meaningParts(candidate)].some((part) => answerParts.has(part))) continue;
    if (drill.type === "conversation" && GENERIC_REPLIES.has(key)) continue;
    picks.push(candidate);
    if (isSame) fromSame += 1;
    if (picks.length >= 3) break;
  }
  return shuffle([answer, ...picks]);
}

export function buildOptions(drill) {
  if (!drill) return [];
  const src = drill.optionSource;
  if (src === "conversation") return pickOptions(drill, drill.alternatives.same, drill.alternatives.other);
  if (src === "word-eng" || src === "word-idn") {
    const field = src === "word-eng" ? "eng" : "idn";
    const source = allWords.find((w) => w.id === drill.sourceId);
    const pool = allWords.filter((w) => w.id !== drill.sourceId && !w.ageGate && !(source && normalize(w.idn) === normalize(source.idn)) && !(source && normalize(w.eng) === normalize(source.eng)));
    return pickOptions(drill, pool.filter((w) => w.topicId === drill.topicId).map((w) => w[field]), pool.filter((w) => w.topicId !== drill.topicId).map((w) => w[field]));
  }
  if (src === "fixed") return shuffle([drill.answers[0], ...(drill.distractors || []).slice(0, 3)]);
  if (src === "sentence-eng") {
    // Other sentences of a similar length, so the right one doesn't stand out.
    const n = (drill.sentenceToks || []).length;
    const pool = shuffle(SENTENCE_BANK.filter((sn) => sn.eng !== drill.answers[0] && Math.abs(sn.toks.length - n) <= 2)).slice(0, 40);
    const near = pool.filter((sn) => sn.toks.some((t) => (drill.sentenceToks || []).includes(t))).map((sn) => sn.eng);
    return pickOptions(drill, near, pool.map((sn) => sn.eng));
  }
  if (src === "affix-eng") {
    const others = WORD_BUILDING.flatMap((p) => p.examples.map((e) => ({ affixId: p.id, eng: e[3] }))).filter((e) => e.eng !== drill.answers[0]);
    return pickOptions(drill, others.filter((e) => e.affixId === drill.affixId).map((e) => e.eng), others.filter((e) => e.affixId !== drill.affixId).map((e) => e.eng));
  }
  if (src === "phrase-eng" || src === "phrase-idn") {
    const field = src === "phrase-eng" ? "eng" : drill.styleField || "idn";
    const pool = allPhrases.filter((p) => p.id !== drill.sourceId && !p.ageGate && p[field]);
    return pickOptions(drill, pool.filter((p) => p.topicId === drill.topicId).map((p) => p[field]), pool.filter((p) => p.topicId !== drill.topicId).map((p) => p[field]));
  }
  return [drill.answers[0]];
}

const phraseDrills = makePhraseDrills(allPhrases);
export const baseContent = {
  words: makeWordDrills(allWords),
  typing: phraseDrills.typing,
  builder: phraseDrills.builder,
  listening: phraseDrills.listening,
  choice: phraseDrills.choice,
  speak: phraseDrills.speak,
  conversation: makeConversationDrills(allChains),
  wordStyle: makeWordStyleDrills(allWords),
  affix: makeAffixDrills(WORD_BUILDING),
  frames: makeFrameDrills(baliBahasaDataset?.sentenceFrames || []),
  particles: makeParticleDrills(PARTICLES),
  sentence: makeSentenceDrills(allWords),
  dialogue: makeDialogueDrills(DIALOGUES)
};

// One entry per unique Indonesian word, for the word bank.
const wordBankEntries = uniqueBy(allWords.filter((w) => !sameInBothLanguages(w)), wordIdentity).map((w) => ({
  key: itemKey(w),
  statsId: `word-id-en-${itemKey(w)}`,
  idn: w.idn,
  eng: w.eng,
  note: w.note,
  topicId: w.topicId,
  category: w.category,
  recogniseOnly: w.recogniseOnly,
  ageGate: w.ageGate,
  display: w.display,
  signColor: w.signColor,
  register: w.register,
  casual: Boolean(w.casual),
  standard: w.standard || "",
  sentences: w.sentences || [],
  level: w.level || 1
}));

export const MISSIONS = baliBahasaDataset?.missions || [];

/* ------------------------------------------------------------------ */
/* Level roadmap — each level gets NEW words/phrases, easiest first    */
/* ------------------------------------------------------------------ */

// commonWords: how many of the most frequent everyday words (any topic) each level teaches first.
// Levels 1–6 build to survival (~500 words, ~300 phrases); Levels 7–10 to basic conversation (~1,000 words).
// Each level is split into parts of about PART_WORDS words so no single step gets long.
export const levelRoadmap = [
  { level: 1, title: "First Steps", capability: "Greet people politely, introduce yourself, recognise core words, and ask simple questions.", topics: ["core_basics", "address_politeness", "warung_food"], commonWords: 20, wordLimit: 26, phraseLimit: 28 },
  { level: 2, title: "Daily Bali Basics", capability: "Order food, pay, ask where things are, and handle a health problem.", topics: ["warung_food", "directions_locations", "time_numbers", "money_payments", "emergency_health"], commonWords: 20, wordLimit: 50, phraseLimit: 45 },
  { level: 3, title: "Real Conversations", capability: "Handle short daily exchanges, casual speech and WhatsApp messages, and Gojek/Grab rides.", topics: ["social_smalltalk", "whatsapp_messages", "slang_texting", "transport_driver", "ride_apps"], commonWords: 20, wordLimit: 62, phraseLimit: 50 },
  { level: 4, title: "Villa & Driver Confidence", capability: "Talk to staff, arrange pickups, read road and public signs, and explain villa issues.", topics: ["villa_staff", "transport_driver", "problems_help", "road_signs", "public_signs"], commonWords: 18, wordLimit: 72, phraseLimit: 55 },
  { level: 5, title: "Local Flow", capability: "Shop, bargain, book services, and understand natural replies.", topics: ["shopping_bargaining", "appointments_services", "social_smalltalk", "emergency_health", "money_payments", "slang_texting"], commonWords: 16, wordLimit: 76, phraseLimit: 58 },
  { level: 6, title: "Survival Ready", capability: "Handle every everyday Bali situation — food, transport, the villa, shopping, health and small talk.", topics: allTopics.filter((t) => !t.optional && !(t.levelPath && t.levelPath > 6)).map((t) => t.id), commonWords: 40, wordLimit: 160, phraseLimit: 70 },
  { level: 7, title: "Family & Home Life", capability: "Talk about your family, your home and your daily routine with neighbours and staff.", topics: ["family_people", "home_house", "daily_routine"], commonWords: 0, wordLimit: 140, phraseLimit: 40 },
  { level: 8, title: "Work, Plans & Weather", capability: "Talk about work, make and change plans, and chat about the weather and nature.", topics: ["work_jobs", "plans_time", "weather_nature"], commonWords: 0, wordLimit: 140, phraseLimit: 40 },
  { level: 9, title: "Feelings & Opinions", capability: "Say how you feel, give your opinion, describe people and things, and talk about health.", topics: ["feelings_opinions", "describing", "body_health"], commonWords: 0, wordLimit: 140, phraseLimit: 40 },
  { level: 10, title: "Real Talk with Locals", capability: "Follow and join everyday conversations — linking ideas, telling stories, and Bali life.", topics: ["conversation_glue", "culture_life", "slang_texting"], commonWords: 0, wordLimit: 140, phraseLimit: 40 }
];
export const SURVIVAL_LEVELS = 6; // Levels 1–6 = survival
const PART_WORDS = 30; // about this many new words per part

// How common each word is in everyday speech (0 = most common). Unlisted words rank last.
const COMMON_RANK_BY_ID = new Map((baliBahasaDataset?.commonWordOrder || []).map((w, i) => [w.includes("#") ? `${normalize(w.split("#")[0])}#${w.split("#")[1]}` : normalize(w), i]));
const commonRank = (w) => (COMMON_RANK_BY_ID.has(wordIdentity(w)) ? COMMON_RANK_BY_ID.get(wordIdentity(w)) : 9999);

// Fill a level by difficulty band (level 1 items first), rotating across topics so no single topic dominates.
// Within each topic, more common words come first.
function pickBalanced(items, topicOrder, limit) {
  const bands = Array.from(new Set(items.map((i) => i.level || 1))).sort((a, b) => a - b);
  const out = [];
  for (const band of bands) {
    const groups = topicOrder.map((id) => items.filter((i) => i.topicId === id && (i.level || 1) === band).map((item, idx) => ({ item, idx })).sort((a, b) => commonRank(a.item) - commonRank(b.item) || a.idx - b.idx).map((x) => x.item));
    for (let i = 0; out.length < limit && groups.some((g) => i < g.length); i += 1) {
      groups.forEach((g) => {
        if (i < g.length && out.length < limit) out.push(g[i]);
      });
    }
    if (out.length >= limit) break;
  }
  return out;
}

export const levelContent = (() => {
  const usedWords = new Set();
  const usedPhrases = new Set();
  const usedConversations = new Set();
  return levelRoadmap.map((l) => {
    const wordCandidates = uniqueBy(
      allWords.filter((w) => l.topics.includes(w.topicId) && !w.ageGate && !sameInBothLanguages(w) && !usedWords.has(wordIdentity(w))),
      wordIdentity
    );
    // 1. The most common everyday words not taught yet, whatever their topic.
    const common = uniqueBy(
      allWords.filter((w) => commonRank(w) < 9999 && !OPTIONAL_TOPIC_IDS.has(w.topicId) && !w.ageGate && !sameInBothLanguages(w) && !usedWords.has(wordIdentity(w))),
      wordIdentity
    ).sort((a, b) => commonRank(a) - commonRank(b)).slice(0, l.commonWords || 0);
    common.forEach((w) => usedWords.add(wordIdentity(w)));
    // 2. Then this level's topic words (common ones first within each topic).
    const topicWords = pickBalanced(wordCandidates.filter((w) => !usedWords.has(wordIdentity(w))), l.topics, l.wordLimit);
    const words = [...common, ...topicWords];
    words.forEach((w) => usedWords.add(wordIdentity(w)));

    const phraseCandidates = uniqueBy(
      allPhrases.filter((p) => l.topics.includes(p.topicId) && !p.ageGate && !usedPhrases.has(normalize(p.idn))),
      (p) => normalize(p.idn)
    );
    const phrases = pickBalanced(phraseCandidates, l.topics, l.phraseLimit);
    phrases.forEach((p) => usedPhrases.add(normalize(p.idn)));

    // Each conversation belongs to the first level that covers its topic (reviews bring it back later).
    const isLast = l.level === levelRoadmap.length;
    // The final level reviews every conversation; earlier levels each get their own.
    const conversation = baseContent.conversation.filter((d) => l.topics.includes(d.topicId) && !OPTIONAL_TOPIC_IDS.has(d.topicId) && (isLast || !usedConversations.has(d.id)));
    conversation.forEach((d) => usedConversations.add(d.id));

    // Split the level into parts of ~PART_WORDS words. Each phrase goes in the part where its last new word is taught.
    const nParts = Math.max(1, Math.round(words.length / PART_WORDS));
    const size = Math.ceil(words.length / nParts) || 1;
    const partWords = Array.from({ length: nParts }, (_, i) => words.slice(i * size, (i + 1) * size));
    const tokenPart = new Map();
    partWords.forEach((ws, i) => ws.forEach((w) => normalize(w.idn).split(" ").forEach((t) => { if (!tokenPart.has(t)) tokenPart.set(t, i); })));
    const partPhrases = partWords.map(() => []);
    // A phrase can come once at most one of its words is still new (practising it teaches that word).
    phrases.forEach((ph) => {
      const at = normalize(ph.idn).split(" ").map((t) => tokenPart.get(t) ?? 0).sort((x, y) => y - x);
      partPhrases[at.length > 1 ? at[1] : at[0] || 0].push(ph);
    });
    // Even them out: a part short of phrases takes some from the busiest earlier part
    // (moving a phrase later is always safe — its words are already taught by then).
    const minPer = Math.max(3, Math.floor((phrases.length / nParts) * 0.7));
    partPhrases.forEach((list, i) => {
      while (list.length < minPer) {
        let donor = -1;
        for (let j = 0; j < i; j += 1) if (partPhrases[j].length > minPer && (donor < 0 || partPhrases[j].length > partPhrases[donor].length)) donor = j;
        if (donor < 0) break;
        list.unshift(partPhrases[donor].pop());
      }
    });
    const parts = partWords.map((ws, i) => ({ words: ws, phrases: partPhrases[i], wordDrills: makeWordDrills(ws), phraseDrills: makePhraseDrills(partPhrases[i]) }));

    return {
      words,
      phrases,
      wordDrills: makeWordDrills(words),
      phraseDrills: makePhraseDrills(phrases),
      parts,
      conversation,
      // Word-building patterns introduced at this level (the last level revisits them all).
      affixes: WORD_BUILDING.filter((p) => (isLast ? true : p.level === l.level)),
      affixDrills: baseContent.affix.filter((d) => (isLast ? true : AFFIX_BY_ID.get(d.affixId)?.level === l.level)),
      // Dialogues for this level, plus the previous level's as a recap.
      dialogueDrills: baseContent.dialogue.filter((d) => (isLast ? true : d.level === l.level || d.level === l.level - 1))
    };
  });
})();

const survivalPacks = [
  { id: "pack-first-day", label: "First Day in Bali", topics: ["core_basics", "address_politeness", "transport_driver", "directions_locations"], description: "Arrive, greet people, move around, and ask simple questions." },
  { id: "pack-food", label: "Order Food", topics: ["warung_food", "money_payments"], description: "Warung, drinks, spice level, and paying." },
  { id: "pack-driver", label: "Driver Conversations", topics: ["transport_driver", "ride_apps", "directions_locations", "whatsapp_messages"], description: "Pickup, Gojek/Grab, location, traffic, and timing." },
  { id: "pack-scooter", label: "Scooter & Roads", topics: ["road_signs", "directions_locations", "ride_apps"], description: "Road signs, petrol, parking, and getting around." },
  { id: "pack-villa", label: "Villa Management", topics: ["villa_staff", "problems_help", "whatsapp_messages"], description: "Housekeeping, maintenance, and staff messages." },
  { id: "pack-emergency", label: "Problems & Help", topics: ["emergency_health", "problems_help", "villa_staff"], description: "Health, accidents, broken things, and urgent help." },
  { id: "pack-street", label: "Street Smarts", topics: ["slang_texting", "public_signs", "money_payments"], description: "Slang, texting shorthand, signs, and cash." }
];

/* ------------------------------------------------------------------ */
/* User state                                                          */
/* ------------------------------------------------------------------ */

function blankSession(plan = {}) {
  return { answered: 0, correct: 0, xp: 0, bestCombo: 0, length: SESSION_LENGTH, reviewTarget: 0, reviews: 0, styled: 0, types: [], ...plan };
}

function blankUser() {
  return {
    started: false,
    activeTab: "learn",
    learningStage: "intro",
    currentLevel: 1,
    completedLevels: [],
    levelProgress: {},
    lastUnlocked: null,
    currentFlow: "level",
    currentDrillId: "",
    selectedTopicId: "core_basics",
    selectedPackId: "pack-first-day",
    score: 0,
    coins: 0,
    combo: 0,
    bestCombo: 0,
    // Daily streak + goal
    dayStreak: 0,
    bestDayStreak: 0,
    lastGoalDate: null,
    streakFreezes: 0,
    dailyGoal: DEFAULT_DAILY_GOAL,
    lessonLength: null, // 12 / 20 / 40 questions; null = follow the daily goal
    answerStyle: "auto", // auto | tap | type
    speakingStyle: "mix", // polite | mix | casual — which form you're asked to say; every form counts
    voiceGender: "female", // recorded voice: female | male
    phoneVoice: false, // true = always use the phone's own voice
    currentPart: 1, // which part of the current level (levels are split into parts of ~30 words)
    micVisual: "on", // live waveform while speaking: on | off
    placedAt: "", // date of the last level assessment
    placedLevel: 0,
    placementSeed: {}, // { [level]: [drill ids] } reviews seeded from the assessment
    placementTrack: { n: 0, ok: 0 }, // answers in the week after the assessment
    weekCheckDone: false,
    daily: { date: "", xp: 0, answered: 0, correct: 0 },
    history: {},
    streakNotice: null,
    session: blankSession(),
    lastSession: null,
    // Practice data
    feedback: null,
    wrongIds: [],
    recentIds: [],
    drillStats: {},
    reviewSchedule: {},
    builderAnswer: [],
    phrasebook: [],
    // Settings
    muted: false,
    autoPlayAnswer: false,
    showMature: false,
    lastCorrectAnswer: "",
    // Words tab, missions, shop, celebrations
    starredWords: [],
    focusKeys: [],
    flashDeck: [],
    milestonesShown: [],
    celebrations: [],
    celebrateReturn: "train",
    injected: null,
    lastInjectAt: -1,
    wotdDoneDate: "",
    missionDoneDate: "",
    doubleXpUntil: 0,
    comboShields: 0,
    lastTestFailed: false,
    // v2.9
    recentResults: [],
    hintTokens: 0,
    theme: "night",
    ownedThemes: ["night"],
    knownHistory: {},
    answeredHistory: {},
    reminderTime: "19:00",
    notifyInApp: false,
    notifiedDate: "",
    placement: null,
    hintUsedId: "",
    firstMiss: null, // { id, chosen: [] } — a wrong first tap on a multiple-choice question
    speakTry: null, // { id, score, words, heard, attempts } — a speaking attempt that scored 3 or less
    passDone: [], // items already done in a one-pass round
    wotdSkip: { date: "", keys: [] },
    knownKeys: [], // words/phrases marked "I know it" — never shown as learning items again
    memory: {}, // per-item memory model: { [drillId]: { s, d, last, reps, lapses } }
    priorities: [], // ids from PRIORITY_OPTIONS
    spotChecks: {} // { [key]: date last checked }
  };
}

const TRANSIENT_TABS = new Set(["train", "level-complete", "session-summary", "celebrate", "roleplay", "scene", "shadow", "placement-result"]);

const LEGACY_GOALS = { 30: 100, 50: 100, 100: 200, 150: 300 };

export function migrateUser(saved, { legacy = false } = {}) {
  const u = { ...blankUser(), ...(saved || {}) };
  // Level content changed in v2.6, so legacy users restart their current level's stages (XP, coins, history are kept).
  if (legacy && u.learningStage !== "mastered") {
    u.learningStage = "intro";
    u.levelProgress = {};
  }
  if (!DAILY_GOAL_OPTIONS.includes(u.dailyGoal)) u.dailyGoal = LEGACY_GOALS[u.dailyGoal] || DEFAULT_DAILY_GOAL;
  // v4.0 grew from 6 to 10 levels: anyone who had finished all 6 carries on to Level 7.
  if (u.learningStage === "mastered" && (u.currentLevel || 1) < levelRoadmap.length && (u.completedLevels || []).includes(u.currentLevel || 1)) {
    u.currentLevel = (u.currentLevel || 1) + 1;
    u.learningStage = "intro";
    u.currentPart = 1;
  }
  if (!u.currentPart || u.currentPart < 1) u.currentPart = 1;
  // v2.5 used "streak" for the in-a-row answer combo and had an unused hearts system.
  delete u.streak;
  delete u.hearts;
  delete u.shuffledOptions;
  delete u.completedToday;
  return {
    ...u,
    activeTab: TRANSIENT_TABS.has(u.activeTab) ? "learn" : u.activeTab === "phrasebook" ? "words" : u.activeTab,
    celebrations: [],
    injected: null,
    firstMiss: null,
    speakTry: null,
    feedback: null,
    builderAnswer: [],
    lastCorrectAnswer: "",
    session: blankSession(),
    combo: 0,
    daily: { ...blankUser().daily, ...(u.daily || {}) },
    history: u.history || {},
    wrongIds: Array.isArray(u.wrongIds) ? u.wrongIds : [],
    phrasebook: Array.isArray(u.phrasebook) ? u.phrasebook : []
  };
}

function loadSaved() {
  try {
    for (const key of [STORAGE_KEY, ...LEGACY_STORAGE_KEYS]) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const data = JSON.parse(raw);
      if (data?.profiles && Object.keys(data.profiles).length) {
        const legacy = key !== STORAGE_KEY;
        const profiles = Object.fromEntries(Object.entries(data.profiles).map(([name, u]) => [name, migrateUser(u, { legacy })]));
        const activeProfile = profiles[data.activeProfile] ? data.activeProfile : Object.keys(profiles)[0];
        return { profiles, activeProfile, showProfileManager: typeof data.showProfileManager === "boolean" ? data.showProfileManager : true };
      }
    }
  } catch (e) {
    console.error(e);
  }
  return null;
}

// Runs when a new local day starts: closes yesterday, applies streak freezes or resets the streak.
export function rolloverPatch(u, today) {
  if (u.daily?.date === today) return null;
  let dayStreak = u.dayStreak || 0;
  let streakFreezes = u.streakFreezes || 0;
  let lastGoalDate = u.lastGoalDate;
  let streakNotice = null;
  if (lastGoalDate && dayStreak > 0) {
    const missed = daysBetween(lastGoalDate, today) - 1;
    if (missed > 0) {
      if (streakFreezes >= missed) {
        streakFreezes -= missed;
        lastGoalDate = addDays(-1, today);
        streakNotice = { ok: true, text: `Streak freeze used`, explanation: `You missed ${missed === 1 ? "a day" : `${missed} days`}, but your ${dayStreak}-day streak is safe.` };
      } else {
        streakNotice = { ok: false, text: `Your ${dayStreak}-day streak ended`, explanation: "Start a new one today — hit your daily goal to get it going." };
        dayStreak = 0;
      }
    }
  }
  return { daily: { date: today, xp: 0, answered: 0, correct: 0 }, dayStreak, streakFreezes, lastGoalDate, streakNotice: streakNotice || u.streakNotice };
}

// Adds XP/answers to today's totals and checks the daily goal.
export function dailyPatch(u, today, { xp = 0, answered = 0, correct = 0 }) {
  const current = u.daily?.date === today ? u.daily : { date: today, xp: 0, answered: 0, correct: 0 };
  const daily = { date: today, xp: current.xp + xp, answered: current.answered + answered, correct: current.correct + correct };
  const history = Object.fromEntries(
    Object.entries({ ...(u.history || {}), [today]: daily.xp })
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .slice(-30)
  );
  const answeredHistory = Object.fromEntries(
    Object.entries({ ...(u.answeredHistory || {}), [today]: daily.answered })
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .slice(-30)
  );
  const patch = { daily, history, answeredHistory };
  let goalHit = false;
  if (u.lastGoalDate !== today && daily.xp >= (u.dailyGoal || DEFAULT_DAILY_GOAL)) {
    const continuing = u.lastGoalDate && daysBetween(u.lastGoalDate, today) === 1;
    const dayStreak = (continuing ? u.dayStreak || 0 : 0) + 1;
    patch.dayStreak = dayStreak;
    patch.bestDayStreak = Math.max(u.bestDayStreak || 0, dayStreak);
    patch.lastGoalDate = today;
    patch.streakNotice = null;
    goalHit = true;
  }
  return { patch, goalHit, bonusCoins: goalHit ? DAILY_GOAL_BONUS_COINS : 0 };
}

/* ---------- Answer style: tap instead of typing for beginners ---------- */
const TAP_MAX_LEVEL = 2; // Auto: Levels 1–2 answer by tapping…
// …until the memory model says a word has stuck (then it's typed), or straight away in Stretch mode.
const ANSWER_STYLES = [
  { id: "auto", label: "Auto", about: "Tap at Levels 1–2 (each word switches to typing once it has stuck), then type from Level 3. Recommended." },
  { id: "tap", label: "Tap", about: "Always choose words or build answers from tiles — no keyboard." },
  { id: "type", label: "Type", about: "Always type answers — the strongest practice." }
];
const TAP_INSTRUCTIONS = {
  "pick-id": "Choose the Bahasa Indonesia",
  "pick-en": "Choose the English meaning",
  tiles: "Build it from the words",
  spell: "Spell it with the letters"
};
const SPARE_LETTERS = "aiuekmnrstgl";
const stripPunct = (w) => w.replace(/[.,!?;:"'()]/g, "");

// Three wrong answers that look like the right one (same first letter, similar length) so tapping isn't guessing.
export function similarChoices(answer, pool, n = 3, rnd = Math.random) {
  const a = normalize(answer);
  const seen = new Set([a]);
  return pool
    .filter((w) => w && !seen.has(normalize(w)) && seen.add(normalize(w)))
    .map((w) => {
      const x = normalize(w);
      let score = rnd();
      if (x[0] === a[0]) score += 2;
      if (Math.abs(x.length - a.length) <= 2) score += 1;
      if (x.split(" ").length === a.split(" ").length) score += 1;
      return [w, score];
    })
    .sort((p, q) => q[1] - p[1])
    .slice(0, n)
    .map((x) => x[0]);
}

// Sentence → word tiles (plus a couple of spare words). Word → letter tiles (plus spare letters).
export function wordTiles(answer, spareWords = []) {
  const words = String(answer).split(/\s+/).map(stripPunct).filter(Boolean);
  const lower = new Set(words.map((w) => w.toLowerCase()));
  const spares = spareWords.map(stripPunct).filter((w) => w && !lower.has(w.toLowerCase())).slice(0, 2);
  return shuffle([...words, ...spares]);
}
export function letterTiles(answer, rnd = Math.random) {
  const letters = stripPunct(String(answer).toLowerCase()).replace(/\s+/g, "").split("");
  const spares = [0, 1].map(() => SPARE_LETTERS[Math.floor(rnd() * SPARE_LETTERS.length)]);
  return shuffle([...letters, ...spares]);
}

/* ---------- First-lesson assessment: adaptive, tap only ---------- */
const ASSESS_MAX = 15; // questions at most (~3 minutes)
const ASSESS_MAX_HIGH = 21; // once Level 6 is passed, a few more to place accurately up to Level 10
const ASSESS_BLOCK = 3; // questions per level before moving up or down
const ASSESS_PASS = 2; // 2 of 3 right = that level is passed
const ASSESS_TYPES = ["word-choice", "word-en-id", "listening", "builder"];

// One answer in: record it, and after each block of 3 decide that level (on all its answers so far).
// Passed → move up; failed → move down. Before stopping, the two levels either side of the line
// get at least 6 questions each, so one unlucky guess doesn't decide your level. 15 questions at most.
const ASSESS_CONFIRM = 6;
export function assessStep(pl, id, ok) {
  const asked = [...(pl.asked || []), { id, level: pl.cur, ok }];
  let { cur, block = 0 } = pl;
  const passed = { ...(pl.passed || {}) };
  const failed = { ...(pl.failed || {}) };
  let done = false;
  block += 1;
  if (block >= ASSESS_BLOCK) {
    const at = (l) => asked.filter((x) => x.level === l);
    const mine = at(cur);
    const right = mine.filter((x) => x.ok).length;
    const pass = right / mine.length >= ASSESS_PASS / ASSESS_BLOCK - 0.01;
    passed[cur] = pass;
    failed[cur] = !pass;
    const n = (l) => at(l).length;
    if (pass) {
      if (cur >= levelRoadmap.length) done = true;
      else if (failed[cur + 1]) {
        if (n(cur) < ASSESS_CONFIRM) { /* ask this level again */ } else if (n(cur + 1) < ASSESS_CONFIRM) cur += 1;
        else done = true;
      } else if (right === mine.length && mine.length === ASSESS_BLOCK && cur + 2 <= levelRoadmap.length && !failed[cur + 2] && !passed[cur + 1]) {
        cur += 2; // a perfect first block: skip ahead two levels (a miss there brings it back to check the one skipped)
      } else cur += 1;
    } else if (cur <= 1) {
      if (n(1) >= ASSESS_CONFIRM || right === 0) done = true;
    } else if (passed[cur - 1]) {
      if (n(cur) < ASSESS_CONFIRM) { /* ask this level again */ } else if (n(cur - 1) < ASSESS_CONFIRM) cur -= 1;
      else done = true;
    } else cur -= 1;
    block = 0;
  }
  // Advanced learners get a few extra questions to confirm a high level (they answer quickly).
  if (asked.length >= (Object.keys(passed).some((l) => passed[l] && Number(l) >= SURVIVAL_LEVELS) ? ASSESS_MAX_HIGH : ASSESS_MAX)) done = true;
  return { ...pl, asked, cur, block, passed, failed, done };
}

// Highest level passed → start at the next one.
export function assessResult(pl) {
  const passedLevels = Object.keys(pl.passed || {}).filter((k) => pl.passed[k]).map(Number);
  const passedMax = passedLevels.length ? Math.max(...passedLevels) : 0;
  return { passedMax, startLevel: passedMax ? Math.min(levelRoadmap.length, passedMax + 1) : 1 };
}

// Next question at a level: rotate the kinds (word meaning, choose the Bahasa word, listening, sentence building).
export function pickAssessItem(pl, level, rnd = Math.random) {
  const lc = levelContent[level - 1];
  if (!lc) return null;
  const asked = new Set((pl.asked || []).map((x) => x.id));
  const fresh = (list) => list.filter((d) => !asked.has(d.id) && !OPTIONAL_TOPIC_IDS.has(d.topicId) && !d.lines);
  const byType = {
    "word-choice": fresh(lc.wordDrills.filter((d) => d.type === "word-choice")),
    "word-en-id": fresh(lc.wordDrills.filter((d) => d.type === "word-en-id")),
    listening: fresh(lc.phraseDrills.listening || []),
    builder: fresh(lc.phraseDrills.builder || [])
  };
  const start = (pl.asked || []).length % ASSESS_TYPES.length;
  for (let i = 0; i < ASSESS_TYPES.length; i += 1) {
    const list = byType[ASSESS_TYPES[(start + i) % ASSESS_TYPES.length]];
    if (list.length) return list[Math.floor(rnd() * list.length)];
  }
  return null;
}

// Placement test: a few recall questions from each of the first levels.
export function buildPlacement() {
  return levelContent.slice(0, PLACEMENT_LEVELS).flatMap((l, i) => {
    const words = shuffle(l.wordDrills.filter((d) => d.type === "word-en-id")).slice(0, 3);
    const phrases = shuffle(l.phraseDrills.typing).slice(0, PLACEMENT_PER_LEVEL - words.length);
    return [...words, ...phrases].map((d) => ({ id: d.id, level: i + 1 }));
  });
}

// Levels skipped = consecutive levels passed from Level 1.
export function placementLevelsPassed(items, results) {
  let passed = 0;
  for (let lvl = 1; lvl <= PLACEMENT_LEVELS; lvl += 1) {
    const mine = items.filter((x) => x.level === lvl);
    const correct = mine.filter((x) => results[x.id]).length;
    if (mine.length && correct >= Math.min(PLACEMENT_PASS, mine.length)) passed = lvl;
    else break;
  }
  return passed;
}

// A repeating daily calendar event with an alert — works on every phone without a push server.
export function reminderIcs(time, startKey) {
  const [hh, mm] = String(time || "19:00").split(":");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kawani//Reminder//EN",
    "BEGIN:VEVENT",
    `UID:bali-bahasa-reminder-${startKey}-${hh}${mm}@bali-bahasa`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${startKey.replace(/-/g, "")}T${hh}${mm}00`,
    "DURATION:PT10M",
    "RRULE:FREQ=DAILY",
    "SUMMARY:Bahasa practice — keep your streak",
    "DESCRIPTION:10 minutes of Kawani. Hit your daily goal to keep your streak alive.",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Time for Bahasa practice",
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
}

// Hint: first letter of each word, rest hidden (e.g. "S___ t______ d_ S____").
export function hintFor(answer) {
  return String(answer).split(" ").map((w) => w.replace(/^([^A-Za-z]*[A-Za-z])([A-Za-z-]*)/, (m, a, b) => a + b.replace(/[A-Za-z]/g, "_"))).join(" ");
}

function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// Where speech recognition can work. iPhone: only Safari itself, and (on older iOS) not the Home Screen app.
export function voiceEnvironment() {
  if (typeof window === "undefined") return { supported: false, ios: false, standalone: false, reason: "none" };
  const ua = navigator.userAgent || "";
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.navigator.standalone === true || Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  // Chrome/Firefox/Edge on iPhone expose the API but it never starts (WebKit bug 239816).
  if (ios && /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua)) return { supported: false, ios, standalone, reason: "ios-other-browser" };
  if (!SR) return { supported: false, ios, standalone, reason: ios ? "ios-no-api" : "none" };
  return { supported: true, ios, standalone, reason: "" };
}

const VOICE_HELP = {
  "ios-other-browser": "On iPhone the mic only works in Safari. Open the app's link in Safari to use — or tap \"I said it out loud\".",
  "ios-no-api": "This iPhone's Safari can't do speech recognition (it needs iOS 14.5 or later). Tap \"I said it out loud\" instead.",
  "ios-standalone": "The mic didn't start. On iPhone, speech recognition often doesn't work in the Home Screen app — open the app's link in Safari instead (bring your progress across with Profile › Backup & restore).",
  "not-allowed": "Microphone access is blocked. iPhone: Settings › Safari › Microphone › Allow. Android: tap the lock icon by the address › Permissions › Microphone.",
  "service-not-allowed-ios": "Turn on Siri or Dictation — Safari needs it for speech: Settings › General › Keyboard › Enable Dictation (or Settings › Siri).",
  "service-not-allowed": "Speech recognition isn't available in this browser. Try Chrome or Safari.",
  "no-speech": "Didn't hear anything — tap the mic and start speaking straight away.",
  "audio-capture": "No microphone found. Check nothing else is using the mic.",
  network: "Speech recognition needs an internet connection.",
  "no-start": "The mic didn't start. Close other apps using the mic and try again."
};

// The Bahasa and English for any drill, from its "idn = eng" explanation line.
export function answerPair(drill) {
  const first = String(drill?.explanation || "").split("\n")[0];
  const i = first.indexOf(" = ");
  if (i < 0) return { idn: drill?.answers?.[0] || "", eng: "", line: "" };
  return { idn: first.slice(0, i), eng: first.slice(i + 3), line: first };
}

export function testNeeded(fails = 0) {
  return Math.max(TEST_MIN_PASS, Math.ceil(TEST_LENGTH * TEST_PASS_RATE) - fails);
}

/* ------------------------------------------------------------------ */
/* Memory model — a simplified FSRS (Free Spaced Repetition Scheduler) */
/* Each item has a stability (days until recall drops to 90%) and a    */
/* difficulty (1 easy – 10 hard). Reviews land just before you'd forget. */
/* ------------------------------------------------------------------ */

const DESIRED_RETENTION = 0.9;
const MEMORY_KNOWN_DAYS = 4; // stable for 4+ days = "known"
const MEMORY_MASTERED_DAYS = 21; // stable for 3+ weeks = "mastered"
const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round2 = (v) => Math.round(v * 100) / 100;

// Probability you can still recall it today (FSRS power forgetting curve).
export function retrievability(mem, today) {
  if (!mem) return 0;
  const t = Math.max(0, daysBetween(mem.last, today));
  return Math.pow(1 + t / (9 * mem.s), -1);
}

// 1 = forgot, 2 = hard (second try, typo, hint, slow), 3 = good, 4 = easy (fast and clean).
export function gradeAnswer({ ok, shown, retry, typo, hint, slow, fast }) {
  if (!ok || shown) return 1;
  if (retry || typo || hint || slow) return 2;
  return fast ? 4 : 3;
}

export function updateMemory(mem, grade, today) {
  if (!mem) {
    return { s: [0.4, 1.2, 3, 7][grade - 1], d: clampNum(5 - (grade - 3) * 1.5, 1, 10), first: today, last: today, reps: 1, lapses: grade === 1 ? 1 : 0, days: grade > 1 ? 1 : 0 };
  }
  const elapsed = Math.max(0, daysBetween(mem.last, today));
  const R = Math.pow(1 + elapsed / (9 * mem.s), -1);
  let d = clampNum(mem.d - 0.7 * (grade - 3), 1, 10);
  d += 0.1 * (5 - d); // drift gently back towards average
  let s;
  if (elapsed < 1) {
    // Same-day repeats barely change long-term memory.
    s = grade === 1 ? Math.max(0.25, mem.s * 0.5) : mem.s * (grade === 4 ? 1.3 : grade === 3 ? 1.1 : 1);
  } else if (grade === 1) {
    s = Math.min(mem.s, Math.max(0.25, 1.9 * Math.pow(d, -0.1) * (Math.pow(mem.s + 1, 0.3) - 1) * Math.exp(2 * (1 - R))));
  } else {
    const bonus = grade === 2 ? 0.5 : grade === 4 ? 1.3 : 1;
    s = mem.s * (1 + Math.exp(1.4) * (11 - d) * Math.pow(mem.s, -0.12) * (Math.exp(1.1 * (1 - R)) - 1) * bonus);
  }
  // days: how many separate days you've recalled it correctly (proof it has really stuck).
  const days = (mem.days ?? (mem.reps >= 2 ? 2 : 1)) + (grade > 1 && elapsed >= 1 ? 1 : 0);
  return { s: round2(clampNum(s, 0.25, 365)), d: round2(d), first: mem.first || mem.last, last: today, reps: (mem.reps || 0) + 1, lapses: (mem.lapses || 0) + (grade === 1 ? 1 : 0), days: grade === 1 ? Math.max(0, days - 1) : days };
}

// Days until recall is expected to fall to the desired retention.
export function intervalDays(mem) {
  return Math.max(1, Math.round(9 * mem.s * (1 / DESIRED_RETENTION - 1)));
}

// Was this answer fast or slow for its kind of question?
export function answerSpeed(drill, ms) {
  if (!ms || ms <= 0) return { fast: false, slow: false };
  const len = String(drill.answers?.[0] || "").length;
  let fastMs;
  if (drill.type === "builder") fastMs = 2000 * (drill.tiles?.length || 3);
  else if (["word-en-id", "word-id-en", "typing"].includes(drill.type)) fastMs = 4000 + 250 * len;
  else fastMs = 4000;
  return { fast: ms < fastMs, slow: ms > fastMs * 3 + 5000 };
}

function chooseNext(items, stats, currentId, schedule = {}, onlyDue = false, recentIds = [], opts = {}) {
  const today = todayKey();
  const recentSet = new Set([currentId, ...(recentIds || [])].filter(Boolean));
  let candidates = items.filter((x) => !recentSet.has(x.id));
  if (onlyDue) {
    const due = candidates.filter((x) => schedule[x.id]?.nextReview && schedule[x.id].nextReview <= today);
    if (due.length) candidates = due;
  }
  if (!candidates.length) candidates = items.filter((x) => x.id !== currentId);
  if (!candidates.length) candidates = items;
  if (!candidates.length) return null;

  const memory = opts.memory || {};
  const priority = opts.priority || new Set();
  const weighted = candidates.map((item) => {
    const s = stats[item.id] || { seen: 0, correct: 0, wrong: 0, streak: 0 };
    const m = memory[item.statsId || item.id];
    const unseen = s.seen ? 0 : 1.5;
    const weak = s.wrong * 3 + Math.max(0, s.seen - s.correct);
    const mastered = Math.min(s.streak * 0.8, 4);
    // Most likely to be forgotten first; hard items a little more often.
    const forgetting = m ? (1 - retrievability(m, today)) * (onlyDue ? 8 : 4) + (m.d > 7 ? 1 : 0) : 0;
    let weight = Math.max(1, 1 + unseen + weak - mastered + forgetting);
    if (priority.has(item.topicId)) weight *= 1.6; // what you said you need Indonesian for
    return { item, weight };
  });
  const total = weighted.reduce((sum, x) => sum + x.weight, 0);
  let roll = Math.random() * total;
  for (const entry of weighted) {
    roll -= entry.weight;
    if (roll <= 0) return entry.item;
  }
  return weighted[0].item;
}

function diffHint(wrote, correct) {
  // Slash answers are alternatives, not words to include.
  const alts = slashParts([correct]);
  if (alts.length > 1) return `Any of these is right: ${alts.join(" · ")}.`;
  const a = normalize(wrote).split(" ").filter((w) => w && w !== "/");
  const b = normalize(correct).split(" ").filter((w) => w && w !== "/");
  if (!a.length) return "You did not enter an answer.";
  const missing = b.filter((w) => !a.includes(w));
  const extra = a.filter((w) => !b.includes(w));
  if (missing.length) return `Missing: ${missing.slice(0, 4).join(", ")}.`;
  if (extra.length) return `Check: ${extra.slice(0, 4).join(", ")}.`;
  return "Very close. Check word order or spelling.";
}

function safeHint(drill) {
  if (!drill) return "Use the context first.";
  if (drill.display === "sign") return "Think about where you'd see this sign.";
  if (drill.type === "word-choice") return "Recognise the word before trying to recall it.";
  if (drill.type === "word-id-en") return "Think of the everyday meaning.";
  if (drill.type === "word-en-id") return "Recall the Bahasa word from memory.";
  if (drill.type === "typing") return "Think of the pattern, then fill the key words.";
  if (drill.type === "builder") return "Start with the subject or request word.";
  if (drill.type === "listening") return "Listen first — only reveal the text if you're stuck.";
  if (drill.type === "conversation") return "Choose the reply that fits the situation.";
  if (drill.type === "speak") return "Listen first, then say it at a relaxed pace — clear beats fast.";
  return "Use context, not guessing.";
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const SIGN_COLORS = {
  blue: { background: "#1d4ed8", color: "#fff" },
  red: { background: "#dc2626", color: "#fff" },
  yellow: { background: "#facc15", color: "#111827" },
  green: { background: "#15803d", color: "#fff" },
  white: { background: "#f8fafc", color: "#111827" }
};

const styles = {
  page: { minHeight: "100vh", background: BRAND.paper, color: BRAND.ink, fontFamily: "Inter, system-ui, Arial, sans-serif", padding: "14px 14px 128px", boxSizing: "border-box" },
  focusPage: { minHeight: "100vh", background: BRAND.paper, color: BRAND.ink, fontFamily: "Inter, system-ui, Arial, sans-serif", padding: "14px 14px 28px", boxSizing: "border-box" },
  wrap: { maxWidth: 540, margin: "0 auto", display: "flex", flexDirection: "column", gap: 14 },
  card: { background: "#FFFFFF", border: `1px solid ${BRAND.line}`, borderRadius: 24, padding: 16 },
  hero: { background: "#FFFFFF", border: `1px solid ${BRAND.line}`, borderRadius: 28, padding: 18 },
  title: { fontSize: 31, lineHeight: 1.05, margin: "8px 0", fontWeight: 800, fontFamily: HEADING_FONT, letterSpacing: "-0.02em" },
  text: { color: "#3D4A42", lineHeight: 1.5, margin: 0 },
  muted: { color: BRAND.muted },
  pill: { display: "inline-flex", padding: "6px 12px", borderRadius: 999, background: BRAND.soft, color: BRAND.green, border: `1px solid #CFE3D6`, fontSize: 13, fontWeight: 700 },
  row: { display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between" },
  grid2: { display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 8 },
  grid3: { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 },
  button: { minHeight: 46, borderRadius: 16, border: `1px solid ${BRAND.line}`, background: "#FFFFFF", color: BRAND.ink, padding: "0 14px", cursor: "pointer", fontWeight: 600 },
  primary: { minHeight: 52, borderRadius: 18, border: "none", background: BRAND.green, color: "#FFFFFF", padding: "0 16px", cursor: "pointer", fontWeight: 700, fontSize: 16 },
  active: { background: BRAND.soft, border: `1px solid ${BRAND.green}`, color: BRAND.green },
  warn: { background: "#FFF6E0", border: "1px solid #F2D58A", color: "#7A4F00" },
  input: { width: "100%", minHeight: 52, background: "#FFFFFF", border: `1.5px solid #CFCBBE`, color: BRAND.ink, borderRadius: 16, padding: "0 16px", fontSize: 16, outline: "none", boxSizing: "border-box" },
  textarea: { width: "100%", minHeight: 86, background: "#FFFFFF", border: `1.5px solid #CFCBBE`, color: BRAND.ink, borderRadius: 16, padding: 14, fontSize: 16, outline: "none", boxSizing: "border-box", resize: "vertical", lineHeight: 1.45 },
  stat: { background: BRAND.paper, borderRadius: 18, padding: 12, textAlign: "center", border: `1px solid ${BRAND.line}` },
  item: { borderRadius: 18, padding: 12, border: `1px solid ${BRAND.line}`, background: "#FFFFFF" },
  choice: { textAlign: "left", minHeight: 54, padding: "12px 14px", borderRadius: 18, border: `1.5px solid ${BRAND.line}`, background: "#FFFFFF", color: BRAND.ink, cursor: "pointer", fontWeight: 600, lineHeight: 1.35 },
  choiceRight: { border: `1.5px solid ${BRAND.green}`, background: BRAND.soft },
  choiceWrong: { border: "1.5px solid #D9534F", background: "#FCEDEC" },
  badge: { display: "inline-flex", padding: "6px 10px", borderRadius: 999, background: BRAND.soft, color: BRAND.green, border: "1px solid #CFE3D6", fontSize: 12, fontWeight: 700 },
  smallBadge: { display: "inline-flex", padding: "3px 8px", borderRadius: 999, background: "#F0EEE6", color: BRAND.muted, fontSize: 11, fontWeight: 700, marginLeft: 6 },
  progress: { width: "100%", height: 9, background: BRAND.line, borderRadius: 999, overflow: "hidden" },
  good: { borderRadius: 18, padding: 14, border: "1px solid #CFE3D6", background: BRAND.soft, whiteSpace: "pre-line" },
  bad: { borderRadius: 18, padding: 14, border: "1px solid #F2C7C4", background: "#FCEDEC", whiteSpace: "pre-line" },
  banner: { borderRadius: 18, padding: 12, border: "1px solid #F2D58A", background: "#FFF6E0", color: "#7A4F00" },
  sign: { borderRadius: 12, border: "4px solid #fff", padding: "20px 14px", textAlign: "center", fontWeight: 900, fontSize: 26, textTransform: "uppercase", letterSpacing: 0.5, boxShadow: "0 6px 18px rgba(22,35,28,.18)", margin: "14px 0" },
  combo: { display: "inline-flex", padding: "6px 10px", borderRadius: 999, background: "#FFF1E6", color: "#9A4A12", border: "1px solid #F5C9A6", fontSize: 12, fontWeight: 700 },
  bottomNav: { position: "fixed", left: 0, right: 0, bottom: 0, background: "#FFFFFF", borderTop: `1px solid ${BRAND.line}`, padding: "6px 8px 14px", zIndex: 20 },
  navInner: { maxWidth: 540, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6 },
  navBtn: { border: "none", borderRadius: 16, minHeight: 54, background: "transparent", color: BRAND.muted, fontWeight: 500, fontSize: 12, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3 },
  navActive: { color: BRAND.green, fontWeight: 700 },
  footer: { textAlign: "center", fontSize: 12, color: BRAND.muted, padding: "8px 0 18px" }
};

/* ---------- Kawani brand: logo, Toki the gecko, nav icons ---------- */
// Load the brand fonts once (Bricolage Grotesque for headings, Inter for text).
if (typeof document !== "undefined" && !document.getElementById("kawani-fonts")) {
  const link = document.createElement("link");
  link.id = "kawani-fonts";
  link.rel = "stylesheet";
  link.href = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Inter:wght@400;500;600;700&display=swap";
  document.head.appendChild(link);  const css = document.createElement("style");
  css.id = "kawani-type";
  css.textContent = "h1,h2,h3{font-family:'Bricolage Grotesque',Inter,system-ui,sans-serif;letter-spacing:-0.01em}";
  document.head.appendChild(css);
}

const BUBBLE_PATH = "M54 30h72a26 26 0 0 1 26 26v52a26 26 0 0 1-26 26H86l-30 24v-24h-2a26 26 0 0 1-26-26V56a26 26 0 0 1 26-26z";
function KawaniIcon({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 180 180" role="img" aria-label="Kawani" style={{ borderRadius: size * 0.225, flexShrink: 0, display: "block" }}>
      <rect width="180" height="180" fill={BRAND.green} />
      <path d={BUBBLE_PATH} fill={BRAND.paper} />
      <g transform="translate(90 82)">
        {[0, 1, 2, 3, 4].map((k) => <ellipse key={k} cx="0" cy="-19" rx="11.5" ry="19" transform={`rotate(${18 + k * 72})`} fill={BRAND.green} />)}
      </g>
      <circle cx="90" cy="82" r="8" fill={BRAND.sun} />
    </svg>
  );
}
function KawaniLogo({ size = 30 }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <KawaniIcon size={size} />
      <span style={{ fontFamily: HEADING_FONT, fontWeight: 800, fontSize: Math.round(size * 0.68), letterSpacing: "-0.03em", color: BRAND.ink }}>kawani</span>
    </div>
  );
}

// Toki, the tokek gecko. mood: happy, wave, thinking, celebrate, oops, sleepy.
/* ------------------------------------------------------------------ */
/* Conversation scenes — talk with a local (data in dataset.js)        */
/* ------------------------------------------------------------------ */
export const SCENES = baliBahasaDataset?.scenes || [];
const SCENE_XP_PER_REPLY = 8;
const SHADOW_LENGTH = 10; // phrases per shadowing run
const SHADOW_XP_PER_PHRASE = 4;
const SCENE_FINISH_XP = 10;
const SCENE_GENERIC_REACTS = [["Maaf, apa?", "Sorry, what?"], ["Hah? Gimana?", "Huh? What do you mean?"], ["Maaf, kurang jelas.", "Sorry, I didn't quite get that."]];
const fillName = (text, name) => String(text || "").replace(/\{name\}/g, name || "Sam");
// The version of a reply that fits the learner's style (formal / informal / both).
export function sceneBest(r, style = "mix", name) {
  const t = style === "casual" ? r.casual || r.t : style === "polite" ? r.polite || r.t : r.t;
  return fillName(t, name);
}
const sceneForms = (r, name) => [r.t, r.casual, r.polite, ...(r.alt || [])].filter(Boolean).map((f) => fillName(f, name));
// What did the learner's reply mean here? { reply } moves the scene on, { wrong } gets a reaction, null = not understood.
export function matchSceneReply(node, input, name) {
  const a = normalize(input);
  if (!a || !node) return null;
  for (const r of node.replies || []) if (checkAnswer(input, sceneForms(r, name)).ok) return { reply: r };
  for (const w of node.wrong || []) if (checkAnswer(input, [fillName(w.t, name), fillName(w.casual, name)].filter(Boolean)).ok) return { wrong: w };
  for (const r of node.replies || []) {
    if (!r.match) continue;
    try { if (new RegExp(r.match, "i").test(a)) return { reply: r }; } catch { /* bad pattern */ }
  }
  return null;
}
const seeded = (seed, n) => (n ? Math.abs(Math.floor(Math.sin(seed * 9301 + 49297) * 233280)) % n : 0);
// Choices for the tap mode: one reply that works plus up to two plausible wrong ones.
export function sceneOptions(node, style, name, seed = 1) {
  const replies = node?.replies || [];
  if (!replies.length) return [];
  const right = replies[seeded(seed, replies.length)];
  const wrong = (node.wrong || []).slice(0, 2).map((w) => ({ text: sceneBest(w, style, name), wrong: w }));
  const list = [{ text: sceneBest(right, style, name), reply: right }, ...wrong];
  const start = seeded(seed + 7, list.length);
  return [...list.slice(start), ...list.slice(0, start)];
}
export function sceneStarsFor(misses, hints) {
  const n = misses + hints;
  return n === 0 ? 3 : n <= 2 ? 2 : 1;
}
export function sceneSay(node, seed = 1) {
  const list = node?.say || [];
  return list[seeded(seed, list.length)] || ["", ""];
}

/* ------------------------------------------------------------------ */
/* Kawani icons: one stroke style everywhere (replaces emoji in the UI) */
/* ------------------------------------------------------------------ */
const ICON_PATHS = {
  flame: "M12 3c2 4 6 5 6 10a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 4 4 0-3 0-5 0-7z",
  target: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 11.2a.8.8 0 1 0 0 1.6a.8.8 0 1 0 0-1.6",
  speaker: "M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
  check: "M5 12l5 5L20 7",
  skip: "M5 5l7 7-7 7M13 5l7 7-7 7",
  cards: "M6 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM8 3h10a2 2 0 0 1 2 2v11",
  mic: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  repeat: "M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5",
  blocks: "M3 13h8v8H3zM13 13h8v8h-8zM8 3h8v8H8z",
  chat: "M4 5h16v11H9l-5 4z",
  shuffle: "M3 7h4l10 10h4M17 7h4M3 17h4l3-3M14 10l3-3M19 5l2 2-2 2M19 15l2 2-2 2",
  puzzle: "M4 4h6v3a2 2 0 1 0 4 0V4h6v6h-3a2 2 0 1 0 0 4h3v6H4z",
  headphones: "M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H4zM17 15h3v5h-3z",
  pencil: "M4 20l4-1 11-11-3-3L5 16zM14 6l3 3",
  search: "M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M20 20l-4-4",
  note: "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 8h6M9 12h6M9 16h4",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z",
  coin: "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8",
  sparkle: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  bolt: "M13 3L5 14h6l-1 7 8-11h-6z",
  arrow: "M5 12h14M13 6l6 6-6 6",
  x: "M6 6l12 12M18 6L6 18",
  phone: "M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2",
  people: "M9 11a3 3 0 1 0 0-6a3 3 0 1 0 0 6M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6",
  waves: "M3 12h2l2-5 3 10 3-12 3 14 2-7h3"
};
export function Icon({ name, size = 20, color = "currentColor", label, style }) {
  const d = ICON_PATHS[name];
  if (!d) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : "true"} style={{ flexShrink: 0, display: "inline-block", verticalAlign: "middle", ...style }}>
      <path d={d} />
    </svg>
  );
}
// Emoji out of UI text, so every screen uses the one icon style.
export const stripEmoji = (text) => String(text || "").replace(/\s*[\p{Extended_Pictographic}\uFE0F\u200D\u20E3]+\s*/gu, " ").replace(/\s{2,}/g, " ").replace(/\s+([,.!?])/g, "$1").trim();

/* ------------------------------------------------------------------ */
/* Pictures for concrete words — simple flat drawings in Kawani's colours */
/* Shown where they help memory without giving the answer away.        */
/* ------------------------------------------------------------------ */
const WORD_PICTURES = {
  "kopi": "<ellipse cx=\"30\" cy=\"50\" rx=\"20\" ry=\"4\" fill=\"#DCD8CC\"/><path d=\"M14 24h32l-3 22a4 4 0 0 1-4 3H21a4 4 0 0 1-4-3z\" fill=\"#FFFFFF\"/><ellipse cx=\"30\" cy=\"24\" rx=\"16\" ry=\"4\" fill=\"#8B5A3C\"/><path d=\"M46 29a6 6 0 0 1 0 11\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M24 9c-2 3 2 5 0 9M32 8c-2 3 2 5 0 9\" fill=\"none\" stroke=\"#9AA59D\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "teh": "<ellipse cx=\"30\" cy=\"52\" rx=\"20\" ry=\"4\" fill=\"#DCD8CC\"/><path d=\"M14 26h32l-3 21a4 4 0 0 1-4 3H21a4 4 0 0 1-4-3z\" fill=\"#FFFFFF\"/><ellipse cx=\"30\" cy=\"26\" rx=\"16\" ry=\"4\" fill=\"#E8873A\"/><path d=\"M46 31a6 6 0 0 1 0 11\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M36 22l6-14\" fill=\"none\" stroke=\"#DCD8CC\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"39\" y=\"6\" width=\"8\" height=\"7\" rx=\"1\" fill=\"#F2B33D\"/>",
  "air": "<path d=\"M24 8h16v6l4 6v34a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V20l4-6z\" fill=\"#9CC9E8\"/><rect x=\"24\" y=\"4\" width=\"16\" height=\"6\" rx=\"2\" fill=\"#3E7CB1\"/><rect x=\"20\" y=\"30\" width=\"24\" height=\"12\" rx=\"0\" fill=\"#FFFFFF\"/><path d=\"M26 36h12\" fill=\"none\" stroke=\"#3E7CB1\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M32 46c-3 4-3 7 0 7s3-3 0-7z\" fill=\"#3E7CB1\"/>",
  "nasi goreng": "<ellipse cx=\"32\" cy=\"44\" rx=\"26\" ry=\"9\" fill=\"#FFFFFF\"/><ellipse cx=\"32\" cy=\"41\" rx=\"22\" ry=\"6\" fill=\"#DCD8CC\"/><path d=\"M12 40c2-10 12-16 20-16s18 6 20 16z\" fill=\"#E8873A\"/><circle cx=\"22\" cy=\"32\" r=\"2\" fill=\"#C8553D\"/><circle cx=\"36\" cy=\"30\" r=\"2\" fill=\"#1F6B47\"/><circle cx=\"42\" cy=\"36\" r=\"2\" fill=\"#C8553D\"/><circle cx=\"28\" cy=\"36\" r=\"2\" fill=\"#1F6B47\"/><ellipse cx=\"38\" cy=\"24\" rx=\"7\" ry=\"5\" fill=\"#FFFFFF\"/><circle cx=\"38\" cy=\"24\" r=\"3\" fill=\"#F2B33D\"/><path d=\"M10 40l-3-6 3-1 3 6z\" fill=\"#BFDCA8\"/>",
  "ayam": "<ellipse cx=\"34\" cy=\"40\" rx=\"18\" ry=\"14\" fill=\"#FFFFFF\"/><circle cx=\"20\" cy=\"24\" r=\"9\" fill=\"#FFFFFF\"/><path d=\"M16 14c1-4 5-5 6-2 1-3 5-2 4 2z\" fill=\"#C8553D\"/><path d=\"M11 25l-6 2 6 2z\" fill=\"#F2B33D\"/><circle cx=\"19\" cy=\"22\" r=\"1.6\" fill=\"#16231C\"/><path d=\"M17 30c-2 2-1 5 1 5 2 0 2-3 0-5z\" fill=\"#C8553D\"/><path d=\"M44 30c8-6 12 2 8 8z\" fill=\"#FFFFFF\"/><path d=\"M30 53v6M38 53v6\" fill=\"none\" stroke=\"#F2B33D\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "ikan": "<path d=\"M10 32c8-12 26-14 36-2-10 12-28 10-36 2z\" fill=\"#3E7CB1\"/><path d=\"M44 30l12-10v24z\" fill=\"#3E7CB1\"/><circle cx=\"20\" cy=\"29\" r=\"2.5\" fill=\"#FFFFFF\"/><circle cx=\"20\" cy=\"29\" r=\"1.2\" fill=\"#16231C\"/><path d=\"M28 24c2 4 2 12 0 16\" fill=\"none\" stroke=\"#9CC9E8\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "es": "<path d=\"M14 22l10-6 14 4v18l-10 6-14-4z\" fill=\"#9CC9E8\"/><path d=\"M14 22l10-6 14 4-10 6z\" fill=\"#FFFFFF\"/><path d=\"M28 26v18l10-6V20z\" fill=\"#7DB3DA\"/><path d=\"M32 34l8-5 12 3v14l-8 5-12-3z\" fill=\"#9CC9E8\"/><path d=\"M32 34l8-5 12 3-8 5z\" fill=\"#FFFFFF\"/>",
  "gula": "<path d=\"M18 20h28l-3 34H21z\" fill=\"#FFFFFF\"/><rect x=\"16\" y=\"14\" width=\"32\" height=\"8\" rx=\"3\" fill=\"#9CC9E8\"/><rect x=\"22\" y=\"30\" width=\"20\" height=\"12\" rx=\"2\" fill=\"#3E7CB1\"/><path d=\"M26 36h12\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"26\" cy=\"58\" r=\"1.5\" fill=\"#9AA59D\"/><circle cx=\"32\" cy=\"59\" r=\"1.5\" fill=\"#9AA59D\"/>",
  "pantai": "<rect x=\"0\" y=\"0\" width=\"64\" height=\"40\" rx=\"0\" fill=\"#9CC9E8\"/><circle cx=\"48\" cy=\"14\" r=\"7\" fill=\"#F2B33D\"/><rect x=\"0\" y=\"30\" width=\"64\" height=\"10\" rx=\"0\" fill=\"#3E7CB1\"/><path d=\"M0 38c10-3 20 3 32 0s22-3 32 0v26H0z\" fill=\"#F6DFA4\"/><path d=\"M16 52c0-10 2-18 6-24\" fill=\"none\" stroke=\"#8B5A3C\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M22 28c-8-4-14 0-16 4 6-3 10-3 16-4z\" fill=\"#1F6B47\"/><path d=\"M22 28c4-8 12-8 16-4-6-1-11 1-16 4z\" fill=\"#4E9A6E\"/>",
  "rumah": "<path d=\"M10 30L32 12l22 18z\" fill=\"#C8553D\"/><rect x=\"14\" y=\"28\" width=\"36\" height=\"26\" rx=\"0\" fill=\"#F6DFA4\"/><rect x=\"28\" y=\"38\" width=\"9\" height=\"16\" rx=\"1\" fill=\"#8B5A3C\"/><rect x=\"18\" y=\"34\" width=\"7\" height=\"7\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"40\" y=\"34\" width=\"7\" height=\"7\" rx=\"1\" fill=\"#9CC9E8\"/>",
  "toko": "<rect x=\"10\" y=\"26\" width=\"44\" height=\"28\" rx=\"0\" fill=\"#FFFFFF\"/><path d=\"M8 16h48l-2 12H10z\" fill=\"#C8553D\"/><path d=\"M14 16h6l-1 12h-6zM26 16h6v12h-6zM38 16h6l1 12h-6z\" fill=\"#FFFFFF\"/><rect x=\"16\" y=\"34\" width=\"14\" height=\"12\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"36\" y=\"34\" width=\"12\" height=\"20\" rx=\"1\" fill=\"#8B5A3C\"/>",
  "pasar": "<path d=\"M6 20h52l-6 10H12z\" fill=\"#1F6B47\"/><path d=\"M14 20h8l-2 10h-8zM30 20h6v10h-6zM44 20h8l2 10h-8z\" fill=\"#BFDCA8\"/><rect x=\"10\" y=\"32\" width=\"44\" height=\"6\" rx=\"0\" fill=\"#8B5A3C\"/><circle cx=\"18\" cy=\"32\" r=\"4\" fill=\"#C8553D\"/><circle cx=\"26\" cy=\"31\" r=\"4\" fill=\"#E8873A\"/><circle cx=\"34\" cy=\"32\" r=\"4\" fill=\"#F2B33D\"/><circle cx=\"42\" cy=\"31\" r=\"4\" fill=\"#4E9A6E\"/><rect x=\"12\" y=\"38\" width=\"4\" height=\"18\" rx=\"0\" fill=\"#8B5A3C\"/><rect x=\"48\" y=\"38\" width=\"4\" height=\"18\" rx=\"0\" fill=\"#8B5A3C\"/>",
  "warung": "<path d=\"M8 22h48l-4-8H12z\" fill=\"#8B5A3C\"/><rect x=\"12\" y=\"22\" width=\"40\" height=\"4\" rx=\"0\" fill=\"#C49A6C\"/><rect x=\"12\" y=\"26\" width=\"4\" height=\"26\" rx=\"0\" fill=\"#C49A6C\"/><rect x=\"48\" y=\"26\" width=\"4\" height=\"26\" rx=\"0\" fill=\"#C49A6C\"/><rect x=\"10\" y=\"38\" width=\"44\" height=\"8\" rx=\"2\" fill=\"#F6DFA4\"/><ellipse cx=\"24\" cy=\"36\" rx=\"6\" ry=\"3\" fill=\"#FFFFFF\"/><ellipse cx=\"40\" cy=\"36\" rx=\"6\" ry=\"3\" fill=\"#FFFFFF\"/><circle cx=\"24\" cy=\"34\" r=\"2\" fill=\"#E8873A\"/><circle cx=\"40\" cy=\"34\" r=\"2\" fill=\"#C8553D\"/>",
  "hotel": "<rect x=\"16\" y=\"10\" width=\"32\" height=\"46\" rx=\"2\" fill=\"#3E7CB1\"/><rect x=\"20\" y=\"16\" width=\"6\" height=\"6\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"20\" y=\"25\" width=\"6\" height=\"6\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"20\" y=\"34\" width=\"6\" height=\"6\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"29\" y=\"16\" width=\"6\" height=\"6\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"29\" y=\"25\" width=\"6\" height=\"6\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"29\" y=\"34\" width=\"6\" height=\"6\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"38\" y=\"16\" width=\"6\" height=\"6\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"38\" y=\"25\" width=\"6\" height=\"6\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"38\" y=\"34\" width=\"6\" height=\"6\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"27\" y=\"44\" width=\"10\" height=\"12\" rx=\"1\" fill=\"#FFFFFF\"/><rect x=\"10\" y=\"56\" width=\"44\" height=\"3\" rx=\"0\" fill=\"#9AA59D\"/>",
  "apotek": "<rect x=\"14\" y=\"18\" width=\"36\" height=\"38\" rx=\"3\" fill=\"#FFFFFF\"/><rect x=\"14\" y=\"14\" width=\"36\" height=\"8\" rx=\"3\" fill=\"#1F6B47\"/><rect x=\"28\" y=\"28\" width=\"8\" height=\"20\" rx=\"0\" fill=\"#1F6B47\"/><rect x=\"22\" y=\"34\" width=\"20\" height=\"8\" rx=\"0\" fill=\"#1F6B47\"/>",
  "rumah sakit": "<rect x=\"10\" y=\"20\" width=\"44\" height=\"36\" rx=\"2\" fill=\"#FFFFFF\"/><rect x=\"10\" y=\"16\" width=\"44\" height=\"6\" rx=\"2\" fill=\"#DCD8CC\"/><rect x=\"26\" y=\"8\" width=\"12\" height=\"12\" rx=\"2\" fill=\"#C8553D\"/><rect x=\"30\" y=\"10\" width=\"4\" height=\"8\" rx=\"0\" fill=\"#FFFFFF\"/><rect x=\"28\" y=\"12\" width=\"8\" height=\"4\" rx=\"0\" fill=\"#FFFFFF\"/><rect x=\"16\" y=\"28\" width=\"8\" height=\"8\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"40\" y=\"28\" width=\"8\" height=\"8\" rx=\"1\" fill=\"#9CC9E8\"/><rect x=\"27\" y=\"40\" width=\"10\" height=\"16\" rx=\"1\" fill=\"#3E7CB1\"/>",
  "bandara": "<path d=\"M6 34l20-4 10-20h6l-4 20 18-2 4-6h4l-2 10 2 10h-4l-4-6-18-2 4 20h-6L26 34 6 30z\" fill=\"#3E7CB1\"/><circle cx=\"38\" cy=\"24\" r=\"1.5\" fill=\"#FFFFFF\"/><circle cx=\"42\" cy=\"24\" r=\"1.5\" fill=\"#FFFFFF\"/>",
  "pura": "<path d=\"M32 6l6 8H26z\" fill=\"#C8553D\"/><rect x=\"24\" y=\"14\" width=\"16\" height=\"4\" rx=\"0\" fill=\"#2B211C\"/><path d=\"M22 18h20l-2 6H24z\" fill=\"#C8553D\"/><rect x=\"22\" y=\"24\" width=\"20\" height=\"4\" rx=\"0\" fill=\"#2B211C\"/><path d=\"M18 28h28l-3 6H21z\" fill=\"#C8553D\"/><rect x=\"20\" y=\"34\" width=\"24\" height=\"22\" rx=\"0\" fill=\"#9AA59D\"/><rect x=\"28\" y=\"42\" width=\"8\" height=\"14\" rx=\"4\" fill=\"#2B211C\"/><rect x=\"14\" y=\"56\" width=\"36\" height=\"4\" rx=\"0\" fill=\"#9AA59D\"/>",
  "toilet": "<rect x=\"16\" y=\"10\" width=\"22\" height=\"16\" rx=\"3\" fill=\"#FFFFFF\"/><rect x=\"18\" y=\"26\" width=\"30\" height=\"6\" rx=\"3\" fill=\"#FFFFFF\"/><path d=\"M20 32h26c0 8-6 12-12 12h-4c-6 0-10-4-10-12z\" fill=\"#FFFFFF\"/><rect x=\"26\" y=\"44\" width=\"12\" height=\"10\" rx=\"0\" fill=\"#FFFFFF\"/><ellipse cx=\"33\" cy=\"29\" rx=\"12\" ry=\"2\" fill=\"#DCD8CC\"/><rect x=\"30\" y=\"14\" width=\"6\" height=\"2\" rx=\"1\" fill=\"#DCD8CC\"/>",
  "ATM": "<rect x=\"14\" y=\"8\" width=\"36\" height=\"48\" rx=\"4\" fill=\"#9AA59D\"/><rect x=\"19\" y=\"13\" width=\"26\" height=\"16\" rx=\"2\" fill=\"#9CC9E8\"/><rect x=\"20\" y=\"34\" width=\"6\" height=\"4\" rx=\"1\" fill=\"#FFFFFF\"/><rect x=\"29\" y=\"34\" width=\"6\" height=\"4\" rx=\"1\" fill=\"#FFFFFF\"/><rect x=\"38\" y=\"34\" width=\"6\" height=\"4\" rx=\"1\" fill=\"#FFFFFF\"/><rect x=\"20\" y=\"40\" width=\"6\" height=\"4\" rx=\"1\" fill=\"#FFFFFF\"/><rect x=\"29\" y=\"40\" width=\"6\" height=\"4\" rx=\"1\" fill=\"#FFFFFF\"/><rect x=\"38\" y=\"40\" width=\"6\" height=\"4\" rx=\"1\" fill=\"#FFFFFF\"/><rect x=\"22\" y=\"48\" width=\"20\" height=\"3\" rx=\"1\" fill=\"#2B211C\"/><rect x=\"26\" y=\"50\" width=\"12\" height=\"8\" rx=\"1\" fill=\"#1F6B47\"/>",
  "motor": "<circle cx=\"14\" cy=\"46\" r=\"8\" fill=\"#2B211C\"/><circle cx=\"14\" cy=\"46\" r=\"3.5\" fill=\"#9AA59D\"/><circle cx=\"50\" cy=\"46\" r=\"8\" fill=\"#2B211C\"/><circle cx=\"50\" cy=\"46\" r=\"3.5\" fill=\"#9AA59D\"/><path d=\"M8 44c0-7 5-11 12-11h10l6-10h5l-6 12c8 0 14 4 15 9z\" fill=\"#C8553D\"/><rect x=\"16\" y=\"27\" width=\"16\" height=\"5\" rx=\"2\" fill=\"#2B211C\"/><path d=\"M41 23l3-10\" fill=\"none\" stroke=\"#9AA59D\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M40 13h8\" fill=\"none\" stroke=\"#2B211C\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"24\" y=\"40\" width=\"12\" height=\"4\" rx=\"1\" fill=\"#2B211C\"/>",
  "mobil": "<path d=\"M8 40v-6l6-12h30l10 12h4v6z\" fill=\"#3E7CB1\"/><path d=\"M18 24h10v10H14zM32 24h10l8 10H32z\" fill=\"#9CC9E8\"/><circle cx=\"18\" cy=\"42\" r=\"7\" fill=\"#2B211C\"/><circle cx=\"18\" cy=\"42\" r=\"3\" fill=\"#9AA59D\"/><circle cx=\"46\" cy=\"42\" r=\"7\" fill=\"#2B211C\"/><circle cx=\"46\" cy=\"42\" r=\"3\" fill=\"#9AA59D\"/>",
  "helm": "<path d=\"M10 40a22 22 0 0 1 44 0z\" fill=\"#1F6B47\"/><rect x=\"8\" y=\"38\" width=\"48\" height=\"6\" rx=\"3\" fill=\"#2B211C\"/><path d=\"M22 26h24v10H22z\" fill=\"#9CC9E8\"/><path d=\"M14 30c4-10 14-14 22-14\" fill=\"none\" stroke=\"#4E9A6E\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "kunci": "<circle cx=\"22\" cy=\"32\" r=\"12\" fill=\"#F2B33D\"/><circle cx=\"22\" cy=\"32\" r=\"5\" fill=\"#FFFFFF\"/><rect x=\"32\" y=\"29\" width=\"24\" height=\"6\" rx=\"2\" fill=\"#F2B33D\"/><rect x=\"46\" y=\"35\" width=\"4\" height=\"7\" rx=\"1\" fill=\"#F2B33D\"/><rect x=\"52\" y=\"35\" width=\"4\" height=\"5\" rx=\"1\" fill=\"#F2B33D\"/>",
  "uang": "<rect x=\"8\" y=\"18\" width=\"48\" height=\"28\" rx=\"3\" fill=\"#4E9A6E\"/><rect x=\"12\" y=\"22\" width=\"40\" height=\"20\" rx=\"2\" fill=\"#BFDCA8\"/><circle cx=\"32\" cy=\"32\" r=\"7\" fill=\"#4E9A6E\"/><rect x=\"14\" y=\"26\" width=\"6\" height=\"3\" rx=\"1\" fill=\"#4E9A6E\"/><rect x=\"44\" y=\"36\" width=\"6\" height=\"3\" rx=\"1\" fill=\"#4E9A6E\"/><rect x=\"4\" y=\"24\" width=\"48\" height=\"28\" rx=\"3\" fill=\"#1F6B47\"/><rect x=\"8\" y=\"28\" width=\"40\" height=\"20\" rx=\"2\" fill=\"#BFDCA8\"/><circle cx=\"28\" cy=\"38\" r=\"7\" fill=\"#1F6B47\"/>",
  "tas": "<path d=\"M22 22v-6a10 10 0 0 1 20 0v6\" fill=\"none\" stroke=\"#8B5A3C\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"12\" y=\"22\" width=\"40\" height=\"32\" rx=\"6\" fill=\"#C49A6C\"/><rect x=\"12\" y=\"30\" width=\"40\" height=\"6\" rx=\"0\" fill=\"#8B5A3C\"/><rect x=\"28\" y=\"32\" width=\"8\" height=\"8\" rx=\"2\" fill=\"#F2B33D\"/>",
  "handuk": "<rect x=\"18\" y=\"8\" width=\"28\" height=\"48\" rx=\"4\" fill=\"#9CC9E8\"/><rect x=\"18\" y=\"42\" width=\"28\" height=\"4\" rx=\"0\" fill=\"#3E7CB1\"/><rect x=\"18\" y=\"48\" width=\"28\" height=\"3\" rx=\"0\" fill=\"#3E7CB1\"/><rect x=\"14\" y=\"8\" width=\"36\" height=\"6\" rx=\"3\" fill=\"#9AA59D\"/>",
  "baju": "<path d=\"M22 10l-14 8 6 12 6-3v27h24V27l6 3 6-12-14-8c-2 5-6 7-10 7s-8-2-10-7z\" fill=\"#3E7CB1\"/><path d=\"M26 11c2 3 4 4 6 4s4-1 6-4\" fill=\"#9CC9E8\"/>",
  "jam": "<circle cx=\"32\" cy=\"32\" r=\"24\" fill=\"#FFFFFF\"/><circle cx=\"32\" cy=\"32\" r=\"20\" fill=\"#F6DFA4\"/><path d=\"M32 32V18M32 32l9 6\" fill=\"none\" stroke=\"#16231C\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"32\" cy=\"32\" r=\"2.5\" fill=\"#C8553D\"/><circle cx=\"32\" cy=\"15\" r=\"1.8\" fill=\"#9AA59D\"/><circle cx=\"49\" cy=\"32\" r=\"1.8\" fill=\"#9AA59D\"/><circle cx=\"32\" cy=\"49\" r=\"1.8\" fill=\"#9AA59D\"/><circle cx=\"15\" cy=\"32\" r=\"1.8\" fill=\"#9AA59D\"/>",
  "meja": "<rect x=\"6\" y=\"22\" width=\"52\" height=\"7\" rx=\"2\" fill=\"#8B5A3C\"/><rect x=\"10\" y=\"29\" width=\"5\" height=\"26\" rx=\"0\" fill=\"#C49A6C\"/><rect x=\"49\" y=\"29\" width=\"5\" height=\"26\" rx=\"0\" fill=\"#C49A6C\"/><rect x=\"14\" y=\"29\" width=\"36\" height=\"4\" rx=\"0\" fill=\"#C49A6C\"/>",
  "kursi": "<rect x=\"18\" y=\"8\" width=\"6\" height=\"48\" rx=\"2\" fill=\"#8B5A3C\"/><rect x=\"18\" y=\"10\" width=\"26\" height=\"6\" rx=\"2\" fill=\"#C49A6C\"/><rect x=\"18\" y=\"20\" width=\"26\" height=\"5\" rx=\"2\" fill=\"#C49A6C\"/><rect x=\"18\" y=\"32\" width=\"30\" height=\"7\" rx=\"2\" fill=\"#8B5A3C\"/><rect x=\"42\" y=\"39\" width=\"5\" height=\"17\" rx=\"2\" fill=\"#8B5A3C\"/><rect x=\"18\" y=\"39\" width=\"5\" height=\"17\" rx=\"2\" fill=\"#8B5A3C\"/>",
  "tempat tidur": "<rect x=\"6\" y=\"20\" width=\"8\" height=\"36\" rx=\"2\" fill=\"#8B5A3C\"/><rect x=\"14\" y=\"34\" width=\"44\" height=\"12\" rx=\"3\" fill=\"#9CC9E8\"/><rect x=\"16\" y=\"28\" width=\"14\" height=\"8\" rx=\"3\" fill=\"#FFFFFF\"/><rect x=\"26\" y=\"30\" width=\"32\" height=\"8\" rx=\"3\" fill=\"#3E7CB1\"/><rect x=\"14\" y=\"46\" width=\"44\" height=\"4\" rx=\"0\" fill=\"#8B5A3C\"/><rect x=\"52\" y=\"46\" width=\"6\" height=\"10\" rx=\"2\" fill=\"#8B5A3C\"/><rect x=\"14\" y=\"46\" width=\"5\" height=\"10\" rx=\"0\" fill=\"#8B5A3C\"/>",
  "pintu": "<rect x=\"16\" y=\"6\" width=\"32\" height=\"52\" rx=\"2\" fill=\"#8B5A3C\"/><rect x=\"20\" y=\"10\" width=\"24\" height=\"20\" rx=\"2\" fill=\"#C49A6C\"/><rect x=\"20\" y=\"34\" width=\"24\" height=\"20\" rx=\"2\" fill=\"#C49A6C\"/><circle cx=\"42\" cy=\"32\" r=\"2.5\" fill=\"#F2B33D\"/><rect x=\"10\" y=\"58\" width=\"44\" height=\"3\" rx=\"0\" fill=\"#9AA59D\"/>",
  "jendela": "<rect x=\"10\" y=\"10\" width=\"44\" height=\"44\" rx=\"3\" fill=\"#FFFFFF\"/><rect x=\"14\" y=\"14\" width=\"17\" height=\"17\" rx=\"0\" fill=\"#9CC9E8\"/><rect x=\"33\" y=\"14\" width=\"17\" height=\"17\" rx=\"0\" fill=\"#9CC9E8\"/><rect x=\"14\" y=\"33\" width=\"17\" height=\"17\" rx=\"0\" fill=\"#9CC9E8\"/><rect x=\"33\" y=\"33\" width=\"17\" height=\"17\" rx=\"0\" fill=\"#9CC9E8\"/><path d=\"M14 14l10 0-10 10z\" fill=\"#FFFFFF\"/>",
  "lampu": "<path d=\"M20 10h24l8 22H12z\" fill=\"#F2B33D\"/><rect x=\"30\" y=\"32\" width=\"4\" height=\"20\" rx=\"0\" fill=\"#9AA59D\"/><ellipse cx=\"32\" cy=\"54\" rx=\"12\" ry=\"4\" fill=\"#9AA59D\"/><ellipse cx=\"32\" cy=\"32\" rx=\"20\" ry=\"2\" fill=\"#F6DFA4\"/>",
  "buku": "<path d=\"M32 14c-6-4-16-4-24-2v40c8-2 18-2 24 2z\" fill=\"#FFFFFF\"/><path d=\"M32 14c6-4 16-4 24-2v40c-8-2-18-2-24 2z\" fill=\"#DCD8CC\"/><rect x=\"31\" y=\"14\" width=\"2\" height=\"42\" rx=\"0\" fill=\"#1F6B47\"/><path d=\"M13 22h12M13 28h12M13 34h10M39 22h12M39 28h12\" fill=\"none\" stroke=\"#9AA59D\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "matahari": "<circle cx=\"32\" cy=\"32\" r=\"12\" fill=\"#F2B33D\"/><path d=\"M48.0 32.0L56.0 32.0\" fill=\"none\" stroke=\"#F2B33D\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M16.0 32.0L8.0 32.0\" fill=\"none\" stroke=\"#F2B33D\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M32.0 48.0L32.0 56.0\" fill=\"none\" stroke=\"#F2B33D\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M32.0 16.0L32.0 8.0\" fill=\"none\" stroke=\"#F2B33D\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M43.4 43.4L49.0 49.0\" fill=\"none\" stroke=\"#F2B33D\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M20.6 43.4L15.0 49.0\" fill=\"none\" stroke=\"#F2B33D\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M43.4 20.6L49.0 15.0\" fill=\"none\" stroke=\"#F2B33D\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M20.6 20.6L15.0 15.0\" fill=\"none\" stroke=\"#F2B33D\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "hujan": "<path d=\"M16 34a10 10 0 0 1 2-20 14 14 0 0 1 26 2 9 9 0 0 1 4 18z\" fill=\"#9AA59D\"/><path d=\"M20 42l-3 8M30 42l-3 8M40 42l-3 8M25 52l-2 6M35 52l-2 6\" fill=\"none\" stroke=\"#3E7CB1\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "gunung": "<path d=\"M2 54L24 16l10 14 6-8 22 32z\" fill=\"#1F6B47\"/><path d=\"M24 16l6 10-4 2-4-3-4 4z\" fill=\"#FFFFFF\"/><path d=\"M40 22l4 6-3 1-3-2z\" fill=\"#BFDCA8\"/><circle cx=\"50\" cy=\"12\" r=\"5\" fill=\"#F2B33D\"/>",
  "laut": "<rect x=\"0\" y=\"0\" width=\"64\" height=\"64\" rx=\"0\" fill=\"#9CC9E8\"/><path d=\"M0 30c8-4 16 4 24 0s16-4 24 0 12 4 16 2v32H0z\" fill=\"#3E7CB1\"/><path d=\"M0 42c8-4 16 4 24 0s16-4 24 0 12 4 16 2v20H0z\" fill=\"#2E6593\"/><ellipse cx=\"44\" cy=\"26\" rx=\"6\" ry=\"2\" fill=\"#FFFFFF\"/>",
  "pohon": "<rect x=\"28\" y=\"34\" width=\"8\" height=\"22\" rx=\"2\" fill=\"#8B5A3C\"/><circle cx=\"32\" cy=\"22\" r=\"14\" fill=\"#1F6B47\"/><circle cx=\"20\" cy=\"30\" r=\"10\" fill=\"#4E9A6E\"/><circle cx=\"44\" cy=\"30\" r=\"10\" fill=\"#4E9A6E\"/><circle cx=\"32\" cy=\"32\" r=\"10\" fill=\"#1F6B47\"/>",
  "kucing": "<ellipse cx=\"34\" cy=\"44\" rx=\"16\" ry=\"12\" fill=\"#E8873A\"/><circle cx=\"22\" cy=\"28\" r=\"11\" fill=\"#E8873A\"/><path d=\"M13 22l1-10 7 6zM31 22l-1-10-7 6z\" fill=\"#E8873A\"/><circle cx=\"18\" cy=\"27\" r=\"1.8\" fill=\"#16231C\"/><circle cx=\"26\" cy=\"27\" r=\"1.8\" fill=\"#16231C\"/><path d=\"M21 31l1 1 1-1z\" fill=\"#E9A3A0\"/><path d=\"M50 44c6-2 6-12 0-14\" fill=\"none\" stroke=\"#E8873A\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "monyet": "<circle cx=\"32\" cy=\"34\" r=\"16\" fill=\"#8B5A3C\"/><circle cx=\"16\" cy=\"30\" r=\"6\" fill=\"#8B5A3C\"/><circle cx=\"48\" cy=\"30\" r=\"6\" fill=\"#8B5A3C\"/><circle cx=\"16\" cy=\"30\" r=\"3\" fill=\"#C49A6C\"/><circle cx=\"48\" cy=\"30\" r=\"3\" fill=\"#C49A6C\"/><ellipse cx=\"32\" cy=\"38\" rx=\"11\" ry=\"10\" fill=\"#C49A6C\"/><circle cx=\"27\" cy=\"33\" r=\"2\" fill=\"#16231C\"/><circle cx=\"37\" cy=\"33\" r=\"2\" fill=\"#16231C\"/><path d=\"M28 42c2 2 6 2 8 0\" fill=\"none\" stroke=\"#16231C\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
  "bunga": "<path d=\"M32 36v22\" fill=\"none\" stroke=\"#1F6B47\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M32 50c-8-2-12-8-10-12 6 2 10 6 10 12z\" fill=\"#4E9A6E\"/><circle cx=\"41\" cy=\"26\" r=\"7\" fill=\"#E9A3A0\"/><circle cx=\"23\" cy=\"26\" r=\"7\" fill=\"#E9A3A0\"/><circle cx=\"32\" cy=\"35\" r=\"7\" fill=\"#E9A3A0\"/><circle cx=\"32\" cy=\"17\" r=\"7\" fill=\"#E9A3A0\"/><circle cx=\"32\" cy=\"26\" r=\"6\" fill=\"#F2B33D\"/>",
  "bensin": "<rect x=\"14\" y=\"12\" width=\"26\" height=\"44\" rx=\"3\" fill=\"#C8553D\"/><rect x=\"18\" y=\"18\" width=\"18\" height=\"12\" rx=\"2\" fill=\"#FFFFFF\"/><path d=\"M22 24h10\" fill=\"#C8553D\"/><path d=\"M40 20h6v20a3 3 0 0 0 6 0V26l-4-6\" fill=\"none\" stroke=\"#2B211C\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"12\" y=\"54\" width=\"30\" height=\"4\" rx=\"1\" fill=\"#9AA59D\"/>",
  "piring": "<ellipse cx=\"32\" cy=\"36\" rx=\"26\" ry=\"14\" fill=\"#FFFFFF\"/><ellipse cx=\"32\" cy=\"34\" rx=\"17\" ry=\"8\" fill=\"#DCD8CC\"/><ellipse cx=\"32\" cy=\"35\" rx=\"26\" ry=\"14\" fill=\"none\"/>",
  "gelas": "<path d=\"M20 12h24l-3 42H23z\" fill=\"#9CC9E8\"/><path d=\"M22 26h20l-2 26H24z\" fill=\"#3E7CB1\"/><rect x=\"20\" y=\"10\" width=\"24\" height=\"3\" rx=\"1\" fill=\"#FFFFFF\"/>",
  "sendok": "<ellipse cx=\"32\" cy=\"18\" rx=\"9\" ry=\"12\" fill=\"#9AA59D\"/><ellipse cx=\"32\" cy=\"17\" rx=\"6\" ry=\"9\" fill=\"#DCD8CC\"/><rect x=\"30\" y=\"28\" width=\"4\" height=\"28\" rx=\"2\" fill=\"#9AA59D\"/>",
  "botol": "<rect x=\"27\" y=\"6\" width=\"10\" height=\"6\" rx=\"1\" fill=\"#1F6B47\"/><path d=\"M26 12h12v6l6 8v28a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V26l6-8z\" fill=\"#4E9A6E\"/><rect x=\"20\" y=\"32\" width=\"24\" height=\"12\" rx=\"0\" fill=\"#FFFFFF\"/>",
  "dokter": "<circle cx=\"32\" cy=\"20\" r=\"10\" fill=\"#C99368\"/><path d=\"M22 14a10 10 0 0 1 20 0c-4-3-16-3-20 0z\" fill=\"#2B211C\"/><path d=\"M12 60c0-14 8-22 20-22s20 8 20 22z\" fill=\"#FFFFFF\"/><path d=\"M28 38l4 8 4-8z\" fill=\"#9CC9E8\"/><path d=\"M24 42c-2 8 2 12 6 10\" fill=\"none\" stroke=\"#9AA59D\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"30\" cy=\"52\" r=\"2.5\" fill=\"#9AA59D\"/>",
  "obat": "<rect x=\"10\" y=\"14\" width=\"22\" height=\"10\" rx=\"5\" fill=\"#C8553D\"/><rect x=\"21\" y=\"14\" width=\"11\" height=\"10\" rx=\"5\" fill=\"#FFFFFF\"/><rect x=\"21\" y=\"14\" width=\"5\" height=\"10\" rx=\"0\" fill=\"#FFFFFF\"/><rect x=\"20\" y=\"14\" width=\"2\" height=\"10\" rx=\"0\" fill=\"#C8553D\"/><rect x=\"30\" y=\"30\" width=\"26\" height=\"22\" rx=\"4\" fill=\"#9CC9E8\"/><circle cx=\"37\" cy=\"37\" r=\"2.5\" fill=\"#FFFFFF\"/><circle cx=\"37\" cy=\"45\" r=\"2.5\" fill=\"#FFFFFF\"/><circle cx=\"43\" cy=\"37\" r=\"2.5\" fill=\"#FFFFFF\"/><circle cx=\"43\" cy=\"45\" r=\"2.5\" fill=\"#FFFFFF\"/><circle cx=\"49\" cy=\"37\" r=\"2.5\" fill=\"#FFFFFF\"/><circle cx=\"49\" cy=\"45\" r=\"2.5\" fill=\"#FFFFFF\"/>",
  "ombak": "<rect x=\"0\" y=\"0\" width=\"64\" height=\"64\" rx=\"0\" fill=\"#9CC9E8\"/><path d=\"M0 44c6-18 22-26 34-20 6 3 8 10 2 12-4 1-6-3-3-5-8-2-14 6-12 13H0z\" fill=\"#3E7CB1\"/><path d=\"M0 50c10-4 20 4 32 0s22-4 32 0v14H0z\" fill=\"#2E6593\"/><path d=\"M34 24c6 3 8 10 2 12\" fill=\"#FFFFFF\"/>",
  "mandi": "<rect x=\"8\" y=\"30\" width=\"48\" height=\"18\" rx=\"8\" fill=\"#FFFFFF\"/><rect x=\"10\" y=\"32\" width=\"44\" height=\"8\" rx=\"4\" fill=\"#9CC9E8\"/><path d=\"M50 30V12a4 4 0 0 0-8 0\" fill=\"none\" stroke=\"#9AA59D\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M40 16l-4 4\" fill=\"none\" stroke=\"#9AA59D\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"36\" cy=\"24\" r=\"1.5\" fill=\"#3E7CB1\"/><circle cx=\"33\" cy=\"27\" r=\"1.5\" fill=\"#3E7CB1\"/><rect x=\"14\" y=\"48\" width=\"4\" height=\"6\" rx=\"1\" fill=\"#9AA59D\"/><rect x=\"46\" y=\"48\" width=\"4\" height=\"6\" rx=\"1\" fill=\"#9AA59D\"/>",
  "kamar": "<rect x=\"4\" y=\"8\" width=\"56\" height=\"48\" rx=\"3\" fill=\"#F6DFA4\"/><rect x=\"10\" y=\"32\" width=\"36\" height=\"10\" rx=\"3\" fill=\"#9CC9E8\"/><rect x=\"12\" y=\"28\" width=\"10\" height=\"6\" rx=\"2\" fill=\"#FFFFFF\"/><rect x=\"10\" y=\"42\" width=\"36\" height=\"3\" rx=\"0\" fill=\"#8B5A3C\"/><rect x=\"44\" y=\"14\" width=\"10\" height=\"12\" rx=\"1\" fill=\"#FFFFFF\"/><rect x=\"45\" y=\"15\" width=\"8\" height=\"10\" rx=\"1\" fill=\"#9CC9E8\"/>"
};
export const pictureFor = (idn) => WORD_PICTURES[String(idn || "").trim().toLowerCase()] || WORD_PICTURES[String(idn || "").trim()] || null;
export function WordPicture({ word, size = 64 }) {
  const svg = pictureFor(word);
  if (!svg) return null;
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${svg}</svg>`)}`;
  return <img data-word-picture src={src} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: Math.round(size * 0.22), background: "#EEF4EF", flexShrink: 0, display: "block" }} />;
}

// Each local is drawn in the same simple style as Toki.
const SCENE_LOOKS = {
  ani: { bg: "#D7E8F2", shirt: "#3E7CB1", skin: "#C99368", hair: "long", glasses: true },
  sari: { bg: "#F6DFA4", shirt: "#C8553D", skin: "#C99368", hair: "bun" },
  budi: { bg: "#E3E0D5", shirt: "#5B6B61", skin: "#B9825A", hair: "short-m" },
  andi: { bg: "#DDEFD9", shirt: "#2F6E4E", skin: "#B47A52", hair: "helmet" }
};
function SceneAvatar({ who, size = 40 }) {
  const k = SCENE_LOOKS[who?.id] || SCENE_LOOKS.sari;
  const dark = "#2B211C";
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" role="img" aria-label={`${who?.name || "Local"}, ${who?.role || ""}`} style={{ flexShrink: 0 }}>
      <circle cx="40" cy="40" r="40" fill={k.bg} />
      {k.hair === "long" ? <path d="M21 40 Q18 13 40 13 Q62 13 59 40 L61 60 Q51 64 40 61 Q29 64 19 60Z" fill={dark} /> : null}
      <path d="M14 80 Q16 58 40 56 Q64 58 66 80Z" fill={k.shirt} />
      <rect x="34" y="46" width="12" height="12" rx="5" fill={k.skin} />
      <ellipse cx="40" cy="36" rx="15" ry="17" fill={k.skin} />
      {k.hair === "bun" ? <><path d="M24 34 Q24 16 40 16 Q56 16 56 34 Q52 24 40 24 Q28 24 24 34Z" fill={dark} /><circle cx="40" cy="14" r="7" fill={dark} /></> : null}
      {k.hair === "long" ? <path d="M25 32 Q27 18 40 18 Q53 18 55 32 Q50 23 40 24 Q30 23 25 32Z" fill={dark} /> : null}
      {k.hair === "short-m" ? <path d="M25 30 Q26 17 40 17 Q54 17 55 30 Q50 24 40 24 Q30 24 25 30Z" fill={dark} /> : null}
      {k.hair === "helmet" ? <><path d="M21 34 Q21 12 40 12 Q59 12 59 34 L59 30 Q40 22 21 30Z" fill="#1F6B47" /><rect x="21" y="29" width="38" height="6" rx="3" fill="#16231C" opacity="0.85" /></> : null}
      {k.glasses ? <><circle cx="34" cy="36" r="5" fill="none" stroke={dark} strokeWidth="1.6" /><circle cx="46" cy="36" r="5" fill="none" stroke={dark} strokeWidth="1.6" /><path d="M39 36 L41 36" stroke={dark} strokeWidth="1.6" /></> : null}
      <circle cx="34" cy="36" r="2" fill={dark} />
      <circle cx="46" cy="36" r="2" fill={dark} />
      <path d="M34 44 Q40 49 46 44" fill="none" stroke={dark} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Toki({ mood = "happy", size = 96, label }) {
  const T = BRAND.toki;
  const D = BRAND.ink;
  const up = mood === "celebrate";
  const leg = (sx) => {
    const fx = 80 + sx * 34;
    return (
      <g key={`l${sx}`}>
        <path d={`M${80 + sx * 18} 124 Q${80 + sx * 30} 134 ${fx} 138`} fill="none" stroke={T} strokeWidth="11" strokeLinecap="round" />
        {[[-7, 2], [0, 6], [7, 3]].map(([dx, dy]) => <circle key={dx} cx={fx + dx * sx} cy={138 + dy} r="4.6" fill={T} />)}
      </g>
    );
  };
  const arm = (sx, raised) => {
    const ex = 80 + sx * (raised ? 44 : 30);
    const ey = raised ? 58 : 122;
    const toes = raised ? [[-6, -2], [0, -6], [6, -2]] : [[-6, 2], [0, 5], [6, 2]];
    return (
      <g key={`a${sx}`}>
        <path d={raised ? `M${80 + sx * 24} 96 Q${80 + sx * 40} 84 ${ex} ${ey}` : `M${80 + sx * 24} 94 Q${80 + sx * 34} 106 ${ex} ${ey}`} fill="none" stroke={T} strokeWidth="10" strokeLinecap="round" />
        {toes.map(([dx, dy]) => <circle key={dx} cx={ex + dx * sx} cy={ey + dy} r="4.2" fill={T} />)}
      </g>
    );
  };
  const arms = up ? [arm(-1, true), arm(1, true)]
    : mood === "wave" ? [arm(-1, false), arm(1, true)]
      : mood === "thinking" ? [arm(1, false), <g key="chin"><path d="M56 94 Q50 84 66 80" fill="none" stroke={T} strokeWidth="10" strokeLinecap="round" /><circle cx="67" cy="80" r="4.4" fill={T} /></g>]
        : [arm(-1, false), arm(1, false)];
  const pupil = mood === "thinking" ? [-3, -4] : mood === "oops" ? [0, 0] : [1, 2];
  const eyes = up
    ? [62, 98].map((x) => <path key={x} d={`M${x - 9} 54 Q${x} 44 ${x + 9} 54`} fill="none" stroke={D} strokeWidth="3.5" strokeLinecap="round" />)
    : mood === "sleepy"
      ? [62, 98].map((x) => <path key={x} d={`M${x - 9} 52 Q${x} 58 ${x + 9} 52`} fill="none" stroke={D} strokeWidth="3.5" strokeLinecap="round" />)
      : [62, 98].map((x) => (
        <g key={x}>
          <circle cx={x} cy="50" r="13.5" fill="#FFFFFF" />
          <circle cx={x + pupil[0]} cy={50 + pupil[1]} r={mood === "oops" ? 5 : 7.5} fill={D} />
          <circle cx={x + pupil[0] + 2.5} cy={50 + pupil[1] - 3} r="2.4" fill="#FFFFFF" />
        </g>
      ));
  const mouth = {
    happy: <path d="M68 72 Q80 82 92 72" fill="none" stroke={D} strokeWidth="3.2" strokeLinecap="round" />,
    wave: <g><path d="M66 70 Q80 86 94 70 Z" fill={D} /><path d="M74 78 Q80 84 86 78 Z" fill="#E58F8F" /></g>,
    celebrate: <g><path d="M64 68 Q80 92 96 68 Z" fill={D} /><path d="M72 78 Q80 86 88 78 Z" fill="#E58F8F" /></g>,
    thinking: <path d="M74 76 h12" stroke={D} strokeWidth="3.2" strokeLinecap="round" />,
    oops: <path d="M66 76 q3.5 -4 7 0 t7 0 t7 0 t7 0" fill="none" stroke={D} strokeWidth="3" strokeLinecap="round" />,
    sleepy: <ellipse cx="80" cy="75" rx="4" ry="5" fill={D} />
  }[mood] || null;
  return (
    <svg width={size} height={size} viewBox="0 0 160 160" role="img" aria-label={label || `Toki the gecko (${mood})`} style={{ flexShrink: 0, display: "block" }}>
      <path d="M104 130 C146 134 154 98 134 90 C120 85 114 102 126 105" fill="none" stroke={T} strokeWidth="12" strokeLinecap="round" />
      {leg(-1)}{leg(1)}
      <ellipse cx="80" cy="108" rx="30" ry="31" fill={T} />
      <ellipse cx="80" cy="114" rx="18" ry="20" fill={BRAND.belly} />
      {[[58, 100], [102, 100], [62, 118], [98, 118]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.2" fill={BRAND.sun} />)}
      {arms}
      <ellipse cx="80" cy="60" rx="42" ry="32" fill={T} />
      <circle cx="58" cy="74" r="5.5" fill={BRAND.sun} opacity="0.55" />
      <circle cx="102" cy="74" r="5.5" fill={BRAND.sun} opacity="0.55" />
      {eyes}
      {mouth}
      {up ? [[22, 30, BRAND.sun], [140, 26, BRAND.green], [30, 70, BRAND.green], [138, 64, BRAND.sun], [12, 52, "#E58FA6"], [150, 44, "#E58FA6"]].map(([x, y, c]) => <rect key={`${x}${y}`} x={x} y={y} width="7" height="7" rx="1.5" fill={c} transform={`rotate(20 ${x} ${y})`} />) : null}
      {mood === "oops" ? <path d="M122 30 q6 10 0 14 q-6 -4 0 -14z" fill="#7FB7E8" /> : null}
      {mood === "sleepy" ? <text x="118" y="34" fontFamily="Inter, sans-serif" fontWeight="600" fontSize="16" fill={BRAND.muted}>z</text> : null}
      {mood === "thinking" ? <g><circle cx="126" cy="26" r="9" fill="#FFFFFF" stroke={BRAND.line} strokeWidth="2" /><circle cx="114" cy="40" r="4" fill="#FFFFFF" stroke={BRAND.line} strokeWidth="2" /></g> : null}
    </svg>
  );
}

// What Toki says on Home: a greeting for this learner, by time of day and how their day is going.
export function tokiGreeting(name, { hour = new Date().getHours(), practisedToday = false, goalMet = false, streak = 0, firstVisit = false } = {}) {
  const who = String(name || "").trim() || "kawan";
  const time = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";
  if (firstVisit) return { mood: "wave", line: `Hai, ${who}! Saya Toki.`, sub: "I'm Toki, your gecko kawan. Let's learn some Indonesian together!" };
  if (goalMet) return { mood: "celebrate", line: `Mantap, ${who}!`, sub: "Today's goal is done. Anything more is a bonus." };
  if (practisedToday) return { mood: "happy", line: `Ayo, lanjut, ${who}!`, sub: "Let's keep going. You're doing well today." };
  if (hour >= 21) return { mood: "sleepy", line: `${time}, ${who}.`, sub: streak > 0 ? `A quick lesson keeps your ${streak}-day streak alive.` : "A short lesson before bed?" };
  return { mood: "wave", line: `${time}, ${who}!`, sub: streak > 1 ? `Day ${streak + 1} of your streak starts here.` : "Ready for today's lesson?" };
}

const NAV_ICONS = {
  learn: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  words: "M4 6h16M4 12h16M4 18h10",
  topics: "M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4zM8 9h8M8 13h5",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"
};
function NavIcon({ name }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={NAV_ICONS[name]} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

// Safety net: if a screen crashes, show what happened and a way out instead of a blank or frozen app.
/* ---------- Mic visualiser: a live waveform while you speak ---------- */
const SPLASH_KEY = "kawani-welcome-day"; // last day each learner saw the welcome moment
const MIC_PULSE_KEY = "bali-bahasa-mic-pulse"; // this phone uses the simple animation (live waveform clashed with the mic)
const MIC_QUIET_LEVEL = 0.02; // below this (RMS) for 2 s = "speak a bit louder"

// Live: opens the mic a moment after speech recognition starts and draws the sound wave.
// Pulse: a gentle "listening" animation that never touches the mic (iPhone, or phones where live clashed).
function MicMeter({ active, live, peakRef }) {
  const canvasRef = useRef(null);
  const [quiet, setQuiet] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!active || !live) return undefined;
    let stream = null;
    let ctx = null;
    let raf = 0;
    let cancelled = false;
    const startedAt = Date.now();
    if (peakRef) peakRef.current = 0;
    setQuiet(false);
    const timer = setTimeout(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        let wasQuiet = false;
        let loudAt = 0;
        const draw = () => {
          const canvas = canvasRef.current;
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          if (peakRef) peakRef.current = Math.max(peakRef.current || 0, rms);
          if (rms > MIC_QUIET_LEVEL) loudAt = Date.now();
          const nowQuiet = Date.now() - startedAt > 2000 && Date.now() - Math.max(loudAt, startedAt) > 2000;
          if (nowQuiet !== wasQuiet) {
            wasQuiet = nowQuiet;
            setQuiet(nowQuiet);
          }
          if (canvas) {
            const dpr = window.devicePixelRatio || 1;
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            if (canvas.width !== Math.round(w * dpr)) {
              canvas.width = Math.round(w * dpr);
              canvas.height = Math.round(h * dpr);
            }
            const g = canvas.getContext("2d");
            g.setTransform(dpr, 0, 0, dpr, 0, 0);
            g.clearRect(0, 0, w, h);
            // Soft level glow behind the wave
            g.fillStyle = `rgba(16,185,129,${Math.min(0.25, rms * 2.5)})`;
            g.fillRect(0, 0, w, h);
            // The wave itself, boosted so normal speech fills the box
            const gain = Math.min(5, 0.24 / Math.max(rms, 0.02));
            g.lineWidth = 2.5;
            g.strokeStyle = rms > MIC_QUIET_LEVEL ? "#1F6B47" : "#A3ACA0";
            g.beginPath();
            const step = Math.max(1, Math.floor(data.length / w));
            for (let x = 0, i = 0; x < w && i < data.length; x += 1, i += step) {
              const v = ((data[i] - 128) / 128) * gain;
              const y = h / 2 + Math.max(-1, Math.min(1, v)) * (h / 2 - 3);
              if (x === 0) g.moveTo(x, y);
              else g.lineTo(x, y);
            }
            g.stroke();
          }
          raf = window.requestAnimationFrame(draw);
        };
        draw();
      } catch {
        if (!cancelled) setFailed(true); // no mic access for the visual: fall back to the animation
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (ctx && ctx.close) ctx.close().catch(() => {});
    };
  }, [active, live, peakRef]);

  if (!active) return null;
  if (!live || failed) {
    return (
      <div aria-hidden="true" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 5, height: 44, marginTop: 10 }}>
        <style>{"@keyframes bbMicPulse{0%,100%{transform:scaleY(.35);opacity:.45}50%{transform:scaleY(1);opacity:1}}"}</style>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <span key={i} style={{ width: 6, height: 34, borderRadius: 3, background: BRAND.green, animation: `bbMicPulse 1s ease-in-out ${i * 0.12}s infinite` }} />
        ))}
      </div>
    );
  }
  return (
    <div style={{ marginTop: 10 }}>
      <canvas ref={canvasRef} data-mic-meter="live" aria-label="Microphone level" style={{ width: "100%", height: 56, display: "block", borderRadius: 14, background: "#FFFFFF", border: "1px solid #E3E0D5" }} />
      {quiet ? <div style={{ color: "#7A4F00", fontSize: 13, marginTop: 6, textAlign: "center" }}><Icon name="speaker" size={18} style={{ marginRight: 6 }} />Speak a bit louder — or move closer to the phone</div> : null}
    </div>
  );
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  unstick = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      Object.values(saved.profiles || {}).forEach((u) => {
        Object.assign(u, { activeTab: "learn", feedback: null, injected: null, currentFlow: null, currentDrillId: "", firstMiss: null, speakTry: null, includeKnown: false, celebrations: [] });
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      /* nothing saved to repair */
    }
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ ...styles.page, padding: 20 }}>
        <div style={styles.card}>
          <h2 style={{ marginTop: 0 }}>Something went wrong</h2>
          <p style={styles.muted}>Your progress is safe. Tap below to go back to Home.</p>
          <button style={{ ...styles.primary, width: "100%" }} onClick={this.unstick}>Get me unstuck</button>
          <p style={{ ...styles.muted, fontSize: 12, marginTop: 14, wordBreak: "break-word" }}>Error (send this to the developer): {String(this.state.error?.message || this.state.error)} · v{APP_VERSION}</p>
        </div>
      </div>
    );
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BaliBahasaApp />
    </AppErrorBoundary>
  );
}

function BaliBahasaApp() {
  // Load once, synchronously, before the first render (no risk of overwriting saved data with defaults).
  const [initial] = useState(loadSaved);
  const [profiles, setProfiles] = useState(() => initial?.profiles || { Tony: blankUser() });
  const [activeProfile, setActiveProfile] = useState(() => initial?.activeProfile || "Tony");
  // Open straight into the last learner; "Switch learner" is on Home (and in Profile).
  const [showProfileManager, setShowProfileManager] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [draftInput, setDraftInput] = useState("");
  const [draftPhrase, setDraftPhrase] = useState({ idn: "", eng: "", note: "" });
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [recording, setRecording] = useState(false);
  const micPeakRef = useRef(0); // loudest sound the visualiser heard while listening
  const micClashRef = useRef(0); // times the mic heard you but recognition got nothing
  const [micPulseOnly, setMicPulseOnly] = useState(() => {
    try {
      return localStorage.getItem(MIC_PULSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [voiceMessage, setVoiceMessage] = useState("");
  const [drillNonce, setDrillNonce] = useState(0);
  const [textRevealed, setTextRevealed] = useState(false);
  const [today, setToday] = useState(todayKey);
  const [audioPlayed, setAudioPlayed] = useState(false);
  const [wordQuery, setWordQuery] = useState("");
  const [wordTopic, setWordTopic] = useState("all");
  const [wordFilter, setWordFilter] = useState("all");
  const [wordLimit, setWordLimit] = useState(40);
  const [openWord, setOpenWord] = useState("");
  const [showAddWord, setShowAddWord] = useState(false);
  const [hintShown, setHintShown] = useState(false);
  const [hintHidden, setHintHidden] = useState([]); // wrong options a hint took away
  const [hintNote, setHintNote] = useState(""); // what Toki says with the hint
  const [rp, setRp] = useState(null); // role-play session (local, not saved)
  const [scene, setScene] = useState(null); // conversation scene in progress (local, not saved)
  const [shadow, setShadow] = useState(null); // shadowing run in progress (local, not saved)
  const shadowTimerRef = useRef(null);
  const shadowRef = useRef(null);
  shadowRef.current = shadow;
  const [backupMessage, setBackupMessage] = useState("");
  const [welcomeName, setWelcomeName] = useState("");
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [practiceInput, setPracticeInput] = useState("");
  const [practiceResult, setPracticeResult] = useState(null);
  const importRef = useRef(null);
  const [installEnv] = useState(() => installEnvironment());
  const installPromptRef = useRef(null); // Android/Chrome install prompt, saved until the button is tapped
  const [canPromptInstall, setCanPromptInstall] = useState(false);
  const [installHidden, setInstallHidden] = useState(() => {
    try {
      const at = localStorage.getItem(INSTALL_DISMISS_KEY);
      return Boolean(at) && Date.now() - Number(at) < INSTALL_SNOOZE_DAYS * 86400000;
    } catch {
      return false;
    }
  });
  const [moveOpen, setMoveOpen] = useState(false);
  const [installStepsOpen, setInstallStepsOpen] = useState(false);
  const [moveCode, setMoveCode] = useState("");
  const [pasteCode, setPasteCode] = useState("");
  const [moveMessage, setMoveMessage] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const recognitionRef = useRef(null);
  const lockRef = useRef(false); // blocks double-submits while feedback is showing
  const timerRef = useRef(null);
  const voiceRef = useRef(null);
  const clipRef = useRef(null); // one shared <audio> for recorded clips
  const clipTimerRef = useRef(null);
  const voiceEnvRef = useRef({ supported: false, ios: false, standalone: false, reason: "" });
  const voiceWatchdogRef = useRef(null);
  const enVoiceRef = useRef(null);
  const shownAtRef = useRef(Date.now()); // when the current question appeared (for answer speed)
  const latest = useRef({}); // always-fresh handlers for delayed callbacks

  const user = { ...blankUser(), ...(profiles[activeProfile] || {}) };
  const levelInfo = levelRoadmap.find((l) => l.level === user.currentLevel) || levelRoadmap[0];
  // The current part of the level. Steps 1–3 work on the part's words and phrases; the Conversation
  // step and Level Test come once, at the end of the last part, and cover the whole level.
  const levelFull = levelContent[levelInfo.level - 1];
  const partCount = levelFull.parts.length;
  const partNo = Math.min(partCount, Math.max(1, user.currentPart || 1));
  const isLastPart = partNo === partCount;
  const lc = { ...levelFull, ...levelFull.parts[partNo - 1] };
  const levelWords = lc.words;
  const levelPhrases = lc.phrases;
  const dailyXp = user.daily?.date === today ? user.daily.xp : 0;
  const dailyGoal = user.dailyGoal || DEFAULT_DAILY_GOAL;
  const goalMetToday = user.lastGoalDate === today;

  /* ---------- welcome moment: Toki greets the learner on the first open of each day ---------- */
  const [splash, setSplash] = useState(null); // null | "in" | "out"
  useEffect(() => {
    // Only when the app opens (not after the welcome form or a profile switch), once a day per learner.
    if (!user.started || (typeof window !== "undefined" && window.__noSplash)) return;
    const key = `${SPLASH_KEY}:${activeProfile}`;
    let seen = "";
    try {
      seen = localStorage.getItem(key) || "";
      localStorage.setItem(key, todayKey());
    } catch {
      /* private mode: show it anyway */
    }
    if (seen !== todayKey()) setSplash("in");
  }, []);
  useEffect(() => {
    if (!splash) return undefined;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const t = setTimeout(() => setSplash(splash === "in" ? "out" : null), splash === "in" ? (reduce ? 3200 : 3800) : 350);
    return () => clearTimeout(t);
  }, [splash]);

  const updateUser = (patch) =>
    setProfiles((prev) => {
      const currentUser = { ...blankUser(), ...(prev[activeProfile] || {}) };
      const resolved = typeof patch === "function" ? patch(currentUser) : patch;
      return { ...prev, [activeProfile]: { ...currentUser, ...(resolved || {}) } };
    });

  /* ---------- effects ---------- */

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: APP_VERSION, profiles, activeProfile, showProfileManager }));
    } catch {
      /* storage unavailable (private mode) — progress lives in memory only */
    }
  }, [profiles, activeProfile, showProfileManager]);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const env = voiceEnvironment();
    voiceEnvRef.current = env;
    setVoiceSupported(Boolean(SR) && env.supported);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    loadAudioManifest();
    // iPhone only lets a page play sound it has "unlocked" with a tap: play a silent clip on the first touch.
    const unlock = () => {
      try {
        if (!clipRef.current) clipRef.current = new window.Audio();
        clipRef.current.src = SILENT_MP3;
        const p = clipRef.current.play();
        if (p && p.catch) p.catch(() => {});
      } catch { /* ignore */ }
      document.removeEventListener("pointerdown", unlock);
    };
    document.addEventListener("pointerdown", unlock);
    // Ask the browser to keep this app's data rather than clearing it when space is low.
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    if ("speechSynthesis" in window) {
      const pickVoice = () => {
        const voices = window.speechSynthesis.getVoices();
        voiceRef.current = voices.find((v) => v.lang === "id-ID") || voices.find((v) => v.lang?.toLowerCase().startsWith("id")) || null;
        // English words get an English voice — Australian first.
        const en = (code) => voices.find((v) => v.lang?.replace("_", "-").toLowerCase() === code);
        enVoiceRef.current = en("en-au") || en("en-gb") || en("en-us") || voices.find((v) => v.lang?.toLowerCase().startsWith("en")) || null;
      };
      pickVoice();
      window.speechSynthesis.onvoiceschanged = pickVoice;
    }
    const tick = () => {
      setToday(todayKey());
      setNowMs(Date.now());
    };
    const interval = setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
      clearTimeout(timerRef.current);
    };
  }, []);

  // New local day (or profile switch): roll the daily counters and check the streak.
  useEffect(() => {
    if (showProfileManager) return;
    updateUser((u) => rolloverPatch(u, today));
  }, [today, activeProfile, showProfileManager]);

  useEffect(() => {
    setDraftInput("");
    setTextRevealed(false);
    setVoiceMessage("");
    setAudioPlayed(false);
    setHintShown(false);
    setHintHidden([]);
    setHintNote("");
    setPracticeOpen(false);
    setPracticeInput("");
    setPracticeResult(null);
    shownAtRef.current = Date.now();
  }, [user.currentDrillId, drillNonce, activeProfile]);

  /* ---------- content ---------- */

  // Your own words: practised both ways, with spaced repetition like everything else.
  const customEntries = useMemo(
    () =>
      (user.phrasebook || [])
        .filter((x) => x.idn && x.eng)
        .map((p) => ({ key: `pb:${p.id}`, id: p.id, custom: true, statsId: `pb-en-${p.id}`, idn: p.idn, eng: p.eng, note: p.note, topicId: "phrasebook", category: "My Words", level: 1 })),
    [user.phrasebook]
  );
  const phrasebookDrills = useMemo(
    () =>
      customEntries.flatMap((p) => {
        const common = { sourceKey: p.key, category: "My Words", topicId: "phrasebook", scenario: "My words", explanation: withNote(`${p.idn} = ${p.eng}`, p.note), breakdown: [[p.idn, p.eng]], level: 1 };
        return [
          { ...common, id: `pb-${p.id}`, type: "typing", instruction: "Say this in Bahasa Indonesia", prompt: p.eng, answers: [p.idn] },
          { ...common, id: `pb-en-${p.id}`, type: "word-id-en", instruction: "Type the English meaning", prompt: p.idn, answers: [p.eng] }
        ];
      }),
    [customEntries]
  );

  const content = useMemo(() => {
    const visible = (d) => user.showMature || !d.ageGate;
    return {
      words: baseContent.words.filter(visible),
      typing: [...baseContent.typing.filter(visible), ...phrasebookDrills],
      builder: baseContent.builder.filter(visible),
      listening: baseContent.listening.filter(visible),
      choice: baseContent.choice.filter(visible),
      speak: baseContent.speak.filter(visible),
      conversation: baseContent.conversation,
      wordStyle: baseContent.wordStyle.filter(visible),
      affix: baseContent.affix,
      frames: baseContent.frames,
      particles: baseContent.particles,
      dialogue: baseContent.dialogue,
      sentence: baseContent.sentence,
      phrasebook: phrasebookDrills
    };
  }, [user.showMature, phrasebookDrills]);

  const allDrills = useMemo(
    () => uniqueBy([...content.words, ...content.typing, ...content.builder, ...content.listening, ...content.choice, ...content.speak, ...content.conversation, ...content.wordStyle, ...content.affix, ...content.frames, ...content.particles, ...content.dialogue, ...content.sentence, ...phrasebookDrills], (d) => d.id),
    [content, phrasebookDrills]
  );
  const drillById = useMemo(() => new Map(allDrills.map((d) => [d.id, d])), [allDrills]);

  // "I know it": these words/phrases are left out of lessons, reviews and weak words.
  const knownSet = useMemo(() => new Set(user.knownKeys || []), [user.knownKeys]);
  const keyOf = (d) => d.sourceKey || d.id;
  const notKnown = (d) => !knownSet.has(keyOf(d));

  // Speaking drills are practice, not graded reviews.
  const dueItems = useMemo(
    () => allDrills.filter((d) => { const s = user.reviewSchedule?.[d.id]; return d.type !== "speak" && s?.nextReview && s.nextReview <= today && !knownSet.has(d.sourceKey || d.id); }),
    [allDrills, user.reviewSchedule, today, knownSet]
  );
  const weakItems = useMemo(() => {
    const wrong = new Set(user.wrongIds);
    return allDrills.filter((d) => wrong.has(d.id) && !knownSet.has(d.sourceKey || d.id));
  }, [allDrills, user.wrongIds, knownSet]);

  // Word bank: every word plus your own, each with a status.
  const bankEntries = useMemo(
    () => [...customEntries, ...wordBankEntries.filter((w) => user.showMature || !w.ageGate)],
    [customEntries, user.showMature]
  );
  // Word status, counting "I know it" words as known.
  const statusOf = (e, stats, memory = user.memory) => {
    const st = wordStatus(e, stats, memory && Object.keys(memory).length ? memory : null);
    return knownSet.has(e.key) && st !== "mastered" ? "known" : st;
  };
  const countKnown = (stats, memory = user.memory) => bankEntries.filter((e) => { const st = statusOf(e, stats, memory); return st === "known" || st === "mastered"; }).length;
  const wordsKnown = useMemo(() => countKnown(user.drillStats || {}),
    [user.drillStats, user.memory, bankEntries, knownSet]);
  const entryByKey = useMemo(() => new Map(bankEntries.map((e) => [e.key, e])), [bankEntries]);

  // Word of the day: a word from your level you don't know yet (stable for the whole day).
  const wotd = useMemo(() => {
    const stats = user.drillStats || {};
    const levelKeys = new Set(levelContent[Math.max(0, Math.min(levelContent.length, user.currentLevel) - 1)].words.map((w) => itemKey(w)));
    const skipped = new Set(user.wotdSkip?.date === today ? user.wotdSkip.keys : []);
    const fresh = (e) => !skipped.has(e.key) && !e.recogniseOnly && !e.ageGate && statusOf(e, stats) !== "mastered" && statusOf(e, stats) !== "known";
    // A word from your level you don't know yet; otherwise any word you don't know yet.
    let pool = wordBankEntries.filter((e) => levelKeys.has(e.key) && fresh(e));
    const pri = new Set(PRIORITY_OPTIONS.filter((o) => (user.priorities || []).includes(o.id)).flatMap((o) => o.topics));
    if (pri.size) {
      const preferred = wordBankEntries.filter((e) => pri.has(e.topicId) && fresh(e));
      if (preferred.length) pool = preferred;
    }
    if (!pool.length) pool = wordBankEntries.filter((e) => !OPTIONAL_TOPIC_IDS.has(e.topicId) && fresh(e));
    if (!pool.length) return null;
    return pool[hashString(`${today}|${activeProfile}|${skipped.size}`) % pool.length];
    // Re-pick only when the day, profile, level or skip list changes — not after every answer.
  }, [today, activeProfile, user.currentLevel, user.wotdSkip, user.priorities]);

  // Today's mission (or yesterday's again, if you didn't get the chance), and yesterday's for Toki's follow-up.
  const missionOn = (day) => {
    if (!MISSIONS.length) return null;
    const retry = user.missionRetry?.date === day ? MISSIONS.find((m) => m.id === user.missionRetry.id) : null;
    return retry || MISSIONS[hashString(`${day}|mission|${activeProfile}`) % MISSIONS.length];
  };
  const mission = missionOn(today);
  const yesterdayKey = addDays(-1, today);
  const missionYesterday = missionOn(yesterdayKey);
  const [missionFollow, setMissionFollow] = useState(null);
  const [homePanel, setHomePanel] = useState(null); // which Home tile is open
  const [topicsView, setTopicsView] = useState("topics"); // Topics tab section
  const [topicSheet, setTopicSheet] = useState(null); // topic whose practice options are open
  const [meView, setMeView] = useState("progress"); // Me tab: progress | settings // { step: "word", how } while answering Toki
  const [heardDraft, setHeardDraft] = useState({ idn: "", eng: "" });
  const [heardNote, setHeardNote] = useState("");
  const doubleXpActive = (user.doubleXpUntil || 0) > nowMs;
  // Support mode: free hints while recent accuracy is low.
  const recent = (user.recentResults || []).slice(-SUPPORT_WINDOW);
  const recentAccuracy = recent.length ? recent.filter(Boolean).length / recent.length : null;
  const adaptiveMode = recent.length >= 8 ? (recentAccuracy >= 0.9 ? "stretch" : recentAccuracy < SUPPORT_THRESHOLD ? "support" : "steady") : "steady";
  const adapt = ADAPTIVE[adaptiveMode];
  const supportMode = adaptiveMode === "support";
  const prioritySet = new Set(PRIORITY_OPTIONS.filter((o) => (user.priorities || []).includes(o.id)).flatMap((o) => o.topics));
  const pickOpts = { memory: user.memory || {}, priority: prioritySet };
  const lessonLen = user.lessonLength || defaultLessonLength(user.dailyGoal || DEFAULT_DAILY_GOAL);
  const sessionLen = user.session?.length || lessonLen;
  const themeBg = (THEMES[user.theme] || THEMES.night).bg;

  // Streak notices show as a small banner that clears itself.
  useEffect(() => {
    if (!user.streakNotice) return undefined;
    const t = setTimeout(() => updateUser({ streakNotice: null }), 7000);
    return () => clearTimeout(t);
  }, [user.streakNotice?.text, activeProfile]);

  // In-app reminder: if the app is open (even in a background tab) at reminder time and today's goal isn't done.
  useEffect(() => {
    if (!user.notifyInApp || showProfileManager || user.lastGoalDate === today || user.notifiedDate === today) return;
    const d = new Date(nowMs);
    const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    if (hhmm < (user.reminderTime || "19:00")) return;
    const left = Math.max(0, dailyGoal - dailyXp);
    const body = user.dayStreak ? `${left} XP to keep your ${user.dayStreak}-day streak ` : `${left} XP to hit today's goal`;
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        const show = () => new Notification("Kawani", { body, tag: "daily-reminder" });
        if (navigator.serviceWorker?.getRegistration) {
          navigator.serviceWorker.getRegistration().then((reg) => (reg ? reg.showNotification("Kawani", { body, tag: "daily-reminder" }) : show())).catch(show);
        } else {
          show();
        }
      }
    } catch {
      /* notifications unavailable */
    }
    updateUser({ notifiedDate: today });
  }, [nowMs, user.notifyInApp, today]);

  const selectedPack = survivalPacks.find((p) => p.id === user.selectedPackId) || survivalPacks[0];

  /* ---------- level stages ---------- */

  const stageStats = (stage, stats = user.drillStats || {}, known = knownSet) => {
    const knownIds = new Set(allDrills.filter((d) => known.has(d.sourceKey || d.id)).map((d) => d.id));
    const correctOnce = (id) => (stats[id]?.correct || 0) >= 1 || knownIds.has(id);
    const measure = (done, total, rate) => ({ done, total, target: total ? Math.max(1, Math.ceil(total * Math.min(0.9, rate * adapt.passScale))) : 0 });
    if (stage === "word-choice") {
      const d = lc.wordDrills.filter((x) => x.type === "word-choice");
      return measure(d.filter((x) => correctOnce(x.id)).length, d.length, STAGE_PASS_RATES[stage]);
    }
    if (stage === "word-typing") {
      let d = lc.wordDrills.filter((x) => x.type === "word-en-id");
      if (!d.length) d = lc.wordDrills.filter((x) => x.type === "word-id-en");
      return measure(d.filter((x) => correctOnce(x.id)).length, d.length, STAGE_PASS_RATES[stage]);
    }
    if (stage === "phrases") {
      const d = lc.phraseDrills.typing;
      return measure(d.filter((x) => correctOnce(x.id) || correctOnce(`builder-${x.sourceKey}`)).length, d.length, STAGE_PASS_RATES[stage]);
    }
    if (stage === "conversation") {
      const d = lc.conversation;
      return measure(d.filter((x) => correctOnce(x.id)).length, d.length, STAGE_PASS_RATES[stage]);
    }
    if (stage === "test") {
      const t = user.levelProgress?.[user.currentLevel]?.test || { asked: 0, correct: 0 };
      return { done: t.asked, total: TEST_LENGTH, target: TEST_LENGTH, correct: t.correct };
    }
    return { done: 0, total: 0, target: 0 };
  };
  const stageComplete = (s) => s.total === 0 || s.done >= s.target;

  const nextStageAfter = (stage, stats, known = knownSet) => {
    for (let i = STAGES.indexOf(stage) + 1; i < STAGES.length; i += 1) {
      const candidate = STAGES[i];
      if (!isLastPart && (candidate === "conversation" || candidate === "test")) return "next-part";
      if (candidate === "test") return "test";
      if (!stageComplete(stageStats(candidate, stats, known))) return candidate;
    }
    return "test";
  };

  const levelFraction = (() => {
    if (user.learningStage === "mastered") return 1;
    if (user.learningStage === "intro" && partNo === 1) return 0;
    // Earlier parts have 3 steps each; the last part has all 5.
    const units = (partCount - 1) * 3 + STAGES.length;
    const idx = Math.max(0, STAGES.indexOf(user.learningStage));
    const s = user.learningStage === "intro" ? { target: 0 } : stageStats(user.learningStage);
    const frac = s.target ? Math.min(1, s.done / s.target) : user.learningStage === "intro" ? 0 : 1;
    return Math.min(1, ((partNo - 1) * 3 + idx + frac) / units);
  })();

  const drillsForStage = (stage) => {
    const pd = lc.phraseDrills;
    if (stage === "word-choice" || stage === "intro") {
      // Once you've recognised a word, switch it to typing the meaning — less tapping, faster recall.
      const stats = user.drillStats || {};
      return lc.wordDrills
        .filter((d) => d.type === "word-choice")
        // Stretch mode fast-tracks straight to producing the word in Bahasa.
        .map((d) => {
          if ((stats[d.id]?.correct || 0) < 1) return d;
          // Recognised once: next time you hear it or say it, rather than picking the English again.
          const listen = drillById.get(`word-listen-${d.sourceKey}`);
          const say = lc.wordDrills.find((x) => x.id === `word-en-id-${d.sourceKey}`);
          const pick = adaptiveMode === "stretch" ? say : hashString(d.id) % 2 ? say || listen : listen || say;
          return pick || lc.wordDrills.find((x) => x.id === `word-id-en-${d.sourceKey}`) || d;
        });
    }
    if (stage === "word-typing") {
      if (adaptiveMode === "stretch") return lc.wordDrills.filter((d) => d.type === "word-en-id"); // recall only
      if (adaptiveMode === "support") return lc.wordDrills; // recognition mixed back in
      const say = lc.wordDrills.filter((d) => d.type === "word-en-id");
      return say.length ? say : lc.wordDrills.filter((d) => d.type !== "word-choice");
    }
    if (stage === "phrases") {
      if (adaptiveMode === "stretch") return [...pd.builder, ...pd.typing];
      if (adaptiveMode === "support") return [...pd.choice, ...pd.listening, ...pd.builder, ...pd.typing];
      return [...pd.choice, ...pd.builder, ...pd.typing];
    }
    if (stage === "conversation") return lc.conversation.length ? lc.conversation : [...pd.listening, ...pd.typing];
    if (stage === "test") {
      // The Level Test covers the whole level, not just the last part.
      const fp = levelFull.phraseDrills;
      const test = [...levelFull.wordDrills.filter((d) => d.type === "word-en-id"), ...fp.typing, ...fp.builder, ...lc.conversation];
      return test.length ? test : lc.wordDrills;
    }
    if (stage === "mastered") {
      return [...content.typing.filter((d) => d.topicId !== "phrasebook" && !OPTIONAL_TOPIC_IDS.has(d.topicId)), ...content.words.filter((d) => d.type === "word-en-id" && !OPTIONAL_TOPIC_IDS.has(d.topicId))];
    }
    return lc.wordDrills;
  };

  // One-pass rounds hide items already done (the item on screen stays visible while its feedback shows).
  const onePass = (list) => {
    const done = new Set(user.passDone || []);
    return list.filter((d) => !done.has(d.id) || d.id === user.currentDrillId);
  };

  const getPool = (flow, stage = user.learningStage) => {
    const list = getPoolRaw(flow, stage);
    return KNOWN_EXEMPT_FLOWS.has(flow) || user.includeKnown ? list : list.filter(notKnown);
  };

  const getPoolRaw = (flow, stage = user.learningStage) => {
    const topic = user.selectedTopicId;
    switch (flow) {
      case "level": {
        const d = drillsForStage(stage);
        return d.length ? d : lc.wordDrills;
      }
      case "review": return dueItems;
      case "weak": return weakItems;
      case "topic": {
        const t = content.typing.filter((d) => d.topicId === topic);
        return t.length ? t : content.listening.filter((d) => d.topicId === topic);
      }
      case "topic-words": return content.words.filter((d) => d.topicId === topic);
      case "topic-builder": return content.builder.filter((d) => d.topicId === topic);
      case "topic-listening": return content.listening.filter((d) => d.topicId === topic);
      case "topic-choice": return content.choice.filter((d) => d.topicId === topic);
      case "pack": return content.typing.filter((d) => selectedPack.topics.includes(d.topicId));
      case "phrasebook": return content.phrasebook;
      case "placement": {
        if (user.placement?.adaptive) return [drillById.get(user.placement.nextId)].filter(Boolean);
        const done = user.placement?.results || {};
        return (user.placement?.items || []).filter((x) => !(x.id in done)).map((x) => drillById.get(x.id)).filter(Boolean);
      }
      case "topic-speak": return content.speak.filter((d) => d.topicId === topic);
      case "topic-flash": return bankEntries.filter((e) => e.topicId === topic).map(makeFlashcard);
      case "dialogue": return content.dialogue.filter((d) => d.dialogueId === user.dialogueFocus);
      case "affix": {
        // Meaning questions until you've got each one right, then building the words too.
        const all = content.affix.filter((d) => !user.affixFocus || d.affixId === user.affixFocus);
        const stats = user.drillStats || {};
        return all.filter((d) => d.type !== "typing" || (stats[d.id.replace("affix-build-", "affix-mean-")]?.correct || 0) >= 1);
      }
      case "flashcards": return onePass((user.flashDeck || []).map((k) => entryByKey.get(k)).filter(Boolean).map(makeFlashcard));
      case "focus": {
        // Starred words, word of the day, or one word from the word bank — one pass, no endless repeats.
        const keys = new Set(user.focusKeys || []);
        return onePass(allDrills.filter((d) => keys.has(d.sourceKey) && (d.id.startsWith("word-") || d.id.startsWith("pb-"))));
      }
      default: return content.typing;
    }
  };

  const pool = getPool(user.currentFlow);
  // Keep showing the answered drill during feedback even if it just left the pool (e.g. a review item answered correctly).
  const injectedDrill = user.injected && user.injected.id === user.currentDrillId ? drillById.get(user.injected.id) : null;
  const rawCurrent = injectedDrill || pool.find((d) => d.id === user.currentDrillId) || (user.feedback ? drillById.get(user.currentDrillId) : null) || pool[0] || null;
  const speakingStyle = user.speakingStyle || "mix";
  const current = useMemo(() => styleDrill(rawCurrent, speakingStyle, drillNonce), [rawCurrent, speakingStyle, drillNonce]);
  // Keep the saved question in step with the one on screen (e.g. after a step finishes and the list changes).
  useEffect(() => {
    if (user.activeTab === "train" && current && !user.feedback && !user.injected && current.id !== user.currentDrillId) {
      updateUser({ currentDrillId: current.id });
    }
  }, [user.activeTab, user.currentDrillId, current?.id, user.feedback, user.injected]);
  const injectedKind = injectedDrill ? user.injected.kind : null;

  // Options/tiles are built when a drill is shown, not at load — fresh distractors every time.
  const currentOptions = useMemo(() => (current && current.type !== "builder" && current.optionSource ? buildOptions(current) : []),
    [current?.id, drillNonce, speakingStyle]);
  const currentTiles = useMemo(() => (current?.type === "builder" ? shuffle(current.tiles || []) : []),
    [current?.id, drillNonce, speakingStyle]);

  // Tap instead of typing? Auto: Levels 1–2 (and the assessment) until a word has stuck; never in Stretch mode.
  const wantsTap = (d) => {
    if (!d || !["word-id-en", "word-en-id", "typing"].includes(d.type)) return false;
    const style = user.answerStyle || "auto";
    if (style === "type") return false;
    if (style === "tap" || user.currentFlow === "placement") return true;
    if ((user.currentLevel || 1) > TAP_MAX_LEVEL) return false; // Levels 1–2 tap, even in Stretch mode
    const m = user.memory?.[d.statsId || d.id];
    return !(m && m.s >= MEMORY_KNOWN_DAYS && (m.days ?? 2) >= 2);
  };
  // How a typing question is answered by tapping — fixed for as long as the question is on screen.
  const tapPres = useMemo(() => {
    const d = current;
    if (!wantsTap(d)) return null;
    const answer = d.answers[0];
    const single = !/\s/.test(answer.trim());
    if (d.type === "word-id-en") {
      const engPool = allWords.filter((w) => !w.ageGate && !d.answers.some((a) => normalize(a) === normalize(w.eng)) && normalize(w.idn) !== normalize(d.prompt)).map((w) => w.eng);
      return { kind: "pick-en", options: shuffle([answer, ...similarChoices(answer, shuffle(engPool).slice(0, 60))]) };
    }
    if (d.gap) {
      // Fill the gap: choose the missing word from four that look alike.
      const idnPool = allWords.filter((w) => !w.ageGate && !w.display && !OPTIONAL_TOPIC_IDS.has(w.topicId) && !d.answers.some((a) => normalize(a) === normalize(w.idn))).map((w) => w.idn);
      return { kind: "pick-id", options: shuffle([answer, ...similarChoices(answer, idnPool)]) };
    }
    if (d.topicId === AFFIX_TOPIC_ID) {
      const affixWords = WORD_BUILDING.flatMap((p) => p.examples.map((e) => e[2]));
      if (single && answer.length <= 10 && Math.random() < 0.5) return { kind: "spell", tiles: letterTiles(answer) };
      return { kind: "pick-id", options: shuffle([answer, ...similarChoices(answer, affixWords)]) };
    }
    if (d.type === "word-en-id") {
      if (single && answer.length <= 8 && Math.random() < 0.45) return { kind: "spell", tiles: letterTiles(answer) };
      const alsoForms = new Set(d.answers.map(normalize));
      const idnPool = allWords.filter((w) => !w.ageGate && !OPTIONAL_TOPIC_IDS.has(w.topicId) && normalize(w.eng) !== normalize(d.prompt) && !alsoForms.has(normalize(w.idn))).map((w) => w.idn);
      return { kind: "pick-id", options: shuffle([answer, ...similarChoices(answer, idnPool)]) };
    }
    // Phrases: build from word tiles (with two spare words from other phrases).
    if (!single) {
      const spare = shuffle(allPhrases.filter((ph) => ph.topicId === d.topicId).flatMap((ph) => String(ph.idn).split(/\s+/))).slice(0, 8);
      return { kind: "tiles", tiles: wordTiles(answer, spare) };
    }
    return answer.length <= 10 ? { kind: "spell", tiles: letterTiles(answer) } : { kind: "pick-id", options: shuffle([answer, ...similarChoices(answer, allWords.map((w) => w.idn))]) };
  }, [current?.id, drillNonce, user.answerStyle, user.currentFlow, speakingStyle]);

  /* ---------- audio ---------- */

  const playSound = (type, volume = 0.45) => {
    if (user.muted) return;
    try {
      const audio = new Audio(`/sounds/${type}.mp3`);
      audio.volume = volume;
      audio.play().catch(() => {});
    } catch { /* ignore */ }
  };
  const buzz = (pattern) => {
    try { if (!user.muted && navigator.vibrate) navigator.vibrate(pattern); } catch { /* ignore */ }
  };
  // lang: "id" (default) or "en" — English is read with an English voice and accent.
  const stopClips = () => {
    const el = clipRef.current;
    if (el) { el.onended = null; el.onerror = null; el.onloadedmetadata = null; try { el.pause(); } catch { /* ignore */ } }
    clearTimeout(clipTimerRef.current);
  };
  // Play recorded clips in order; if the phone refuses (or a file is missing), read it with the phone's voice instead.
  const playClips = (urls, speed, fallback) => {
    stopClips();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    if (!clipRef.current) clipRef.current = new window.Audio();
    const el = clipRef.current;
    let i = 0;
    let failed = false;
    const fail = () => { if (failed) return; failed = true; stopClips(); fallback(); };
    const next = () => {
      if (i >= urls.length) return;
      el.src = urls[i++];
      el.defaultPlaybackRate = speed;
      el.playbackRate = speed;
      try { el.preservesPitch = true; el.webkitPreservesPitch = true; } catch { /* ignore */ }
      el.onended = () => { clipTimerRef.current = setTimeout(next, urls.length > 1 ? 350 : 0); };
      el.onerror = fail;
      // A clip this short has no speech in it (the voice service sometimes returns silence for one tiny word).
      el.onloadedmetadata = () => { if (Number.isFinite(el.duration) && el.duration > 0 && el.duration < 0.4) fail(); };
      const p = el.play();
      if (p && p.catch) p.catch((e) => { if (e?.name !== "AbortError") fail(); });
    };
    next();
  };
  // gender: a scene character's own voice; otherwise the learner's chosen voice.
  const speak = (text, rate = NORMAL_RATE, lang = "id", gender) => {
    if (!text) return;
    if (lang === "id" && !user.phoneVoice) {
      const urls = audioClips(text, gender || user.voiceGender);
      if (urls) {
        setAudioPlayed(true);
        playClips(urls, rate <= SLOW_RATE ? 0.7 : 1, () => speakWithPhone(text, rate, lang, gender));
        return;
      }
    }
    speakWithPhone(text, rate, lang, gender);
  };
  const speakWithPhone = (text, rate = NORMAL_RATE, lang = "id", gender) => {
    if (!("speechSynthesis" in window) || !text) return;
    stopClips();
    if (lang === "id") setAudioPlayed(true);
    const synth = window.speechSynthesis;
    const voice = lang === "en" ? enVoiceRef.current : voiceRef.current;
    const make = (chunk, r) => {
      const u = new SpeechSynthesisUtterance(chunk);
      u.lang = lang === "en" ? voice?.lang || "en-AU" : "id-ID";
      try {
        if (voice) u.voice = voice;
      } catch {
        /* fall back to the lang setting */
      }
      u.rate = r;
      if (gender) u.pitch = gender === "male" ? 0.8 : 1.15;
      return u;
    };
    // Slow mode: many phones barely change speed (some voices ignore it), so read phrases
    // one word at a time — each word is its own utterance, which leaves a clear gap between words.
    const slow = rate <= SLOW_RATE;
    const lines = String(text).split("\n").filter(Boolean);
    const words = String(text).replace(/[?.!,;:]+/g, " ").split(/\s+/).filter(Boolean);
    let queue;
    if (lines.length > 1) {
      // A dialogue: one utterance per line, alternating a lower and a higher voice so you can tell speakers apart.
      queue = lines.map((line, i) => {
        const u = make(line, slow ? SLOW_WORD_RATE + 0.1 : rate);
        u.pitch = i % 2 ? 1.35 : 0.8;
        return u;
      });
    } else queue = slow && words.length > 1 ? words.map((w) => make(w, SLOW_WORD_RATE)) : [make(text, rate)];
    const busy = synth.speaking || synth.pending;
    synth.cancel();
    const play = () => queue.forEach((u) => synth.speak(u));
    // iPhone sometimes drops speech queued straight after cancel(); give it a moment.
    if (busy) setTimeout(play, 80);
    else play();
  };

  useEffect(() => {
    if (user.activeTab !== "train" || !current || user.feedback) return;
    if (current.type === "listening" || current.type === "speak") speak(current.prompt, current.lines ? DIALOGUE_RATE : NORMAL_RATE);
    // Indonesian on screen is read out too, so you rarely need to tap play (turn off in Settings).
    else if (user.autoPlayPrompt !== false && (current.type === "word-choice" || current.type === "word-id-en")) speak(current.prompt);
    else if (user.autoPlayPrompt !== false && current.type === "conversation" && current.theySay) speak(current.theySay);
  }, [current?.id, drillNonce, user.activeTab]);

  /* ---------- flow control ---------- */

  const clearTimer = () => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  // extra: state needed by the flow (e.g. focusKeys, flashDeck) — applied before the pool is read.
  const startFlow = (flow, stage, extra = {}) => {
    clearTimer();
    lockRef.current = false;
    let st = stage || user.learningStage;
    const saved = { focusKeys: user.focusKeys, flashDeck: user.flashDeck, passDone: user.passDone, currentDrillId: user.currentDrillId, includeKnown: user.includeKnown };
    Object.assign(user, { passDone: [], currentDrillId: "", includeKnown: false }, extra);
    let p = getPool(flow, st);
    let includeKnown = false;
    let skippedNote = "";
    // Every item in this step is marked "I know it": move on to the next step that still has something to learn.
    if (!p.length && flow === "level" && STAGES.includes(st) && st !== "test") {
      let next = st;
      while (!p.length && next !== "test") {
        next = STAGES[STAGES.indexOf(next) + 1];
        p = getPool(flow, next);
      }
      if (p.length) {
        skippedNote = `✓ You already know everything in ${STAGE_LABELS[st]} — moving on to ${STAGE_LABELS[next]}.`;
        st = next;
      }
    }
    // Still nothing because it's all marked known: practise those anyway rather than refusing.
    if (!p.length && flow !== "review" && flow !== "weak") {
      const raw = getPoolRaw(flow, st);
      if (raw.length) {
        p = raw;
        includeKnown = true;
        skippedNote = flow === "level" ? "✓ You've marked everything here as known — this checks you really do know it." : "✓ You've marked all of these as known — practising them anyway.";
      }
    }
    Object.assign(user, saved);
    if (skippedNote) {
      setKnownNote(skippedNote);
      setTimeout(() => setKnownNote(""), 5000);
    }
    if (!p.length) {
      const explanation = flow === "review" ? "No reviews due — come back tomorrow." : flow === "weak" ? "No weak items right now. Nice work." : "Try another topic or mode.";
      updateUser({ feedback: { ok: flow === "review" || flow === "weak", text: "Nothing to practise here", explanation } });
      return;
    }
    let first = chooseNext(p, user.drillStats, null, user.reviewSchedule, flow === "review", [], pickOpts);
    // Today's lesson: plan its length and how much revision it holds, and open with the most-forgotten review.
    const planned = flow === "level" && st !== "test";
    const dueCount = planned ? dueItems.filter((x) => x.topicId !== "phrasebook" && notKnown(x)).length : 0;
    const reviewTarget = planned ? Math.min(dueCount, Math.round(lessonLen * REVIEW_SHARE[adaptiveMode])) : 0;
    const warmUp = reviewTarget ? pickDueReview(new Set()) : null;
    if (warmUp) first = warmUp;
    const plan = { length: flow === "level" && st !== "test" ? lessonLen : SESSION_LENGTH, reviewTarget, reviews: warmUp ? 1 : 0 };
    const levelPatch = {};
    if (flow === "level" && st === "test" && !user.levelProgress?.[user.currentLevel]?.test) {
      levelPatch.levelProgress = { ...user.levelProgress, [user.currentLevel]: { ...(user.levelProgress?.[user.currentLevel] || {}), test: { asked: 0, correct: 0 } } };
    }
    updateUser({ ...levelPatch, passDone: [], ...extra, includeKnown, activeTab: "train", currentFlow: flow, learningStage: st, currentDrillId: first.id, feedback: null, firstMiss: null, speakTry: null, lastCorrectAnswer: "", builderAnswer: [], session: blankSession(plan), combo: 0, injected: warmUp ? { id: warmUp.id, kind: "review" } : null, lastInjectAt: warmUp ? 0 : -1 });
    setDrillNonce((n) => n + 1);
    setDraftInput("");
  };

  // Share of this level's words you already know (from earlier levels, placement, or "I know it").
  const levelKnownShare = () => {
    if (!levelWords.length) return 0;
    const known = levelWords.filter((w) => {
      const k = itemKey(w);
      if (knownSet.has(k)) return true;
      const e = entryByKey.get(k) || bankEntries.find((b) => normalize(b.idn) === normalize(w.idn) && b.eng === w.eng);
      const st = e ? statusOf(e, user.drillStats || {}) : "new";
      return st === "known" || st === "mastered";
    }).length;
    return known / levelWords.length;
  };

  // Multiple choice is the weakest way to remember words: skip it if you already know most of them.
  const startLevel = (opts = {}) => {
    let st = user.learningStage === "intro" ? "word-choice" : user.learningStage;
    if (st === "word-choice" && (opts.skipChoice || levelKnownShare() >= ADAPT_SKIP_KNOWN)) {
      startFlow("level", "word-typing");
      return;
    }
    startFlow("level", st);
  };

  const exitTraining = () => {
    clearTimer();
    lockRef.current = false;
    updateUser({ activeTab: "learn", feedback: null, builderAnswer: [] });
  };

  // Something you've already got right, in a style you haven't used lately (listening, speaking, building, typing…).
  // Sentence frames unlocked at your level: new ones first (heard before said), then the least practised.
  const pickFrame = (avoid) => {
    const stats = user.drillStats || {};
    const lvl = user.currentLevel || 1;
    const cands = (content.frames || []).filter((d) => d.level <= lvl && !avoid.has(d.id) && notKnown(d));
    if (!cands.length) return null;
    const heardOk = (d) => (stats[`frame-hear-${d.frameId}-${d.sourceKey.split("-").pop()}`]?.correct || 0) >= 1;
    const score = (d) => (stats[d.id]?.correct || 0) * 10 + (d.type === "typing" && !heardOk(d) ? 5 : 0) + d.level;
    const ranked = [...cands].sort((a, b) => score(a) - score(b));
    const top = ranked.slice(0, 6);
    return top[Math.floor(Math.random() * top.length)];
  };

  // How locals talk: a particle you haven't met yet first, then the least practised.
  const pickParticle = (avoid) => {
    const stats = user.drillStats || {};
    const lvl = user.currentLevel || 1;
    const cands = (content.particles || []).filter((d) => d.level <= lvl && !avoid.has(d.id) && notKnown(d));
    if (!cands.length) return null;
    const metParticle = (pid) => Object.keys(stats).some((id) => id.startsWith(`particle-feel-${pid}-`));
    // Hear how a particle sounds before you're asked to pick it.
    const score = (d) => (stats[d.id]?.correct || 0) * 10 + (d.type === "choice" && !metParticle(d.particleId) ? 8 : 0) + (metParticle(d.particleId) ? 2 : 0);
    const ranked = [...cands].sort((a, b) => score(a) - score(b));
    const top = ranked.slice(0, 5);
    return top[Math.floor(Math.random() * top.length)];
  };

  const pickStyleSwitch = (avoid) => {
    const stats = user.drillStats || {};
    const learned = new Set();
    Object.entries(stats).forEach(([id, st]) => { if ((st.correct || 0) >= 1) { const d = drillById.get(id); if (d) learned.add(keyOf(d)); } });
    if (!learned.size) return null;
    const levelKeys = new Set([...lc.wordDrills, ...Object.values(lc.phraseDrills).flat()].map(keyOf));
    const cands = allDrills.filter((d) => learned.has(keyOf(d)) && d.type !== "conversation" && d.topicId !== AFFIX_TOPIC_ID && !d.lines && !avoid.has(d.id) && notKnown(d) && !OPTIONAL_TOPIC_IDS.has(d.topicId));
    if (!cands.length) return null;
    const used = user.session?.types || [];
    const lastTypes = new Set([current?.type, ...used.slice(-2)].map((t) => STYLE_NAMES[t]));
    const count = (t) => used.filter((x) => STYLE_NAMES[x] === STYLE_NAMES[t]).length;
    // Stretch mode: recall and speaking rather than tapping.
    // Mix in listening, speaking and producing; multiple choice and "type the meaning" only in Support mode.
    const passive = (t) => STYLE_NAMES[t] === "multiple choice" || STYLE_NAMES[t] === "type the meaning";
    const styles = [...new Set(cands.map((d) => d.type))].filter((t) => !lastTypes.has(STYLE_NAMES[t]) && !(adaptiveMode !== "support" && passive(t)));
    if (!styles.length) return null;
    // Least-used style this lesson first; ties broken at random.
    const minUse = Math.min(...styles.map(count));
    const pickStyles = styles.filter((t) => count(t) === minUse);
    const type = pickStyles[Math.floor(Math.random() * pickStyles.length)];
    const mem = user.memory || {};
    const ofType = cands.filter((d) => d.type === type);
    // This level's items first, then ones you haven't tried in this style, then the most-forgotten.
    const score = (d) => (levelKeys.has(keyOf(d)) ? 0 : 2) + (stats[d.id]?.seen ? 1 : 0) + retrievability(mem[d.id], today) + Math.random() * 0.5;
    return ofType.sort((a, b) => score(a) - score(b))[0] || null;
  };

  // Words the memory model says you know (or you marked "I know it") — the only words allowed around a sentence's gap.
  const knownTokens = useMemo(() => {
    const set = new Set();
    bankEntries.forEach((e) => {
      const st = statusOf(e, user.drillStats || {});
      if (st === "known" || st === "mastered" || knownSet.has(e.key)) normalize(e.idn).split(" ").forEach((t) => set.add(t));
    });
    return set;
  }, [user.drillStats, user.memory, bankEntries, knownSet]);

  // A known word's next sentence (1st any time, then spaced out over the following weeks),
  // only when every other word in the sentence is known too.
  const pickSentence = (avoid) => {
    const stats = user.drillStats || {};
    const mem = user.memory || {};
    const isKnown = (t) => knownTokens.has(t) || FREE_TOKENS.has(t) || /^\d+$/.test(t) || (t.endsWith("nya") && knownTokens.has(t.slice(0, -3))) || knownTokens.has(CASUAL_TO_STANDARD.get(t));
    const cands = [];
    bankEntries.forEach((e) => {
      const st = statusOf(e, stats);
      if (st !== "known" && st !== "mastered") return;
      const drills = SENTENCES_BY_WORD.get(e.key, content.sentence);
      if (!drills.length) return;
      const done = new Set(drills.filter((d) => (stats[d.id]?.correct || 0) >= 1).map((d) => d.sentenceIdx));
      const k = done.size;
      if (k >= drills.length) return;
      const next = drills.find((d) => !done.has(d.sentenceIdx));
      if (!next || avoid.has(next.id)) return;
      const last = drills.map((d) => mem[d.id]?.last).filter(Boolean).sort().pop();
      if (k > 0 && last && daysBetween(last, today) < SENTENCE_GAP_DAYS[Math.min(k, SENTENCE_GAP_DAYS.length - 1)]) return;
      const toks = [...next.sentenceToks];
      const at = toks.findIndex((t, j) => next.targetToks.every((x, q) => toks[j + q] === x));
      if (at >= 0) toks.splice(at, next.targetToks.length);
      if (toks.every(isKnown)) cands.push({ d: next, k });
    });
    if (!cands.length) return null;
    // Avoid the same sentence frame twice in a lesson ("Ada ___?" for every food).
    const usedFrames = new Set(content.sentence.filter((d) => avoid.has(d.id)).map((d) => d.prompt));
    const fresh = cands.filter((c) => !usedFrames.has(c.d.prompt));
    const pickFrom = fresh.length ? fresh : cands;
    const minK = Math.min(...pickFrom.map((c) => c.k)); // first sentences before later ones
    const pool = pickFrom.filter((c) => c.k === minK);
    return pool[Math.floor(Math.random() * pool.length)].d;
  };

  // Word order from the first lesson: a short phrase made of words you've met (at most one new word).
  const pickEarlyBuilder = (avoid) => {
    const stats = user.drillStats || {};
    const met = new Set();
    const addWords = (w) => normalize(w.idn).split(" ").forEach((t) => t && met.add(t));
    levelContent.slice(0, Math.max(0, (user.currentLevel || 1) - 1)).forEach((l) => l.words.forEach(addWords));
    lc.words.forEach((w) => {
      const k = itemKey(w);
      if (["word-choice-", "word-en-id-", "word-id-en-"].some((pre) => stats[pre + k]?.seen)) addWords(w);
    });
    // Any level's short phrases count, as long as you've met the words (this level's come first).
    const levelIds = new Set((lc.phraseDrills.builder || []).map((d) => d.id));
    const cands = allDrills
      .filter((d) => d.type === "builder" && !avoid.has(d.id) && notKnown(d) && !OPTIONAL_TOPIC_IDS.has(d.topicId) && !d.ageGate && (d.tiles || []).length >= 2 && (d.tiles || []).length <= BUILD_MAX_TILES)
      .map((d) => {
        const toks = normalize(d.answers[0]).split(" ").filter(Boolean);
        return { d, unseen: toks.filter((t) => !met.has(t)).length, done: stats[d.id]?.correct || 0, len: toks.length, here: levelIds.has(d.id) ? 0 : 1 };
      })
      .filter((x) => x.unseen <= 1 && x.unseen < x.len);
    if (!cands.length) return null;
    // Phrases you know every word of first, then ones you haven't built yet, shorter first.
    cands.sort((a, b) => a.unseen - b.unseen || a.done - b.done || a.here - b.here || a.len - b.len || Math.random() - 0.5);
    return cands[0].d;
  };

  // Word building: first "what does it mean?" for each example, then "build it yourself"; least practised first.
  const pickAffix = (avoid) => {
    const stats = user.drillStats || {};
    const mem = user.memory || {};
    const list = (lc.affixDrills || []).filter((d) => !avoid.has(d.id) && notKnown(d) && (d.type !== "typing" || (stats[d.id.replace("affix-build-", "affix-mean-")]?.correct || 0) >= 1));
    if (!list.length) return null;
    // Finish meeting one pattern before starting the next.
    const order = (lc.affixes || []).map((p) => p.id);
    const score = (d) => (stats[d.id]?.correct || 0) * 2 + retrievability(mem[d.id], today) + order.indexOf(d.affixId) * 0.6 + Math.random() * 0.8;
    return list.sort((a, b) => score(a) - score(b))[0];
  };

  // The most-forgotten review that's due (lowest predicted recall).
  const pickDueReview = (avoid) => {
    const mem = user.memory || {};
    const due = dueItems.filter((x) => x.topicId !== "phrasebook" && x.type !== "speak" && notKnown(x) && !avoid.has(x.id));
    return due.sort((a, b) => retrievability(mem[a.id], today) - retrievability(mem[b.id], today))[0] || null;
  };

  // In level sessions, mix in reviews, other styles, a level-test checkpoint or a speaking drill.
  const pickInjection = (recentIds) => {
    if (user.currentFlow !== "level") return null;
    const n = user.session?.answered || 0;
    if (!n || user.lastInjectAt === n) return null;
    const st = user.learningStage;
    const avoid = new Set([current?.id, ...recentIds]);
    const pickFrom = (list) => { const l = list.filter((d) => !avoid.has(d.id) && notKnown(d)); return l.length ? l[Math.floor(Math.random() * l.length)] : null; };
    // Dialogues: the second question about the same dialogue comes straight after the first.
    if (user.injected?.kind === "dialogue" && current?.dialogueId) {
      const asked = user.session?.dialogueIds || [];
      const next = (lc.dialogueDrills || []).find((d) => d.dialogueId === current.dialogueId && d.id !== current.id && !asked.includes(d.id));
      if (next) return { drill: next, kind: "dialogue" };
    }
    const checkpoints = user.levelProgress?.[user.currentLevel]?.checkpoints || 0;
    if ((st === "phrases" || st === "conversation") && checkpoints < MAX_CHECKPOINTS && n % CHECKPOINT_EVERY === 0) {
      const d = pickFrom(drillsForStage("test"));
      if (d) return { drill: d, kind: "checkpoint" };
    }
    if ((st === "phrases" || st === "conversation" || st === "mastered") && n % SPEAK_EVERY === 0) {
      const d = pickFrom(st === "mastered" ? content.speak.filter((x) => !OPTIONAL_TOPIC_IDS.has(x.topicId)) : lc.phraseDrills.speak);
      if (d) return { drill: d, kind: "speak" };
    }
    if (st !== "test" && n % SPOT_CHECK_EVERY === 0) {
      // "Still know it?" — a word you marked "I know it", not checked for a week.
      const stale = (user.knownKeys || []).filter((k) => !user.spotChecks?.[k] || daysBetween(user.spotChecks[k], today) >= SPOT_CHECK_DAYS);
      if (stale.length) {
        const key = stale[Math.floor(Math.random() * stale.length)];
        const cands = allDrills.filter((d) => keyOf(d) === key && d.type !== "speak");
        const pref = ["word-en-id", "typing", "word-id-en", "listening", "word-choice", "choice"];
        const d = pref.map((t) => cands.find((x) => x.type === t)).find(Boolean);
        if (d && !avoid.has(d.id)) return { drill: d, kind: "spotcheck" };
      }
    }
    const sess = user.session || blankSession();
    // Revision spread evenly through the lesson (planned when it started).
    const len = sess.length || SESSION_LENGTH;
    // Each kind keeps pace with its share of the lesson, catching up if another kind took its turn.
    const reviewBehind = (sess.reviews || 0) < Math.min(sess.reviewTarget || 0, Math.ceil(((n + 1) * (sess.reviewTarget || 0)) / len));
    const styleBehind = (sess.styled || 0) < Math.floor(n / STYLE_EVERY);
    const lastKind = user.injected?.kind;
    if (st !== "test" && reviewBehind && !(styleBehind && lastKind === "review")) {
      const d = pickDueReview(avoid);
      if (d) return { drill: d, kind: "review" };
    }
    // Words you know, tested in real sentences (fill the gap / listen and understand).
    if (st !== "test" && (sess.sentenced || 0) < Math.floor(n / SENTENCE_EVERY) && lastKind !== "sentence") {
      const d = pickSentence(avoid);
      if (d) return { drill: d, kind: "sentence" };
    }
    // How locals really talk (from Level 2): particles and fillers.
    if (st !== "test" && (user.currentLevel || 1) >= 2 && (sess.particled || 0) < Math.floor(n / PARTICLE_EVERY) && lastKind !== "particle") {
      const d = pickParticle(avoid);
      if (d) return { drill: d, kind: "particle" };
    }
    // Sentence frames from Level 1: every new word becomes something you can say.
    if (st !== "test" && (sess.framed || 0) < Math.floor(n / FRAME_EVERY) && lastKind !== "frame") {
      const d = pickFrame(avoid);
      if (d) return { drill: d, kind: "frame" };
    }
    // Steps 1–2: put words in order from the first lesson, not just at the Phrases step.
    if ((st === "word-choice" || st === "word-typing") && (sess.built || 0) < Math.floor(n / BUILD_EVERY) && lastKind !== "builder") {
      const d = pickEarlyBuilder(avoid);
      if (d) return { drill: d, kind: "builder" };
    }
    if (st !== "test" && styleBehind && lastKind !== "style") {
      const d = pickStyleSwitch(avoid);
      if (d) return { drill: d, kind: "style" };
    }
    if ((st === "phrases" || st === "conversation" || st === "mastered") && (lc.dialogueDrills || []).length && (sess.dialogues || 0) < Math.floor(n / DIALOGUE_EVERY) && lastKind !== "dialogue") {
      const stats = user.drillStats || {};
      const mem = user.memory || {};
      const firstQs = (lc.dialogueDrills || []).filter((d) => d.id.endsWith("-q1") && !avoid.has(d.id));
      // New dialogues first, then the one you're most likely to have forgotten.
      const d = firstQs.sort((a, b) => (stats[a.id]?.seen ? 1 : 0) - (stats[b.id]?.seen ? 1 : 0) || retrievability(mem[a.id], today) - retrievability(mem[b.id], today))[0];
      if (d) return { drill: d, kind: "dialogue" };
    }
    // Word building (from Level 2): about one question in five.
    if (st !== "test" && (lc.affixDrills || []).length && (sess.affixed || 0) < Math.floor(n / AFFIX_EVERY) && lastKind !== "affix") {
      const d = pickAffix(avoid);
      if (d) return { drill: d, kind: "affix" };
    }
    if (st !== "test" && !sess.reviewTarget && n % adapt.reviewEvery === 0) {
      const d = pickDueReview(avoid); // reviews that fell due during the lesson
      if (d) return { drill: d, kind: "review" };
    }
    if (st !== "test" && n % adapt.weakEvery === 0) {
      const d = pickFrom(weakItems.filter((x) => x.type !== "speak"));
      if (d) return { drill: d, kind: "weak" };
    }
    return null;
  };

  const nextDrill = () => {
    clearTimer();
    lockRef.current = false;
    const onePassFlow = ONE_PASS_FLOWS.has(user.currentFlow);
    const passDone = onePassFlow && current ? Array.from(new Set([...(user.passDone || []), current.id])) : user.passDone || [];
    let freshPool = getPool(user.currentFlow);
    if (onePassFlow) {
      freshPool = freshPool.filter((d) => !passDone.includes(d.id));
      if (!freshPool.length) {
        // Round finished — show the summary instead of starting over.
        showSessionSummary({ passDone });
        return;
      }
    }
    const recentIds = [current?.id, ...(user.recentIds || [])].filter(Boolean).slice(0, Math.max(0, Math.min(8, freshPool.length - 2)));
    const inj = pickInjection(recentIds);
    if (inj) {
      const sess = user.session || blankSession();
      updateUser({ activeTab: "train", currentDrillId: inj.drill.id, injected: { id: inj.drill.id, kind: inj.kind }, lastInjectAt: sess.answered || 0, builderAnswer: [], feedback: null, firstMiss: null, speakTry: null, lastCorrectAnswer: "", recentIds,
        session: { ...sess, reviews: (sess.reviews || 0) + (inj.kind === "review" ? 1 : 0), styled: (sess.styled || 0) + (inj.kind === "style" ? 1 : 0), affixed: (sess.affixed || 0) + (inj.kind === "affix" ? 1 : 0),
          built: (sess.built || 0) + (inj.kind === "builder" ? 1 : 0),
          sentenced: (sess.sentenced || 0) + (inj.kind === "sentence" ? 1 : 0),
          framed: (sess.framed || 0) + (inj.kind === "frame" ? 1 : 0),
          particled: (sess.particled || 0) + (inj.kind === "particle" ? 1 : 0),
          dialogues: (sess.dialogues || 0) + (inj.kind === "dialogue" && inj.drill.id.endsWith("-q1") ? 1 : 0),
          dialogueIds: inj.kind === "dialogue" ? [...(sess.dialogueIds || []), inj.drill.id] : sess.dialogueIds || [] } });
      setDrillNonce((x) => x + 1);
      setDraftInput("");
      return;
    }
    const next = chooseNext(freshPool, user.drillStats, current?.id, user.reviewSchedule, user.currentFlow === "review", recentIds, pickOpts);
    if (!next) {
      const done = user.currentFlow === "review" ? "Reviews done for today " : user.currentFlow === "weak" ? "No weak items left " : "Nothing left here";
      updateUser({ activeTab: "learn", feedback: { ok: true, text: done, explanation: "Continue your level path or pick a topic." } });
      return;
    }
    updateUser({ activeTab: "train", currentDrillId: next.id, injected: null, builderAnswer: [], feedback: null, firstMiss: null, speakTry: null, lastCorrectAnswer: "", recentIds, passDone });
    setDrillNonce((n) => n + 1);
    setDraftInput("");
  };

  const completeLevel = () => {
    clearTimer();
    lockRef.current = false;
    const completedLevel = user.currentLevel;
    const isLast = completedLevel >= levelRoadmap.length;
    const nextLevel = isLast ? completedLevel : completedLevel + 1;
    updateUser({
      activeTab: "level-complete",
      completedLevels: Array.from(new Set([...(user.completedLevels || []), completedLevel])),
      currentLevel: nextLevel,
      lastUnlocked: { completedLevel, nextLevel, isLast, learnedWords: levelWords.slice(0, 10).map((w) => w.idn), wordCount: levelWords.length, phraseCount: levelPhrases.length },
      learningStage: isLast ? "mastered" : "intro",
      currentPart: 1,
      lastTestFailed: false,
      currentFlow: "level",
      coins: user.coins + LEVEL_COMPLETE_COINS,
      session: blankSession(),
      feedback: null,
      lastCorrectAnswer: ""
    });
    playSound("level-up");
    buzz([60, 40, 60, 40, 120]);
  };

  const showSessionSummary = (patch = {}) => {
    clearTimer();
    lockRef.current = false;
    const s = user.session || blankSession();
    const accuracy = s.answered ? s.correct / s.answered : 0;
    const bonus = accuracy >= 0.8 ? SESSION_BONUS_COINS : 0;
    updateUser({ ...patch, activeTab: "session-summary", lastSession: { ...s, accuracy, bonus, flow: user.currentFlow }, coins: user.coins + bonus, session: blankSession(), feedback: null, firstMiss: null });
    playSound("level-up");
  };

  // Called after feedback: decides between test result, session summary, or next drill.
  const advance = () => {
    clearTimer();
    // Celebrations wait until the level check is over, so they don't interrupt it.
    if (user.celebrations?.length && user.currentFlow !== "placement") {
      lockRef.current = false;
      updateUser({ activeTab: "celebrate", celebrateReturn: "train" });
      playSound("level-up");
      return;
    }
    if (user.currentFlow === "level" && user.learningStage === "test") {
      const t = user.levelProgress?.[user.currentLevel]?.test;
      if (t && t.asked >= TEST_LENGTH) {
        const fails = user.levelProgress?.[user.currentLevel]?.testFails || 0;
        const needed = testNeeded(fails);
        if (t.correct >= needed) {
          completeLevel();
          return;
        }
        lockRef.current = false;
        updateUser({
          activeTab: "learn",
          levelProgress: { ...user.levelProgress, [user.currentLevel]: { ...(user.levelProgress?.[user.currentLevel] || {}), test: { asked: 0, correct: 0 }, testFails: fails + 1 } },
          feedback: { ok: false, text: `Level test: ${t.correct}/${TEST_LENGTH}`, explanation: `So close. Fix the questions you missed, then retake the test — next time you need ${testNeeded(fails + 1)}/${TEST_LENGTH}.` },
          lastTestFailed: true,
          session: blankSession()
        });
        return;
      }
      nextDrill(); // no session break in the middle of a test
      return;
    }
    if (user.currentFlow === "placement" && user.placement?.adaptive) {
      const pl = assessStep(user.placement, current.id, Boolean(user.placement.results?.[current.id]));
      const next = pl.done ? null : pickAssessItem(pl, pl.cur);
      if (!next) {
        finishAssessment(pl);
        return;
      }
      clearTimer();
      lockRef.current = false; // ready for the next answer
      updateUser({ placement: { ...pl, nextId: next.id }, currentDrillId: next.id, feedback: null, firstMiss: null, speakTry: null, builderAnswer: [], injected: null, lastCorrectAnswer: "" });
      return;
    }
    if (user.currentFlow === "placement") {
      const items = user.placement?.items || [];
      if (items.every((x) => x.id in (user.placement?.results || {}))) {
        finishPlacement();
        return;
      }
      nextDrill();
      return;
    }
    if ((user.session?.answered || 0) >= sessionLen) {
      showSessionSummary(ONE_PASS_FLOWS.has(user.currentFlow) && current ? { passDone: Array.from(new Set([...(user.passDone || []), current.id])) } : {});
      return;
    }
    nextDrill();
  };

  // First-lesson assessment: start mid-way (Level 2 for "a little", 3 for "quite a bit") and move up or down.
  const startAssessment = (fromLevel, retake = false) => {
    const pl = { adaptive: true, start: fromLevel, cur: fromLevel, block: 0, blockRight: 0, passed: {}, failed: {}, asked: [], results: {}, retake, prevLevel: user.currentLevel || 1 };
    const first = pickAssessItem(pl, fromLevel);
    if (!first) return;
    startFlow("placement", null, { started: true, placement: { ...pl, nextId: first.id } });
  };

  // Words from levels you place past come back as quick reviews over the next week, not as new lessons.
  const seedLevels = (levels) => {
    const memory = { ...(user.memory || {}) };
    const schedule = { ...(user.reviewSchedule || {}) };
    const seed = { ...(user.placementSeed || {}) };
    let i = 0;
    levels.forEach((lvl) => {
      const ids = [];
      (levelContent[lvl - 1]?.wordDrills || []).filter((d) => d.type === "word-id-en").forEach((d) => {
        if (memory[d.id]) return;
        const due = 2 + (i % 6); // spread over a week so reviews trickle in
        i += 1;
        memory[d.id] = { s: due, d: 5, first: today, last: today, reps: 1, lapses: 0, days: 1 };
        schedule[d.id] = { interval: due, nextReview: addDays(due), lastResult: "placed", grade: 3 };
        ids.push(d.id);
      });
      seed[lvl] = ids;
    });
    return { memory, reviewSchedule: schedule, placementSeed: seed };
  };

  // Move back down to a level (week-one check, or a retake that came out lower).
  const goBackToLevel = (lvl) => {
    const memory = { ...(user.memory || {}) };
    const schedule = { ...(user.reviewSchedule || {}) };
    const seed = { ...(user.placementSeed || {}) };
    Object.keys(seed).map(Number).filter((l) => l >= lvl).forEach((l) => {
      (seed[l] || []).forEach((id) => {
        if (memory[id]?.reps === 1) delete memory[id]; // only ones you never actually answered
        if (schedule[id]?.lastResult === "placed") delete schedule[id];
      });
      delete seed[l];
    });
    updateUser({
      currentLevel: lvl,
      learningStage: "intro",
      completedLevels: (user.completedLevels || []).filter((l) => l < lvl),
      placedLevel: lvl,
      weekCheckDone: true,
      memory,
      reviewSchedule: schedule,
      placementSeed: seed,
      activeTab: "learn",
      currentFlow: null,
      feedback: null
    });
  };

  const finishAssessment = (pl) => {
    clearTimer();
    lockRef.current = false;
    const { passedMax, startLevel: placeLevel } = assessResult(pl);
    const prev = pl.prevLevel || 1;
    const moveUp = !pl.retake || placeLevel > prev;
    const asked = pl.asked || [];
    const words = (lvl) => (levelContent[lvl - 1]?.words || []).length;
    const correctWords = asked.filter((a) => a.ok && /^word-/.test(a.id) && a.level >= placeLevel).length;
    const estWords = Array.from({ length: placeLevel - 1 }, (_, i) => words(i + 1)).reduce((a, b) => a + b, 0) + correctWords;
    const levelsPassed = Array.from({ length: placeLevel - 1 }, (_, i) => i + 1);
    const startMode = asked.length && asked.filter((a) => a.ok).length / asked.length >= 0.9 ? "stretch" : "steady";
    const apply = moveUp
      ? {
          ...seedLevels(levelsPassed.filter((l) => !(user.completedLevels || []).includes(l))),
          completedLevels: Array.from(new Set([...(user.completedLevels || []), ...levelsPassed])),
          currentLevel: Math.max(pl.retake ? prev : 1, placeLevel),
          learningStage: placeLevel > (pl.retake ? prev : 1) || !pl.retake ? "intro" : user.learningStage,
          placedAt: today,
          placedLevel: placeLevel,
          placementTrack: { n: 0, ok: 0 },
          weekCheckDone: false
        }
      : {};
    updateUser({
      ...apply,
      activeTab: "placement-result",
      placement: { ...pl, passedMax, startLevel: placeLevel, estWords, applied: moveUp, score: asked.filter((a) => a.ok).length, mode: startMode },
      // The check deliberately probes harder levels, so misses there don't count against you:
      // start in Steady, or Stretch if you got nearly everything right.
      recentResults: startMode === "stretch" ? Array(SUPPORT_WINDOW).fill(true) : [],
      currentFlow: "level",
      feedback: null,
      session: blankSession()
    });
    playSound("level-up");
  };

  const finishPlacement = () => {
    clearTimer();
    lockRef.current = false;
    const items = user.placement?.items || [];
    const results = user.placement?.results || {};
    const passed = placementLevelsPassed(items, results);
    const completed = Array.from({ length: passed }, (_, i) => i + 1);
    updateUser({
      activeTab: "placement-result",
      placement: { ...user.placement, passed, score: Object.values(results).filter(Boolean).length },
      completedLevels: Array.from(new Set([...(user.completedLevels || []), ...completed])),
      currentLevel: Math.max(user.currentLevel || 1, passed + 1),
      learningStage: passed ? "intro" : user.learningStage,
      currentFlow: "level",
      feedback: null,
      session: blankSession()
    });
    playSound("level-up");
  };

  // A hint for any kind of question. plan comes from the question screen (what's on screen decides the hint).
  // Free in Support mode and for the first FREE_HINTS_PER_LESSON of each lesson; after that, hint tokens.
  const hintsLeftFree = Math.max(0, FREE_HINTS_PER_LESSON - (user.session?.hintsUsed || 0));
  const hintCostLabel = supportMode ? "free" : hintsLeftFree > 0 ? `${hintsLeftFree} free left` : (user.hintTokens || 0) > 0 ? `${user.hintTokens} token${user.hintTokens === 1 ? "" : "s"}` : "";
  const revealHint = (plan) => {
    if (!current || !plan || hintShown) return;
    const sess = user.session || blankSession();
    const patch = { hintUsedId: current.id, session: { ...sess, hintsUsed: (sess.hintsUsed || 0) + 1 } };
    if (!supportMode && hintsLeftFree < 1) {
      if ((user.hintTokens || 0) < 1) return;
      patch.hintTokens = user.hintTokens - 1;
    }
    const answer = String(current.answers?.[0] || "");
    const isRight = (o) => (current.answers || []).some((a) => normalize(a) === normalize(o));
    let note = "";
    if (plan.kind === "fifty") {
      const wrong = shuffle(plan.options.filter((o) => !isRight(o) && !(plan.missed || []).includes(o)));
      const take = wrong.slice(0, Math.max(0, Math.min(2, wrong.length - 1)));
      setHintHidden(take);
      note = take.length === 2 ? "Psst… I took away two wrong answers." : take.length === 1 ? "Psst… I took away a wrong answer." : "Psst… look at it once more, slowly.";
      if (plan.slow && plan.audio) { speak(plan.audio, SLOW_RATE); note += " Here it is slowly."; }
    } else if (plan.kind === "first-tile") {
      const first = answer.trim().split(/\s+/)[0] || "";
      const i = plan.tiles.findIndex((t) => normalize(t) === normalize(first));
      if (i >= 0) patch.builderAnswer = [i];
      note = `Psst… it starts with “${first}”.`;
    } else if (plan.kind === "first-letter") {
      const first = answer.trim().charAt(0);
      const i = plan.tiles.findIndex((t) => t.toLowerCase() === first.toLowerCase());
      if (i >= 0) patch.builderAnswer = [i];
      note = `Psst… it starts with “${first}”.`;
    } else if (plan.kind === "letters") {
      note = `Psst… it looks like this: ${hintFor(answer)}`;
    } else if (plan.kind === "slow") {
      speak(plan.audio || answer, SLOW_RATE);
      note = "Psst… listen to it slowly, then copy the rhythm, one word at a time.";
    }
    if (current.rootHint) note = `Psst… ${current.rootHint}${note.replace(/^Psst…/, "")}`;
    setHintNote(note);
    updateUser(patch);
    setHintShown(true);
  };

  // ---- Backup & restore ----
  const exportBackup = () => {
    const data = { app: "bali-bahasa", version: APP_VERSION, exportedAt: new Date().toISOString(), profiles, activeProfile };
    downloadBlob(new Blob([JSON.stringify(data)], { type: "application/json" }), `bali-bahasa-backup-${today}.json`);
    setBackupMessage(`Backup saved (${Object.keys(profiles).length} profile${Object.keys(profiles).length === 1 ? "" : "s"}). Keep it somewhere safe, like Google Drive or iCloud.`);
  };
  // Replace this device's progress with saved data (from a backup file or a progress code).
  const restoreData = (data, from) => {
    if (data?.app !== "bali-bahasa" || !data.profiles || !Object.keys(data.profiles).length) throw new Error("not a backup");
    const names = Object.keys(data.profiles);
    const hasProgress = Object.values(profiles).some((u) => u?.started);
    if (hasProgress && !window.confirm(`Restore ${names.length} profile${names.length === 1 ? "" : "s"} (${names.join(", ")}) from ${String(data.exportedAt || "").slice(0, 10) || from}? This replaces the progress on this device.`)) return false;
    const restored = Object.fromEntries(names.map((n) => [n, migrateUser(data.profiles[n])]));
    setProfiles(restored);
    setActiveProfile(restored[data.activeProfile] ? data.activeProfile : names[0]);
    return true;
  };
  const importBackup = async (file) => {
    if (!file) return;
    try {
      if (restoreData(JSON.parse(await file.text()), "this file")) setBackupMessage("Progress restored ✓");
    } catch {
      setBackupMessage("That file isn't a Kawani backup.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  // ---- Install & move progress ----
  const dismissInstall = () => {
    try {
      localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
    } catch {
      /* private mode: just hide it for now */
    }
    setInstallHidden(true);
  };
  const promptInstall = async () => {
    const e = installPromptRef.current;
    if (!e) return;
    e.prompt();
    try {
      const choice = await e.userChoice;
      if (choice?.outcome === "accepted") setInstallHidden(true);
    } catch {
      /* the browser closed the prompt */
    }
    installPromptRef.current = null;
    setCanPromptInstall(false);
  };
  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };
  const createMoveCode = async () => {
    setMoveMessage("Making your code…");
    try {
      const code = await makeProgressCode({ app: "bali-bahasa", version: APP_VERSION, exportedAt: new Date().toISOString(), profiles, activeProfile });
      setMoveCode(code);
      const copied = await copyText(code);
      setMoveMessage(copied ? "✓ Code copied. Now open the app from your home screen (or the new phone), go to Profile › Move my progress, and tap Paste." : "Select the code below and copy it, then paste it into the app on your home screen.");
    } catch {
      setMoveMessage("Couldn't make a code on this browser — use Save backup instead.");
    }
  };
  const restoreFromCode = async (text) => {
    const code = (text ?? pasteCode).trim();
    if (!code) return setMoveMessage("Paste your progress code first.");
    try {
      const data = await readProgressCode(code);
      if (restoreData(data, "your code")) {
        setPasteCode("");
        setMoveMessage("✓ Progress moved! Everything is here now.");
      }
    } catch (err) {
      setMoveMessage(/update iOS/.test(String(err?.message)) ? err.message : "That code didn't work — make sure you copied all of it (it's long).");
    }
  };
  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setPasteCode(text);
      if (text.trim().startsWith("BBX")) restoreFromCode(text);
    } catch {
      setMoveMessage("Tap and hold in the box below, then choose Paste.");
    }
  };
  const copyAppLink = async () => {
    const ok = await copyText(window.location.origin + "/");
    setMoveMessage(ok ? "✓ Link copied — paste it into Safari's address bar." : `Open this address in Safari: ${window.location.origin}`);
  };

  // ---- Reminders ----
  const downloadReminder = () => {
    downloadBlob(new Blob([reminderIcs(user.reminderTime, today)], { type: "text/calendar" }), "bali-bahasa-daily-reminder.ics");
    setBackupMessage("Open the downloaded file to add a daily reminder to your calendar.");
  };
  const toggleInAppNotify = async () => {
    if (user.notifyInApp) return updateUser({ notifyInApp: false });
    if (!("Notification" in window)) return setBackupMessage("This browser doesn't support notifications — use the calendar reminder instead.");
    const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (perm !== "granted") return setBackupMessage("Notifications are blocked. Use the calendar reminder instead.");
    updateUser({ notifyInApp: true });
  };

  const buyHints = () => {
    if (user.coins < HINT_TOKEN_COST || (user.hintTokens || 0) >= MAX_HINT_TOKENS) return;
    updateUser({ coins: user.coins - HINT_TOKEN_COST, hintTokens: (user.hintTokens || 0) + 1 });
    playSound("correct");
  };
  const chooseTheme = (id) => {
    const owned = user.ownedThemes || ["night"];
    if (owned.includes(id)) return updateUser({ theme: id });
    if (user.coins < THEMES[id].cost) return;
    updateUser({ coins: user.coins - THEMES[id].cost, ownedThemes: [...owned, id], theme: id });
    playSound("level-up");
  };

  // ---- Role-play: a whole conversation, turn by turn ----
  const rpProgress = (state) => {
    const turns = state.chain.turns || [];
    const log = [...state.log];
    let step = state.step;
    let lastOther = null;
    while (step < turns.length && turns[step].speaker !== "user") {
      log.push({ speaker: turns[step].speaker, idn: turns[step].idn, eng: turns[step].eng });
      lastOther = turns[step].idn;
      step += 1;
    }
    if (lastOther) speak(lastOther);
    if (step >= turns.length) return { ...state, log, step, awaiting: null, finished: true };
    const drill = drillById.get(`conversation-${state.chain.id}-${step}`);
    const options = drill ? buildOptions(drill) : [turns[step].idn];
    return { ...state, log, step, awaiting: step, options, showIntent: false, heardMsg: "", lastScore: null };
  };
  const startRoleplay = (chain) => {
    clearTimer();
    setRp(rpProgress({ chain, step: 0, log: [], correct: 0, total: 0, awaiting: null, finished: false, rewarded: false }));
    updateUser({ activeTab: "roleplay", feedback: null });
  };
  const answerRoleplay = (said, spoken = false) => {
    if (!rp || rp.awaiting === null) return;
    const turn = rp.chain.turns[rp.awaiting];
    let score = null;
    if (spoken) {
      const sc = speechScore(said, turn.idn);
      if (sc.score < SPEECH_PASS_SCORE) {
        buzz([30, 40, 30]);
        setRp({ ...rp, heardMsg: "", lastScore: { ...sc, heard: said } });
        return;
      }
      score = sc.score;
    }
    const ok = spoken ? true : normalize(said) === normalize(turn.idn);
    const drillId = `conversation-${rp.chain.id}-${rp.awaiting}`;
    if (drillById.has(drillId)) updateUser(updateStats(drillId, ok ? "correct" : "wrong"));
    ok ? buzz(25) : buzz([30, 40, 30]);
    const next = rpProgress({ ...rp, log: [...rp.log, { speaker: "user", idn: turn.idn, eng: turn.eng, you: true, ok, said, score }], correct: rp.correct + (ok ? 1 : 0), total: rp.total + 1, step: rp.awaiting + 1 });
    if (next.finished && !next.rewarded) {
      const xp = next.correct * ROLEPLAY_XP_PER_TURN * (doubleXpActive ? 2 : 1);
      const daily = dailyPatch(user, today, { xp, answered: next.total, correct: next.correct });
      const celebrations = daily.goalHit ? [{ type: "goal", streak: daily.patch.dayStreak, coins: daily.bonusCoins }] : [];
      updateUser({ ...daily.patch, score: user.score + xp, coins: user.coins + next.correct + daily.bonusCoins, celebrations: [...(user.celebrations || []), ...celebrations], celebrateReturn: "learn" });
      playSound("level-up");
      setRp({ ...next, rewarded: true, xp });
      return;
    }
    setRp(next);
  };
  /* ---------- conversation scenes ---------- */
  const sceneMode = () => {
    const lvl = user.currentLevel || 1;
    return lvl <= 3 ? "choose" : lvl <= 6 ? "tiles" : "type";
  };
  const sceneTiles = (node, seed) => {
    const best = node?.replies?.[0] ? sceneBest(node.replies[0], speakingStyle, activeProfile) : "";
    const spare = (node?.wrong || []).flatMap((w) => sceneBest(w, speakingStyle, activeProfile).split(/\s+/)).slice(0, 2);
    const words = [...best.split(/\s+/), ...spare].filter(Boolean);
    return words.map((w, i) => ({ w, k: i })).sort((a, b) => seeded(seed + a.k, 97) - seeded(seed + b.k, 97));
  };
  const sceneLine = (sc, nodeId, seed) => {
    const node = sc.nodes[nodeId];
    const [idn, eng] = sceneSay(node, seed);
    return { who: "them", idn: fillName(idn, activeProfile), eng: fillName(eng, activeProfile), end: Boolean(node.end) };
  };
  const startScene = (sc) => {
    clearTimer();
    const seed = Date.now() % 100000;
    const first = sceneLine(sc, sc.start, seed);
    setScene({ id: sc.id, nodeId: sc.start, seed, log: [first], misses: 0, hints: 0, nodeMisses: 0, mode: sceneMode(), built: [], typed: "", shown: (user.currentLevel || 1) <= 1, english: false, done: false });
    updateUser({ activeTab: "scene", feedback: null });
    speak(first.idn, NORMAL_RATE, "id", sc.who.voice);
  };
  const finishScene = (sc, st) => {
    const good = st.log.filter((m) => m.who === "me" && m.ok);
    const stars = sceneStarsFor(st.misses, st.hints);
    const xp = (good.length * SCENE_XP_PER_REPLY + SCENE_FINISH_XP) * (doubleXpActive ? 2 : 1);
    const daily = dailyPatch(user, today, { xp, answered: good.length + st.misses, correct: good.length });
    const celebrations = daily.goalHit ? [{ type: "goal", streak: daily.patch.dayStreak, coins: daily.bonusCoins }] : [];
    // Replies that are also course phrases go into spaced review.
    const byText = new Map();
    allPhrases.forEach((p) => [p.idn, p.casual, p.polite].filter(Boolean).forEach((f) => byText.set(normalize(f), p)));
    const schedule = { ...(user.reviewSchedule || {}) };
    const review = [];
    good.forEach((m) => {
      const p = byText.get(normalize(m.idn));
      review.push({ idn: m.idn, eng: m.eng });
      const id = p ? `phrase-${p.id}` : null;
      if (id && drillById.has(id) && !schedule[id]) schedule[id] = { interval: 1, nextReview: addDays(1), lastResult: "scene" };
    });
    updateUser({
      ...daily.patch,
      score: user.score + xp,
      coins: user.coins + stars + daily.bonusCoins,
      reviewSchedule: schedule,
      sceneStars: { ...(user.sceneStars || {}), [sc.id]: Math.max(stars, user.sceneStars?.[sc.id] || 0) },
      scenesPlayed: (user.scenesPlayed || 0) + 1,
      celebrations: [...(user.celebrations || []), ...celebrations],
      celebrateReturn: "learn"
    });
    playSound("level-up");
    return { ...st, done: true, stars, xp, review: review.slice(-4) };
  };
  const answerScene = (text) => {
    const sc = SCENES.find((x) => x.id === scene?.id);
    if (!sc || scene.done) return;
    const node = sc.nodes[scene.nodeId];
    const m = matchSceneReply(node, text, activeProfile);
    const reveal = (log) => log.map((l) => ({ ...l, open: true }));
    if (m?.reply) {
      buzz(25);
      const mine = { who: "me", idn: normalize(text) === normalize(sceneBest(m.reply, speakingStyle, activeProfile)) ? sceneBest(m.reply, speakingStyle, activeProfile) : String(text).trim(), eng: fillName(m.reply.e, activeProfile), ok: true };
      mine.idn = mine.idn.charAt(0).toUpperCase() + mine.idn.slice(1);
      const nextId = m.reply.next;
      const line = sceneLine(sc, nextId, scene.seed + scene.log.length);
      const tipNote = sc.nodes[nextId]?.tip ? [{ who: "toki", text: sc.nodes[nextId].tip }] : [];
      const next = { ...scene, nodeId: nextId, log: [...reveal(scene.log), mine, line, ...tipNote], nodeMisses: 0, mode: sceneMode(), built: [], typed: "", shown: (user.currentLevel || 1) <= 1, english: false, heard: "" };
      speak(line.idn, NORMAL_RATE, "id", sc.who.voice);
      setScene(line.end ? finishScene(sc, next) : next);
      return;
    }
    buzz([30, 40, 30]);
    const react = m?.wrong?.react || SCENE_GENERIC_REACTS[seeded(scene.seed + scene.misses, SCENE_GENERIC_REACTS.length)];
    const said = { who: "me", idn: String(text).trim(), eng: "", ok: false };
    const them = { who: "them", idn: fillName(react[0], activeProfile), eng: fillName(react[1], activeProfile), open: true };
    const asked = [...scene.log].reverse().find((l) => l.who === "them" && !l.react);
    const tip = { who: "toki", text: node.tip || `Not quite what ${sc.who.name} meant. ${asked ? `She asked: “${asked.eng}”` : ""}`.replace("She asked", sc.who.voice === "male" ? "He asked" : "She asked") };
    const nodeMisses = scene.nodeMisses + 1;
    speak(them.idn, NORMAL_RATE, "id", sc.who.voice);
    setScene({ ...scene, log: [...reveal(scene.log), said, { ...them, react: true }, tip], misses: scene.misses + 1, nodeMisses, mode: nodeMisses >= 2 ? "choose" : scene.mode, built: [], typed: "", heard: "" });
  };
  const sceneHint = () => {
    const sc = SCENES.find((x) => x.id === scene?.id);
    if (!sc) return;
    const node = sc.nodes[scene.nodeId];
    const best = node.replies?.[0] ? sceneBest(node.replies[0], speakingStyle, activeProfile) : "";
    const start = best.split(/\s+/).slice(0, 2).join(" ");
    const asked = [...scene.log].reverse().find((l) => l.who === "them");
    setScene({ ...scene, hints: scene.hints + 1, shown: true, english: true, log: [...scene.log, { who: "toki", text: `${asked ? `“${asked.eng}” — ` : ""}try starting with “${start}…”` }] });
  };
  const exitScene = () => {
    const pending = (user.celebrations || []).length;
    stopClips();
    setScene(null);
    updateUser(pending ? { activeTab: "celebrate", celebrateReturn: "learn" } : { activeTab: "learn" });
  };

  /* ---------- shadowing: hear it, say it straight back ---------- */
  // Mostly phrases you've already met (shadowing works best on familiar lines), plus a few new ones from your level.
  const shadowPick = () => {
    const stats = user.drillStats || {};
    const lvl = user.currentLevel || 1;
    const pool = (content.speak || []).filter((d) => d.id.startsWith("speak-") && (d.level || 1) <= lvl && !OPTIONAL_TOPIC_IDS.has(d.topicId) && !d.ageGate);
    const seenKey = (d) => [d.id, `phrase-${d.sourceKey}`, `builder-${d.sourceKey}`].some((id) => stats[id]?.seen);
    const seen = shuffle(pool.filter(seenKey));
    const fresh = shuffle(pool.filter((d) => !seenKey(d) && (d.level || 1) === lvl));
    const picked = [...seen.slice(0, 7), ...fresh].slice(0, SHADOW_LENGTH);
    const fill = shuffle(pool.filter((d) => !picked.includes(d))).slice(0, SHADOW_LENGTH - picked.length);
    return shuffle([...picked, ...fill]).map((d) => {
      const st = styleDrill(d, speakingStyle, 1);
      return { id: d.id, idn: st.prompt, eng: d.promptEng || answerPair(d).eng, answers: st.answers || [st.prompt] };
    });
  };
  const playShadow = (item, slow = false) => { if (item) speak(item.idn, slow ? SLOW_RATE : NORMAL_RATE); };
  const startShadow = () => {
    clearTimer();
    const items = shadowPick();
    if (!items.length) return;
    setShadow({ items, i: 0, results: [], last: null, tries: 0, done: false });
    updateUser({ activeTab: "shadow", feedback: null });
    playShadow(items[0]);
  };
  const shadowNext = (st, result) => {
    clearTimeout(shadowTimerRef.current);
    const results = [...st.results, result];
    const i = st.i + 1;
    if (i >= st.items.length) {
      const scored = results.filter((r) => r.score);
      const good = results.filter((r) => r.score >= SPEECH_PASS_SCORE || r.self).length;
      const xp = (results.length * SHADOW_XP_PER_PHRASE + (good >= 8 ? 10 : 0)) * (doubleXpActive ? 2 : 1);
      const daily = dailyPatch(user, today, { xp, answered: results.length, correct: good });
      const celebrations = daily.goalHit ? [{ type: "goal", streak: daily.patch.dayStreak, coins: daily.bonusCoins }] : [];
      updateUser({ ...daily.patch, score: user.score + xp, coins: user.coins + Math.floor(good / 3) + daily.bonusCoins, shadowRuns: (user.shadowRuns || 0) + 1, celebrations: [...(user.celebrations || []), ...celebrations], celebrateReturn: "learn" });
      playSound("level-up");
      setShadow({ ...st, results, done: true, xp, good, avg: scored.length ? scored.reduce((a, r) => a + r.score, 0) / scored.length : 0 });
      return;
    }
    setShadow({ ...st, results, i, last: null, tries: 0 });
    playShadow(st.items[i]);
  };
  const shadowHeard = (heard, alts = [heard]) => {
    const st = shadowRef.current;
    if (!st || st.done) return;
    const item = st.items[st.i];
    if (!normalize(heard)) return setShadow({ ...st, last: { msg: "Didn't catch that — tap and say it again." } });
    const best = bestSpeech(alts, item.answers);
    const sc = best.score;
    // Counts towards that phrase's speaking progress.
    if (drillById.has(item.id)) updateUser(updateStats(item.id, sc.score >= SPEECH_PASS_SCORE ? "correct" : "wrong", sc.score >= 5 ? 4 : sc.score >= SPEECH_PASS_SCORE ? 3 : 1));
    const next = { ...st, last: { score: sc.score, words: sc.words, heard: best.heard }, tries: st.tries + 1 };
    setShadow(next);
    if (sc.score >= SPEECH_PASS_SCORE) {
      buzz(25);
      // Good enough: straight on to the next phrase, keeping the rhythm going.
      clearTimeout(shadowTimerRef.current);
      shadowTimerRef.current = setTimeout(() => latest.current.shadowNext?.(next, { score: sc.score, idn: item.idn }), 1400);
    } else buzz([30, 40, 30]);
  };
  const exitShadow = () => {
    clearTimeout(shadowTimerRef.current);
    stopClips();
    const pending = (user.celebrations || []).length;
    setShadow(null);
    updateUser(pending ? { activeTab: "celebrate", celebrateReturn: "learn" } : { activeTab: "learn" });
  };

  const exitRoleplay = () => {
    const pending = (user.celebrations || []).length;
    setRp(null);
    updateUser(pending ? { activeTab: "celebrate", celebrateReturn: "learn" } : { activeTab: "topics" });
  };

  // "I know it": never show this word/phrase as a learning item again (undo in the Words tab).
  const [knownNote, setKnownNote] = useState("");
  // Errors in button taps don't crash the screen, so show them instead of failing silently.
  const [crashNote, setCrashNote] = useState("");
  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      installPromptRef.current = e;
      setCanPromptInstall(true);
    };
    const onInstalled = () => {
      installPromptRef.current = null;
      setCanPromptInstall(false);
      setInstallHidden(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  useEffect(() => {
    const onError = (e) => setCrashNote(String(e?.error?.message || e?.message || e?.reason?.message || e?.reason || "Unknown error"));
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onError);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onError);
    };
  }, []);
  const [nextAfterKnown, setNextAfterKnown] = useState(false);
  useEffect(() => {
    if (!nextAfterKnown) return;
    setNextAfterKnown(false);
    latest.current.nextDrill();
  }, [nextAfterKnown]);
  const markKnown = () => {
    if (!current) return;
    clearTimer();
    lockRef.current = false;
    const key = keyOf(current);
    const knownKeys = Array.from(new Set([...(user.knownKeys || []), key]));
    const known = new Set(knownKeys);
    const ids = new Set([...allDrills.filter((d) => keyOf(d) === key).map((d) => d.id), current.id, current.statsId].filter(Boolean));
    const patch = {
      knownKeys,
      spotChecks: { ...(user.spotChecks || {}), [key]: today },
      reviewSchedule: Object.fromEntries(Object.entries(user.reviewSchedule || {}).filter(([id]) => !ids.has(id))),
      wrongIds: (user.wrongIds || []).filter((id) => !ids.has(id)),
      feedback: null,
      firstMiss: null,
      speakTry: null
    };
    // Marking a word known can cross a word milestone (e.g. the 500-word Survival goal) too.
    const entry = entryByKey.get(key);
    if (entry && !["known", "mastered"].includes(statusOf(entry, user.drillStats || {}))) {
      const crossed = WORD_MILESTONES.filter((m) => wordsKnown < m && wordsKnown + 1 >= m && !(user.milestonesShown || []).includes(m));
      if (crossed.length) {
        patch.celebrations = [...(user.celebrations || []), ...crossed.map((m) => ({ type: "words", count: m }))];
        patch.milestonesShown = [...(user.milestonesShown || []), ...crossed];
      }
    }
    // If that finishes the current stage, move on to the next one.
    const st = user.learningStage;
    if (user.currentFlow === "level" && STAGES.includes(st) && st !== "test" && stageComplete(stageStats(st, user.drillStats || {}, known))) {
      const next = nextStageAfter(st, user.drillStats || {}, known);
      if (next === "next-part") {
        patch.currentPart = partNo + 1;
        patch.learningStage = "word-choice";
      } else patch.learningStage = next;
      if (next === "test") {
        const prev = user.levelProgress?.[user.currentLevel] || {};
        patch.levelProgress = { ...user.levelProgress, [user.currentLevel]: { ...prev, test: prev.test || { asked: 0, correct: 0 } } };
      }
    }
    updateUser(patch);
    const label = answerPair(current).idn || current.prompt;
    setKnownNote(`✓ "${label}" marked as known — it won't come up again. Undo in Words.`);
    setTimeout(() => setKnownNote(""), 3500);
    setNextAfterKnown(true); // pick the next question once this change has been applied
  };
  const unmarkKnown = (key) => updateUser({ knownKeys: (user.knownKeys || []).filter((k) => k !== key) });

  // Polite / A mix / Casual picker — used on the welcome screen and in Settings.
  const renderSpeakingStyle = () => (
    <div data-speaking-style>
      <div role="group" aria-label="Style of Indonesian" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>
        {SPEAKING_STYLES.map((o) => (
          <button key={o.id} aria-pressed={speakingStyle === o.id} style={{ ...styles.button, minHeight: 40, fontSize: 13, padding: "0 6px", ...(speakingStyle === o.id ? styles.active : {}) }} onClick={() => updateUser({ speakingStyle: o.id })}>
            {o.label}{o.id === "mix" ? " ★" : ""}
          </button>
        ))}
      </div>
      <p style={{ ...styles.muted, fontSize: 12, margin: "6px 0 0" }}>{(SPEAKING_STYLES.find((o) => o.id === speakingStyle) || SPEAKING_STYLES[2]).about} You'll hear both styles in listening, and you can change this any time.</p>
    </div>
  );

  // First run: use the name typed on the welcome screen for this profile.
  const applyWelcomeName = () => {
    const n = welcomeName.trim();
    if (!n || n === activeProfile || profiles[n]) return;
    const old = activeProfile;
    setProfiles((prev) => {
      const { [old]: moving, ...rest } = prev;
      return { ...rest, [n]: moving };
    });
    setActiveProfile(n);
  };
  const startFromBeginning = () => {
    startFlow("level", "word-choice", { started: true });
    applyWelcomeName();
  };
  const startAssessmentFromWelcome = (fromLevel) => {
    startAssessment(fromLevel);
    applyWelcomeName();
  };

  const dismissingRef = useRef(false);
  const dismissCelebration = () => {
    if (dismissingRef.current) return; // a fast double-tap must not skip a question
    dismissingRef.current = true;
    setTimeout(() => { dismissingRef.current = false; }, 400);
    const rest = (user.celebrations || []).slice(1);
    if (rest.length) {
      updateUser({ celebrations: rest });
      return;
    }
    if (user.celebrateReturn === "learn") {
      updateUser({ celebrations: [], activeTab: "learn" });
      return;
    }
    updateUser({ celebrations: [], activeTab: "train" });
    setTimeout(() => latest.current.advance(), 0);
  };

  latest.current = { advance, nextDrill, shadowNext };

  // grade: 1–4 from gradeAnswer(); the memory model decides when it comes back.
  const updateStats = (id, result, grade = result === "correct" ? 3 : result === "retry" ? 2 : 1) => {
    const old = user.drillStats?.[id] || { seen: 0, correct: 0, wrong: 0, streak: 0, shown: 0 };
    const prevMem = user.memory?.[id] || (user.reviewSchedule?.[id]?.interval ? { s: user.reviewSchedule[id].interval, d: 5, last: addDays(-user.reviewSchedule[id].interval, today), reps: 1, lapses: 0 } : null);
    const mem = updateMemory(prevMem, grade, today);
    const interval = intervalDays(mem);
    const nextSched = { interval, nextReview: addDays(interval), lastResult: result, grade };
    return {
      drillStats: {
        ...user.drillStats,
        [id]: {
          seen: old.seen + 1,
          correct: old.correct + (result === "correct" ? 1 : 0),
          wrong: old.wrong + (result === "wrong" || result === "retry" ? 1 : 0),
          shown: (old.shown || 0) + (result === "shown" ? 1 : 0),
          streak: result === "correct" ? old.streak + 1 : 0
        }
      },
      reviewSchedule: { ...user.reviewSchedule, [id]: nextSched },
      memory: { ...(user.memory || {}), [id]: mem }
    };
  };

  // opts.selfReport: "I said it" on a speaking drill when the mic isn't available.
  const submitAnswer = (answer, showOnly = false, opts = {}) => {
    if (!current || lockRef.current) return;
    // A blank submit is never an answer (stops Enter-mashing from marking the next question wrong).
    if (!showOnly && !normalize(answer)) return;
    lockRef.current = true;
    const isSpeak = current.type === "speak";
    const isFlash = current.type === "flashcard";
    const speech = isSpeak && !opts.selfReport && !showOnly ? bestSpeech([answer, ...(opts.alts || [])], current.answers).score : null;
    const result = showOnly ? { ok: false } : opts.selfReport || isFlash ? { ok: true } : speech ? { ok: speech.score >= SPEECH_PASS_SCORE } : checkAnswer(answer, current.answers);
    const speakAttempts = user.speakTry?.id === current.id ? user.speakTry.attempts : 0;
    // Speaking scored 3/5 or less: show the score and let them try again (nothing recorded yet).
    if (speech && !result.ok) {
      lockRef.current = false;
      playSound("wrong");
      buzz([30, 40, 30]);
      updateUser({ speakTry: { id: current.id, score: speech.score, words: speech.words, heard: answer, attempts: speakAttempts + 1 } });
      return;
    }
    const ok = result.ok;
    const statsId = current.statsId || current.id;
    const lvl = user.currentLevel;
    const inLevel = user.currentFlow === "level";
    const isTest = inLevel && user.learningStage === "test";
    const isCheckpoint = inLevel && injectedKind === "checkpoint";
    const isGraded = isTest || isCheckpoint || injectedKind === "spotcheck" || user.currentFlow === "placement";
    const retrying = user.firstMiss?.id === current.id;

    // Multiple choice & listening: a wrong first tap gets a second chance — the answer isn't revealed yet.
    if (!ok && !showOnly && !retrying && !isGraded && (current.optionSource || opts.tap === "pick")) {
      lockRef.current = false;
      playSound("wrong");
      buzz([30, 40, 30]);
      updateUser({ firstMiss: { id: current.id, chosen: [answer] } });
      if (current.type === "listening") setTimeout(() => speak(current.prompt), 350);
      return;
    }

    const speed = answerSpeed(current, Date.now() - shownAtRef.current);
    const hinted = hintShown && user.hintUsedId === current.id;
    const grade = isFlash
      ? (ok && !showOnly ? 3 : 1)
      : speech
        ? (speech.score === 5 && !speakAttempts ? 3 : 2)
        : gradeAnswer({ ok, shown: showOnly, retry: retrying || (speech && speakAttempts > 0), typo: result.typo, hint: hinted, slow: speed.slow, fast: speed.fast && !opts.selfReport && !opts.tap });
    // Tapping is easier than typing, so a tapped answer counts as a weaker memory (it comes back sooner).
    const finalGrade = ok && opts.tap ? Math.min(grade, opts.tap === "pick" ? 2 : 3) : grade;
    const statsPatch = updateStats(statsId, ok ? (retrying || (speech && speakAttempts > 0) ? "retry" : "correct") : showOnly ? "shown" : "wrong", finalGrade);
    // Week after the assessment: keep a tally so we can offer an easier level if it's too hard.
    const placedRecently = user.placedAt && user.placedLevel > 1 && daysBetween(user.placedAt, today) <= 7 && user.currentFlow !== "placement" && !isFlash && !isSpeak;
    const trackPatch = placedRecently && !showOnly ? { placementTrack: { n: (user.placementTrack?.n || 0) + 1, ok: (user.placementTrack?.ok || 0) + (ok ? 1 : 0) } } : {};
    // Spot check on an "I know it" word: right = stays known; wrong = back into lessons.
    const isSpot = injectedKind === "spotcheck";
    const spotPatch = isSpot
      ? ok
        ? { spotChecks: { ...(user.spotChecks || {}), [keyOf(current)]: today } }
        : { knownKeys: (user.knownKeys || []).filter((k) => k !== keyOf(current)), spotChecks: { ...(user.spotChecks || {}), [keyOf(current)]: today } }
      : {};
    const prevProgress = user.levelProgress?.[lvl] || {};
    const prevTest = prevProgress.test || { asked: 0, correct: 0 };
    const countsForTest = isTest || isCheckpoint;
    const testPatch = countsForTest
      ? { levelProgress: { ...user.levelProgress, [lvl]: { ...prevProgress, checkpoints: (prevProgress.checkpoints || 0) + (isCheckpoint ? 1 : 0), test: { asked: prevTest.asked + 1, correct: prevTest.correct + (ok ? 1 : 0) } } } }
      : {};
    const session = user.session || blankSession();
    const chosen = answer;

    if (ok) {
      const combo = retrying ? 0 : user.combo + 1;
      // 10 XP per correct answer, up to +5 for a combo, -3 for a forgiven typo. Flashcards/self-reports earn less.
      const usedHint = hintShown && user.hintUsedId === current.id;
      let gained = retrying ? SECOND_TRY_XP : isFlash ? FLASHCARD_XP : opts.selfReport ? SELF_REPORT_XP : speech ? (speech.score === 5 ? SPEAK_XP : SPEAK_XP - 3) : Math.max(5, 10 + Math.min(combo, 5) - (result.typo ? 3 : 0) - (usedHint ? 3 : 0));
      const wotdBonus = wotd && current.sourceKey === wotd.key && user.wotdDoneDate !== today ? WOTD_XP : 0;
      gained += wotdBonus;
      if (doubleXpActive) gained *= 2;
      const daily = dailyPatch(user, today, { xp: gained, answered: 1, correct: 1 });

      // Word-count milestones
      const before = countKnown(user.drillStats || {}, user.memory || {});
      const after = countKnown(statsPatch.drillStats, statsPatch.memory);
      const newMilestones = WORD_MILESTONES.filter((m) => before < m && after >= m && !(user.milestonesShown || []).includes(m));
      const celebrations = [
        ...(user.celebrations || []),
        ...(daily.goalHit ? [{ type: "goal", streak: daily.patch.dayStreak, coins: daily.bonusCoins }] : []),
        ...newMilestones.map((m) => ({ type: "words", count: m }))
      ];

      let nextStage = null;
      let levelPatch = testPatch;
      if (inLevel && !isTest && STAGES.includes(user.learningStage)) {
        if (stageComplete(stageStats(user.learningStage, statsPatch.drillStats))) {
          nextStage = nextStageAfter(user.learningStage, statsPatch.drillStats);
          if (nextStage === "next-part") levelPatch = { ...levelPatch, currentPart: partNo + 1 };
          if (nextStage === "test") {
            // Keep any checkpoint answers already banked.
            levelPatch = { levelProgress: { ...user.levelProgress, [lvl]: { ...prevProgress, test: prevProgress.test || { asked: 0, correct: 0 } } } };
          }
        }
      }

      const notes = [
        retrying ? "It'll come back tomorrow so it sticks." : "",
        result.typo ? `You wrote: ${answer}` : "",
        speech ? `We heard: "${answer}"${speakAttempts ? ` (attempt ${speakAttempts + 1})` : ""}` : "",
        current.explanation,
        styleNote(current, answer, speakingStyle),
        wotdBonus ? `Word of the day bonus +${WOTD_XP} XP` : "",
        isCheckpoint ? "Checkpoint counted towards your level test" : "",
        isSpot ? "Still know it — it stays out of your lessons." : "",
        nextStage === "next-part" ? `Part ${partNo} of ${partCount} complete — on to Part ${partNo + 1}: new words!` : nextStage ? `Stage complete — next up: ${STAGE_LABELS[nextStage]}` : "",
        !isFlash && user.currentFlow !== "placement" ? `⏱ Next review in ${statsPatch.reviewSchedule[statsId].interval} day${statsPatch.reviewSchedule[statsId].interval === 1 ? "" : "s"}${opts.tap ? "" : finalGrade === 4 ? " — quick and sure " : finalGrade === 2 ? " — a bit shaky, so sooner" : ""}` : ""
      ].filter(Boolean);

      updateUser({
        ...statsPatch,
        ...spotPatch,
        ...trackPatch,
        ...levelPatch,
        ...daily.patch,
        score: user.score + gained,
        coins: user.coins + 1 + daily.bonusCoins,
        combo,
        bestCombo: Math.max(user.bestCombo || 0, combo),
        session: { ...session, answered: session.answered + 1, correct: session.correct + 1, xp: session.xp + gained, bestCombo: Math.max(session.bestCombo, combo), types: [...(session.types || []), current.type].slice(-40) },
        recentResults: [...(user.recentResults || []), true].slice(-SUPPORT_WINDOW),
        knownHistory: after > before ? { ...(user.knownHistory || {}), [today]: ((user.knownHistory || {})[today] || 0) + (after - before) } : user.knownHistory,
        ...(user.currentFlow === "placement" ? { placement: { ...user.placement, results: { ...(user.placement?.results || {}), [current.id]: true } } } : {}),
        wrongIds: retrying ? user.wrongIds : user.wrongIds.filter((id) => id !== statsId),
        celebrations,
        milestonesShown: [...(user.milestonesShown || []), ...newMilestones],
        ...(wotdBonus ? { wotdDoneDate: today } : {}),
        feedback: { ok: true, chosen, speech: speech ? { score: speech.score, words: speech.words } : null, text: `${retrying ? "Got it on the second try" : isFlash ? "Nice" : speech ? `${SPEECH_SCORE_LABELS[speech.score]} — ${speech.score}/5` : isSpeak ? "Said it — nice" : result.typo ? "Correct (small typo)" : "Correct"} · +${gained} XP${doubleXpActive ? " " : ""}${combo >= 3 ? ` · x${combo}` : ""}`, explanation: notes.join("\n") },
        lastCorrectAnswer: current.answers[0],
        learningStage: nextStage === "next-part" ? "word-choice" : nextStage || user.learningStage
      });
      playSound(daily.goalHit ? "level-up" : "correct", daily.goalHit ? 0.45 : 0.28); // soft tick for each right answer
      buzz(daily.goalHit ? [40, 30, 40, 30, 80] : 25);
      if (user.autoPlayAnswer) speak(answerPair(current).idn);
      setDraftInput("");
      // Speaking results (score bar + coloured words) stay up until Next is tapped; everything else moves on automatically.
      // Every result stays on screen until Next is tapped (or Enter on a typed answer).
    } else {
      if (!showOnly) {
        playSound("wrong");
        buzz([30, 40, 30]);
      }
      const daily = dailyPatch(user, today, { answered: 1 });
      const recentIds = [current.id, ...(user.recentIds || [])].filter(Boolean).slice(0, 8);
      // A combo shield keeps a combo of 3+ alive through one mistake.
      const shieldUsed = !showOnly && !isFlash && (user.comboShields || 0) > 0 && user.combo >= 3;
      updateUser({
        ...statsPatch,
        ...spotPatch,
        ...trackPatch,
        ...testPatch,
        daily: daily.patch.daily,
        answeredHistory: daily.patch.answeredHistory,
        recentResults: isSpeak || isFlash ? user.recentResults : [...(user.recentResults || []), false].slice(-SUPPORT_WINDOW),
        ...(user.currentFlow === "placement" ? { placement: { ...user.placement, results: { ...(user.placement?.results || {}), [current.id]: false } } } : {}),
        combo: shieldUsed ? user.combo : 0,
        comboShields: shieldUsed ? user.comboShields - 1 : user.comboShields,
        session: { ...session, answered: session.answered + 1, types: [...(session.types || []), current.type].slice(-40) },
        // Speaking misses aren't "weak words" — the mic often mishears.
        wrongIds: isSpeak || user.wrongIds.includes(statsId) ? user.wrongIds : [...user.wrongIds, statsId],
        recentIds,
        feedback: {
          ok: false,
          chosen,
          text: isFlash ? "No worries — it'll come back soon" : isSpeak ? "Not quite — try once more" : showOnly ? "Answer shown" : "Not quite",
          explanation: [
            isSpot ? "Moved back into your lessons so it sticks." : "",
            shieldUsed ? `Combo shield used — your x${user.combo} combo is safe` : "",
            isFlash ? "" : isSpeak ? (answer ? `We heard: "${answer}"` : "") : showOnly ? "" : `You ${current.optionSource ? "chose" : "wrote"}: ${answer || "—"}`,
            `Correct: ${current.answers[0]}`,
            isSpeak ? "Listen again, then say it slowly. Or tap Next to move on." : showOnly ? "Added to your weak items for extra practice." : current.optionSource || isFlash ? "" : diffHint(answer, current.answers[0]),
            current.explanation && current.explanation.includes("\n") ? current.explanation.split("\n").slice(1).join("\n") : ""
          ].filter(Boolean).join("\n")
        },
        lastCorrectAnswer: current.answers[0]
      });
    }
  };

  // Live waveform only where it's safe: not on iPhone, not where it clashed, and the setting is on.
  const micLive = (user.micVisual || "on") !== "off" && !micPulseOnly && !(voiceEnvRef.current || {}).ios && Boolean(typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia);
  const micShown = (user.micVisual || "on") !== "off";

  // Speech in, text out. Built to survive what phones actually do:
  // - takes up to 5 guesses (onText gets the top one plus all of them) so callers can pick the best match;
  // - uses partial results, and stops by itself after a short silence or 10 s, because some phones never
  //   send a final result unless told to stop;
  // - a mic that doesn't start (or a network blip) gets one quiet retry before showing help.
  const startVoice = (onText, attempt = 0) => {
    const env = voiceEnvRef.current || voiceEnvironment();
    // Tap again while listening = stop (whatever was heard so far still counts).
    if (recording && recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch { /* already stopped */ }
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || !env.supported) return setVoiceMessage(VOICE_HELP[env.reason] || "Voice input isn't available here — type your answer instead.");
    const timers = [];
    const clearTimers = () => { timers.splice(0).forEach((t) => clearTimeout(t)); clearTimeout(voiceWatchdogRef.current); };
    const fail = (reason) => {
      clearTimers();
      setRecording(false);
      // One quiet retry when the mic simply didn't start or the connection blipped.
      if (attempt === 0 && (reason === "no-start" || reason === "network")) {
        setVoiceMessage("Starting the mic again…");
        setTimeout(() => startVoice(onText, 1), 350);
        return;
      }
      setVoiceMessage(VOICE_HELP[reason] || "Couldn't use the mic. Try again, or tap \"I said it out loud\".");
    };
    try {
      // iPhone: speech playing at the same time can stop the mic from starting.
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      stopClips();
      const rec = new SR();
      rec.lang = "id-ID";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 5;
      let started = false;
      let gotResult = false;
      let delivered = false;
      let latest = [];
      const markStarted = () => {
        started = true;
        clearTimeout(voiceWatchdogRef.current);
      };
      const deliver = (alts) => {
        if (delivered) return;
        const list = alts.map((x) => String(x || "").trim()).filter(Boolean);
        if (!list.length) return;
        delivered = true;
        gotResult = true;
        clearTimers();
        if (typeof onText === "function") onText(list[0], list);
        else setDraftInput(list[0]);
      };
      const stopSoon = (ms) => {
        timers.push(setTimeout(() => { try { rec.stop(); } catch { /* ended */ } }, ms));
      };
      rec.onstart = () => { markStarted(); stopSoon(10000); };
      rec.onaudiostart = markStarted;
      rec.onresult = (event) => {
        markStarted();
        const res = event.results?.[event.results.length - 1];
        if (!res) return;
        latest = Array.from({ length: res.length }, (_, i) => res[i]?.transcript || "");
        if (res.isFinal) deliver(latest);
        else {
          // Partial result: if nothing new arrives for a moment, the speaker has finished.
          timers.forEach((t) => clearTimeout(t));
          timers.length = 0;
          stopSoon(1300);
          stopSoon(10000);
        }
      };
      rec.onerror = (event) => {
        const code = event?.error || "";
        if (code === "aborted") return;
        if (latest.length && code === "no-speech") return; // heard something after all: onend delivers it
        if (code === "service-not-allowed" && env.ios) return fail(env.standalone ? "ios-standalone" : "service-not-allowed-ios");
        if (code === "not-allowed" && env.ios && env.standalone) return fail("ios-standalone");
        fail(code || "no-start");
      };
      rec.onend = () => {
        clearTimers();
        setRecording(false);
        // Some phones end with only a partial result: use it.
        if (!delivered && latest.length) deliver(latest);
        // The waveform heard you but recognition got nothing, twice in a row: on this phone the two
        // clash over the mic, so switch to the simple animation for good.
        if (micLive && !gotResult && (micPeakRef.current || 0) > MIC_QUIET_LEVEL * 2) {
          micClashRef.current += 1;
          if (micClashRef.current >= 2) {
            try {
              localStorage.setItem(MIC_PULSE_KEY, "1");
            } catch {
              /* private mode */
            }
            setMicPulseOnly(true);
            setVoiceMessage("The mic struggled with the live waveform on this phone, so it now shows a simple listening animation. Try again.");
            return;
          }
        } else if (gotResult) micClashRef.current = 0;
        if (started && !gotResult && typeof onText === "function") setVoiceMessage(VOICE_HELP["no-speech"]);
      };
      recognitionRef.current = rec;
      setVoiceMessage("");
      setRecording(true);
      rec.start();
      // Some phones never fire any event when the mic can't start — don't leave the button stuck.
      clearTimeout(voiceWatchdogRef.current);
      voiceWatchdogRef.current = setTimeout(() => {
        if (started) return;
        try { rec.abort(); } catch { /* ignore */ }
        fail(env.ios && env.standalone ? "ios-standalone" : "no-start");
      }, 4000);
    } catch (e) {
      fail(env.ios && env.standalone ? "ios-standalone" : e?.name === "NotAllowedError" ? "not-allowed" : "no-start");
    }
  };

  const addPhrase = () => {
    const idn = draftPhrase.idn.trim();
    const eng = draftPhrase.eng.trim();
    if (!idn || !eng) return updateUser({ feedback: { ok: false, text: "Missing word", explanation: "Add both the Bahasa and the English." } });
    if (user.phrasebook.some((x) => normalize(x.idn) === normalize(idn))) return updateUser({ feedback: { ok: false, text: "Already in your words", explanation: `"${idn}" is already saved.` } });
    updateUser({ phrasebook: [{ id: Date.now(), idn, eng, note: draftPhrase.note || "" }, ...user.phrasebook], feedback: { ok: true, text: "Added to your words ✓", explanation: "It'll appear in your reviews and flashcards." } });
    setDraftPhrase({ idn: "", eng: "", note: "" });
  };

  const buyFreeze = () => {
    if ((user.streakFreezes || 0) >= MAX_STREAK_FREEZES || user.coins < STREAK_FREEZE_COST) return;
    updateUser({ coins: user.coins - STREAK_FREEZE_COST, streakFreezes: (user.streakFreezes || 0) + 1 });
    playSound("correct");
  };
  const buyDoubleXp = () => {
    if (user.coins < DOUBLE_XP_COST) return;
    const start = Math.max(Date.now(), user.doubleXpUntil || 0);
    updateUser({ coins: user.coins - DOUBLE_XP_COST, doubleXpUntil: start + DOUBLE_XP_MINUTES * 60000 });
    setNowMs(Date.now());
    playSound("correct");
  };
  const buyShield = () => {
    if (user.coins < COMBO_SHIELD_COST || (user.comboShields || 0) >= MAX_COMBO_SHIELDS) return;
    updateUser({ coins: user.coins - COMBO_SHIELD_COST, comboShields: (user.comboShields || 0) + 1 });
    playSound("correct");
  };

  const completeMission = () => {
    if (!mission || user.missionDoneDate === today) return;
    const daily = dailyPatch(user, today, { xp: MISSION_XP });
    const celebrations = [{ type: "mission", title: mission.title }, ...(daily.goalHit ? [{ type: "goal", streak: daily.patch.dayStreak, coins: daily.bonusCoins }] : [])];
    updateUser({ ...daily.patch, missionDoneDate: today, score: user.score + MISSION_XP, coins: user.coins + MISSION_COINS + daily.bonusCoins, celebrations, celebrateReturn: "learn", activeTab: "celebrate" });
    playSound("level-up");
    buzz([40, 30, 40, 30, 80]);
  };

  // Toki asks how yesterday's mission went (only if you used the app yesterday).
  const missionAsk = Boolean(missionYesterday && user.missionFollowDate !== yesterdayKey && (user.missionDoneDate === yesterdayKey || (user.history?.[yesterdayKey] || 0) > 0));
  const answerMissionFollow = (how) => {
    if (how === "skipped") {
      // Not done yet: it comes back as today's mission.
      updateUser({ missionFollowDate: yesterdayKey, missionRetry: { id: missionYesterday.id, date: today } });
      setMissionFollow(null);
      setHeardNote(`No problem — “${missionYesterday.title}” is today's mission instead.`);
      return;
    }
    const patch = { missionFeedback: [...(user.missionFeedback || []), { id: missionYesterday.id, date: yesterdayKey, how }].slice(-30) };
    // Done but not ticked off yesterday: count it now.
    if (user.missionDoneDate !== yesterdayKey) {
      const daily = dailyPatch(user, today, { xp: MISSION_XP });
      Object.assign(patch, daily.patch, { score: user.score + MISSION_XP, coins: user.coins + MISSION_COINS + daily.bonusCoins });
    }
    // "Sort of": the mission phrase goes into tomorrow's reviews.
    if (how === "sortof") {
      const p = allPhrases.find((x) => [x.idn, x.casual, x.polite].some((f) => f && normalize(f) === normalize(missionYesterday.idn)));
      const id = p ? `phrase-${p.id}` : null;
      if (id && drillById.has(id)) patch.reviewSchedule = { ...(user.reviewSchedule || {}), [id]: { interval: 1, nextReview: addDays(1), lastResult: "mission" } };
      // Not a course phrase: keep it in My Words so it still comes up in reviews.
      else if (!user.phrasebook.some((x) => normalize(x.idn) === normalize(missionYesterday.idn))) patch.phrasebook = [{ id: Date.now(), idn: missionYesterday.idn, eng: missionYesterday.eng, note: `Mission: ${missionYesterday.title}` }, ...user.phrasebook];
    }
    updateUser(patch);
    setMissionFollow({ step: "word", how });
    setHeardNote("");
  };
  // Save a word you heard: a course word goes into reviews; anything else goes into My Words.
  const saveHeardWord = () => {
    const idn = heardDraft.idn.trim();
    const eng = heardDraft.eng.trim();
    if (!idn) return;
    const w = allWords.find((x) => normalize(x.idn) === normalize(idn));
    if (w) {
      const key = itemKey(w);
      const ids = [`word-id-en-${key}`, `word-choice-${key}`].filter((id) => drillById.has(id));
      const schedule = { ...(user.reviewSchedule || {}) };
      ids.forEach((id) => { schedule[id] = { interval: 1, nextReview: addDays(1), lastResult: "heard" }; });
      updateUser({ reviewSchedule: schedule });
      setHeardNote(`“${w.idn}” means ${w.eng}. It's in tomorrow's reviews.`);
    } else if (user.phrasebook.some((x) => normalize(x.idn) === normalize(idn))) {
      setHeardNote(`“${idn}” is already in My Words.`);
    } else {
      updateUser({ phrasebook: [{ id: Date.now(), idn, eng, note: `Heard on a mission (${missionYesterday?.title || "real life"})` }, ...user.phrasebook] });
      setHeardNote(eng ? `Saved “${idn}” (${eng}) to My Words — it'll come up in your reviews.` : `Saved “${idn}” to My Words. Add what it means in the Words tab to start practising it.`);
    }
    setHeardDraft({ idn: "", eng: "" });
  };
  const finishMissionFollow = () => {
    updateUser({ missionFollowDate: yesterdayKey });
    setMissionFollow(null);
    setHeardNote("");
  };

  const skipWotd = () => {
    if (!wotd) return;
    const keys = user.wotdSkip?.date === today ? user.wotdSkip.keys : [];
    updateUser({ wotdSkip: { date: today, keys: [...keys, wotd.key] } });
  };

  const toggleStar = (key) => {
    const starred = user.starredWords || [];
    updateUser({ starredWords: starred.includes(key) ? starred.filter((k) => k !== key) : [...starred, key] });
  };
  const practiseWords = (keys) => {
    if (!keys.length) return;
    startFlow("focus", null, { focusKeys: keys });
  };
  const startFlashcards = (entries) => {
    const stats = user.drillStats || {};
    // Unknown and learning words first, then a few known ones to keep them fresh.
    const order = { new: 0, learning: 1, known: 2, mastered: 3 };
    const deck = shuffle(entries).sort((a, b) => order[statusOf(a, stats)] - order[statusOf(b, stats)]).slice(0, SESSION_LENGTH).map((e) => e.key);
    if (!deck.length) return;
    startFlow("flashcards", null, { flashDeck: deck });
  };
  const deleteCustom = (id) => {
    updateUser({ phrasebook: user.phrasebook.filter((x) => x.id !== id), starredWords: (user.starredWords || []).filter((k) => k !== `pb:${id}`) });
  };

  // Shareable milestone image (Web Share on phones, download elsewhere).
  const shareMilestone = async (count) => {
    try {
      const c = document.createElement("canvas");
      c.width = 1080;
      c.height = 1080;
      const g = c.getContext("2d");
      const grad = g.createLinearGradient(0, 0, 1080, 1080);
      grad.addColorStop(0, "#1F6B47");
      grad.addColorStop(1, "#16492F");
      g.fillStyle = grad;
      g.fillRect(0, 0, 1080, 1080);
      g.textAlign = "center";
      g.fillStyle = "#CFE3D6";
      g.font = "bold 54px Arial";
      g.fillText("KAWANI", 540, 200);
      g.fillStyle = "#ffffff";
      g.font = "bold 260px Arial";
      g.fillText(String(count), 540, 560);
      g.font = "bold 72px Arial";
      g.fillText("words of Bahasa Indonesia", 540, 680);
      g.fillStyle = "#F2B33D";
      g.font = "bold 56px Arial";
      g.fillText(`${user.dayStreak || 0}-day streak`, 540, 820);
      g.fillStyle = "#CFE3D6";
      g.font = "40px Arial";
      g.fillText(activeProfile, 540, 940);
      const blob = await new Promise((resolve) => c.toBlob(resolve, "image/png"));
      const file = new File([blob], "bali-bahasa-milestone.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: `I know ${count} words of Bahasa Indonesia! 🇮🇩` });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "bali-bahasa-milestone.png";
        a.click();
      }
    } catch {
      /* share cancelled */
    }
  };

  /* ---------- small render helpers ---------- */

  const progressFill = (value) => ({ width: `${Math.max(0, Math.min(100, value))}%`, height: "100%", background: BRAND.green, transition: "width .4s" });
  const footer = <div style={styles.footer}>Created by Tony Charmley · {APP_VERSION_LABEL} · v{APP_VERSION} · words v{baliBahasaDataset?.meta?.version || "?"}</div>;
  // Colour-coded 1–5 pronunciation score, with each word marked heard / nearly / missed.
  const renderSpeechScore = (score, words = [], compact = false) => {
    const color = SPEECH_SCORE_COLORS[score];
    const wordColor = { exact: "#86efac", close: "#fde047", miss: "#fca5a5" };
    return (
      <div style={{ marginTop: compact ? 6 : 10 }} aria-label={`Pronunciation score ${score} out of 5`}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 4, flex: 1 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} style={{ height: compact ? 8 : 12, borderRadius: 999, background: n <= score ? color : BRAND.line }} />
            ))}
          </div>
          <strong style={{ color, minWidth: compact ? 34 : 120, textAlign: "right", fontSize: compact ? 13 : 15 }}>{score}/5{compact ? "" : ` · ${SPEECH_SCORE_LABELS[score]}`}</strong>
        </div>
        {!compact && words.length ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center", marginTop: 10 }}>
            {words.map((w, i) => (
              <span key={`${w.word}-${i}`} style={{ padding: "3px 8px", borderRadius: 8, fontWeight: 800, color: "#0f172a", background: wordColor[w.hit] }}>
                {w.word}{w.hit === "miss" ? " ✗" : w.hit === "close" ? " ~" : ""}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  // Shown after every answer: the Bahasa (big) and the English, each with its own voice.
  const renderAnswerCard = (drill) => {
    const pair = answerPair(drill);
    if (!pair.idn) return null;
    return (
      <div style={{ ...styles.item, marginTop: 14, borderColor: "#CFE3D6" }} aria-label="Answer">
        <div style={{ ...styles.muted, fontSize: 12, fontWeight: 800 }}>ANSWER</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
          <div style={{ flex: 1, fontSize: 24, fontWeight: 900, color: BRAND.green, lineHeight: 1.2 }}>{pair.idn}</div>
          <button style={{ ...styles.button, minWidth: 44, minHeight: 40, padding: 0 }} onClick={() => speak(pair.idn)} aria-label="Hear the Bahasa"><Icon name="speaker" /></button>
          <button style={{ ...styles.button, minWidth: 44, minHeight: 40, padding: 0 }} onClick={() => speak(pair.idn, SLOW_RATE)} aria-label="Hear the Bahasa slowly">0.7×</button>
        </div>
        {pair.eng ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
            <div style={{ flex: 1, fontSize: 16, color: "#3D4A42" }}>{pair.eng}</div>
            <button style={{ ...styles.button, minWidth: 44, minHeight: 36, padding: 0, fontSize: 12 }} onClick={() => speak(pair.eng.replace(/\s*\([^)]*\)/g, ""), NORMAL_RATE, "en")} aria-label="Hear the English"><Icon name="speaker" size={18} style={{ marginRight: 6 }} />EN</button>
          </div>
        ) : null}
      </div>
    );
  };

  const renderFeedback = (fb = user.feedback, hideLines = []) =>
    fb ? (
      <div style={{ marginTop: 14, ...(fb.ok ? styles.good : styles.bad), display: "flex", gap: 10, alignItems: "flex-start" }}>
        <Toki mood={fb.ok ? "happy" : "oops"} size={52} />
        <div style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ fontFamily: HEADING_FONT, fontSize: 17, color: fb.ok ? BRAND.green : "#B42318" }}>{fb.text}</strong>
        {fb.speech ? renderSpeechScore(fb.speech.score, fb.speech.words) : null}
        {(() => {
          const text = String(fb.explanation || "").split("\n").filter((l) => l && !hideLines.includes(l) && !(hideLines.length && l.startsWith("Correct: "))).join("\n");
          return text ? <div style={{ marginTop: 6, color: "#3D4A42", lineHeight: 1.45 }}>{text}</div> : null;
        })()}
        </div>
      </div>
    ) : null;

  const renderRing = (value, goal, size = 92) => {
    const pct = Math.min(1, goal ? value / goal : 0);
    const r = (size - 12) / 2;
    const c = 2 * Math.PI * r;
    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${value} of ${goal} XP today`}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={BRAND.line} strokeWidth="9" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={pct >= 1 ? BRAND.sun : BRAND.green} strokeWidth="9" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset .6s" }} />
        <text x="50%" y="47%" textAnchor="middle" fill={BRAND.ink} fontSize="20" fontWeight="900">{pct >= 1 ? "✓" : value}</text>
        <text x="50%" y="67%" textAnchor="middle" fill={BRAND.muted} fontSize="11">{pct >= 1 ? "goal hit" : `/ ${goal} XP`}</text>
      </svg>
    );
  };

  const renderStreakBadge = () => (
    <div style={{ textAlign: "center" }}>
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={goalMetToday ? "#C4532D" : "#B9B4A6"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: "block", margin: "0 auto" }}><path d="M12 3c2 4 6 5 6 10a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 4 4 0-3 0-5 0-7z" /></svg>
      <div style={{ fontWeight: 800, fontSize: 20, fontFamily: HEADING_FONT }}>{user.dayStreak || 0}</div>
      <div style={{ ...styles.muted, fontSize: 11 }}>day streak</div>
    </div>
  );

  const renderWeekBars = () => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(i - 6, today));
    const max = Math.max(dailyGoal, ...days.map((d) => user.history?.[d] || 0));
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 6, alignItems: "end", height: 110, marginTop: 10 }}>
        {days.map((d) => {
          const xp = d === today ? dailyXp : user.history?.[d] || 0;
          const hit = xp >= dailyGoal;
          return (
            <div key={d} style={{ textAlign: "center" }}>
              <div style={{ height: 80, display: "flex", alignItems: "flex-end" }}>
                <div style={{ width: "100%", height: `${Math.max(4, (xp / max) * 80)}px`, borderRadius: 8, background: hit ? BRAND.green : xp ? "#8DBFA2" : BRAND.line }} title={`${xp} XP`} />
              </div>
              <div style={{ ...styles.muted, fontSize: 11, marginTop: 4 }}>{parseKey(d).toLocaleDateString(undefined, { weekday: "narrow" })}</div>
            </div>
          );
        })}
      </div>
    );
  };

  /* ---------- screens (called as functions, not <Components/>, so inputs keep focus) ---------- */

  const renderTraining = () => {
    if (!current) {
      return (
        <div style={styles.card}>
          <button style={styles.button} onClick={exitTraining}>← Exit</button>
          <p style={{ ...styles.text, marginTop: 14 }}>Nothing to practise here right now.</p>
        </div>
      );
    }
    const fb = user.feedback;
    const answered = Boolean(fb);
    const isTyping = ["word-id-en", "word-en-id", "typing"].includes(current.type);
    const isBuilder = current.type === "builder";
    const isListening = current.type === "listening";
    const isSpeak = current.type === "speak";
    const isFlash = current.type === "flashcard";
    const answerIsBahasa = current.type === "typing" || current.type === "word-en-id";
    const audioText = isListening || current.type === "word-id-en" || current.type === "word-choice" ? current.prompt : current.type === "conversation" ? current.theySay : null;
    const showText = !isListening || textRevealed || answered;
    const isSign = current.display === "sign" && (current.type === "word-choice" || current.type === "word-id-en" || isFlash);
    const inputPlaceholder = current.type === "word-id-en" ? "Type English meaning" : "Type Bahasa Indonesia";
    const builderIdx = user.builderAnswer.filter((i) => Number.isInteger(i) && i < currentTiles.length);
    const builderText = builderIdx.map((i) => currentTiles[i]).join(" ");
    const tapIdx = tapPres?.tiles ? user.builderAnswer.filter((i) => Number.isInteger(i) && i < tapPres.tiles.length) : [];
    const tapText = tapPres?.tiles ? tapIdx.map((i) => tapPres.tiles[i]).join(tapPres.kind === "spell" ? "" : " ") : "";

    const inLevel = user.currentFlow === "level";
    const s = inLevel ? stageStats(user.learningStage) : null;
    const barValue = inLevel && s?.target ? (s.done / s.target) * 100 : ((user.session?.answered || 0) / sessionLen) * 100;
    const barLabel = inLevel
      ? user.learningStage === "test" ? `Test ${s.done}/${TEST_LENGTH} · ${s.correct || 0} correct` : `${STAGE_LABELS[user.learningStage]} · ${Math.min(s.done, s.target)}/${s.target}`
      : `Session ${user.session?.answered || 0}/${sessionLen}`;

    const onEnter = (e) => {
      if (e.key !== "Enter") return;
      if (answered) advance();
      else submitAnswer(draftInput);
    };

    const missed = user.firstMiss?.id === current.id ? user.firstMiss.chosen : [];
    // Hints: one per question, on every question type, but never in tests or placement.
    const gradedNow = (inLevel && user.learningStage === "test") || ["checkpoint", "spotcheck"].includes(injectedKind) || user.currentFlow === "placement";
    const gradedLike = (inLevel && user.learningStage === "test") || injectedKind === "checkpoint" || injectedKind === "spotcheck";
    const hintPlan = isTyping && tapPres
      ? (tapPres.kind === "pick-id" || tapPres.kind === "pick-en" ? { kind: "fifty", options: tapPres.options, missed }
        : tapPres.kind === "spell" ? { kind: "first-letter", tiles: tapPres.tiles } : { kind: "first-tile", tiles: tapPres.tiles })
      : isTyping ? { kind: "letters" }
        : isBuilder ? { kind: "first-tile", tiles: currentTiles }
          : isSpeak ? { kind: "slow", audio: current.prompt }
            : currentOptions.length >= 3 ? { kind: "fifty", options: currentOptions, missed, slow: isListening, audio: current.prompt } : null;
    const hintVisible = !answered && hintShown && user.hintUsedId === current.id;
    const tool = (icon, caption, onClick, label, text, extra = {}) => (
      <button key={label} {...extra} aria-label={label} onClick={onClick} style={{ ...styles.button, flex: "1 1 0", minWidth: 0, maxWidth: 84, minHeight: 56, padding: "6px 2px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, fontSize: 11, fontWeight: 600, color: BRAND.muted, borderRadius: 16 }}>
        {icon ? <Icon name={icon} size={20} color={BRAND.ink} /> : <span style={{ fontSize: 14, fontWeight: 800, color: BRAND.ink, lineHeight: "20px" }}>{text}</span>}
        <span>{caption}</span>
      </button>
    );
    const optionStyle = (option) => {
      if (!answered) return missed.includes(option) ? { ...styles.choice, ...styles.choiceWrong, opacity: 0.5, textDecoration: "line-through" } : styles.choice;
      if (normalize(option) === normalize(current.answers[0])) return { ...styles.choice, ...styles.choiceRight };
      if (option === fb.chosen && !fb.ok) return { ...styles.choice, ...styles.choiceWrong };
      return { ...styles.choice, opacity: 0.6 };
    };

    return (
      <div style={styles.card}>
        <div style={styles.row}>
          <button style={{ ...styles.button, whiteSpace: "nowrap" }} onClick={exitTraining}>← Exit</button>
          <span data-lesson-toki aria-hidden="true" style={{ marginRight: "auto", marginLeft: 6 }}>
            <Toki mood={answered ? (fb.ok ? (user.combo >= 5 ? "celebrate" : "happy") : "oops") : hintVisible ? "thinking" : user.combo >= 3 ? "happy" : (user.session?.answered || 0) === 0 ? "wave" : "thinking"} size={40} />
          </span>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {adaptiveMode !== "steady" ? <span style={{ ...styles.combo, background: adaptiveMode === "stretch" ? "rgba(16,185,129,.18)" : "rgba(250,204,21,.16)", color: adaptiveMode === "stretch" ? BRAND.green : "#7A4F00", borderColor: "transparent" }} title={adapt.about} aria-label={`${adapt.label} mode`}><Icon name={adaptiveMode === "stretch" ? "bolt" : "sparkle"} size={15} /></span> : null}
            {doubleXpActive ? <span style={{ ...styles.combo, display: "inline-flex", alignItems: "center", gap: 4 }}><Icon name="bolt" size={15} />2x</span> : null}
            {user.combo >= 3 ? <span style={{ ...styles.combo, display: "inline-flex", alignItems: "center", gap: 4 }} aria-label={`${user.combo} in a row`}><Icon name="flame" size={15} />{user.combo}</span> : null}
            <span style={{ ...styles.badge, whiteSpace: "nowrap" }}>{inLevel ? `Level ${user.currentLevel}` : current.category}</span>
          </div>
        </div>

        <div style={{ ...styles.progress, marginTop: 14 }}><div style={progressFill(barValue)} /></div>
        <div style={{ ...styles.row, marginTop: 6 }}>
          <span style={{ ...styles.muted, fontSize: 12 }}>{barLabel}</span>
          <span style={{ ...styles.muted, fontSize: 12, display: "inline-flex", alignItems: "center", gap: 4 }}><Icon name="target" size={14} />{Math.min(dailyXp, dailyGoal)}/{dailyGoal} XP</span>
        </div>

        {injectedKind ? (
          <div style={{ ...styles.banner, marginTop: 12, padding: "8px 12px", fontSize: 13, display: "flex", gap: 8, alignItems: "flex-start" }}>
            <Icon name={{ spotcheck: "search", checkpoint: "note", speak: "mic", style: "shuffle", sentence: "chat", builder: "puzzle", dialogue: "headphones", affix: "blocks", frame: "chat", particle: "people", weak: "target" }[injectedKind] || "repeat"} size={16} style={{ marginTop: 1 }} />
            <span>{stripEmoji(injectedKind === "spotcheck" ? "Quick check — you said you know this one" : injectedKind === "checkpoint" ? `Checkpoint — counts towards your Level ${user.currentLevel} test` : injectedKind === "speak" ? "Speaking break" : injectedKind === "style" ? `One you know, a new way — ${STYLE_NAMES[current.type] || "practice"}` : injectedKind === "sentence" ? (current.gap ? "A word you know, in a sentence" : "A word you know, in a sentence — listen") : injectedKind === "builder" ? "Word order — words you've just met" : injectedKind === "dialogue" ? `Dialogue · ${(DIALOGUES.find((x) => x.id === current.dialogueId) || {}).title || "listen"}` : injectedKind === "affix" ? (() => {
              const p = AFFIX_BY_ID.get(current.affixId);
              if (!p) return "Word building";
              const met = Object.keys(user.drillStats || {}).some((id) => id.startsWith(`affix-mean-${p.id}-`) || id.startsWith(`affix-build-${p.id}-`));
              return met ? `Word building · ${p.affix} = ${p.meaning}` : `New pattern · ${p.affix} = ${p.meaning}. ${p.tip}`;
            })() : injectedKind === "frame" ? (() => {
              const f = FRAMES_BY_ID.get(current.frameId);
              if (!f) return "Sentence pattern";
              const shown = speakingStyle === "casual" && f.casual ? f.casual : f.frame;
              const met = Object.keys(user.drillStats || {}).some((id) => id.startsWith(`frame-say-${f.id}-`) || id.startsWith(`frame-hear-${f.id}-`));
              return met ? `Pattern · ${shown} = ${f.meaning}` : `New pattern · ${shown} = ${f.meaning} ${f.tip}`;
            })() : injectedKind === "particle" ? (() => {
              const p = PARTICLES_BY_ID.get(current.particleId);
              if (!p) return "How locals talk";
              const met = Object.keys(user.drillStats || {}).some((id) => id.startsWith(`particle-feel-${p.id}-`) || id.startsWith(`particle-fill-${p.id}-`));
              // No meaning up front: it's what the question asks. The feedback explains it.
              return met ? `How locals talk · ${p.word}` : `New: how locals talk · “${p.word}” — listen for how it sounds`;
            })() : injectedKind === "weak" ? "One you missed before — have another go" : "Quick review — this one was due today")}</span>
          </div>
        ) : null}
        {knownNote ? <div style={{ ...styles.good, marginTop: 12, padding: "8px 12px", fontSize: 13 }}>{knownNote}</div> : null}
        {supportMode && !answered ? (
          <div style={{ ...styles.good, marginTop: 12, padding: "8px 12px", fontSize: 13 }}>Support mode — free hints on typed answers until your accuracy picks up. You've got this.</div>
        ) : null}
        {current.id === `word-choice-${wotd?.key}` || current.id === `word-id-en-${wotd?.key}` || current.id === `word-en-id-${wotd?.key}` ? (
          <div style={{ ...styles.banner, marginTop: 12, padding: "8px 12px", fontSize: 13 }}><Icon name="star" size={18} style={{ marginRight: 6 }} />Word of the day{user.wotdDoneDate === today ? " — bonus collected" : ` — +${WOTD_XP} XP bonus`}</div>
        ) : null}

        <div style={{ ...styles.muted, marginTop: 14 }}>
          {tapPres && !user.feedback ? (current.gap ? "Fill the gap" : TAP_INSTRUCTIONS[tapPres.kind]) : current.instruction}
          {current.styleMain && current.type !== "listening" && speakingStyle !== "mix" && normalize(current.styleMain) !== normalize(current.styles.plain) ? <span style={styles.smallBadge} data-style-badge>{speakingStyle === "polite" ? "formal" : "informal"}</span> : current.register === "slang" || current.register === "informal" ? <span style={styles.smallBadge}>casual</span> : null}
          {current.register === "vulgar" ? <span style={styles.smallBadge}>offensive</span> : null}
        </div>

        {current.type === "conversation" ? (
          <div style={{ ...styles.item, marginTop: 12 }}>
            <div style={styles.muted}>{current.scenario}</div>
            {current.theySay ? (
              <>
                <div style={{ ...styles.muted, marginTop: 6 }}>{current.speaker ? `${current.speaker[0].toUpperCase()}${current.speaker.slice(1)} says:` : "They say:"}</div>
                <h2 style={{ margin: "6px 0 0", fontSize: 23 }}>{current.theySay}</h2>
                {answered && current.theySayEng ? <div style={{ ...styles.muted, marginTop: 4 }}>({current.theySayEng})</div> : null}
              </>
            ) : (
              <h2 style={{ margin: "6px 0 0", fontSize: 21 }}>{current.prompt}</h2>
            )}
          </div>
        ) : isSpeak ? (
          <div style={{ ...styles.item, marginTop: 12, textAlign: "center" }}>
            <h2 style={{ fontSize: 27, lineHeight: 1.15, margin: "6px 0 4px" }}>{current.prompt}</h2>
            <div style={styles.muted}>{current.promptEng}</div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button style={{ ...styles.button, flex: 1 }} onClick={() => speak(current.prompt)}>{audioPlayed ? "Listen again" : "Listen"}</button>
              <button style={{ ...styles.button, minWidth: 64 }} onClick={() => speak(current.prompt, SLOW_RATE)} aria-label="Play slowly">Slow</button>
            </div>
            {!answered && user.speakTry?.id === current.id ? (
              <div style={{ ...styles.bad, marginTop: 12, textAlign: "left" }}>
                <strong>{user.speakTry.score}/5 — say it again to pass (4 or 5 needed)</strong>
                {renderSpeechScore(user.speakTry.score, user.speakTry.words)}
                <div style={{ color: "#3D4A42", marginTop: 8, fontSize: 14 }}>We heard: "{user.speakTry.heard}"</div>
                <div style={{ color: "#3D4A42", marginTop: 4, fontSize: 13 }}>
                  {user.speakTry.attempts >= 3 ? "Tip: tap Slow and copy the rhythm word by word — or Skip and come back to it later." : "Red words weren't heard. Listen again and say them clearly."}
                </div>
              </div>
            ) : null}
            {!answered ? (
              <>
                {voiceSupported ? (
                  <button style={{ ...styles.primary, width: "100%", marginTop: 10, ...(recording ? { background: "#f59e0b" } : {}) }} onClick={() => startVoice((heard, alts = [heard]) => (normalize(heard) ? submitAnswer(bestSpeech(alts, current.answers).heard || heard, false, { alts }) : setVoiceMessage("Didn't catch that — tap the mic and try again, a little slower.")))}>{recording ? "Listening… tap to stop" : user.speakTry?.id === current.id ? "Try again" : "Tap and say it"}</button>
                ) : null}
                {voiceSupported && micShown ? <MicMeter active={recording} live={micLive} peakRef={micPeakRef} /> : null}
                <button style={{ ...styles.button, width: "100%", marginTop: 8 }} onClick={() => submitAnswer(current.answers[0], false, { selfReport: true })}>{voiceSupported ? "No mic? I said it out loud " : "I said it out loud "}</button>
                {!voiceSupported && voiceEnvRef.current.reason && VOICE_HELP[voiceEnvRef.current.reason] && !voiceMessage ? <div style={{ ...styles.muted, marginTop: 8, fontSize: 13 }}><Icon name="mic" size={18} style={{ marginRight: 6 }} />{VOICE_HELP[voiceEnvRef.current.reason]}</div> : null}
                {voiceMessage ? <div style={{ ...styles.muted, marginTop: 8 }}>{voiceMessage}</div> : null}
              </>
            ) : null}
          </div>
        ) : isFlash ? (
          <div style={{ ...styles.item, marginTop: 12, textAlign: "center", minHeight: 170 }}>
            {isSign ? <div style={{ ...styles.sign, ...(SIGN_COLORS[current.signColor] || SIGN_COLORS.white) }}>{current.prompt}</div> : <h2 style={{ fontSize: 34, margin: "18px 0 6px" }}>{current.prompt}</h2>}
            <button style={{ ...styles.button, marginTop: 4 }} onClick={() => speak(current.prompt)}><Icon name="speaker" /></button>
            {textRevealed || answered ? (
              <>
                <div style={{ fontSize: 22, fontWeight: 800, color: BRAND.green, marginTop: 12 }}>{current.answers[0]}</div>
                {current.note ? <div style={{ ...styles.muted, marginTop: 6 }}>{current.note}</div> : null}
                {!answered ? (
                  <div style={{ ...styles.grid2, marginTop: 14 }}>
                    <button style={{ ...styles.button, ...styles.warn }} onClick={() => submitAnswer("", true)}>Not yet</button>
                    <button style={styles.primary} onClick={() => submitAnswer(current.answers[0])}><Icon name="check" size={18} style={{ marginRight: 6 }} />Know it</button>
                  </div>
                ) : null}
              </>
            ) : (
              <button style={{ ...styles.primary, width: "100%", marginTop: 14 }} onClick={() => setTextRevealed(true)}>Flip card</button>
            )}
          </div>
        ) : isListening ? (
          <div style={{ ...styles.item, marginTop: 12, textAlign: "center" }}>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={{ ...styles.primary, flex: 1 }} onClick={() => speak(current.prompt, current.lines ? DIALOGUE_RATE : NORMAL_RATE)}>{audioPlayed ? "Play again" : "Play"}</button>
              <button style={{ ...styles.button, minWidth: 64 }} onClick={() => speak(current.prompt, SLOW_RATE)} aria-label="Play slowly">Slow</button>
            </div>
            {current.lines ? (
              showText ? (
                <div style={{ textAlign: "left", marginTop: 12, display: "grid", gap: 6 }}>
                  {current.lines.map(([who, idn, eng], i) => (
                    <div key={i} style={{ fontSize: 15 }}>
                      <span style={{ ...styles.muted, fontSize: 12 }}>{who}</span>
                      <div style={{ fontWeight: 700 }}>{idn}</div>
                      {answered ? <div style={{ ...styles.muted, fontSize: 13 }}>{eng}</div> : null}
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div style={{ ...styles.muted, fontSize: 13, marginTop: 10 }}><Icon name="headphones" size={18} style={{ marginRight: 6 }} />{current.lines.length} lines at normal speed — listen first, read only if you're stuck.</div>
                  <button style={{ ...styles.button, marginTop: 8 }} onClick={() => setTextRevealed(true)}>Show transcript</button>
                </>
              )
            ) : showText ? <h2 style={{ fontSize: 25, lineHeight: 1.15, margin: "14px 0 4px" }}>{current.prompt}</h2> : <button style={{ ...styles.button, marginTop: 10 }} onClick={() => setTextRevealed(true)}>Show text</button>}
          </div>
        ) : isSign ? (
          <div style={{ ...styles.sign, ...(SIGN_COLORS[current.signColor] || SIGN_COLORS.white) }}>{current.prompt}</div>
        ) : (
          <>
            {current.type === "word-en-id" && pictureFor(answerPair(current).idn) ? (
              <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "8px 0" }}>
                <WordPicture word={answerPair(current).idn} size={84} />
                <h2 style={{ fontSize: 29, lineHeight: 1.12, margin: 0 }}>{current.prompt}</h2>
              </div>
            ) : <h2 style={{ fontSize: 29, lineHeight: 1.12 }}>{current.prompt}</h2>}
            {current.gapEng ? <div style={{ ...styles.muted, marginTop: -4 }}>“{current.gapEng}”</div> : null}
          </>
        )}

        {isTyping && answered ? renderAnswerCard(current) : null}
        {isTyping && answered ? (
          !fb.ok ? (
            practiceOpen ? (
              <div style={{ ...styles.item, marginTop: 4 }}>
                <div style={{ ...styles.muted, fontSize: 13, marginBottom: 6 }}><Icon name="pencil" size={18} style={{ marginRight: 6 }} />Type it out once — it helps it stick (not scored)</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input style={styles.input} value={practiceInput} autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Type the answer" aria-label="Practise typing the answer"
                    onChange={(e) => { setPracticeInput(e.target.value); setPracticeResult(null); }}
                    onKeyDown={(e) => { if (e.key !== "Enter") return; if (practiceResult) advance(); else setPracticeResult(checkAnswer(practiceInput, current.answers).ok); }} />
                  <button style={{ ...styles.button, minWidth: 70 }} onClick={() => setPracticeResult(checkAnswer(practiceInput, current.answers).ok)}>Check</button>
                </div>
                {practiceResult === true ? <div style={{ color: BRAND.green, marginTop: 8, fontWeight: 800 }}>✓ Got it — that's the one.</div> : null}
                {practiceResult === false ? <div style={{ color: "#B42318", marginTop: 8 }}>Not quite — {diffHint(practiceInput, current.answers[0])}</div> : null}
              </div>
            ) : (
              <button style={{ ...styles.button, width: "100%", marginTop: 4 }} onClick={() => setPracticeOpen(true)}><Icon name="pencil" size={18} style={{ marginRight: 6 }} />Practise typing it</button>
            )
          ) : null
        ) : isTyping && tapPres ? (
          tapPres.kind === "pick-id" || tapPres.kind === "pick-en" ? (
            <div style={{ display: "grid", gap: 8, marginTop: 12 }} data-tap-kind={tapPres.kind}>
              {missed.length ? (
                <div style={{ ...styles.bad, padding: "10px 12px" }}>
                  <strong>Not quite — try once more.</strong>
                </div>
              ) : null}
              {tapPres.options.filter((o) => !hintHidden.includes(o)).map((option) => <button key={option} style={optionStyle(option)} disabled={answered || missed.includes(option)} onClick={() => submitAnswer(option, false, { tap: "pick" })}>{option}</button>)}
            </div>
          ) : (
            <div data-tap-kind={tapPres.kind}>
              <div style={{ ...styles.item, minHeight: 58, marginBottom: 10, marginTop: 12, ...(tapPres.kind === "spell" ? { fontSize: 24, letterSpacing: 2, fontWeight: 800, display: "flex", alignItems: "center", flexWrap: "wrap" } : {}) }}>
                {tapIdx.length ? tapIdx.map((tileIdx, pos) => (
                  <button key={`a-${tileIdx}`} style={{ ...styles.button, margin: 3, ...(tapPres.kind === "spell" ? { minWidth: 40, padding: "0 8px", fontSize: 18 } : {}) }} disabled={answered} onClick={() => updateUser({ builderAnswer: tapIdx.filter((_, q) => q !== pos) })}>{tapPres.tiles[tileIdx]}</button>
                )) : <div style={{ ...styles.muted, fontSize: 15, letterSpacing: 0, fontWeight: 500 }}>{tapPres.kind === "spell" ? "Tap the letters in order." : "Tap the words in order."}</div>}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {tapPres.tiles.map((w, i) => {
                  const used = tapIdx.includes(i);
                  return <button key={`t-${i}`} data-tile={w} style={{ ...styles.button, opacity: used ? 0.25 : 1, ...(tapPres.kind === "spell" ? { minWidth: 44, fontSize: 18, padding: "0 10px" } : {}) }} disabled={used || answered} onClick={() => updateUser({ builderAnswer: [...tapIdx, i] })}>{w}</button>;
                })}
              </div>
              {!answered ? <button style={{ ...styles.primary, width: "100%", marginTop: 12 }} disabled={!tapIdx.length} onClick={() => submitAnswer(tapText, false, { tap: tapPres.kind })}>Check</button> : null}
            </div>
          )
        ) : isTyping ? (
          <>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={styles.input} value={draftInput} readOnly={answered} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setDraftInput(e.target.value)} onKeyDown={onEnter} placeholder={inputPlaceholder} />
              {voiceSupported && answerIsBahasa && !answered ? <button style={{ ...styles.button, minWidth: 52, ...(recording ? styles.active : {}) }} onClick={startVoice} aria-label="Answer by voice"><Icon name="mic" /></button> : null}
            </div>
            {voiceMessage ? <div style={{ ...styles.muted, marginTop: 8 }}>{voiceMessage}</div> : null}
            {!answered ? (
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button style={{ ...styles.primary, flex: 1 }} onClick={() => submitAnswer(draftInput)}>Check</button>
              </div>
            ) : null}
          </>
        ) : isBuilder ? (
          <>
            <div style={{ ...styles.item, minHeight: 58, marginBottom: 10, marginTop: 12 }}>
              {builderIdx.length ? builderIdx.map((tileIdx, pos) => (
                <button key={`a-${tileIdx}`} style={{ ...styles.button, margin: 4 }} disabled={answered} onClick={() => updateUser({ builderAnswer: builderIdx.filter((_, p) => p !== pos) })}>{currentTiles[tileIdx]}</button>
              )) : <div style={styles.muted}>Tap words below to build the sentence.</div>}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {currentTiles.map((w, i) => {
                const used = builderIdx.includes(i);
                return <button key={`t-${i}`} style={{ ...styles.button, opacity: used ? 0.25 : 1 }} disabled={used || answered} onClick={() => updateUser({ builderAnswer: [...builderIdx, i] })}>{w}</button>;
              })}
            </div>
            {!answered ? <button style={{ ...styles.primary, width: "100%", marginTop: 12 }} disabled={!builderIdx.length} onClick={() => submitAnswer(builderText)}>Check Sentence</button> : null}
          </>
        ) : isSpeak || isFlash ? null : (
          <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
            {missed.length && !answered ? (
              <div style={{ ...styles.bad, padding: "10px 12px" }}>
                <strong>Not quite — try once more.</strong>
                <div style={{ color: "#3D4A42", marginTop: 2, fontSize: 14 }}>{isListening ? "Listen again (try Slow) and pick another answer." : "Have another look and pick again."}</div>
              </div>
            ) : null}
            {currentOptions.filter((o) => !hintHidden.includes(o)).map((option) => <button key={option} style={optionStyle(option)} disabled={answered || missed.includes(option)} onClick={() => submitAnswer(option)}>{option}</button>)}
          </div>
        )}

        {hintVisible ? (
          <div data-toki-hint style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12, background: "#FFFFFF", border: `1px solid ${BRAND.line}`, borderRadius: 18, padding: "8px 12px" }}>
            <Toki mood="thinking" size={56} />
            <div style={{ fontSize: 15, lineHeight: 1.4, ...(hintPlan?.kind === "letters" ? { fontFamily: "ui-monospace, monospace", letterSpacing: 1 } : {}) }}>{hintNote}</div>
          </div>
        ) : null}
        {!answered ? (
          // One row of small tools under every question: hear it, slowly, a hint, the answer, I know it.
          <div data-tool-row role="group" aria-label="Question tools" style={{ display: "flex", gap: 6, marginTop: 14, justifyContent: "center" }}>
            {audioText && !isListening ? tool("speaker", "Hear", () => speak(audioText), "Play Audio") : null}
            {audioText && !isListening ? tool(null, "Slowly", () => speak(audioText, SLOW_RATE), "Play slowly", "0.7×") : null}
            {hintPlan && !hintVisible && !gradedNow && !isFlash && hintCostLabel ? tool("bulb", hintCostLabel.replace(/ left$/, ""), () => revealHint(hintPlan), "Ask Toki for a hint", null, { "data-hint-btn": true }) : null}
            {isSpeak || isFlash ? null : tool("eye", "Answer", () => submitAnswer("", true), "Show Answer")}
            {user.currentFlow === "placement" ? null : gradedLike ? tool("skip", "Skip", nextDrill, "Skip") : tool("check", "I know it", markKnown, "I know it ✓")}
          </div>
        ) : null}
        {!answered && !isFlash ? <div style={{ ...styles.muted, marginTop: 12 }}>Tip: {safeHint(current)}</div> : null}
        {answered ? <div aria-hidden="true" style={{ height: 320 }} /> : null}
        {answered ? renderResultSheet(fb, current) : null}
      </div>
    );
  };

  // After an answer: a panel slides up from the bottom with the result, the answer and a big Next.
  const renderResultSheet = (fb, drill) => {
    const pair = answerPair(drill);
    const hide = [pair.line];
    const lines = String(fb.explanation || "").split("\n").map(stripEmoji).filter((l) => l && !hide.includes(l) && !l.startsWith("Correct: "));
    const title = stripEmoji(String(fb.text || "").replace(/\s·\s*x(\d+)\s*$/, " · $1 in a row"));
    const ok = fb.ok;
    return (
      <div data-result-sheet role="status" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
        <style>{"@keyframes kwSheet{from{transform:translateY(100%)}to{transform:none}}@media (prefers-reduced-motion: reduce){[data-result-sheet]>div{animation:none!important}}"}</style>
        <div style={{ pointerEvents: "auto", width: "100%", maxWidth: 560, maxHeight: "62vh", overflowY: "auto", boxSizing: "border-box", background: ok ? "#EEF6F0" : "#FDF0EE", borderTop: `3px solid ${ok ? BRAND.green : "#D9534F"}`, borderRadius: "24px 24px 0 0", padding: "14px 16px calc(16px + env(safe-area-inset-bottom))", boxShadow: "0 -8px 24px rgba(22,35,28,.12)", animation: "kwSheet .28s ease-out both" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Toki mood={ok ? (user.combo >= 5 ? "celebrate" : "happy") : "oops"} size={52} />
            <strong style={{ flex: 1, fontFamily: HEADING_FONT, fontSize: 20, color: ok ? BRAND.green : "#B42318" }}>{title}</strong>
          </div>
          {fb.speech ? renderSpeechScore(fb.speech.score, fb.speech.words) : null}
          {pair.idn ? (
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
              <WordPicture word={pair.idn} size={56} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 24, fontWeight: 900, color: BRAND.ink, lineHeight: 1.2 }}>{pair.idn}</div>
                {pair.eng ? <div style={{ fontSize: 15, color: "#3D4A42", marginTop: 2 }}>{pair.eng}</div> : null}
              </div>
              <button style={{ ...styles.button, minWidth: 44, minHeight: 44, padding: 0 }} onClick={() => speak(pair.idn)} aria-label="Hear the Bahasa"><Icon name="speaker" /></button>
              <button style={{ ...styles.button, minWidth: 44, minHeight: 44, padding: 0, fontSize: 13, fontWeight: 800 }} onClick={() => speak(pair.idn, SLOW_RATE)} aria-label="Hear the Bahasa slowly">0.7×</button>
            </div>
          ) : null}
          {lines.length ? <div style={{ marginTop: 8, color: "#3D4A42", fontSize: 14, lineHeight: 1.45 }}>{lines.map((l, i) => <div key={i}>{l}</div>)}</div> : null}
          {drill.breakdown?.length > 1 ? (
            <details style={{ marginTop: 8 }}>
              <summary style={{ color: BRAND.green, fontWeight: 800, cursor: "pointer" }}>Breakdown</summary>
              <div style={{ display: "grid", gap: 4, marginTop: 6 }}>{drill.breakdown.map(([p, m]) => <div key={`${p}-${m}`}><strong style={{ color: BRAND.green }}>{p}</strong> = {m}</div>)}</div>
            </details>
          ) : null}
          <button autoFocus style={{ ...styles.primary, width: "100%", minHeight: 56, marginTop: 12, fontSize: 18 }} onClick={advance}>Next →</button>
        </div>
      </div>
    );
  };

  // Multi-select chips for "What do you need Indonesian for?"
  const renderPriorityChips = () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {PRIORITY_OPTIONS.map((o) => {
        const on = (user.priorities || []).includes(o.id);
        return (
          <button key={o.id} aria-pressed={on} style={{ ...styles.button, minHeight: 38, padding: "0 12px", fontSize: 13, ...(on ? styles.active : {}) }}
            onClick={() => updateUser({ priorities: on ? user.priorities.filter((x) => x !== o.id) : [...(user.priorities || []), o.id] })}>
            {on ? "✓ " : ""}{o.label}
          </button>
        );
      })}
    </div>
  );

  // Install card: warns inside other apps' browsers, shows iPhone steps, or a real Install button where allowed.
  const renderInstallCard = (where) => {
    if (installEnv.standalone) return null;
    const onHome = where === "home";
    if (onHome && installHidden && !installEnv.inApp) return null;
    const step = (n, text) => (
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 8 }}>
        <span style={{ minWidth: 24, height: 24, borderRadius: 12, background: BRAND.soft, color: BRAND.green, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 13 }}>{n}</span>
        <span style={{ fontSize: 14 }}>{text}</span>
      </div>
    );
    if (installEnv.inApp) {
      return (
        <div style={{ ...styles.card, border: "1px solid rgba(251,191,36,.5)", background: "rgba(120,53,15,.35)" }}>
          <h3 style={{ marginTop: 0 }}>Your progress may not be saved here</h3>
          <p style={{ ...styles.muted, marginTop: 0, fontSize: 14 }}>You've opened Kawani inside {installEnv.inApp}. Its built-in browser often forgets everything when you close it.</p>
          {installEnv.ios ? (
            <>
              {step(1, <>Tap <strong>•••</strong> or the <strong>Share</strong> button in this screen.</>)}
              {step(2, <>Choose <strong>Open in Safari</strong> (or copy the link below and paste it into Safari).</>)}
              {step(3, <>In Safari, add it to your Home Screen — the steps will show there.</>)}
            </>
          ) : (
            <>
              {step(1, <>Tap <strong>⋮</strong> at the top right.</>)}
              {step(2, <>Choose <strong>Open in Chrome</strong> (or your browser), then install it from there.</>)}
            </>
          )}
          <button style={{ ...styles.primary, width: "100%", marginTop: 12 }} onClick={copyAppLink}><Icon name="note" size={18} style={{ marginRight: 6 }} />Copy the app link</button>
          {moveMessage ? <div style={{ ...styles.muted, fontSize: 13, marginTop: 8 }}>{moveMessage}</div> : null}
        </div>
      );
    }
    return (
      <div style={{ ...styles.card, border: "1px solid rgba(16,185,129,.4)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
          <h3 style={{ margin: 0 }}>Put Kawani on your home screen</h3>
          {onHome ? <button style={{ ...styles.button, minHeight: 30, padding: "0 10px", fontSize: 12 }} onClick={dismissInstall}>Not now</button> : null}
        </div>
        <p style={{ ...styles.muted, fontSize: 14, margin: "6px 0 0" }}>Opens like an app, full screen — and keeps your progress safe. {installEnv.ios ? "On iPhone, Safari can clear websites you haven't opened for a week." : ""}</p>
        {onHome && !canPromptInstall && !installStepsOpen ? (
          <button style={{ ...styles.primary, width: "100%", marginTop: 10, minHeight: 44 }} onClick={() => setInstallStepsOpen(true)}>Show me how (30 seconds)</button>
        ) : canPromptInstall ? (
          <button style={{ ...styles.primary, width: "100%", marginTop: 12 }} onClick={promptInstall}><Icon name="phone" size={18} style={{ marginRight: 6 }} />Install app</button>
        ) : installEnv.ios ? (
          <>
            {installEnv.iosOtherBrowser
              ? step(1, <>Tap the <strong>Share</strong> button <strong>⬆</strong> in the address bar (or open this page in Safari).</>)
              : step(1, <>Tap the <strong>Share</strong> button <strong>⬆</strong> at the bottom of Safari.</>)}
            {step(2, <>Scroll down and tap <strong>Add to Home Screen</strong> </>)}
            {step(3, <>Tap <strong>Add</strong>, then always open Kawani from the new icon.</>)}
            {step(4, <>Bring your progress: here, go to <strong>Profile › Move my progress</strong> and copy your code, then paste it into the new app.</>)}
            <p style={{ ...styles.muted, fontSize: 12, marginBottom: 0 }}>On iPhone the microphone sometimes doesn't work in the home-screen version — you can still say answers out loud and tap “I said it”.</p>
          </>
        ) : (
          <>
            {step(1, <>Open your browser menu (<strong>⋮</strong> or <strong>⋯</strong>).</>)}
            {step(2, <>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</>)}
          </>
        )}
      </div>
    );
  };

  // Move my progress: a code you copy here and paste in the home-screen app (or another phone).
  const renderMoveProgress = (onWelcome) => (
    <div>
      {!onWelcome ? (
        <div style={styles.grid2}>
          <button style={styles.primary} onClick={createMoveCode}><Icon name="arrow" size={18} style={{ marginRight: 6 }} />Copy my code</button>
          <button style={styles.button} onClick={() => { setMoveOpen(true); pasteFromClipboard(); }}><Icon name="arrow" size={18} style={{ marginRight: 6 }} />Paste a code</button>
        </div>
      ) : (
        <button style={{ ...styles.primary, width: "100%" }} onClick={() => { setMoveOpen(true); pasteFromClipboard(); }}><Icon name="arrow" size={18} style={{ marginRight: 6 }} />Paste my progress code</button>
      )}
      {moveCode && !onWelcome ? (
        <textarea readOnly value={moveCode} onFocus={(e) => e.target.select()} aria-label="Your progress code" style={{ ...styles.input, width: "100%", height: 70, marginTop: 10, fontSize: 11, fontFamily: "monospace", boxSizing: "border-box" }} />
      ) : null}
      {moveOpen ? (
        <div style={{ marginTop: 10 }}>
          <textarea value={pasteCode} onChange={(e) => setPasteCode(e.target.value)} placeholder="Tap and hold here, then Paste your code (starts with BBX)" aria-label="Paste your progress code" style={{ ...styles.input, width: "100%", height: 70, fontSize: 12, fontFamily: "monospace", boxSizing: "border-box" }} />
          <button style={{ ...styles.primary, width: "100%", marginTop: 8 }} onClick={() => restoreFromCode()}>Bring my progress here</button>
        </div>
      ) : null}
      {moveMessage ? <div style={{ ...styles.muted, fontSize: 13, marginTop: 8 }}>{moveMessage}</div> : null}
    </div>
  );

  // Daily goal: four everyday goals plus Fast track for people who want real progress quickly.
  const renderGoalPicker = () => (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
        {DAILY_GOAL_OPTIONS.filter((g) => g !== FAST_TRACK_GOAL).map((g) => (
          <button key={g} style={{ ...styles.button, padding: "6px 2px", minWidth: 0, fontSize: 13, ...(dailyGoal === g ? styles.active : {}) }} onClick={() => updateUser({ dailyGoal: g })}>{GOAL_LABELS[g]}<div style={{ fontSize: 11, opacity: 0.7 }}>~{goalMinutes(g)} min</div></button>
        ))}
      </div>
      <button style={{ ...styles.button, width: "100%", marginTop: 8, padding: "8px 10px", textAlign: "left", ...(dailyGoal === FAST_TRACK_GOAL ? styles.active : {}) }} onClick={() => updateUser({ dailyGoal: FAST_TRACK_GOAL })}>
        <strong>Fast track · ~{goalMinutes(FAST_TRACK_GOAL)} min a day</strong>
        <div style={{ fontSize: 12, opacity: 0.8, fontWeight: 500 }}>The pace of people who learn fastest — two or three long lessons a day.</div>
      </button>
      <p style={{ ...styles.muted, marginTop: 8, fontSize: 13 }}>{GOAL_LABELS[dailyGoal] || "Custom"}: {dailyGoal} XP — about {Math.ceil(dailyGoal / AVG_XP_PER_ANSWER)} correct answers, roughly {goalMinutes(dailyGoal)} minutes a day. Hitting it keeps your streak alive.</p>
    </>
  );

  const renderLearn = () => {
    const stage = user.learningStage;
    const hour = new Date().getHours();
    const xpLeft = Math.max(0, dailyGoal - dailyXp);
    const atRisk = !goalMetToday && (user.dayStreak || 0) > 0 && hour >= 17;
    const stepStage = stage === "intro" ? "word-choice" : stage;
    const stepNo = STAGES.indexOf(stepStage) + 1;
    const fixFirst = stage === "test" && user.lastTestFailed && weakItems.length > 0;
    const testNeed = testNeeded(user.levelProgress?.[user.currentLevel]?.testFails || 0);
    const mainLabel = fixFirst
      ? `Fix your mistakes first (${weakItems.length})`
      : stage === "test" ? (user.lastTestFailed ? "Retake the Level Test" : "Take the Level Test")
        : stage === "mastered" ? "Start today's practice" : "Start today's lesson";
    const mainSub = fixFirst
      ? "Then retake the test"
      : stage === "test" ? `${TEST_LENGTH} questions · pass with ${testNeed}`
        : `${lessonLen} questions · about ${Math.round((lessonLen * SECONDS_PER_ANSWER) / 60)} min`;
    const missionDone = user.missionDoneDate === today;
    const lessonStage = stage !== "test" && !fixFirst;
    const dueNow = dueItems.filter((x) => x.topicId !== "phrasebook").length;
    const revisePlanned = Math.min(dueNow, Math.round(lessonLen * REVIEW_SHARE[adaptiveMode]));
    return (
      <>
        <div style={{ ...styles.row, padding: "0 2px" }}>
          <KawaniLogo size={30} />
          {Object.keys(profiles).length > 1 ? <button style={{ ...styles.button, minHeight: 36, fontSize: 13, padding: "0 12px" }} onClick={() => setShowProfileManager(true)}>Switch learner</button> : null}
        </div>
        {(() => {
          // Toki greets whoever is learning: by name, time of day and how their day is going.
          const g = tokiGreeting(activeProfile, { hour, practisedToday: dailyXp > 0, goalMet: goalMetToday, streak: user.dayStreak || 0, firstVisit: !user.xp && !Object.keys(user.drillStats || {}).length });
          return (
            <div data-toki-greeting style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
              <Toki mood={g.mood} size={96} />
              <div style={{ flex: 1, minWidth: 0, background: "#FFFFFF", border: `1px solid ${BRAND.line}`, borderRadius: "20px 20px 20px 6px", padding: "12px 14px", marginBottom: 30 }}>
                <div style={{ fontFamily: HEADING_FONT, fontWeight: 800, fontSize: 21, lineHeight: 1.15, letterSpacing: "-0.01em" }}>{g.line}</div>
                <div style={{ ...styles.muted, fontSize: 14, marginTop: 4, lineHeight: 1.4 }}>{g.sub}</div>
              </div>
            </div>
          );
        })()}

        <div style={styles.hero}>
          <button data-continue style={{ ...styles.primary, width: "100%", marginTop: 0, minHeight: 72, display: "block" }} onClick={fixFirst ? () => startFlow("weak") : () => startLevel()}>
            <div style={{ fontSize: 18 }}>{mainLabel}</div>
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.85, marginTop: 2 }}>{mainSub}</div>
          </button>
          {fixFirst ? <button style={{ ...styles.button, width: "100%", marginTop: 8 }} onClick={() => startLevel()}>Retake Level Test</button> : null}
          {(stage === "word-choice" || stage === "intro") && adaptiveMode === "stretch" ? (
            <button style={{ ...styles.button, width: "100%", marginTop: 8, fontSize: 13 }} onClick={() => startLevel({ skipChoice: true })}>You're doing well — skip multiple choice, go straight to typing</button>
          ) : null}
          <div style={{ height: 14 }} />
          <div style={{ ...styles.row, alignItems: "center" }}>
            {renderRing(dailyXp, dailyGoal)}
            <div style={{ flex: 1, paddingLeft: 8 }}>
              <div style={{ ...styles.muted, fontSize: 13 }}>Level {user.currentLevel}</div>
              <h1 style={{ ...styles.title, fontSize: 24, margin: "2px 0 0" }}>{levelInfo.title}</h1>
            </div>
            {renderStreakBadge()}
          </div>
          <div style={{ ...styles.progress, marginTop: 16 }}><div style={progressFill(levelFraction * 100)} /></div>
          <div style={{ ...styles.muted, marginTop: 8, fontSize: 14 }}>
            {stage === "mastered" ? `All ${levelRoadmap.length} levels complete` : stage === "test" ? "Last step: the Level Test" : `${partCount > 1 ? `Part ${partNo} of ${partCount} · ` : ""}Step ${stepNo} of ${isLastPart ? STAGES.length : 3}: ${STAGE_LABELS[stepStage]}`}
          </div>
          {(() => {
            // The next big goal: Survival (500 words), then Basic conversation (1,000).
            const goal = GOALS.find((g) => wordsKnown < g.words);
            if (!goal) return <div style={{ marginTop: 8, fontSize: 13, color: BRAND.green }}>Basic conversation reached — {wordsKnown} words known</div>;
            const prevGoal = GOALS[GOALS.indexOf(goal) - 1]?.words || 0;
            return (
              <div style={{ marginTop: 10 }} title={goal.about}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span>{goal.label} goal: <strong>{wordsKnown}</strong> / {goal.words.toLocaleString("en-AU")} words</span>
                  <span style={{ opacity: 0.7 }}>{Math.round((wordsKnown / goal.words) * 100)}%</span>
                </div>
                <div style={{ ...styles.progress, height: 6, marginTop: 4 }}><div style={progressFill(((wordsKnown - prevGoal) / (goal.words - prevGoal)) * 100)} /></div>
              </div>
            );
          })()}
          {adaptiveMode !== "steady" ? <div style={{ marginTop: 6, fontSize: 13, color: adaptiveMode === "stretch" ? BRAND.green : "#7A4F00" }}><Icon name={adaptiveMode === "stretch" ? "bolt" : "sparkle"} size={15} style={{ marginRight: 4 }} />{adapt.label} mode — {adaptiveMode === "stretch" ? "you're flying, so lessons skip easy steps." : "extra practice and free hints for now."}</div> : null}
          {atRisk ? <div style={{ color: "#7A4F00", marginTop: 6, fontSize: 14 }}><Icon name="flame" size={15} style={{ marginRight: 4 }} />Streak at risk — about {Math.ceil(xpLeft / AVG_XP_PER_ANSWER)} correct answers to keep it.</div> : null}
          {lessonStage ? (
            <>
              <div role="group" aria-label="Lesson length" style={{ display: "flex", gap: 6, marginTop: 10 }}>
                {LESSON_LENGTHS.map((o) => (
                  <button key={o.n} aria-pressed={lessonLen === o.n} style={{ ...styles.button, flex: 1, minHeight: 36, fontSize: 13, padding: "0 6px", ...(lessonLen === o.n ? styles.active : {}) }} onClick={() => updateUser({ lessonLength: o.n })}>
                    {o.min} min
                  </button>
                ))}
              </div>
              <div style={{ ...styles.muted, fontSize: 13, marginTop: 10, lineHeight: 1.5 }}>
                <strong style={{ color: "#3D4A42" }}>In this lesson:</strong>{" "}
                {revisePlanned ? `${revisePlanned} to revise · ` : ""}
                {stage === "mastered" ? "practice across all topics" : `new: ${STAGE_LABELS[stepStage]}`} · listening, speaking and more
              </div>
            </>
          ) : null}
          {stage === "intro" ? (
            <details style={{ marginTop: 12 }}>
              <summary style={{ ...styles.muted, cursor: "pointer", fontSize: 14 }}>Preview this level's words</summary>
              <div style={{ ...styles.grid2, marginTop: 10 }}>{levelWords.slice(0, 16).map((w) => <div key={itemKey(w)} style={styles.item}><strong style={{ color: BRAND.green }}>{w.idn}</strong><div style={styles.muted}>{w.eng}</div></div>)}</div>
            </details>
          ) : null}
        </div>

        {(() => {
          // Week-one check: placed above Level 1 but finding it hard → offer the level below.
          const t = user.placementTrack || {};
          const struggling = user.placedLevel > 1 && user.currentLevel === user.placedLevel && !user.weekCheckDone && user.placedAt && daysBetween(user.placedAt, today) <= 7 && (t.n || 0) >= 20 && (t.ok || 0) / t.n < 0.6;
          if (!struggling) return null;
          return (
            <div style={{ ...styles.card, border: "1px solid rgba(250,204,21,.4)" }}>
              <h3 style={{ marginTop: 0 }}>Finding Level {user.currentLevel} hard?</h3>
              <p style={{ ...styles.muted, fontSize: 14, marginTop: 0 }}>You've got {Math.round(((t.ok || 0) / t.n) * 100)}% right since your level check. Going back a level builds the basics first — you'll move up quickly.</p>
              <div style={styles.grid2}>
                <button style={styles.primary} onClick={() => goBackToLevel(user.currentLevel - 1)}>Go back to Level {user.currentLevel - 1}</button>
                <button style={styles.button} onClick={() => updateUser({ weekCheckDone: true })}>Keep going</button>
              </div>
            </div>
          );
        })()}
        {renderFeedback()}

        {(() => {
          // Everything else for today as small tiles; a tile either starts straight away or opens its card below.
          const lvl = user.currentLevel || 1;
          const nextScene = SCENES.find((x) => x.level <= lvl && !user.sceneStars?.[x.id]);
          const slangOk = speakingStyle !== "polite" && lvl >= 3 && !user.slangNudgeDone;
          const installEl = renderInstallCard("home");
          const followOn = missionAsk || missionFollow || heardNote;
          const list = [
            followOn ? { id: "follow", icon: "flag", title: "Yesterday's mission", sub: "How did it go?", hot: true } : null,
            nextScene ? { id: "scene", icon: "chat", title: "Talk with a local", sub: nextScene.title, go: () => startScene(nextScene) } : null,
            Object.keys(user.drillStats || {}).length >= 15 ? { id: "shadow", icon: "mic", title: "Shadowing", sub: "10 phrases · 3 min", go: startShadow } : null,
            wotd ? { id: "wotd", icon: "star", title: "Word of the day", sub: user.wotdDoneDate === today ? `${wotd.idn} ✓` : wotd.idn } : null,
            mission ? { id: "mission", icon: "flag", title: "Today's mission", sub: missionDone ? "Done ✓" : mission.title } : null,
            slangOk ? { id: "slang", icon: "people", title: "Learn some slang?", sub: "gpp, otw, mantap…" } : null,
            installEl ? { id: "install", icon: "phone", title: "Install the app", sub: "Home screen, full screen" } : null
          ].filter(Boolean);
          if (!list.length) return null;
          const open = homePanel && list.some((t) => t.id === homePanel) ? homePanel : missionFollow || heardNote ? "follow" : null;
          return (
            <>
              <div data-home-tiles style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
                {list.map((t) => (
                  <button key={t.id} data-tile={t.id} aria-expanded={t.go ? undefined : open === t.id} onClick={() => (t.go ? t.go() : setHomePanel(open === t.id ? "" : t.id))}
                    style={{ ...styles.button, minHeight: 64, padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, textAlign: "left", borderRadius: 18, background: open === t.id ? BRAND.soft : "#FFFFFF", borderColor: t.hot ? BRAND.sun : open === t.id ? BRAND.green : BRAND.line }}>
                    <span style={{ width: 36, height: 36, borderRadius: 12, background: t.hot ? "#FDF1D6" : BRAND.soft, color: BRAND.green, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon name={t.icon} size={19} /></span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: "block", fontWeight: 800, fontSize: 14, color: BRAND.ink }}>{t.title}</span>
                      <span style={{ display: "block", fontSize: 12, color: BRAND.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.sub}</span>
                    </span>
                  </button>
                ))}
              </div>
              {open === "follow" ? <div data-home-panel>{missionAsk || missionFollow || heardNote ? (
          <div data-mission-follow style={{ ...styles.card, display: "flex", gap: 10, alignItems: "flex-start" }}>
            <Toki mood={missionFollow?.how === "great" ? "celebrate" : "wave"} size={56} />
            <div style={{ flex: 1, minWidth: 0 }}>
              {!missionFollow && missionAsk ? (
                <>
                  <div style={{ ...styles.muted, fontSize: 12, fontWeight: 800, letterSpacing: ".04em" }}>YESTERDAY'S MISSION</div>
                  <h3 style={{ margin: "2px 0 4px" }}>{missionYesterday.title}</h3>
                  <p style={{ ...styles.muted, fontSize: 14, margin: "0 0 10px" }}>How did it go?</p>
                  <div style={{ display: "grid", gap: 6 }}>
                    <button style={styles.button} onClick={() => answerMissionFollow("great")}>It went well</button>
                    <button style={styles.button} onClick={() => answerMissionFollow("sortof")}>Sort of</button>
                    <button style={styles.button} onClick={() => answerMissionFollow("skipped")}>I didn't get the chance</button>
                  </div>
                </>
              ) : null}
              {missionFollow?.step === "word" ? (
                <>
                  <h3 style={{ margin: "0 0 4px" }}>{missionFollow.how === "great" ? "Mantap! Well done." : "That's how you learn — it counts!"}</h3>
                  {missionFollow.how === "sortof" ? <p style={{ ...styles.muted, fontSize: 13, margin: "0 0 6px" }}>I've put “{missionYesterday.idn}” in tomorrow's reviews. {missionYesterday.tip || ""}</p> : null}
                  <p style={{ ...styles.muted, fontSize: 14, margin: "0 0 8px" }}>Did you hear a word you didn't know? Save it and I'll help you learn it.</p>
                  <input aria-label="Word you heard" style={styles.input} value={heardDraft.idn} placeholder="The word you heard" autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setHeardDraft({ ...heardDraft, idn: e.target.value })} />
                  <input aria-label="What it means (if you know)" style={{ ...styles.input, marginTop: 6 }} value={heardDraft.eng} placeholder="What it means (if you know)" onChange={(e) => setHeardDraft({ ...heardDraft, eng: e.target.value })} />
                  <div style={{ ...styles.grid2, marginTop: 8 }}>
                    <button style={styles.primary} disabled={!heardDraft.idn.trim()} onClick={saveHeardWord}>Save word</button>
                    <button style={styles.button} onClick={finishMissionFollow}>{heardNote ? "Done" : "No new words"}</button>
                  </div>
                </>
              ) : null}
              {heardNote ? <p data-heard-note style={{ fontSize: 14, margin: "8px 0 0" }}>{heardNote}</p> : null}
              {!missionFollow && !missionAsk && heardNote ? <button style={{ ...styles.button, marginTop: 8 }} onClick={() => setHeardNote("")}>OK</button> : null}
            </div>
          </div>
        ) : null}</div> : null}
              {open === "wotd" ? <div data-home-panel style={styles.card}>{wotd ? (
              <div style={{ ...styles.item, marginBottom: mission ? 8 : 0 }}>
                <div style={styles.row}>
                  <div>
                    <div style={{ ...styles.muted, fontSize: 12 }}><Icon name="star" size={18} style={{ marginRight: 6 }} />Word of the day {user.wotdDoneDate === today ? "· bonus collected ✓" : `· +${WOTD_XP} XP`}</div>
                    <div style={{ fontSize: 20, fontWeight: 900, color: BRAND.green }}>{wotd.idn} <span style={{ ...styles.muted, fontSize: 14, fontWeight: 600 }}>— {wotd.eng}</span></div>
                  </div>
                  <button style={{ ...styles.button, minWidth: 44, minHeight: 40, padding: 0 }} onClick={() => speak(wotd.idn)} aria-label="Hear the word of the day"><Icon name="speaker" /></button>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button style={{ ...styles.button, flex: 1, minHeight: 38 }} onClick={() => practiseWords([wotd.key])}>Practise it</button>
                  <button style={{ ...styles.button, flex: 1, minHeight: 38 }} onClick={skipWotd}>{user.wotdDoneDate === today ? "↻ Another word" : "I know it — next"}</button>
                </div>
              </div>
            ) : null}</div> : null}
              {open === "mission" ? <div data-home-panel style={styles.card}>{mission ? (
              <div style={{ ...styles.item, opacity: missionDone ? 0.7 : 1 }}>
                <div style={{ ...styles.muted, fontSize: 12 }}><Icon name="flag" size={18} style={{ marginRight: 6 }} />Real-world mission · +{MISSION_XP} XP</div>
                <div style={{ fontWeight: 800, marginTop: 2 }}>{mission.title}</div>
                <div style={{ ...styles.row, marginTop: 6 }}>
                  <div><strong style={{ color: BRAND.green }}>{mission.idn}</strong><div style={{ ...styles.muted, fontSize: 13 }}>{mission.eng}</div></div>
                  <button style={{ ...styles.button, minWidth: 44, minHeight: 40, padding: 0 }} onClick={() => speak(mission.idn)} aria-label="Hear the mission phrase"><Icon name="speaker" /></button>
                </div>
                {mission.tip ? <div style={{ ...styles.muted, marginTop: 6, fontSize: 12 }}><Icon name="bulb" size={18} style={{ marginRight: 6 }} />{mission.tip}</div> : null}
                {missionDone
                  ? <div style={{ ...styles.muted, marginTop: 8, fontSize: 13 }}>✓ Done today — bagus!</div>
                  : <button style={{ ...styles.button, width: "100%", marginTop: 8, minHeight: 38 }} onClick={completeMission}>I did it </button>}
              </div>
            ) : null}</div> : null}
              {open === "slang" ? <div data-home-panel>{(() => {
          // One-time nudge: informal / both learners from Level 3 can opt into extra slang practice.
          if (speakingStyle === "polite" || (user.currentLevel || 1) < 3 || user.slangNudgeDone) return null;
          return (
            <div data-slang-nudge style={{ ...styles.card, display: "flex", gap: 10, alignItems: "flex-start" }}>
              <Toki mood="happy" size={56} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3 style={{ margin: "0 0 4px" }}>Want to learn some slang?</h3>
                <p style={{ ...styles.muted, fontSize: 14, margin: "0 0 10px" }}>The words your friends might use when they talk and text — gpp, otw, mantap, wkwk. Optional — it’s in Topics any time.</p>
                <div style={styles.grid2}>
                  <button style={styles.primary} onClick={() => startFlow("topic", undefined, { selectedTopicId: "slang_texting", slangNudgeDone: true })}>Let's go</button>
                  <button style={styles.button} onClick={() => updateUser({ slangNudgeDone: true })}>No thanks</button>
                </div>
              </div>
            </div>
          );
        })()}</div> : null}
              {open === "install" ? <div data-home-panel>{installEl}</div> : null}
            </>
          );
        })()}




      </>
    );
  };

  const renderSessionSummary = () => {
    const s = user.lastSession || { ...blankSession(), accuracy: 0, bonus: 0 };
    const pct = Math.round((s.accuracy || 0) * 100);
    return (
      <div style={styles.card}>
        <div style={{ display: "flex", justifyContent: "center" }}><Toki mood="celebrate" size={96} /></div>
        <h1 style={{ textAlign: "center", margin: "6px 0" }}>Session complete</h1>
        <div style={{ ...styles.grid3, marginTop: 14 }}>
          <div style={styles.stat}><strong style={{ fontSize: 22 }}>+{s.xp}</strong><div style={styles.muted}>XP</div></div>
          <div style={styles.stat}><strong style={{ fontSize: 22 }}>{pct}%</strong><div style={styles.muted}>Accuracy</div></div>
          <div style={styles.stat}><strong style={{ fontSize: 22 }}>{s.bestCombo}</strong><div style={styles.muted}>Best combo</div></div>
        </div>
        <div style={{ ...styles.row, marginTop: 16, justifyContent: "center", gap: 24 }}>
          {renderRing(dailyXp, dailyGoal, 84)}
          {renderStreakBadge()}
        </div>
        {(s.types || []).length ? (
          <div style={{ ...styles.item, marginTop: 14, fontSize: 14, textAlign: "center" }}>
            {s.reviews ? `${s.reviews} revised · ` : ""}{s.answered} answered · styles:{" "}
            {[...new Set((s.types || []).map((t) => STYLE_ICONS[t]).filter(Boolean))].map((icon) => <span key={icon} style={{ marginLeft: 6 }}><Icon name={icon} size={18} /></span>)}
          </div>
        ) : null}
        {s.bonus ? <div style={{ ...styles.good, marginTop: 14, textAlign: "center" }}>Accuracy bonus: +{s.bonus} coins</div> : null}
        {!goalMetToday ? <p style={{ ...styles.text, textAlign: "center", marginTop: 12 }}>{Math.max(0, dailyGoal - dailyXp)} XP to today's goal — one more round?</p> : <p style={{ ...styles.text, textAlign: "center", marginTop: 12 }}>Daily goal done. Anything more is a bonus </p>}
        {(() => {
          const flow = s.flow || user.currentFlow;
          if (!ONE_PASS_FLOWS.has(flow)) return <button style={{ ...styles.primary, width: "100%", marginTop: 14 }} onClick={() => startFlow(flow)}>Keep Going</button>;
          const done = new Set(user.passDone || []);
          const left = getPool(flow).filter((d) => !done.has(d.id)).length;
          return left ? (
            <button style={{ ...styles.primary, width: "100%", marginTop: 14 }} onClick={() => startFlow(flow, null, { passDone: user.passDone })}>Keep Going ({left} left)</button>
          ) : (
            <>
              <div style={{ ...styles.good, marginTop: 14, textAlign: "center" }}>Round complete — you've practised every item ✓</div>
              <button style={{ ...styles.button, width: "100%", marginTop: 10 }} onClick={() => startFlow(flow)}>Practise these again</button>
            </>
          );
        })()}
        <button style={{ ...styles.button, width: "100%", marginTop: 8 }} onClick={() => updateUser({ activeTab: "learn" })}>Done for now</button>
      </div>
    );
  };

  const renderLevelComplete = () => {
    const info = user.lastUnlocked || {};
    const completed = levelRoadmap.find((l) => l.level === info.completedLevel) || levelRoadmap[0];
    const next = info.isLast ? null : levelRoadmap.find((l) => l.level === info.nextLevel);
    return (
      <div style={styles.card}>
        <div style={{ display: "flex", justifyContent: "center" }}><Toki mood="celebrate" size={96} /></div>
        <h1 style={{ textAlign: "center" }}>Level {completed.level} Complete</h1>
        <p style={{ ...styles.text, textAlign: "center" }}>{completed.capability}</p>
        <div style={{ ...styles.good, marginTop: 14, textAlign: "center" }}>+{LEVEL_COMPLETE_COINS} coins · {info.wordCount || 0} words · {info.phraseCount || 0} phrases</div>
        <div style={{ ...styles.item, marginTop: 14 }}><strong>Words learned:</strong><div style={{ ...styles.muted, marginTop: 6 }}>{(info.learnedWords || []).join(" · ")}</div></div>
        {next ? (
          <>
            <div style={{ ...styles.item, marginTop: 14 }}><strong>Unlocked: Level {next.level} — {next.title}</strong><div style={styles.muted}>{next.capability}</div></div>
            <button style={{ ...styles.primary, width: "100%", marginTop: 14 }} onClick={() => updateUser({ activeTab: "learn", learningStage: "intro", feedback: null })}>Start Next Level</button>
          </>
        ) : (
          <>
            <div style={{ ...styles.item, marginTop: 14 }}><strong>You've finished every level </strong><div style={styles.muted}>Keep your streak alive with reviews, weak items, and topic packs.</div></div>
            <button style={{ ...styles.primary, width: "100%", marginTop: 14 }} onClick={() => updateUser({ activeTab: "learn" })}>Continue Practice</button>
          </>
        )}
      </div>
    );
  };

  const renderAssessmentResult = () => {
    const pl = user.placement || {};
    const lvl = pl.startLevel || 1;
    const info = levelRoadmap[lvl - 1];
    const asked = pl.asked || [];
    const levels = Array.from(new Set(asked.map((a) => a.level))).sort((a, b) => a - b);
    const mode = pl.mode || "steady";
    const lower = pl.retake && !pl.applied && lvl < (pl.prevLevel || 1);
    return (
      <div style={{ ...styles.card, textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }}><Toki mood="celebrate" size={96} /></div>
        <h1 style={{ margin: "6px 0" }}>{lower ? `This came out at Level ${lvl}` : `You're starting at Level ${lvl}`}</h1>
        <p style={{ ...styles.text, margin: 0 }}>{info?.title}</p>
        <p style={{ ...styles.muted, marginTop: 8 }}>You got {pl.score || 0} of {asked.length} right{pl.estWords ? ` · you already know about ${pl.estWords} words` : ""}.</p>
        <div style={{ display: "grid", gap: 8, marginTop: 14, textAlign: "left" }}>
          {levels.map((l) => {
            const mine = asked.filter((a) => a.level === l);
            const ok = pl.passed?.[l];
            return (
              <div key={l} style={{ ...styles.item, display: "flex", justifyContent: "space-between" }}>
                <span><strong>Level {l}</strong> · {levelRoadmap[l - 1].title}</span>
                <span style={{ color: ok ? BRAND.green : BRAND.muted }}>{mine.filter((a) => a.ok).length}/{mine.length} {ok ? "✓" : ""}</span>
              </div>
            );
          })}
        </div>
        <div style={{ ...styles.item, textAlign: "left", marginTop: 12, fontSize: 14, display: "grid", gap: 6 }}>
          <strong>Your plan</strong>
          <span><Icon name="pencil" size={18} style={{ marginRight: 6 }} />{lvl <= TAP_MAX_LEVEL && (user.answerStyle || "auto") !== "type" ? "Answer by tapping words and tiles; each word switches to typing once it has stuck." : "Type your answers — the fastest way to remember."}</span>
          <span>Starting in {ADAPTIVE[mode].label} mode — {ADAPTIVE[mode].about.charAt(0).toLowerCase() + ADAPTIVE[mode].about.slice(1)}</span>
          {lvl > 1 ? <span><Icon name="repeat" size={18} style={{ marginRight: 6 }} />Words from Levels 1{lvl > 2 ? `–${lvl - 1}` : ""} come back as quick reviews this week, to confirm you know them.</span> : <span>Short lessons from the most useful words first.</span>}
        </div>
        {lower ? (
          <>
            <button style={{ ...styles.primary, width: "100%", marginTop: 12 }} onClick={() => goBackToLevel(lvl)}>Go back to Level {lvl}</button>
            <button style={{ ...styles.button, width: "100%", marginTop: 8 }} onClick={() => updateUser({ activeTab: "learn" })}>Stay at Level {pl.prevLevel}</button>
          </>
        ) : (
          <button style={{ ...styles.primary, width: "100%", marginTop: 12, minHeight: 56 }} onClick={() => startLevel()}>▶ Start my first lesson</button>
        )}
      </div>
    );
  };

  const renderPlacementResult = () => {
    const pl = user.placement || {};
    if (pl.adaptive) return renderAssessmentResult();
    const items = pl.items || [];
    const res = pl.results || {};
    const passed = pl.passed || 0;
    return (
      <div style={{ ...styles.card, textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }}><Toki mood="celebrate" size={96} /></div>
        <h1 style={{ margin: "6px 0" }}>{passed ? `Starting at Level ${passed + 1}` : "Starting at Level 1"}</h1>
        <p style={styles.text}>You got {pl.score || 0} of {items.length} right.</p>
        <div style={{ display: "grid", gap: 8, marginTop: 14, textAlign: "left" }}>
          {Array.from({ length: PLACEMENT_LEVELS }, (_, i) => i + 1).map((lvl) => {
            const mine = items.filter((x) => x.level === lvl);
            const c = mine.filter((x) => res[x.id]).length;
            const skip = lvl <= passed;
            return (
              <div key={lvl} style={{ ...styles.item, display: "flex", justifyContent: "space-between" }}>
                <span><strong>Level {lvl}</strong> · {levelRoadmap[lvl - 1].title}</span>
                <span style={{ color: skip ? BRAND.green : BRAND.muted }}>{c}/{mine.length} {skip ? "✓ skipped" : ""}</span>
              </div>
            );
          })}
        </div>
        <p style={{ ...styles.muted, fontSize: 13, marginTop: 12 }}>{passed ? "Skipped levels stay open for practice in Topics and reviews." : "No problem — Level 1 moves quickly if you already know some words."}</p>
        <button style={{ ...styles.primary, width: "100%", marginTop: 12 }} onClick={() => updateUser({ activeTab: "learn" })}>Let's go</button>
      </div>
    );
  };

  const renderShadow = () => {
    if (!shadow) return renderLearn();
    const item = shadow.items[shadow.i];
    const last = shadow.last;
    if (shadow.done) {
      return (
        <div data-shadow-done style={{ ...styles.card, textAlign: "center", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "center" }}><Toki mood={shadow.good >= 8 ? "celebrate" : "happy"} size={104} /></div>
          <h2 style={{ margin: 0 }}>{shadow.good >= 8 ? "Smooth! Kamu lancar." : "Nice shadowing!"}</h2>
          <div style={styles.muted}>{shadow.good}/{shadow.items.length} said well{shadow.avg ? ` · average ${shadow.avg.toFixed(1)}/5` : ""} · +{shadow.xp} XP</div>
          <div style={{ ...styles.item, textAlign: "left" }}>
            {shadow.results.map((r, k) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderTop: k ? `1px solid ${BRAND.line}` : 0 }}>
                <div style={{ flex: 1 }}><strong>{shadow.items[k].idn}</strong><div style={{ ...styles.muted, fontSize: 12 }}>{shadow.items[k].eng}</div></div>
                <span style={{ fontWeight: 800, color: r.score ? SPEECH_SCORE_COLORS[r.score] : BRAND.muted }}>{r.score ? `${r.score}/5` : r.self ? "said" : "skipped"}</span>
                <button aria-label={`Hear ${shadow.items[k].idn}`} style={{ ...styles.button, minHeight: 36, minWidth: 36, padding: 0 }} onClick={() => playShadow(shadow.items[k])}><Icon name="speaker" /></button>
              </div>
            ))}
          </div>
          <button style={styles.primary} onClick={exitShadow}>Done</button>
          <button style={styles.button} onClick={startShadow}>Another 10</button>
        </div>
      );
    }
    return (
      <div data-shadow style={{ ...styles.card, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={styles.row}>
          <button style={styles.button} onClick={exitShadow}>← Exit</button>
          <span style={styles.badge}>Shadowing · {shadow.i + 1}/{shadow.items.length}</span>
        </div>
        <div style={styles.progress}><div style={progressFill((shadow.i / shadow.items.length) * 100)} /></div>
        <div style={{ ...styles.muted, fontSize: 14 }}>Listen, then say it straight back — same speed, same tune.</div>
        <div style={{ textAlign: "center", padding: "6px 0" }}>
          <div style={{ fontFamily: HEADING_FONT, fontWeight: 800, fontSize: 30, lineHeight: 1.15 }}>{item.idn}</div>
          <div style={{ ...styles.muted, marginTop: 4 }}>{item.eng}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button style={{ ...styles.button, flex: 1 }} onClick={() => playShadow(item)}><Icon name="speaker" size={18} style={{ marginRight: 6 }} />Hear it</button>
          <button style={{ ...styles.button, minWidth: 64 }} aria-label="Hear it slowly" onClick={() => playShadow(item, true)}>0.7×</button>
        </div>
        {voiceSupported ? (
          <>
            <button data-shadow-mic style={{ ...styles.primary, minHeight: 64, fontSize: 18, ...(recording ? { background: "#f59e0b" } : {}) }} onClick={() => startVoice(shadowHeard)}>
              {recording ? "Listening… tap to stop" : last?.score ? "Say it again" : "Tap and say it"}
            </button>
            {micShown ? <MicMeter active={recording} live={micLive} peakRef={micPeakRef} /> : null}
          </>
        ) : (
          <button style={{ ...styles.primary, minHeight: 64, fontSize: 18 }} onClick={() => shadowNext(shadow, { self: true, idn: item.idn })}>I said it out loud ✓</button>
        )}
        {voiceMessage ? <div style={styles.muted}>{voiceMessage}</div> : null}
        {last?.msg ? <div style={styles.muted}>{last.msg}</div> : null}
        {last?.score ? (
          <div data-shadow-result style={last.score >= SPEECH_PASS_SCORE ? styles.good : styles.bad}>
            {renderSpeechScore(last.score, last.words)}
            <div style={{ fontSize: 13, marginTop: 6, color: "#3D4A42" }}>We heard: “{last.heard}”{last.score >= SPEECH_PASS_SCORE ? " — next one coming…" : ""}</div>
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 8 }}>
          {last?.score && last.score < SPEECH_PASS_SCORE ? <button style={{ ...styles.button, flex: 1 }} onClick={() => shadowNext(shadow, { score: last.score, idn: item.idn })}>Move on</button> : null}
          {!last?.score ? <button style={{ ...styles.button, flex: 1 }} onClick={() => shadowNext(shadow, { skipped: true, idn: item.idn })}>Skip</button> : null}
        </div>
      </div>
    );
  };

  const renderScene = () => {
    const sc = SCENES.find((x) => x.id === scene?.id);
    if (!sc) return renderLearn();
    const node = sc.nodes[scene.nodeId];
    const voice = sc.who.voice;
    const exchanges = Object.values(sc.nodes).filter((n) => !n.end).length;
    const doneCount = scene.log.filter((m) => m.who === "me" && m.ok).length;
    const chip = { ...styles.button, minHeight: 40, minWidth: 40, padding: "0 12px", fontSize: 13, borderRadius: 20 };
    const latest = scene.log.map((m) => m.who).lastIndexOf("them");
    const bubble = (m, i) => {
      if (m.who === "toki") {
        return (
          <div key={i} data-scene-toki style={{ display: "flex", gap: 6, alignItems: "flex-end" }}>
            <Toki mood="thinking" size={48} />
            <div style={{ flex: 1, background: "#EEF6E8", border: `1px solid ${BRAND.belly}`, borderRadius: "18px 18px 18px 6px", padding: "10px 12px", fontSize: 14, lineHeight: 1.4 }}>{m.text}</div>
          </div>
        );
      }
      if (m.who === "me") {
        return (
          <div key={i} style={{ alignSelf: "flex-end", maxWidth: "80%", background: m.ok ? BRAND.green : "#FFFFFF", color: m.ok ? "#FFFFFF" : BRAND.ink, border: m.ok ? 0 : "2px dashed #E9A23B", borderRadius: "20px 20px 6px 20px", padding: "10px 14px" }}>
            <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.3 }}>{m.idn}</div>
            {m.eng ? <div style={{ fontSize: 13, opacity: 0.85, marginTop: 2 }}>{m.eng}</div> : null}
          </div>
        );
      }
      const isNew = i === latest && !scene.done;
      const hidden = isNew && !m.open && !scene.shown;
      const english = !isNew || m.open || scene.english || scene.done;
      return (
        <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-end", maxWidth: "88%" }}>
          <SceneAvatar who={sc.who} size={30} />
          <div style={{ background: "#FFFFFF", border: `1px solid ${BRAND.line}`, borderRadius: "20px 20px 20px 6px", padding: "10px 14px", boxShadow: isNew ? `0 0 0 3px ${BRAND.sun}55` : "none" }}>
            {hidden ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button aria-label="Play again" style={{ width: 40, height: 40, borderRadius: 20, border: 0, background: BRAND.green, color: "#FFFFFF", fontSize: 16 }} onClick={() => speak(m.idn, NORMAL_RATE, "id", voice)}>▶</button>
                  <div aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: 3 }}>{[10, 18, 26, 14, 22, 30, 16, 24, 12, 20, 28, 14].map((h, k) => <span key={k} style={{ width: 4, height: h, borderRadius: 2, background: BRAND.green }} />)}</div>
                </div>
                <div style={{ ...styles.muted, fontSize: 12, marginTop: 8 }}>Listen first · <button data-scene-show style={{ background: "none", border: 0, padding: 0, color: BRAND.green, fontWeight: 600, textDecoration: "underline", fontSize: 12, cursor: "pointer" }} onClick={() => setScene({ ...scene, shown: true })}>show text</button></div>
              </>
            ) : (
              <>
                <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.3 }}>{m.idn}</div>
                {english ? <div style={{ ...styles.muted, fontSize: 13, marginTop: 2 }}>{m.eng}</div> : null}
                {isNew ? <button aria-label="Play again" style={{ ...chip, minHeight: 32, marginTop: 6, fontSize: 12 }} onClick={() => speak(m.idn, NORMAL_RATE, "id", voice)}><Icon name="speaker" size={18} style={{ marginRight: 6 }} />Again</button> : null}
              </>
            )}
          </div>
        </div>
      );
    };
    const lastThem = [...scene.log].reverse().find((l) => l.who === "them");
    const options = scene.mode === "choose" && !scene.done ? sceneOptions(node, speakingStyle, activeProfile, scene.seed + scene.log.length) : [];
    const tiles = scene.mode === "tiles" && !scene.done ? sceneTiles(node, scene.seed + scene.log.length) : [];
    const used = new Set(scene.built.map((b) => b.k));
    return (
      <div data-scene={sc.id} style={{ ...styles.card, padding: 0, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: "86vh" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 12px 10px", borderBottom: `1px solid ${BRAND.line}` }}>
          <button aria-label="Leave the conversation" style={{ ...styles.button, minHeight: 40, minWidth: 40, padding: 0 }} onClick={exitScene}>✕</button>
          <SceneAvatar who={sc.who} size={40} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: HEADING_FONT, fontWeight: 800, fontSize: 18, lineHeight: 1.1 }}>{sc.title}</div>
            <div style={{ ...styles.muted, fontSize: 12 }}>{sc.who.name} · {sc.who.role}</div>
          </div>
          <div aria-label={`Reply ${Math.min(doneCount + 1, exchanges)} of about ${exchanges}`} style={{ display: "flex", gap: 4 }}>{Array.from({ length: exchanges }, (_, k) => <span key={k} style={{ width: 7, height: 7, borderRadius: 4, background: k < doneCount ? BRAND.green : BRAND.line }} />)}</div>
        </div>
        {scene.done ? (
          <div data-scene-done style={{ padding: "24px 18px", display: "flex", flexDirection: "column", gap: 14, textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 6 }}><Toki mood="celebrate" size={104} /><SceneAvatar who={sc.who} size={68} /></div>
            <div aria-label={`${scene.stars} of 3 stars`} style={{ fontSize: 34, letterSpacing: 4 }}>{[1, 2, 3].map((k) => <span key={k} style={{ color: k <= scene.stars ? BRAND.sun : BRAND.line }}>★</span>)}</div>
            <h2 style={{ margin: 0, fontSize: 28 }}>{sc.who.name} understood you!</h2>
            <div style={styles.muted}>{doneCount} replies · {scene.misses} {scene.misses === 1 ? "slip" : "slips"} · {scene.hints} {scene.hints === 1 ? "hint" : "hints"} · +{scene.xp} XP</div>
            <div style={{ ...styles.item, textAlign: "left" }}>
              <div style={{ ...styles.muted, fontSize: 12, fontWeight: 800, letterSpacing: ".04em", marginBottom: 4 }}>WHAT YOU SAID</div>
              {(scene.review || []).map((r, k) => (
                <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: k ? `1px solid ${BRAND.line}` : 0 }}>
                  <div style={{ flex: 1 }}><strong>{r.idn}</strong><div style={{ ...styles.muted, fontSize: 13 }}>{r.eng}</div></div>
                  <button aria-label={`Hear ${r.idn}`} style={{ ...chip, minHeight: 36, minWidth: 36, padding: 0 }} onClick={() => speak(r.idn)}><Icon name="speaker" /></button>
                </div>
              ))}
            </div>
            <button style={styles.primary} onClick={exitScene}>Continue</button>
            <button style={styles.button} onClick={() => startScene(sc)}>Play again — {sc.who.name} will say it differently</button>
          </div>
        ) : (
          <>
            <div style={{ flex: 1, padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ alignSelf: "center", ...styles.muted, fontSize: 12, background: "#FFFFFF", border: `1px solid ${BRAND.line}`, borderRadius: 12, padding: "6px 12px", textAlign: "center" }}>{sc.setting}</div>
              {scene.log.map(bubble)}
            </div>
            <div style={{ borderTop: `1px solid ${BRAND.line}`, borderRadius: "24px 24px 0 0", padding: "14px 14px 18px", display: "flex", flexDirection: "column", gap: 10, background: "#FFFFFF" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
                <strong style={{ ...styles.muted, fontSize: 14 }}>{scene.mode === "type" ? "Say or type your reply" : scene.mode === "tiles" ? "Build your reply" : "Your reply"}</strong>
                <div style={{ display: "flex", gap: 6 }}>
                  <button aria-label="Play slowly" style={chip} onClick={() => lastThem && speak(lastThem.idn, SLOW_RATE, "id", voice)}>0.7×</button>
                  <button data-scene-translate aria-label="What did they say?" style={chip} onClick={() => setScene({ ...scene, shown: true, english: true })}>EN</button>
                  <button data-scene-hint aria-label="Ask Toki for a hint" style={chip} onClick={sceneHint}><Icon name="bulb" size={18} style={{ marginRight: 6 }} />Hint</button>
                </div>
              </div>
              {scene.mode === "choose" ? options.map((o, k) => (
                <button key={k} data-scene-option={o.reply ? "right" : "wrong"} style={{ ...styles.choice, fontSize: 17, fontWeight: 600 }} onClick={() => answerScene(o.text)}>{o.text}</button>
              )) : null}
              {scene.mode === "tiles" ? (
                <>
                  <div style={{ minHeight: 48, border: `1.5px dashed ${BRAND.line}`, borderRadius: 14, padding: 6, display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {scene.built.map((b) => <button key={b.k} style={{ ...styles.button, minHeight: 38 }} onClick={() => setScene({ ...scene, built: scene.built.filter((x) => x.k !== b.k) })}>{b.w}</button>)}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {tiles.map((t) => <button key={t.k} disabled={used.has(t.k)} style={{ ...styles.button, minHeight: 38, opacity: used.has(t.k) ? 0.3 : 1 }} onClick={() => setScene({ ...scene, built: [...scene.built, t] })}>{t.w}</button>)}
                  </div>
                  <button style={styles.primary} disabled={!scene.built.length} onClick={() => answerScene(scene.built.map((b) => b.w).join(" "))}>Reply</button>
                </>
              ) : null}
              {scene.mode === "type" ? (
                <>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input aria-label="Your reply" value={scene.typed} onChange={(e) => setScene({ ...scene, typed: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && scene.typed.trim()) answerScene(scene.typed); }} placeholder="Type in Indonesian" style={{ ...styles.input, flex: 1 }} />
                    <button style={styles.primary} disabled={!scene.typed.trim()} onClick={() => answerScene(scene.typed)}>Reply</button>
                  </div>
                  {voiceSupported ? (
                    <button style={{ ...styles.button, ...(recording ? styles.active : {}) }} onClick={() => startVoice((heard, alts = [heard]) => {
                      if (!normalize(heard)) return setScene((s) => (s ? { ...s, heard: "Didn't catch that — try again." } : s));
                      // Use the first guess that makes sense here; otherwise the top guess.
                      const node = SCENES.find((x) => x.id === scene?.id)?.nodes?.[scene?.nodeId];
                      answerScene(alts.find((a) => matchSceneReply(node, a, activeProfile)?.reply) || heard);
                    })}>
                      {recording ? "Listening… tap to stop" : "Say your reply"}
                    </button>
                  ) : null}
                  {micShown && voiceSupported ? <MicMeter active={recording} live={micLive} peakRef={micPeakRef} /> : null}
                  {scene.heard ? <div style={styles.muted}>{scene.heard}</div> : null}
                  {voiceMessage ? <div style={styles.muted}>{voiceMessage}</div> : null}
                </>
              ) : null}
              {scene.mode !== "choose" ? <button style={{ background: "none", border: 0, color: BRAND.green, textDecoration: "underline", fontSize: 13, cursor: "pointer" }} onClick={() => setScene({ ...scene, mode: "choose" })}>Show me some options</button> : null}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderRoleplay = () => {
    if (!rp) return renderTopics();
    const turns = rp.chain.turns || [];
    const userTurns = turns.filter((t) => t.speaker === "user").length;
    const waiting = rp.awaiting !== null ? turns[rp.awaiting] : null;
    const bubble = (m, i) => {
      const mine = m.you;
      return (
        <div key={i} style={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start" }}>
          <div style={{ maxWidth: "82%", borderRadius: 18, padding: "10px 12px", background: mine ? (m.ok ? BRAND.soft : "#FCEDEC") : "#FFFFFF", border: `1px solid ${mine ? (m.ok ? "#CFE3D6" : "#F2C7C4") : BRAND.line}` }}>
            <div style={{ ...styles.muted, fontSize: 11, textTransform: "capitalize" }}>{mine ? "You" : m.speaker}</div>
            <div style={{ fontWeight: 800 }}>{m.idn}</div>
            <div style={{ ...styles.muted, fontSize: 12 }}>{m.eng}</div>
            {mine && m.score ? renderSpeechScore(m.score, [], true) : null}
            {mine && !m.ok ? <div style={{ fontSize: 12, color: "#B42318", marginTop: 4 }}>You {m.said && rp.chain ? "said" : "chose"}: {m.said || "—"}</div> : null}
            {!mine ? (
              <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                <button style={{ ...styles.button, minHeight: 30, padding: "0 8px", fontSize: 12 }} onClick={() => speak(m.idn)}><Icon name="speaker" /></button>
                <button style={{ ...styles.button, minHeight: 30, padding: "0 8px", fontSize: 12 }} onClick={() => speak(m.idn, SLOW_RATE)}>0.7×</button>
              </div>
            ) : null}
          </div>
        </div>
      );
    };
    return (
      <div style={styles.card}>
        <div style={styles.row}>
          <button style={styles.button} onClick={exitRoleplay}>← Exit</button>
          <span style={styles.badge}><Icon name="chat" size={18} style={{ marginRight: 6 }} />{rp.chain.category}</span>
        </div>
        <h2 style={{ margin: "14px 0 4px" }}>{rp.chain.title}</h2>
        <div style={{ ...styles.muted, fontSize: 13 }}>Your lines: {rp.total}/{userTurns} · {rp.correct} right</div>
        <div style={{ display: "grid", gap: 8, marginTop: 14 }}>{rp.log.map(bubble)}</div>
        {waiting ? (
          <div style={{ ...styles.item, marginTop: 14 }}>
            <div style={styles.row}>
              <strong>Your turn</strong>
              {rp.showIntent ? <span style={{ ...styles.muted, fontSize: 13 }}><Icon name="bulb" size={18} style={{ marginRight: 6 }} />{waiting.eng}</span> : <button style={{ ...styles.button, minHeight: 32, fontSize: 12 }} onClick={() => setRp({ ...rp, showIntent: true })}><Icon name="bulb" size={18} style={{ marginRight: 6 }} />What should I say?</button>}
            </div>
            <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
              {rp.options.map((o) => <button key={o} style={styles.choice} onClick={() => answerRoleplay(o)}>{o}</button>)}
            </div>
            {voiceSupported ? (
              <>
                <button style={{ ...styles.button, width: "100%", marginTop: 10, ...(recording ? styles.active : {}) }} onClick={() => startVoice((heard, alts = [heard]) => (normalize(heard) ? answerRoleplay(bestSpeech(alts, [rp.chain.turns[rp.awaiting]?.idn]).heard || heard, true) : setRp({ ...rp, heardMsg: "Didn't catch that — try again." })))}>
                  {recording ? "Listening… tap to stop" : "Or say your reply"}
                </button>
                {micShown ? <MicMeter active={recording} live={micLive} peakRef={micPeakRef} /> : null}
              </>
            ) : null}
            {rp.heardMsg ? <div style={{ ...styles.muted, marginTop: 6 }}>{rp.heardMsg}</div> : null}
            {voiceMessage ? <div style={{ ...styles.muted, marginTop: 6 }}>{voiceMessage}</div> : null}
            {rp.lastScore ? (
              <div style={{ ...styles.bad, marginTop: 10 }}>
                <strong>{rp.lastScore.score}/5 — say it again (4 or 5 needed), or tap a reply</strong>
                {renderSpeechScore(rp.lastScore.score, rp.lastScore.words)}
                <div style={{ color: "#3D4A42", marginTop: 6, fontSize: 13 }}>We heard: "{rp.lastScore.heard}"</div>
              </div>
            ) : null}
          </div>
        ) : null}
        {rp.finished ? (
          <div style={{ ...styles.good, marginTop: 14, textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "center" }}><Toki mood="celebrate" size={96} /></div>
            <strong>Role-play complete — {rp.correct}/{rp.total} replies right</strong>
            <div style={{ marginTop: 4 }}>+{rp.xp || 0} XP · +{rp.correct} coins</div>
            <div style={{ ...styles.grid2, marginTop: 12 }}>
              <button style={styles.button} onClick={() => startRoleplay(rp.chain)}>Play again</button>
              <button style={styles.primary} onClick={exitRoleplay}>Done</button>
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  // Topics: a short page — a section switcher, then a grid of topic tiles with progress rings.
  const topicProgress = () => {
    const stats = user.drillStats || {};
    const total = {};
    const done = {};
    allDrills.forEach((d) => {
      if (!d.topicId || d.topicId === "phrasebook" || !(d.type === "word-choice" || d.type === "typing")) return;
      const key = d.sourceKey || d.id;
      (total[d.topicId] = total[d.topicId] || new Set()).add(key);
      const ok = knownSet.has(key) || [d.id, `word-en-id-${key}`, `word-id-en-${key}`, `builder-${key}`].some((id) => (stats[id]?.correct || 0) >= 1);
      if (ok) (done[d.topicId] = done[d.topicId] || new Set()).add(key);
    });
    return (id) => ({ done: done[id]?.size || 0, total: total[id]?.size || 0 });
  };
  const miniRing = (frac, size = 38) => {
    const r = (size - 6) / 2;
    const c = 2 * Math.PI * r;
    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ flexShrink: 0 }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={BRAND.line} strokeWidth="5" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={frac >= 1 ? BRAND.sun : BRAND.green} strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, frac))} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <text x="50%" y="55%" textAnchor="middle" fontSize="10" fontWeight="800" fill={BRAND.ink}>{Math.round(Math.min(1, frac) * 100)}</text>
      </svg>
    );
  };
  const renderTopics = () => {
    const prog = topicProgress();
    const views = [["topics", "Topics"], ["conversations", "Conversations"], ["dialogues", "Dialogues"], ["building", "Word building"], ["roleplay", "Role-play"], ["packs", "Packs"]];
    const sheetTopic = topicSheet ? allTopics.find((t) => t.id === topicSheet) : null;
    const go = (flow) => { setTopicSheet(null); startFlow(flow); };
    return (
      <>
      <div style={{ ...styles.card, display: "flex", gap: 12, alignItems: "center" }}>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: 0 }}>Shadowing</h2>
          <p style={{ ...styles.muted, margin: "4px 0 0", fontSize: 14 }}>Hear a phrase, say it straight back. 10 phrases, about 3 minutes — the fastest way to build speaking speed.</p>
        </div>
        <button style={styles.primary} onClick={startShadow}>Start</button>
      </div>
        <div data-topics-switch role="tablist" aria-label="Topics sections" style={{ position: "sticky", top: 0, zIndex: 6, display: "flex", gap: 6, overflowX: "auto", padding: "6px 2px", background: BRAND.paper }}>
          {views.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={topicsView === id} style={{ ...styles.button, minHeight: 38, padding: "0 14px", fontSize: 13, whiteSpace: "nowrap", borderRadius: 999, ...(topicsView === id ? styles.active : {}) }} onClick={() => setTopicsView(id)}>{label}</button>
          ))}
        </div>
        {topicsView === "topics" ? (
          <div data-topic-grid style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
            {[...allTopics].sort((a, b) => (prioritySet.has(b.id) ? 1 : 0) - (prioritySet.has(a.id) ? 1 : 0)).map((topic) => {
              const p = prog(topic.id);
              return (
                <button key={topic.id} data-topic={topic.id} style={{ ...styles.button, minHeight: 72, padding: "10px 10px", display: "flex", alignItems: "center", gap: 8, textAlign: "left", borderRadius: 18, ...(user.selectedTopicId === topic.id ? { borderColor: BRAND.green } : {}) }}
                  onClick={() => { updateUser({ selectedTopicId: topic.id }); setTopicSheet(topic.id); }}>
                  {miniRing(p.total ? p.done / p.total : 0)}
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 800, fontSize: 14, lineHeight: 1.2, color: BRAND.ink }}>{topic.label}</span>
                    <span style={{ display: "block", fontSize: 11, color: BRAND.muted, marginTop: 2 }}>{prioritySet.has(topic.id) ? "For you · " : ""}{topic.optional ? "Optional · " : ""}{p.done}/{p.total}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
        {topicsView === "conversations" ? <>      <div data-scene-list style={styles.card}>
        <h2 style={{ marginTop: 0 }}>Conversations</h2>
        <p style={{ ...styles.muted, marginTop: 0 }}>Talk with a local. They speak first — listen, then reply. Their lines change every time you play.</p>
        <div style={{ display: "grid", gap: 8 }}>
          {SCENES.map((x) => {
            const stars = user.sceneStars?.[x.id] || 0;
            return (
              <button key={x.id} style={{ ...styles.choice, display: "flex", alignItems: "center", gap: 10 }} onClick={() => startScene(x)}>
                <SceneAvatar who={x.who} size={44} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <strong>{x.title}</strong>
                  <span style={{ ...styles.muted, display: "block", fontSize: 13 }}>{x.who.name} · Level {x.level}</span>
                </span>
                <span aria-label={`${stars} of 3 stars`} style={{ fontSize: 15, letterSpacing: 1 }}>{[1, 2, 3].map((k) => <span key={k} style={{ color: k <= stars ? BRAND.sun : BRAND.line }}>★</span>)}</span>
              </button>
            );
          })}
        </div>
      </div>
</> : null}
        {topicsView === "dialogues" ? <>      <div style={styles.card}>
        <h3 style={{ marginTop: 0 }}><Icon name="headphones" size={18} style={{ marginRight: 6 }} />Dialogues</h3>
        <p style={{ ...styles.muted, marginTop: 0, fontSize: 13 }}>Short real-life exchanges at normal speed. Listen to the whole thing, then answer two questions.</p>
        <div style={{ display: "grid", gap: 8 }}>
          {DIALOGUES.map((d) => {
            const done = content.dialogue.filter((x) => x.dialogueId === d.id && (user.drillStats?.[x.id]?.correct || 0) >= 1).length;
            return (
              <button key={d.id} style={{ ...styles.choice, display: "flex", justifyContent: "space-between", alignItems: "center" }} onClick={() => startFlow("dialogue", null, { dialogueFocus: d.id })}>
                <span><strong>{d.title}</strong><div style={{ ...styles.muted, fontSize: 12 }}>Level {d.level} · {d.lines.length} lines{done ? ` · ${done}/${d.questions.length} ✓` : ""}</div></span>
                <span>▶</span>
              </button>
            );
          })}
        </div>
      </div>
</> : null}
        {topicsView === "building" ? <>      <div style={styles.card}>
        <h3 style={{ marginTop: 0 }}><Icon name="blocks" size={18} style={{ marginRight: 6 }} />Word Building</h3>
        <p style={{ ...styles.muted, marginTop: 0, fontSize: 13 }}>A few prefixes and suffixes turn one word into many. Learn the pattern once and you can work out words you've never seen.</p>
        <div style={{ display: "grid", gap: 8 }}>
          {WORD_BUILDING.map((p) => {
            const stats = user.drillStats || {};
            const ids = content.affix.filter((d) => d.affixId === p.id);
            const right = ids.filter((d) => (stats[d.id]?.correct || 0) >= 1).length;
            const open = user.affixFocus === p.id;
            return (
              <div key={p.id} style={{ ...styles.choice, ...(open ? styles.active : {}) }}>
                <button style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }} aria-expanded={open} onClick={() => updateUser({ affixFocus: open ? null : p.id })}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <strong>{p.affix}</strong>
                    <span style={{ ...styles.muted, fontSize: 12 }}>Level {p.level} · {right}/{ids.length}</span>
                  </div>
                  <div style={styles.muted}>{p.meaning}</div>
                </button>
                {open ? (
                  <div style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 13, marginBottom: 8 }}><Icon name="bulb" size={18} style={{ marginRight: 6 }} />{p.tip}</div>
                    <div style={{ ...styles.grid2, gap: 6 }}>
                      {p.examples.map(([root, rootEng, word, eng]) => (
                        <div key={word} style={{ ...styles.item, fontSize: 13 }}>
                          <span style={styles.muted}>{root} ({rootEng}) →</span> <strong style={{ color: BRAND.green }}>{word}</strong>
                          <div style={styles.muted}>{eng}</div>
                        </div>
                      ))}
                    </div>
                    <button style={{ ...styles.primary, width: "100%", marginTop: 10 }} onClick={() => startFlow("affix", null, { affixFocus: p.id })}>Practise {p.affix}</button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
</> : null}
        {topicsView === "roleplay" ? <>      <div style={styles.card}>
        <h3 style={{ marginTop: 0 }}><Icon name="chat" size={18} style={{ marginRight: 6 }} />Role-play</h3>
        <p style={{ ...styles.muted, marginTop: 0, fontSize: 13 }}>Play a whole conversation, turn by turn. Tap or say your replies.</p>
        <div style={{ display: "grid", gap: 8 }}>
          {[...allChains].sort((a, b) => (a.topicId === user.selectedTopicId ? -1 : 0) - (b.topicId === user.selectedTopicId ? -1 : 0)).map((c) => (
            <button key={c.id} style={{ ...styles.choice, display: "flex", justifyContent: "space-between", alignItems: "center" }} onClick={() => startRoleplay(c)}>
              <span><strong>{c.title}</strong><div style={{ ...styles.muted, fontSize: 12 }}>{c.category} · {(c.turns || []).filter((t) => t.speaker === "user").length} replies</div></span>
              <span>▶</span>
            </button>
          ))}
        </div>
      </div>
</> : null}
        {topicsView === "packs" ? <>      <div style={styles.card}>
        <h3>Survival Packs</h3>
        <div style={{ display: "grid", gap: 8 }}>
          {survivalPacks.map((pack) => (
            <button key={pack.id} style={{ ...styles.choice, ...(user.selectedPackId === pack.id ? styles.active : {}) }} onClick={() => updateUser({ selectedPackId: pack.id })}>
              <strong>{pack.label}</strong><div style={styles.muted}>{pack.description}</div>
            </button>
          ))}
        </div>
        <button style={{ ...styles.primary, width: "100%", marginTop: 12 }} onClick={() => startFlow("pack")}>Start Selected Pack</button>
      </div>
</> : null}
        {user.activeTab === "topics" ? renderFeedback() : null}
        {sheetTopic ? (
          <div data-topic-sheet role="dialog" aria-label={sheetTopic.label} style={{ position: "fixed", inset: 0, zIndex: 45, background: "rgba(22,35,28,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={() => setTopicSheet(null)}>
            <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 560, background: "#FFFFFF", borderRadius: "24px 24px 0 0", padding: "16px 16px calc(20px + env(safe-area-inset-bottom))", boxSizing: "border-box", animation: "kwSheet .25s ease-out both" }}>
              <style>{"@keyframes kwSheet{from{transform:translateY(100%)}to{transform:none}}@media (prefers-reduced-motion: reduce){[data-topic-sheet] *{animation:none!important}}"}</style>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {miniRing(prog(sheetTopic.id).total ? prog(sheetTopic.id).done / prog(sheetTopic.id).total : 0, 44)}
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: HEADING_FONT, fontWeight: 800, fontSize: 20 }}>{sheetTopic.label}</div>
                  <div style={{ ...styles.muted, fontSize: 13 }}>{sheetTopic.description}</div>
                </div>
                <button aria-label="Close" style={{ ...styles.button, minHeight: 40, minWidth: 40, padding: 0 }} onClick={() => setTopicSheet(null)}><Icon name="x" /></button>
              </div>
              <div style={{ ...styles.grid2, marginTop: 14 }}>
                <button style={styles.primary} onClick={() => go("topic-words")}>Words first</button>
                <button style={styles.button} onClick={() => go("topic")}>Phrases</button>
                <button style={styles.button} onClick={() => go("topic-listening")}><Icon name="headphones" size={18} style={{ marginRight: 6 }} />Listening</button>
                <button style={styles.button} onClick={() => go("topic-speak")}><Icon name="mic" size={18} style={{ marginRight: 6 }} />Speaking</button>
                <button style={styles.button} onClick={() => go("topic-builder")}><Icon name="puzzle" size={18} style={{ marginRight: 6 }} />Build sentences</button>
                <button style={styles.button} onClick={() => go("topic-flash")}><Icon name="cards" size={18} style={{ marginRight: 6 }} />Flashcards</button>
                <button style={styles.button} onClick={() => go("topic-choice")}>Multiple choice</button>
              </div>
            </div>
          </div>
        ) : null}
      </>
    );
  };

  // Example phrases that use a word (whole-word match).
  const examplesFor = (idn) => {
    const target = normalize(idn);
    if (!target) return [];
    const re = new RegExp(`(^| )${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`);
    return allPhrases.filter((p) => !p.ageGate && normalize(p.idn) !== target && re.test(normalize(p.idn))).slice(0, 3);
  };

  const renderWords = () => {
    const stats = user.drillStats || {};
    const starred = new Set(user.starredWords || []);
    const q = normalize(wordQuery);
    const withStatus = bankEntries.map((e) => ({ ...e, status: statusOf(e, stats) }));
    // Topic + search narrow the list first; the status chips then count and filter within that.
    const scoped = withStatus.filter((e) => {
      if (wordTopic === "mine" && !e.custom) return false;
      if (wordTopic !== "all" && wordTopic !== "mine" && e.topicId !== wordTopic) return false;
      if (q && !normalize(e.idn).includes(q) && !normalize(e.eng).includes(q)) return false;
      return true;
    });
    const filtered = scoped.filter((e) => {
      if (wordFilter === "starred" && !starred.has(e.key)) return false;
      if (["new", "learning", "known", "mastered"].includes(wordFilter) && e.status !== wordFilter) return false;
      return true;
    });
    const counts = scoped.reduce((acc, e) => ({ ...acc, [e.status]: (acc[e.status] || 0) + 1 }), {});
    const allCounts = withStatus.reduce((acc, e) => ({ ...acc, [e.status]: (acc[e.status] || 0) + 1 }), {});
    const nextMilestone = WORD_MILESTONES.find((m) => m > wordsKnown) || null;
    const prevMilestone = [...WORD_MILESTONES].reverse().find((m) => m <= wordsKnown) || 0;
    const chip = (id, label) => (
      <button key={id} style={{ ...styles.button, minHeight: 34, padding: "0 10px", fontSize: 12, ...(wordFilter === id ? styles.active : {}) }} onClick={() => { setWordFilter(id); setWordLimit(40); }}>{label}</button>
    );
    return (
      <>
        <div style={styles.hero}>
          <div style={styles.row}>
            <div>
              <div style={styles.pill}>Your word bank</div>
              <h1 style={{ ...styles.title, fontSize: 40, margin: "10px 0 0" }}>{wordsKnown}</h1>
              <div style={styles.muted}>words known · {allCounts.mastered || 0} mastered</div>
            </div>
            <div style={{ textAlign: "right", ...styles.muted, fontSize: 13 }}>
              {nextMilestone ? <>Next milestone<br /><strong style={{ color: BRAND.ink, fontSize: 20 }}>{nextMilestone}</strong></> : "All milestones done "}
            </div>
          </div>
          {nextMilestone ? <div style={{ ...styles.progress, marginTop: 12 }}><div style={progressFill(((wordsKnown - prevMilestone) / (nextMilestone - prevMilestone)) * 100)} /></div> : null}
          <div style={{ ...styles.grid2, marginTop: 14 }}>
            <button style={{ ...styles.button, opacity: starred.size ? 1 : 0.5 }} disabled={!starred.size} onClick={() => practiseWords([...starred])}><Icon name="star" size={18} style={{ marginRight: 6 }} />Practise starred ({starred.size})</button>
            <button style={styles.primary} onClick={() => startFlashcards(filtered.filter((e) => !e.recogniseOnly || e.display === "sign"))}><Icon name="cards" size={18} style={{ marginRight: 6 }} />Flashcards</button>
          </div>
          <div style={{ ...styles.muted, fontSize: 12, marginTop: 8 }}>Flashcards use the words in your current filter, unknown words first.</div>
        </div>


        <div style={styles.grid2}>
          <button style={{ ...styles.choice, opacity: dueItems.length ? 1 : 0.55 }} onClick={() => startFlow("review")}>
            <div style={{ fontSize: 20 }}><Icon name="repeat" /></div><strong>{dueItems.length} due</strong><div style={{ ...styles.muted, fontSize: 13 }}>Reviews</div>
          </button>
          <button style={{ ...styles.choice, opacity: weakItems.length ? 1 : 0.55 }} onClick={() => startFlow("weak")}>
            <div style={{ fontSize: 20 }}><Icon name="target" /></div><strong>{weakItems.length} weak</strong><div style={{ ...styles.muted, fontSize: 13 }}>Fix mistakes</div>
          </button>
        </div>
        {user.activeTab === "words" && user.feedback && !user.feedback.chosen ? renderFeedback() : null}

        <div style={styles.card}>
          <div data-words-filters style={{ position: "sticky", top: 0, zIndex: 6, background: "#FFFFFF", margin: "-16px -16px 0", padding: "12px 16px 10px", borderRadius: "24px 24px 0 0", borderBottom: `1px solid ${BRAND.line}` }}>
          <input style={styles.input} value={wordQuery} onChange={(e) => { setWordQuery(e.target.value); setWordLimit(40); }} placeholder="Search Bahasa or English" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          <select style={{ ...styles.input, marginTop: 8 }} value={wordTopic} onChange={(e) => { setWordTopic(e.target.value); setWordLimit(40); }} aria-label="Topic">
            <option value="all">All topics</option>
            <option value="mine">My words ({customEntries.length})</option>
            {allTopics.filter((t) => (t.coreWords || []).length).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            {chip("all", `All ${scoped.length}`)}
            {chip("starred", `Starred ${scoped.filter((e) => starred.has(e.key)).length}`)}
            {chip("new", `New ${counts.new || 0}`)}
            {chip("learning", `Learning ${counts.learning || 0}`)}
            {chip("known", `Known ${counts.known || 0}`)}
            {chip("mastered", `Mastered ${counts.mastered || 0}`)}
          </div>
          <div style={{ ...styles.muted, fontSize: 12, marginTop: 10 }}>{filtered.length} word{filtered.length === 1 ? "" : "s"}</div>
          </div>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {filtered.slice(0, wordLimit).map((e) => {
              const open = openWord === e.key;
              const st = WORD_STATUS[e.status];
              return (
                <div key={e.key} style={{ ...styles.item, padding: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, padding: 12 }}>
                    {pictureFor(e.idn) ? <WordPicture word={e.idn} size={40} /> : null}
                    <button style={{ flex: 1, textAlign: "left", background: "transparent", border: "none", color: BRAND.ink, cursor: "pointer", padding: 0 }} onClick={() => setOpenWord(open ? "" : e.key)} aria-expanded={open}>
                      <strong style={{ color: BRAND.green, fontSize: 16 }}>{e.idn}</strong>
                      {e.custom ? <span style={styles.smallBadge}>mine</span> : null}
                      {!e.custom && !e.display ? (
                        <span style={{ ...styles.smallBadge, marginLeft: 6, color: e.casual ? "#8A5A00" : "#1D4ED8", background: e.casual ? "#FFF6E0" : "#EEF2FC" }} title={e.casual ? "Casual spoken / texting" : "Standard Indonesian"}>
                          {e.casual ? "Casual" : "Formal"}
                        </span>
                      ) : null}
                      <div style={{ ...styles.muted, fontSize: 14 }}>{e.eng}{e.standard ? ` · casual for “${e.standard}”` : ""}</div>
                    </button>
                    <span style={{ fontSize: 11, fontWeight: 800, color: st.color, border: `1px solid ${st.color}55`, borderRadius: 999, padding: "3px 8px" }}>{st.label}</span>
                    <button style={{ ...styles.button, minHeight: 38, minWidth: 40, padding: 0, ...(starred.has(e.key) ? styles.warn : {}) }} onClick={() => toggleStar(e.key)} aria-label={starred.has(e.key) ? "Unstar" : "Star"}>{starred.has(e.key) ? "★" : "☆"}</button>
                  </div>
                  {open ? (
                    <div style={{ padding: "0 12px 12px", borderTop: `1px solid ${BRAND.line}` }}>
                      {e.note ? <div style={{ ...styles.muted, marginTop: 10, fontSize: 13 }}>{e.note}</div> : null}
                      <div style={{ ...styles.muted, marginTop: 8, fontSize: 12 }}>{e.custom ? "Added by you" : e.category}</div>
                      {(() => {
                        const ex = e.custom ? [] : examplesFor(e.idn);
                        return ex.length ? (
                          <div style={{ marginTop: 10 }}>
                            <div style={{ ...styles.muted, fontSize: 12 }}>Used in:</div>
                            {ex.map((p) => <div key={itemKey(p)} style={{ marginTop: 4, fontSize: 14 }}><strong>{p.idn}</strong> <span style={styles.muted}>— {p.eng}</span></div>)}
                          </div>
                        ) : null;
                      })()}
                      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                        <button style={styles.button} onClick={() => speak(e.idn)}><Icon name="speaker" size={18} style={{ marginRight: 6 }} />Hear it</button>
                        <button style={{ ...styles.button, flex: 1, ...styles.active }} onClick={() => practiseWords([e.key])}>Practise this word</button>
                        {e.custom ? <button style={{ ...styles.button, ...styles.warn }} onClick={() => deleteCustom(e.id)}>Delete</button> : null}
                      </div>
                      {knownSet.has(e.key) ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
                          <span style={{ ...styles.muted, fontSize: 12, flex: 1 }}>You marked this "I know it", so it's left out of lessons.</span>
                          <button style={{ ...styles.button, minHeight: 36, fontSize: 12 }} onClick={() => unmarkKnown(e.key)}>↩ Learn it again</button>
                        </div>
                      ) : null}
                      <div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          {filtered.length > wordLimit ? <button style={{ ...styles.button, width: "100%", marginTop: 10 }} onClick={() => setWordLimit(wordLimit + 60)}>Show more ({filtered.length - wordLimit} left)</button> : null}
          {!filtered.length ? <div style={{ ...styles.muted, marginTop: 10 }}>No words match. Try another filter.</div> : null}
        </div>
        {(user.phrasebook || []).some((x) => !x.eng) ? (
          <div data-heard-words style={styles.card}>
            <h3 style={{ marginTop: 0 }}>Words you heard</h3>
            <p style={{ ...styles.muted, fontSize: 13, marginTop: 0 }}>Add what each one means and it joins your reviews. Not sure? Ask a local: “Artinya apa?”</p>
            {(user.phrasebook || []).filter((x) => !x.eng).map((x) => (
              <div key={x.id} style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 6 }}>
                <strong style={{ minWidth: 80 }}>{x.idn}</strong>
                <input aria-label={`What ${x.idn} means`} placeholder="Meaning" style={{ ...styles.input, flex: 1, minHeight: 44 }} onKeyDown={(e) => { const v = e.currentTarget.value.trim(); if (e.key === "Enter" && v) updateUser({ phrasebook: user.phrasebook.map((p) => (p.id === x.id ? { ...p, eng: v } : p)) }); }} onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v) updateUser({ phrasebook: user.phrasebook.map((p) => (p.id === x.id ? { ...p, eng: v } : p)) }); }} />
                <button aria-label={`Remove ${x.idn}`} style={{ ...styles.button, minHeight: 44, minWidth: 44, padding: 0 }} onClick={() => deleteCustom(x.id)}>✕</button>
              </div>
            ))}
          </div>
        ) : null}
        <div style={styles.card}>
          <button style={{ ...styles.row, width: "100%", background: "transparent", border: "none", color: BRAND.ink, cursor: "pointer", padding: 0 }} onClick={() => setShowAddWord(!showAddWord)} aria-expanded={showAddWord}>
            <h3 style={{ margin: 0 }}><Icon name="sparkle" size={18} style={{ marginRight: 6 }} />Add a word you heard</h3>
            <span style={styles.muted}>{showAddWord ? "▲" : customEntries.length ? `${customEntries.length} saved ▼` : "▼"}</span>
          </button>
          {showAddWord ? (
          <>
          <p style={{ ...styles.muted, marginTop: 10, fontSize: 13 }}>Words from real conversations stick best. They're practised both ways and come back for review.</p>
          <div style={{ display: "grid", gap: 8 }}>
            <input style={styles.input} value={draftPhrase.idn} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setDraftPhrase({ ...draftPhrase, idn: e.target.value })} placeholder="Bahasa: Bisa antar anak ke sekolah?" />
            <input style={styles.input} value={draftPhrase.eng} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setDraftPhrase({ ...draftPhrase, eng: e.target.value })} placeholder="English: Can you take the kids to school?" />
            <input style={styles.input} value={draftPhrase.note} onChange={(e) => setDraftPhrase({ ...draftPhrase, note: e.target.value })} placeholder="Note (optional): who said it, where" />
            <button style={styles.primary} onClick={addPhrase}>Add to my words</button>
          </div>
          </>
          ) : null}
          {customEntries.length ? <button style={{ ...styles.button, width: "100%", marginTop: 10 }} onClick={() => practiseWords(customEntries.map((e) => e.key))}>Practise my words ({customEntries.length})</button> : null}
          {user.activeTab === "words" ? renderFeedback() : null}
        </div>

      </>
    );
  };

  const confetti = (
    <div aria-hidden="true" style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 30 }}>
      <style>{"@keyframes bbFall{0%{transform:translateY(-12vh) rotate(0deg);opacity:1}100%{transform:translateY(112vh) rotate(600deg);opacity:.9}}"}</style>
      {Array.from({ length: 36 }, (_, i) => (
        <span key={i} style={{ position: "absolute", top: 0, left: `${(i * 37) % 100}%`, width: 8 + ((i * 5) % 6), height: 8 + ((i * 3) % 8), borderRadius: i % 3 ? 2 : 999, background: [BRAND.green, BRAND.sun, "#E58FA6", BRAND.toki][i % 4], animation: `bbFall ${2.4 + ((i * 13) % 20) / 10}s linear ${((i * 11) % 15) / 10}s 2 both` }} />
      ))}
    </div>
  );

  const renderCelebrate = () => {
    const c = (user.celebrations || [])[0];
    if (!c) return renderLearn();
    return (
      <div style={{ ...styles.card, textAlign: "center", padding: 24 }}>
        {confetti}
        {c.type === "goal" ? (
          <>
            <div style={{ display: "flex", justifyContent: "center" }}><Toki mood="celebrate" size={150} /></div>
            <h1 style={{ margin: "8px 0" }}>Daily goal reached!</h1>
            <div style={{ display: "flex", justifyContent: "center", gap: 24, margin: "16px 0" }}>
              {renderRing(dailyXp, dailyGoal, 96)}
              <div style={{ textAlign: "center" }}><div style={{ fontSize: 44 }}><Icon name="flame" /></div><div style={{ fontWeight: 900, fontSize: 28 }}>{c.streak}</div><div style={styles.muted}>day streak</div></div>
            </div>
            <div style={styles.good}>+{c.coins} coins goal bonus</div>
            <p style={{ ...styles.text, marginTop: 12 }}>{c.streak >= 7 ? "A whole week or more — luar biasa (amazing)!" : c.streak >= 3 ? "You're building a real habit. Keep it going tomorrow!" : "Come back tomorrow to grow your streak."}</p>
          </>
        ) : c.type === "words" ? (
          <>
            {(() => {
              const goal = GOALS.find((g) => g.words === c.count);
              return goal ? (
                <>
                  <div style={{ display: "flex", justifyContent: "center" }}><Toki mood="celebrate" size={150} /></div>
                  <h1 style={{ margin: "8px 0" }}>{goal.label} level reached!</h1>
                  <p style={styles.text}>You know {c.count} words of Bahasa Indonesia. {goal.about}</p>
                </>
              ) : (
                <>
                  <div style={{ display: "flex", justifyContent: "center" }}><Toki mood="celebrate" size={150} /></div>
                  <h1 style={{ margin: "8px 0" }}>{c.count} words!</h1>
                  <p style={styles.text}>You now know {c.count} words of Bahasa Indonesia. That's a real milestone.</p>
                </>
              );
            })()}
            <button style={{ ...styles.button, width: "100%", marginTop: 14 }} onClick={() => shareMilestone(c.count)}><Icon name="arrow" size={18} style={{ marginRight: 6 }} />Share your milestone</button>
          </>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "center" }}><Toki mood="celebrate" size={150} /></div>
            <h1 style={{ margin: "8px 0" }}>Mission complete!</h1>
            <p style={styles.text}>{c.title}</p>
            <div style={{ ...styles.good, marginTop: 12 }}>+{MISSION_XP} XP · +{MISSION_COINS} coins</div>
            <p style={{ ...styles.text, marginTop: 12 }}>Real conversations are where Bahasa sticks. Bagus!</p>
          </>
        )}
        <button style={{ ...styles.primary, width: "100%", marginTop: 16 }} onClick={dismissCelebration}>{(user.celebrations || []).length > 1 ? "Next" : "Continue"}</button>
      </div>
    );
  };

  const weekStats = () => {
    const d = parseKey(today);
    const monday = addDays(-((d.getDay() + 6) % 7), today);
    const inWeek = (obj) => Object.entries(obj || {}).filter(([k]) => k >= monday && k <= today);
    const xpDays = inWeek(user.history);
    const answers = inWeek(user.answeredHistory).reduce((sum, [, v]) => sum + (v || 0), 0);
    const best = xpDays.reduce((b, [k, v]) => (v > (b?.[1] || 0) ? [k, v] : b), null);
    return {
      xp: xpDays.reduce((sum, [, v]) => sum + (v || 0), 0),
      answers,
      minutes: Math.round((answers * SECONDS_PER_ANSWER) / 60),
      newWords: inWeek(user.knownHistory).reduce((sum, [, v]) => sum + (v || 0), 0),
      daysPractised: xpDays.filter(([, v]) => v > 0).length,
      bestDay: best ? best[0] : null
    };
  };

  const shareWeek = async () => {
    const w = weekStats();
    try {
      const c = document.createElement("canvas");
      c.width = 1080;
      c.height = 1080;
      const g = c.getContext("2d");
      const grad = g.createLinearGradient(0, 0, 1080, 1080);
      grad.addColorStop(0, "#1F6B47");
      grad.addColorStop(1, "#16492F");
      g.fillStyle = grad;
      g.fillRect(0, 0, 1080, 1080);
      g.textAlign = "center";
      g.fillStyle = "#CFE3D6";
      g.font = "bold 54px Arial";
      g.fillText("MY WEEK IN BAHASA", 540, 170);
      const cells = [[`${w.xp}`, "XP"], [`${w.minutes}`, "minutes"], [`${w.newWords}`, "new words"], [`${w.daysPractised}/7`, "days"]];
      cells.forEach(([big, small], i) => {
        const x = i % 2 ? 760 : 320;
        const y = i < 2 ? 420 : 720;
        g.fillStyle = "#ffffff";
        g.font = "bold 150px Arial";
        g.fillText(big, x, y);
        g.fillStyle = "#CFE3D6";
        g.font = "48px Arial";
        g.fillText(small, x, y + 70);
      });
      g.fillStyle = "#F2B33D";
      g.font = "bold 56px Arial";
      g.fillText(`${user.dayStreak || 0}-day streak · ${activeProfile}`, 540, 960);
      const blob = await new Promise((resolve) => c.toBlob(resolve, "image/png"));
      const file = new File([blob], "bali-bahasa-week.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text: `My week in Bahasa Indonesia: ${w.xp} XP, ${w.newWords} new words 🇮🇩` });
      else downloadBlob(blob, "bali-bahasa-week.png");
    } catch {
      /* share cancelled */
    }
  };

  const weeklyRace = () => {
    const d = parseKey(today);
    const monday = addDays(-((d.getDay() + 6) % 7), today);
    return Object.entries(profiles)
      .map(([name, p]) => ({
        name,
        streak: p?.dayStreak || 0,
        xp: Object.entries(p?.history || {}).filter(([k]) => k >= monday && k <= today).reduce((sum, [, v]) => sum + (v || 0), 0)
      }))
      .sort((a, b) => b.xp - a.xp);
  };

  const renderProfile = () => {
    const rankLevel = user.completedLevels?.length || 0;
    return (
      <>
        <div role="tablist" aria-label="Me" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, background: "#FFFFFF", border: `1px solid ${BRAND.line}`, borderRadius: 999, padding: 4 }}>
          {[["progress", "Progress"], ["settings", "Settings"]].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={meView === id} style={{ ...styles.button, minHeight: 40, borderRadius: 999, border: 0, ...(meView === id ? { background: BRAND.green, color: "#FFFFFF" } : { background: "transparent" }) }} onClick={() => setMeView(id)}>{label}</button>
          ))}
        </div>
        {meView === "progress" ? (
          <>
        <div style={styles.card}>
          <h2 style={{ marginTop: 0 }}>{activeProfile}</h2>
          <div style={styles.grid3}>
            <div style={styles.stat}><strong>{user.dayStreak || 0}</strong><div style={styles.muted}>Day streak</div></div>
            <div style={styles.stat}><strong>{user.bestDayStreak || 0}</strong><div style={styles.muted}>Best streak</div></div>
            <div style={styles.stat}><strong>{user.score}</strong><div style={styles.muted}>Total XP</div></div>
            <div style={styles.stat}><strong>{wordsKnown}</strong><div style={styles.muted}>Words known</div></div>
            <div style={styles.stat}><strong>{rankLevel}/{levelRoadmap.length}</strong><div style={styles.muted}>Levels done</div></div>
            <div style={styles.stat}><strong>{user.bestCombo || 0}</strong><div style={styles.muted}>Best combo</div></div>
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.row}>
            <h3 style={{ margin: 0 }}>This week</h3>
            <button style={{ ...styles.button, minHeight: 34, fontSize: 12 }} onClick={shareWeek}><Icon name="arrow" size={18} style={{ marginRight: 6 }} />Share</button>
          </div>
          {(() => {
            const w = weekStats();
            return (
              <div style={{ ...styles.grid3, marginTop: 10 }}>
                <div style={styles.stat}><strong>{w.xp}</strong><div style={{ ...styles.muted, fontSize: 12 }}>XP</div></div>
                <div style={styles.stat}><strong>{w.minutes}</strong><div style={{ ...styles.muted, fontSize: 12 }}>minutes</div></div>
                <div style={styles.stat}><strong>{w.newWords}</strong><div style={{ ...styles.muted, fontSize: 12 }}>new words</div></div>
                <div style={styles.stat}><strong>{w.answers}</strong><div style={{ ...styles.muted, fontSize: 12 }}>answers</div></div>
                <div style={styles.stat}><strong>{w.daysPractised}/7</strong><div style={{ ...styles.muted, fontSize: 12 }}>days</div></div>
                <div style={styles.stat}><strong>{w.bestDay ? parseKey(w.bestDay).toLocaleDateString(undefined, { weekday: "short" }) : "—"}</strong><div style={{ ...styles.muted, fontSize: 12 }}>best day</div></div>
              </div>
            );
          })()}
          {renderWeekBars()}
          <h3>Daily goal</h3>
          {renderGoalPicker()}
        </div>

        <div style={styles.card}>
          <div style={styles.row}><h3 style={{ margin: 0 }}>Coin shop</h3><span style={styles.pill}><Icon name="coin" size={18} style={{ marginRight: 6 }} />{user.coins}</span></div>
          <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
            {[
              { icon: "flame", name: "Streak freeze", desc: `Protects your streak for one missed day. Own ${user.streakFreezes || 0}/${MAX_STREAK_FREEZES}.`, cost: STREAK_FREEZE_COST, disabled: (user.streakFreezes || 0) >= MAX_STREAK_FREEZES, onBuy: buyFreeze },
              { icon: "bolt", name: `Double XP · ${DOUBLE_XP_MINUTES} min`, desc: doubleXpActive ? `Active — ${Math.max(1, Math.ceil((user.doubleXpUntil - nowMs) / 60000))} min left. Buying adds more time.` : "Every answer earns twice the XP. Great before a long session.", cost: DOUBLE_XP_COST, disabled: false, onBuy: buyDoubleXp },
              { icon: "target", name: "Combo shield", desc: `Saves a combo of 3+ from one mistake. Own ${user.comboShields || 0}/${MAX_COMBO_SHIELDS}.`, cost: COMBO_SHIELD_COST, disabled: (user.comboShields || 0) >= MAX_COMBO_SHIELDS, onBuy: buyShield },
              { icon: "bulb", name: "Hint token", desc: `An extra hint from Toki once your ${FREE_HINTS_PER_LESSON} free hints in a lesson are used. Own ${user.hintTokens || 0}/${MAX_HINT_TOKENS}.`, cost: HINT_TOKEN_COST, disabled: (user.hintTokens || 0) >= MAX_HINT_TOKENS, onBuy: buyHints }
            ].map((item) => (
              <div key={item.name} style={{ ...styles.item, display: "flex", gap: 10, alignItems: "center" }}>
                <span style={{ width: 40, height: 40, borderRadius: 12, background: BRAND.soft, color: BRAND.green, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Icon name={item.icon} size={22} /></span>
                <div style={{ flex: 1 }}><strong>{item.name}</strong><div style={{ ...styles.muted, fontSize: 13 }}>{item.desc}</div></div>
                <button style={{ ...styles.button, minWidth: 74, opacity: item.disabled || user.coins < item.cost ? 0.45 : 1 }} disabled={item.disabled || user.coins < item.cost} onClick={item.onBuy}>{item.cost} coins</button>
              </div>
            ))}
          </div>
        </div>

        {Object.keys(profiles).length > 1 ? (
          <div style={styles.card}>
            <h3 style={{ marginTop: 0 }}><Icon name="flag" size={18} style={{ marginRight: 6 }} />This week's race</h3>
            <p style={{ ...styles.muted, marginTop: 0, fontSize: 13 }}>XP earned since Monday. Resets every week.</p>
            {weeklyRace().map((r, i) => (
              <div key={r.name} style={{ ...styles.item, marginTop: 8, display: "flex", alignItems: "center", gap: 10, ...(r.name === activeProfile ? styles.active : {}) }}>
                <div style={{ fontSize: 22, width: 30 }}>{["", "", ""][i] || `${i + 1}.`}</div>
                <div style={{ flex: 1 }}><strong>{r.name}</strong><div style={{ ...styles.muted, fontSize: 12 }}><Icon name="flame" size={18} style={{ marginRight: 6 }} />{r.streak}-day streak</div></div>
                <strong>{r.xp} XP</strong>
              </div>
            ))}
          </div>
        ) : (
          <div style={styles.card}>
            <h3 style={{ marginTop: 0 }}><Icon name="flag" size={18} style={{ marginRight: 6 }} />Weekly race</h3>
            <p style={{ ...styles.muted, margin: 0, fontSize: 13 }}>Add a second learner under Switch Profile to race each other on XP every week.</p>
          </div>
        )}

          </>
        ) : (
          <>
        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}>How your lessons adapt</h3>
          <div style={{ ...styles.item, display: "flex", gap: 10, alignItems: "center" }}>
            <div style={{ fontSize: 26 }}><Icon name={adaptiveMode === "stretch" ? "bolt" : adaptiveMode === "support" ? "sparkle" : "target"} size={26} /></div>
            <div><strong>{adapt.label} mode</strong><div style={{ ...styles.muted, fontSize: 13 }}>{adapt.about}</div></div>
          </div>
          {(() => {
            const mem = Object.entries(user.memory || {}).filter(([id]) => id.startsWith("word-") || id.startsWith("phrase-") || id.startsWith("pb-"));
            if (!mem.length) return <p style={{ ...styles.muted, fontSize: 13 }}>After a few lessons you'll see how well your words are sticking.</p>;
            const avg = Math.round((mem.reduce((sum, [, m]) => sum + retrievability(m, today), 0) / mem.length) * 100);
            const due = mem.filter(([, m]) => retrievability(m, today) < DESIRED_RETENTION).length;
            return (
              <div style={{ ...styles.grid2, marginTop: 10 }}>
                <div style={styles.stat}><strong>{avg}%</strong><div style={{ ...styles.muted, fontSize: 12 }}>predicted recall today</div></div>
                <div style={styles.stat}><strong>{due}</strong><div style={{ ...styles.muted, fontSize: 12 }}>fading — due for review</div></div>
              </div>
            );
          })()}
          <h4 style={{ margin: "14px 0 8px" }}>Answer style</h4>
          <div role="group" aria-label="Answer style" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>
            {ANSWER_STYLES.map((o) => (
              <button key={o.id} aria-pressed={(user.answerStyle || "auto") === o.id} style={{ ...styles.button, minHeight: 38, fontSize: 13, padding: "0 6px", ...((user.answerStyle || "auto") === o.id ? styles.active : {}) }} onClick={() => updateUser({ answerStyle: o.id })}>
                {o.label}{o.id === "auto" ? " ★" : ""}
              </button>
            ))}
          </div>
          <p style={{ ...styles.muted, fontSize: 12, margin: "6px 0 0" }}>{(ANSWER_STYLES.find((o) => o.id === (user.answerStyle || "auto")) || ANSWER_STYLES[0]).about}</p>
          <h4 style={{ margin: "14px 0 8px" }}>Style of Indonesian</h4>
          {renderSpeakingStyle()}
          <h4 style={{ margin: "14px 0 8px" }}>Voice</h4>
          <div data-voice-gender role="group" aria-label="Voice" style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 6 }}>
            {VOICE_GENDERS.map((o) => (
              <button key={o.id} aria-pressed={(user.voiceGender || "female") === o.id && !user.phoneVoice} style={{ ...styles.button, minHeight: 40, fontSize: 13, ...((user.voiceGender || "female") === o.id && !user.phoneVoice ? styles.active : {}) }}
                onClick={() => { updateUser({ voiceGender: o.id, phoneVoice: false }); const urls = audioClips(VOICE_PREVIEW, o.id); if (urls) playClips(urls, 1, () => {}); }}>
                {o.label}
              </button>
            ))}
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginTop: 8 }}>
            <input type="checkbox" checked={Boolean(user.phoneVoice)} onChange={(e) => updateUser({ phoneVoice: e.target.checked })} /> Use my phone's own voice instead
          </label>
          <p style={{ ...styles.muted, fontSize: 12, margin: "4px 0 0" }}>Natural Indonesian voices. In conversations the other speaker uses the other voice.</p>
          <button style={{ ...styles.button, width: "100%", marginTop: 12 }} onClick={() => startAssessment(Math.min(levelRoadmap.length, Math.max(2, user.currentLevel || 1)), true)}>Retake the level check (3 min)</button>
          <h4 style={{ margin: "14px 0 8px" }}>What you need Indonesian for</h4>
          {renderPriorityChips()}
          <p style={{ ...styles.muted, fontSize: 12, marginBottom: 0 }}>Reviews come just before you'd forget each word. Mostly right → lessons speed up. Struggling → more practice and hints.</p>
        </div>

        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Themes</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))", gap: 8 }}>
            {Object.entries(THEMES).map(([id, t]) => {
              const owned = (user.ownedThemes || ["night"]).includes(id);
              const active = (user.theme || "night") === id;
              return (
                <button key={id} style={{ ...styles.button, padding: 8, minHeight: 76, textAlign: "left", background: t.bg, ...(active ? { border: `2px solid ${BRAND.green}` } : {}), opacity: !owned && user.coins < t.cost ? 0.55 : 1 }} disabled={!owned && user.coins < t.cost} onClick={() => chooseTheme(id)}>
                  <strong style={{ fontSize: 13 }}>{t.name}</strong>
                  <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>{active ? "✓ In use" : owned ? "Owned · tap to use" : `${t.cost} coins`}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Daily reminder</h3>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <label style={{ ...styles.muted, fontSize: 14 }} htmlFor="reminder-time">Remind me at</label>
            <input id="reminder-time" type="time" style={{ ...styles.input, width: 130, minHeight: 44 }} value={user.reminderTime || "19:00"} onChange={(e) => updateUser({ reminderTime: e.target.value || "19:00", notifiedDate: "" })} />
          </div>
          <button style={{ ...styles.primary, width: "100%", marginTop: 10 }} onClick={downloadReminder}>Add daily reminder to my calendar</button>
          <p style={{ ...styles.muted, fontSize: 12, margin: "6px 0 0" }}>Works on every phone: your calendar alerts you every day at this time.</p>
          <button style={{ ...styles.button, width: "100%", marginTop: 10 }} onClick={toggleInAppNotify}>{user.notifyInApp ? "App notifications: On" : "App notifications: Off"}</button>
          <p style={{ ...styles.muted, fontSize: 12, margin: "6px 0 0" }}>Notifies you at reminder time if the app is open (even in a background tab) and today's goal isn't done.</p>
        </div>

        {renderInstallCard("profile")}
        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}><Icon name="repeat" size={18} style={{ marginRight: 6 }} />Move my progress</h3>
          <p style={{ ...styles.muted, fontSize: 13, marginTop: 0 }}>
            {installEnv.standalone
              ? "✓ You're using the home-screen app. Started in Safari first? Copy your code there, then paste it here."
              : "Moving to the home-screen app or another phone? Copy your code here, then paste it there. Nothing is uploaded — the code is your progress."}
          </p>
          {renderMoveProgress(false)}
        </div>

        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Backup & restore</h3>
          <p style={{ ...styles.muted, fontSize: 13, marginTop: 0 }}>Progress is saved only on this phone. Save a backup now and then — and before changing phones or clearing your browser.</p>
          <div style={styles.grid2}>
            <button style={styles.primary} onClick={exportBackup}><Icon name="arrow" size={18} style={{ marginRight: 6 }} />Save backup</button>
            <button style={styles.button} onClick={() => importRef.current?.click()}><Icon name="arrow" size={18} style={{ marginRight: 6 }} />Restore</button>
          </div>
          {importInput}
          {backupMessage ? <div style={{ ...styles.muted, marginTop: 8 }}>{backupMessage}</div> : null}
        </div>

        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Settings</h3>
          <div style={{ display: "grid", gap: 8 }}>
            <button style={styles.button} onClick={() => setShowProfileManager(true)}>Switch Profile</button>
            <button style={styles.button} onClick={() => updateUser({ muted: !user.muted })}>{user.muted ? "Unmute Sounds" : "Mute Sounds & Vibration"}</button>
            <button style={styles.button} onClick={() => updateUser({ autoPlayAnswer: !user.autoPlayAnswer })}>{user.autoPlayAnswer ? "Auto-play Answer: On" : "Auto-play Answer: Off"}</button>
            <button style={styles.button} onClick={() => updateUser({ autoPlayPrompt: user.autoPlayPrompt === false })}>{user.autoPlayPrompt === false ? "Read questions aloud: Off" : "Read questions aloud: On"}</button>
            <button style={styles.button} onClick={() => updateUser({ micVisual: (user.micVisual || "on") === "off" ? "on" : "off" })}>{(user.micVisual || "on") === "off" ? "Mic visualiser: Off" : "Mic visualiser: On"}</button>
            {micPulseOnly && (user.micVisual || "on") !== "off" ? (
              <button style={{ ...styles.button, fontSize: 13 }} onClick={() => { try { localStorage.removeItem(MIC_PULSE_KEY); } catch { /* private mode */ } micClashRef.current = 0; setMicPulseOnly(false); }}>Try the live waveform again on this phone</button>
            ) : null}
            <button style={styles.button} onClick={() => updateUser({ showMature: !user.showMature })}>{user.showMature ? "18+ vulgar words: Shown" : "18+ vulgar words: Hidden"}</button>
            <button style={{ ...styles.button, ...styles.warn }} onClick={() => {
              if (!window.confirm(`Reset all progress for ${activeProfile}? This cannot be undone.`)) return;
              setProfiles((prev) => ({ ...prev, [activeProfile]: blankUser() }));
              setShowProfileManager(true);
            }}>Reset Profile</button>
          </div>
        </div>
          </>
        )}
      </>
    );
  };

  const renderBottomNav = () => (
    <div style={styles.bottomNav}>
      <div style={styles.navInner}>
        {[["learn", "Home"], ["words", "Words"], ["topics", "Topics"], ["profile", "Me"]].map(([tab, label]) => (
          <button key={tab} style={{ ...styles.navBtn, ...(user.activeTab === tab ? styles.navActive : {}) }} onClick={() => updateUser({ activeTab: tab, feedback: null })} aria-current={user.activeTab === tab ? "page" : undefined}>
            <NavIcon name={tab} />{label}
          </button>
        ))}
      </div>
    </div>
  );

  // Delete a profile (never the last one). Switches to another profile if it was the one in use.
  const deleteProfile = (name) => {
    const names = Object.keys(profiles);
    if (names.length <= 1) return;
    if (!window.confirm(`Delete ${name}? All their progress will be removed. This can't be undone.`)) return;
    const rest = names.filter((n) => n !== name);
    setProfiles((prev) => {
      const { [name]: gone, ...others } = prev;
      return others;
    });
    if (activeProfile === name) setActiveProfile(rest[0]);
    setProfileMessage(`${name} deleted.`);
  };

  const addProfile = () => {
    const n = newProfileName.trim();
    if (!n) return;
    if (profiles[n]) {
      setProfileMessage(`"${n}" already exists — tap it above to continue.`);
      return;
    }
    setProfiles((prev) => ({ ...prev, [n]: blankUser() }));
    setActiveProfile(n);
    setNewProfileName("");
    setProfileMessage("");
    setShowProfileManager(false);
  };

  /* ---------- top-level routing ---------- */

  if (showProfileManager) {
    return (
      <div style={{ ...styles.page, background: themeBg }}>
        <div style={styles.wrap}>
          <div style={styles.hero}>
            <KawaniLogo />
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8, marginTop: 10 }}>
              <Toki mood="wave" size={84} />
              <h1 style={{ ...styles.title, marginBottom: 24 }}>Who's learning?</h1>
            </div>
            <p style={styles.text}>Each profile keeps separate levels, streaks, and phrasebook items.</p>
          </div>
          <div style={styles.card}>
            {Object.keys(profiles).map((name) => (
              <div key={name} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "stretch" }}>
                <button style={{ ...styles.choice, flex: 1, minWidth: 0 }} onClick={() => { setActiveProfile(name); setShowProfileManager(false); setProfileMessage(""); }}>
                  {name}
                  <div style={styles.muted}>Level {profiles[name]?.currentLevel || 1} · {profiles[name]?.dayStreak || 0}-day streak</div>
                </button>
                {Object.keys(profiles).length > 1 ? (
                  <button style={{ ...styles.button, ...styles.warn, minWidth: 52 }} onClick={() => deleteProfile(name)} aria-label={`Delete ${name}`} title={`Delete ${name}`}></button>
                ) : null}
              </div>
            ))}
            <div style={{ display: "flex", gap: 8 }}>
              <input style={styles.input} value={newProfileName} onChange={(e) => setNewProfileName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addProfile()} placeholder="New profile" />
              <button style={styles.primary} onClick={addProfile}>Add</button>
            </div>
            {profileMessage ? <div style={{ ...styles.muted, marginTop: 8 }}>{profileMessage}</div> : null}
          </div>
          {footer}
        </div>
      </div>
    );
  }

  const importInput = <input ref={importRef} type="file" accept="application/json,.json" style={{ display: "none" }} onChange={(e) => importBackup(e.target.files?.[0])} aria-label="Backup file" />;

  if (!user.started) {
    return (
      <div style={{ ...styles.page, background: themeBg }}>
        <div style={styles.wrap}>
          {installEnv.inApp ? renderInstallCard("welcome") : null}
          {installEnv.standalone ? (
            <div style={{ ...styles.card, border: "1px solid rgba(16,185,129,.4)" }}>
              <h3 style={{ marginTop: 0 }}>Already started in Safari?</h3>
              <p style={{ ...styles.muted, fontSize: 13, marginTop: 0 }}>In Safari, open Kawani › Profile › Move my progress › Copy my code. Then come back here.</p>
              {renderMoveProgress(true)}
            </div>
          ) : null}
          <div style={styles.hero}>
            <KawaniLogo size={34} />
            <div data-toki-welcome style={{ display: "flex", alignItems: "flex-end", gap: 8, margin: "14px 0 6px" }}>
              <Toki mood="wave" size={120} />
              <div style={{ flex: 1, background: BRAND.paper, border: `1px solid ${BRAND.line}`, borderRadius: "20px 20px 20px 6px", padding: "12px 14px", marginBottom: 40 }}>
                <div style={{ fontFamily: HEADING_FONT, fontWeight: 800, fontSize: 22 }}>Hai! Saya Toki.</div>
                <div style={{ ...styles.muted, fontSize: 14 }}>Hi! I'm Toki, your gecko kawan.</div>
              </div>
            </div>
            <h1 style={styles.title}>Talk with the people around you</h1>
            <p style={styles.text}>Everyday Indonesian. Ten minutes a day.</p>
            <h3 style={{ marginBottom: 8 }}>Your name</h3>
            <input style={styles.input} value={welcomeName} onChange={(e) => setWelcomeName(e.target.value)} placeholder={activeProfile && activeProfile !== "Tony" ? activeProfile : "e.g. Sarah"} aria-label="Your name" />
            <h3 style={{ marginBottom: 8 }}>What do you need Indonesian for?</h3>
            <p style={{ ...styles.muted, fontSize: 13, margin: "0 0 8px" }}>Pick any — these come up more often.</p>
            {renderPriorityChips()}
            <h3 style={{ marginBottom: 8 }}>Daily goal</h3>
            {renderGoalPicker()}
            <h3 style={{ marginBottom: 8 }}>What style of Indonesian would you like to learn?</h3>
            {renderSpeakingStyle()}
            <h3 style={{ marginBottom: 8 }}>Have you learned any Indonesian before?</h3>
            <div style={{ display: "grid", gap: 8 }}>
              <button style={{ ...styles.primary, width: "100%", minHeight: 56 }} onClick={startFromBeginning}>None — start from scratch</button>
              <button style={{ ...styles.button, width: "100%", minHeight: 50 }} onClick={() => startAssessmentFromWelcome(2)}>A little</button>
              <button style={{ ...styles.button, width: "100%", minHeight: 50 }} onClick={() => startAssessmentFromWelcome(3)}>Quite a bit</button>
            </div>
            <p style={{ ...styles.muted, fontSize: 12, marginTop: 8 }}>“A little” or “Quite a bit” starts with a quick check (about 3 minutes, all tapping) so lessons start at the right level.</p>
          </div>
          <div style={styles.card}>
            <h3 style={{ marginTop: 0 }}>Moving from another phone?</h3>
            {!installEnv.standalone ? <div style={{ marginBottom: 8 }}>{renderMoveProgress(true)}</div> : null}
            <button style={{ ...styles.button, width: "100%" }} onClick={() => importRef.current?.click()}><Icon name="arrow" size={18} style={{ marginRight: 6 }} />Restore from a backup file</button>
            {backupMessage ? <div style={{ ...styles.muted, marginTop: 8 }}>{backupMessage}</div> : null}
          </div>
          {importInput}
          {footer}
        </div>
      </div>
    );
  }

  const tab = user.activeTab;
  const screen =
    tab === "train" ? renderTraining()
      : tab === "level-complete" ? renderLevelComplete()
        : tab === "session-summary" ? renderSessionSummary()
          : tab === "topics" ? renderTopics()
            : tab === "words" || tab === "phrasebook" ? renderWords()
            : tab === "celebrate" ? renderCelebrate()
            : tab === "roleplay" ? renderRoleplay()
            : tab === "scene" ? renderScene()
            : tab === "shadow" ? renderShadow()
            : tab === "placement-result" ? renderPlacementResult()
              : tab === "profile" ? renderProfile()
                : renderLearn();
  const focus = ["train", "level-complete", "session-summary", "celebrate", "roleplay", "scene", "shadow", "placement-result"].includes(tab);

  const welcomeMoment = splash ? (() => {
    const g = tokiGreeting(activeProfile, { practisedToday: dailyXp > 0, goalMet: goalMetToday, streak: user.dayStreak || 0 });
    return (
      <div data-welcome-moment role="dialog" aria-label={`${g.line} Tap to continue.`} onClick={() => setSplash("out")} style={{ position: "fixed", inset: 0, zIndex: 60, background: BRAND.paper, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 24, opacity: splash === "out" ? 0 : 1, transition: "opacity .35s ease", cursor: "pointer" }}>
        <style>{"@keyframes kwFade{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:none}}@keyframes kwPop{0%{opacity:0;transform:translateY(40px) scale(.6)}70%{opacity:1;transform:translateY(-6px) scale(1.04)}100%{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){[data-welcome-moment] *{animation:none!important}}"}</style>
        <div style={{ animation: "kwFade .45s ease both", marginBottom: 18 }}><KawaniLogo size={44} /></div>
        <div style={{ animation: "kwFade .4s ease .5s both", background: "#FFFFFF", border: `1px solid ${BRAND.line}`, borderRadius: 22, padding: "14px 20px", textAlign: "center", maxWidth: 320 }}>
          <div style={{ fontFamily: HEADING_FONT, fontWeight: 800, fontSize: 26, lineHeight: 1.1, letterSpacing: "-0.01em" }}>{g.line}</div>
          <div style={{ ...styles.muted, fontSize: 15, marginTop: 6, lineHeight: 1.4 }}>{g.sub}</div>
        </div>
        <div style={{ animation: "kwPop .6s ease-out .15s both" }}><Toki mood={g.mood} size={190} /></div>
        <div style={{ ...styles.muted, fontSize: 13, position: "absolute", bottom: 30 }}>Tap to skip</div>
      </div>
    );
  })() : null;

  return (
    <div style={{ ...(focus ? styles.focusPage : styles.page), background: themeBg }}>
      {welcomeMoment}
      {user.streakNotice && tab === "learn" ? (
        <div role="status" style={{ position: "fixed", top: 10, left: "50%", transform: "translateX(-50%)", zIndex: 40, width: "min(92vw, 520px)", borderRadius: 16, padding: "10px 14px", background: user.streakNotice.ok ? "rgba(6,78,59,.96)" : "rgba(127,29,29,.96)", boxShadow: "0 10px 30px rgba(0,0,0,.4)", display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ flex: 1, fontSize: 14 }}><strong>{user.streakNotice.text}</strong> <span style={{ color: "#d6deea" }}>{user.streakNotice.explanation}</span></div>
          <button style={{ ...styles.button, minHeight: 30, padding: "0 10px" }} onClick={() => updateUser({ streakNotice: null })} aria-label="Dismiss">✕</button>
        </div>
      ) : null}
      {crashNote ? (
        <div role="alert" style={{ position: "fixed", bottom: 80, left: "50%", transform: "translateX(-50%)", zIndex: 60, width: "min(92vw, 520px)", borderRadius: 16, padding: "10px 14px", background: "rgba(127,29,29,.97)", boxShadow: "0 10px 30px rgba(0,0,0,.4)", fontSize: 13 }}>
          <strong>Something went wrong.</strong> Your progress is safe. <span style={{ color: "#fecaca", wordBreak: "break-word" }}>({crashNote} · v{APP_VERSION})</span>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button style={{ ...styles.button, flex: 1, minHeight: 34 }} onClick={() => { setCrashNote(""); updateUser({ activeTab: "learn", feedback: null, injected: null, currentFlow: null, firstMiss: null, speakTry: null, includeKnown: false }); }}>Go Home</button>
            <button style={{ ...styles.button, minHeight: 34 }} onClick={() => setCrashNote("")} aria-label="Dismiss">✕</button>
          </div>
        </div>
      ) : null}
      <div style={styles.wrap}>
        {screen}
        {!focus ? footer : null}
      </div>
      {!focus ? renderBottomNav() : null}
    </div>
  );
}
