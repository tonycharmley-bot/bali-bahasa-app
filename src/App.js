import React, { useEffect, useMemo, useRef, useState } from "react";
import baliBahasaDataset from "./dataset";

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const APP_VERSION = "2.6.0";
const APP_VERSION_LABEL = "Version 2.6 — Streaks & Daily Goals";
// Stable key from now on. Older keys are read once and migrated, so updates never wipe progress.
const STORAGE_KEY = "bali-bahasa-profiles";
const LEGACY_STORAGE_KEYS = ["bali-bahasa-profiles-v25", "bali-bahasa-profiles-v24", "bali-bahasa-profiles-v23", "bali-bahasa-profiles-v22", "bali-bahasa-profiles-v21", "bali-bahasa-profiles-v2"];

const CORRECT_DELAY_MS = 1400;
const SESSION_LENGTH = 12;
const TEST_LENGTH = 12;
const TEST_PASS_RATE = 0.8;
const STREAK_FREEZE_COST = 50;
const MAX_STREAK_FREEZES = 2;
const DAILY_GOAL_OPTIONS = [30, 50, 100, 150];
const DEFAULT_DAILY_GOAL = 50;
const DAILY_GOAL_BONUS_COINS = 10;
const SESSION_BONUS_COINS = 5;
const LEVEL_COMPLETE_COINS = 25;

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
const STAGE_PASS_RATES = { "word-choice": 0.8, "word-typing": 0.7, phrases: 0.6, conversation: 0.8 };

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
const allWords = flattenItems(baliBahasaDataset, "coreWords");
const allPhrases = flattenItems(baliBahasaDataset, "phrases");
const allChains = flattenItems(baliBahasaDataset, "conversationChains");
const OPTIONAL_TOPIC_IDS = new Set(allTopics.filter((t) => t.optional).map((t) => t.id));

// Every word that exists in the course. A "typo" that is itself a real word (sudah vs susah) is not forgiven.
const KNOWN_TOKENS = new Set(
  [...allWords, ...allPhrases].flatMap((x) => `${normalize(x.idn)} ${normalize(x.eng)}`.split(" ")).filter(Boolean)
);

export function checkAnswer(input, answers) {
  const value = normalize(input);
  if (!value) return { ok: false };
  const accepted = uniqueBy(answers.flatMap(getAcceptedAnswers).flatMap(expandVariants), (x) => x);
  if (accepted.includes(value)) return { ok: true, typo: false };
  for (const target of accepted) {
    const allowed = target.length >= 14 ? 2 : target.length >= 7 ? 1 : 0;
    if (!allowed || levenshtein(value, target) > allowed) continue;
    const targetTokens = new Set(target.split(" "));
    const changed = value.split(" ").filter((tok) => !targetTokens.has(tok));
    if (changed.some((tok) => KNOWN_TOKENS.has(tok))) continue;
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
      { ...common, id: `word-id-en-${key}`, type: "word-id-en", scenario: "Word meaning", instruction: "Type the English meaning", prompt: w.idn, answers: [w.eng] }
    ];
    if (!w.recogniseOnly) {
      drills.push({ ...common, id: `word-en-id-${key}`, type: "word-en-id", scenario: "Word recall", instruction: "Type the Bahasa Indonesia word", prompt: w.eng, answers: [w.idn] });
    }
    return drills;
  });
}

function makePhraseDrills(phrases) {
  const base = (p) => ({
    sourceId: p.id,
    sourceKey: itemKey(p),
    category: p.category,
    topicId: p.topicId,
    scenario: p.category,
    explanation: withNote(`${p.idn} = ${p.eng}`, p.note),
    breakdown: p.breakdown || [],
    level: p.level || 1,
    tags: p.tags || [],
    ageGate: p.ageGate,
    register: p.register
  });
  const producible = phrases.filter((p) => !p.recogniseOnly);

  const typing = producible.map((p) => ({ ...base(p), id: `phrase-${itemKey(p)}`, type: "typing", instruction: "Say this in Bahasa Indonesia", prompt: p.eng, answers: [p.idn] }));

  const builder = producible
    .filter((p) => {
      const n = p.idn.split(" ").length;
      return n >= 2 && n <= 8 && !/[/()]/.test(p.idn);
    })
    .map((p) => ({ ...base(p), id: `builder-${itemKey(p)}`, type: "builder", instruction: "Build the sentence", prompt: p.eng, answers: [p.idn], tiles: p.idn.split(" ") }));

  const listening = phrases.map((p) => ({ ...base(p), id: `listen-${itemKey(p)}`, type: "listening", instruction: "Listen, then choose the meaning", prompt: p.idn, answers: [p.eng], optionSource: "phrase-eng" }));

  const choice = producible.map((p) => ({ ...base(p), id: `choice-${itemKey(p)}`, type: "choice", instruction: "Choose the Bahasa phrase", prompt: p.eng, answers: [p.idn], optionSource: "phrase-idn" }));

  return { typing, builder, listening, choice };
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
function pickOptions(drill, same, other) {
  const answer = drill.answers[0];
  const seen = new Set([normalize(answer)]);
  const picks = [];
  let fromSame = 0;
  for (const [candidate, isSame] of [...shuffle(same).map((c) => [c, true]), ...shuffle(other).map((c) => [c, false])]) {
    const key = normalize(candidate);
    if (!key || seen.has(key)) continue;
    if (isSame && fromSame >= 2) continue;
    seen.add(key);
    if (checkAnswer(candidate, drill.answers).ok) continue;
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
    const pool = allWords.filter((w) => w.id !== drill.sourceId && !w.ageGate);
    return pickOptions(drill, pool.filter((w) => w.topicId === drill.topicId).map((w) => w[field]), pool.filter((w) => w.topicId !== drill.topicId).map((w) => w[field]));
  }
  if (src === "phrase-eng" || src === "phrase-idn") {
    const field = src === "phrase-eng" ? "eng" : "idn";
    const pool = allPhrases.filter((p) => p.id !== drill.sourceId && !p.ageGate);
    return pickOptions(drill, pool.filter((p) => p.topicId === drill.topicId).map((p) => p[field]), pool.filter((p) => p.topicId !== drill.topicId).map((p) => p[field]));
  }
  return [drill.answers[0]];
}

const phraseDrills = makePhraseDrills(allPhrases);
const baseContent = {
  words: makeWordDrills(allWords),
  typing: phraseDrills.typing,
  builder: phraseDrills.builder,
  listening: phraseDrills.listening,
  choice: phraseDrills.choice,
  conversation: makeConversationDrills(allChains)
};

/* ------------------------------------------------------------------ */
/* Level roadmap — each level gets NEW words/phrases, easiest first    */
/* ------------------------------------------------------------------ */

export const levelRoadmap = [
  { level: 1, title: "First Steps", capability: "Greet people politely, introduce yourself, recognise core words, and ask simple questions.", topics: ["core_basics", "address_politeness", "warung_food"], wordLimit: 16, phraseLimit: 14 },
  { level: 2, title: "Daily Bali Basics", capability: "Order food, pay, ask where things are, and handle a health problem.", topics: ["warung_food", "directions_locations", "time_numbers", "money_payments", "emergency_health"], wordLimit: 20, phraseLimit: 18 },
  { level: 3, title: "Real Conversations", capability: "Handle short daily exchanges, casual WhatsApp messages, and Gojek/Grab rides.", topics: ["social_smalltalk", "whatsapp_messages", "slang_texting", "transport_driver", "ride_apps"], wordLimit: 24, phraseLimit: 22 },
  { level: 4, title: "Villa & Driver Confidence", capability: "Talk to staff, arrange pickups, read road and public signs, and explain villa issues.", topics: ["villa_staff", "transport_driver", "problems_help", "road_signs", "public_signs"], wordLimit: 28, phraseLimit: 26 },
  { level: 5, title: "Local Flow", capability: "Shop, bargain, book services, and understand natural replies.", topics: ["shopping_bargaining", "appointments_services", "social_smalltalk", "emergency_health", "money_payments"], wordLimit: 28, phraseLimit: 30 },
  { level: 6, title: "Confident Speaker", capability: "Build flexible daily conversation skills across every Bali situation.", topics: allTopics.filter((t) => !t.optional).map((t) => t.id), wordLimit: 40, phraseLimit: 40 }
];

// Fill a level by difficulty band (level 1 items first), rotating across topics so no single topic dominates.
function pickBalanced(items, topicOrder, limit) {
  const bands = Array.from(new Set(items.map((i) => i.level || 1))).sort((a, b) => a - b);
  const out = [];
  for (const band of bands) {
    const groups = topicOrder.map((id) => items.filter((i) => i.topicId === id && (i.level || 1) === band));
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
      allWords.filter((w) => l.topics.includes(w.topicId) && !w.ageGate && !sameInBothLanguages(w) && !usedWords.has(normalize(w.idn))),
      (w) => normalize(w.idn)
    );
    const words = pickBalanced(wordCandidates, l.topics, l.wordLimit);
    words.forEach((w) => usedWords.add(normalize(w.idn)));

    const phraseCandidates = uniqueBy(
      allPhrases.filter((p) => l.topics.includes(p.topicId) && !p.ageGate && !usedPhrases.has(normalize(p.idn))),
      (p) => normalize(p.idn)
    );
    const phrases = pickBalanced(phraseCandidates, l.topics, l.phraseLimit);
    phrases.forEach((p) => usedPhrases.add(normalize(p.idn)));

    // Each conversation belongs to the first level that covers its topic (reviews bring it back later).
    const conversation = baseContent.conversation.filter((d) => l.topics.includes(d.topicId) && !OPTIONAL_TOPIC_IDS.has(d.topicId) && !usedConversations.has(d.id));
    conversation.forEach((d) => usedConversations.add(d.id));

    return {
      words,
      phrases,
      wordDrills: makeWordDrills(words),
      phraseDrills: makePhraseDrills(phrases),
      conversation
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

function blankSession() {
  return { answered: 0, correct: 0, xp: 0, bestCombo: 0 };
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
    lastCorrectAnswer: ""
  };
}

const TRANSIENT_TABS = new Set(["train", "level-complete", "session-summary"]);

export function migrateUser(saved) {
  const u = { ...blankUser(), ...(saved || {}) };
  // v2.5 used "streak" for the in-a-row answer combo and had an unused hearts system.
  delete u.streak;
  delete u.hearts;
  delete u.shuffledOptions;
  delete u.completedToday;
  return {
    ...u,
    activeTab: TRANSIENT_TABS.has(u.activeTab) ? "learn" : u.activeTab,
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
        const profiles = Object.fromEntries(Object.entries(data.profiles).map(([name, u]) => [name, migrateUser(u)]));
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
        streakNotice = { ok: true, text: `🧊 Streak freeze used`, explanation: `You missed ${missed === 1 ? "a day" : `${missed} days`}, but your ${dayStreak}-day streak is safe.` };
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
  const patch = { daily, history };
  let goalHit = false;
  if (u.lastGoalDate !== today && daily.xp >= (u.dailyGoal || DEFAULT_DAILY_GOAL)) {
    const continuing = u.lastGoalDate && daysBetween(u.lastGoalDate, today) === 1;
    const dayStreak = (continuing ? u.dayStreak || 0 : 0) + 1;
    patch.dayStreak = dayStreak;
    patch.bestDayStreak = Math.max(u.bestDayStreak || 0, dayStreak);
    patch.lastGoalDate = today;
    goalHit = true;
  }
  return { patch, goalHit, bonusCoins: goalHit ? DAILY_GOAL_BONUS_COINS : 0 };
}

function chooseNext(items, stats, currentId, schedule = {}, onlyDue = false, recentIds = []) {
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

  const weighted = candidates.map((item) => {
    const s = stats[item.id] || { seen: 0, correct: 0, wrong: 0, streak: 0 };
    const unseen = s.seen ? 0 : 1.5;
    const weak = s.wrong * 3 + Math.max(0, s.seen - s.correct);
    const mastered = Math.min(s.streak * 0.8, 4);
    return { item, weight: Math.max(1, 1 + unseen + weak - mastered) };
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
  const a = normalize(wrote).split(" ").filter(Boolean);
  const b = normalize(correct).split(" ").filter(Boolean);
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
  page: { minHeight: "100vh", background: "linear-gradient(135deg,#06111f 0%,#0f172a 55%,#062a27 100%)", color: "#fff", fontFamily: "Inter, Arial, sans-serif", padding: "14px 14px 92px", boxSizing: "border-box" },
  focusPage: { minHeight: "100vh", background: "linear-gradient(135deg,#06111f 0%,#0f172a 55%,#062a27 100%)", color: "#fff", fontFamily: "Inter, Arial, sans-serif", padding: "14px 14px 28px", boxSizing: "border-box" },
  wrap: { maxWidth: 540, margin: "0 auto", display: "flex", flexDirection: "column", gap: 14 },
  card: { background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.10)", borderRadius: 24, padding: 16, boxShadow: "0 18px 50px rgba(0,0,0,.24)", backdropFilter: "blur(12px)" },
  hero: { background: "linear-gradient(135deg,rgba(16,185,129,.22),rgba(34,211,238,.12))", border: "1px solid rgba(134,239,172,.25)", borderRadius: 28, padding: 18 },
  title: { fontSize: 31, lineHeight: 1.05, margin: "8px 0", fontWeight: 900 },
  text: { color: "#b8c5d7", lineHeight: 1.5, margin: 0 },
  muted: { color: "#94a3b8" },
  pill: { display: "inline-flex", padding: "6px 12px", borderRadius: 999, background: "rgba(16,185,129,.12)", color: "#9af3d4", border: "1px solid rgba(16,185,129,.28)", fontSize: 13, fontWeight: 800 },
  row: { display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between" },
  grid2: { display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 8 },
  grid3: { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 },
  button: { minHeight: 46, borderRadius: 18, border: "1px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.055)", color: "#fff", padding: "0 14px", cursor: "pointer", fontWeight: 800 },
  primary: { minHeight: 52, borderRadius: 18, border: "none", background: "#10b981", color: "white", padding: "0 16px", cursor: "pointer", fontWeight: 900, fontSize: 16 },
  active: { background: "rgba(34,211,238,.18)", border: "1px solid rgba(103,232,249,.28)", color: "#d7fbff" },
  warn: { background: "rgba(245,158,11,.14)", border: "1px solid rgba(245,158,11,.22)", color: "#fde68a" },
  input: { width: "100%", minHeight: 52, background: "rgba(15,23,42,.82)", border: "1px solid rgba(255,255,255,.14)", color: "white", borderRadius: 18, padding: "0 16px", fontSize: 16, outline: "none", boxSizing: "border-box" },
  textarea: { width: "100%", minHeight: 86, background: "rgba(15,23,42,.82)", border: "1px solid rgba(255,255,255,.14)", color: "white", borderRadius: 18, padding: 14, fontSize: 16, outline: "none", boxSizing: "border-box", resize: "vertical", lineHeight: 1.45 },
  stat: { background: "rgba(15,23,42,.72)", borderRadius: 18, padding: 12, textAlign: "center", border: "1px solid rgba(255,255,255,.07)" },
  item: { borderRadius: 18, padding: 12, border: "1px solid rgba(255,255,255,.10)", background: "rgba(15,23,42,.68)" },
  choice: { textAlign: "left", minHeight: 54, padding: "12px 14px", borderRadius: 18, border: "1px solid rgba(255,255,255,.10)", background: "rgba(15,23,42,.82)", color: "white", cursor: "pointer", fontWeight: 700, lineHeight: 1.35 },
  choiceRight: { border: "1px solid rgba(52,211,153,.7)", background: "rgba(16,185,129,.2)" },
  choiceWrong: { border: "1px solid rgba(251,113,133,.7)", background: "rgba(244,63,94,.2)" },
  badge: { display: "inline-flex", padding: "6px 10px", borderRadius: 999, background: "rgba(34,211,238,.14)", color: "#c8fbff", border: "1px solid rgba(34,211,238,.22)", fontSize: 12, fontWeight: 800 },
  smallBadge: { display: "inline-flex", padding: "3px 8px", borderRadius: 999, background: "rgba(255,255,255,.08)", color: "#cbd5e1", fontSize: 11, fontWeight: 800, marginLeft: 6 },
  progress: { width: "100%", height: 9, background: "rgba(255,255,255,.08)", borderRadius: 999, overflow: "hidden" },
  good: { borderRadius: 18, padding: 14, border: "1px solid rgba(52,211,153,.24)", background: "rgba(16,185,129,.12)", whiteSpace: "pre-line" },
  bad: { borderRadius: 18, padding: 14, border: "1px solid rgba(251,113,133,.24)", background: "rgba(244,63,94,.12)", whiteSpace: "pre-line" },
  banner: { borderRadius: 18, padding: 12, border: "1px solid rgba(250,204,21,.3)", background: "rgba(250,204,21,.12)", color: "#fef08a" },
  sign: { borderRadius: 12, border: "4px solid #fff", padding: "20px 14px", textAlign: "center", fontWeight: 900, fontSize: 26, textTransform: "uppercase", letterSpacing: 0.5, boxShadow: "0 8px 24px rgba(0,0,0,.35)", margin: "14px 0" },
  combo: { display: "inline-flex", padding: "6px 10px", borderRadius: 999, background: "rgba(249,115,22,.18)", color: "#fdba74", border: "1px solid rgba(249,115,22,.35)", fontSize: 12, fontWeight: 900 },
  bottomNav: { position: "fixed", left: 0, right: 0, bottom: 0, background: "rgba(2,6,23,.92)", backdropFilter: "blur(14px)", borderTop: "1px solid rgba(255,255,255,.10)", padding: "8px 8px 12px", zIndex: 20 },
  navInner: { maxWidth: 540, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6 },
  navBtn: { border: "none", borderRadius: 16, minHeight: 52, background: "transparent", color: "#94a3b8", fontWeight: 800, fontSize: 11, cursor: "pointer" },
  navActive: { background: "rgba(16,185,129,.16)", color: "#a7f3d0" },
  footer: { textAlign: "center", fontSize: 12, color: "rgba(255,255,255,.45)", padding: "8px 0 18px" }
};

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

export default function App() {
  // Load once, synchronously, before the first render (no risk of overwriting saved data with defaults).
  const [initial] = useState(loadSaved);
  const [profiles, setProfiles] = useState(() => initial?.profiles || { Tony: blankUser() });
  const [activeProfile, setActiveProfile] = useState(() => initial?.activeProfile || "Tony");
  const [showProfileManager, setShowProfileManager] = useState(() => initial?.showProfileManager ?? true);
  const [newProfileName, setNewProfileName] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [draftInput, setDraftInput] = useState("");
  const [draftPhrase, setDraftPhrase] = useState({ idn: "", eng: "", note: "" });
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  const [drillNonce, setDrillNonce] = useState(0);
  const [textRevealed, setTextRevealed] = useState(false);
  const [today, setToday] = useState(todayKey);

  const recognitionRef = useRef(null);
  const lockRef = useRef(false); // blocks double-submits while feedback is showing
  const timerRef = useRef(null);
  const voiceRef = useRef(null);
  const latest = useRef({}); // always-fresh handlers for delayed callbacks

  const user = { ...blankUser(), ...(profiles[activeProfile] || {}) };
  const levelInfo = levelRoadmap.find((l) => l.level === user.currentLevel) || levelRoadmap[0];
  const lc = levelContent[levelInfo.level - 1];
  const levelWords = lc.words;
  const levelPhrases = lc.phrases;
  const dailyXp = user.daily?.date === today ? user.daily.xp : 0;
  const dailyGoal = user.dailyGoal || DEFAULT_DAILY_GOAL;
  const goalMetToday = user.lastGoalDate === today;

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
    } catch (e) {
      /* storage unavailable (private mode) — progress lives in memory only */
    }
  }, [profiles, activeProfile, showProfileManager]);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    setVoiceSupported(Boolean(SR));
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if ("speechSynthesis" in window) {
      const pickVoice = () => {
        const voices = window.speechSynthesis.getVoices();
        voiceRef.current = voices.find((v) => v.lang === "id-ID") || voices.find((v) => v.lang?.toLowerCase().startsWith("id")) || null;
      };
      pickVoice();
      window.speechSynthesis.onvoiceschanged = pickVoice;
    }
    const tick = () => setToday(todayKey());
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, activeProfile, showProfileManager]);

  useEffect(() => {
    setDraftInput("");
    setTextRevealed(false);
    setVoiceMessage("");
  }, [user.currentDrillId, drillNonce, activeProfile]);

  /* ---------- content ---------- */

  const phrasebookDrills = useMemo(
    () =>
      (user.phrasebook || [])
        .filter((x) => x.idn && x.eng)
        .map((p) => ({
          id: `pb-${p.id}`,
          type: "typing",
          category: "My Phrasebook",
          topicId: "phrasebook",
          scenario: "Personal phrasebook",
          instruction: "Say this in Bahasa Indonesia",
          prompt: p.eng,
          answers: [p.idn],
          explanation: withNote(`${p.idn} = ${p.eng}`, p.note),
          breakdown: [[p.idn, p.eng]],
          level: 1
        })),
    [user.phrasebook]
  );

  const content = useMemo(() => {
    const visible = (d) => user.showMature || !d.ageGate;
    return {
      words: baseContent.words.filter(visible),
      typing: [...baseContent.typing.filter(visible), ...phrasebookDrills],
      builder: baseContent.builder.filter(visible),
      listening: baseContent.listening.filter(visible),
      choice: baseContent.choice.filter(visible),
      conversation: baseContent.conversation,
      phrasebook: phrasebookDrills
    };
  }, [user.showMature, phrasebookDrills]);

  const allDrills = useMemo(
    () => uniqueBy([...content.words, ...content.typing, ...content.builder, ...content.listening, ...content.choice, ...content.conversation], (d) => d.id),
    [content]
  );

  const dueItems = useMemo(
    () => allDrills.filter((d) => { const s = user.reviewSchedule?.[d.id]; return s?.nextReview && s.nextReview <= today; }),
    [allDrills, user.reviewSchedule, today]
  );
  const weakItems = useMemo(() => {
    const wrong = new Set(user.wrongIds);
    return allDrills.filter((d) => wrong.has(d.id));
  }, [allDrills, user.wrongIds]);

  const wordsKnown = useMemo(() => {
    const s = user.drillStats || {};
    const known = allWords.filter((w) => {
      const k = itemKey(w);
      return (s[`word-en-id-${k}`]?.correct || 0) >= 1 || (s[`word-id-en-${k}`]?.correct || 0) >= 1;
    });
    return uniqueBy(known, (w) => normalize(w.idn)).length;
  }, [user.drillStats]);

  const selectedPack = survivalPacks.find((p) => p.id === user.selectedPackId) || survivalPacks[0];

  /* ---------- level stages ---------- */

  const stageStats = (stage, stats = user.drillStats || {}) => {
    const correctOnce = (id) => (stats[id]?.correct || 0) >= 1;
    const measure = (done, total, rate) => ({ done, total, target: total ? Math.max(1, Math.ceil(total * rate)) : 0 });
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

  const nextStageAfter = (stage, stats) => {
    for (let i = STAGES.indexOf(stage) + 1; i < STAGES.length; i += 1) {
      const candidate = STAGES[i];
      if (candidate === "test") return "test";
      if (!stageComplete(stageStats(candidate, stats))) return candidate;
    }
    return "test";
  };

  const levelFraction = (() => {
    if (user.learningStage === "intro") return 0;
    if (user.learningStage === "mastered") return 1;
    const idx = STAGES.indexOf(user.learningStage);
    const s = stageStats(user.learningStage);
    const frac = s.target ? Math.min(1, s.done / s.target) : 1;
    return (Math.max(0, idx) + frac) / STAGES.length;
  })();

  const drillsForStage = (stage) => {
    const pd = lc.phraseDrills;
    if (stage === "word-choice" || stage === "intro") return lc.wordDrills.filter((d) => d.type === "word-choice");
    if (stage === "word-typing") return lc.wordDrills.filter((d) => d.type !== "word-choice");
    if (stage === "phrases") return [...pd.choice, ...pd.builder, ...pd.typing];
    if (stage === "conversation") return lc.conversation.length ? lc.conversation : [...pd.listening, ...pd.typing];
    if (stage === "test") {
      const test = [...lc.wordDrills.filter((d) => d.type === "word-en-id"), ...pd.typing, ...pd.builder, ...lc.conversation];
      return test.length ? test : lc.wordDrills;
    }
    if (stage === "mastered") {
      return [...content.typing.filter((d) => d.topicId !== "phrasebook" && !OPTIONAL_TOPIC_IDS.has(d.topicId)), ...content.words.filter((d) => d.type === "word-en-id" && !OPTIONAL_TOPIC_IDS.has(d.topicId))];
    }
    return lc.wordDrills;
  };

  const getPool = (flow, stage = user.learningStage) => {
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
      default: return content.typing;
    }
  };

  const pool = getPool(user.currentFlow);
  // Keep showing the answered drill during feedback even if it just left the pool (e.g. a review item answered correctly).
  const current = pool.find((d) => d.id === user.currentDrillId) || (user.feedback ? allDrills.find((d) => d.id === user.currentDrillId) : null) || pool[0] || null;

  // Options/tiles are built when a drill is shown, not at load — fresh distractors every time.
  const currentOptions = useMemo(() => (current && current.type !== "builder" && current.optionSource ? buildOptions(current) : []), // eslint-disable-next-line react-hooks/exhaustive-deps
    [current?.id, drillNonce]);
  const currentTiles = useMemo(() => (current?.type === "builder" ? shuffle(current.tiles || []) : []), // eslint-disable-next-line react-hooks/exhaustive-deps
    [current?.id, drillNonce]);

  /* ---------- audio ---------- */

  const playSound = (type) => {
    if (user.muted) return;
    try {
      const audio = new Audio(`/sounds/${type}.mp3`);
      audio.volume = 0.45;
      audio.play().catch(() => {});
    } catch (e) { /* ignore */ }
  };
  const buzz = (pattern) => {
    try { if (!user.muted && navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ }
  };
  const speak = (text) => {
    if (!("speechSynthesis" in window) || !text) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "id-ID";
    if (voiceRef.current) utterance.voice = voiceRef.current;
    utterance.rate = 0.92;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (user.activeTab === "train" && current?.type === "listening") speak(current.prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, drillNonce, user.activeTab]);

  /* ---------- flow control ---------- */

  const clearTimer = () => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const startFlow = (flow, stage) => {
    clearTimer();
    lockRef.current = false;
    const st = stage || user.learningStage;
    const p = getPool(flow, st);
    if (!p.length) {
      const explanation = flow === "review" ? "No reviews due — come back tomorrow." : flow === "weak" ? "No weak items right now. Nice work." : "Try another topic or mode.";
      updateUser({ feedback: { ok: flow === "review" || flow === "weak", text: "Nothing to practise here", explanation } });
      return;
    }
    const first = chooseNext(p, user.drillStats, null, user.reviewSchedule, flow === "review", []);
    const levelPatch = {};
    if (flow === "level" && st === "test" && !user.levelProgress?.[user.currentLevel]?.test) {
      levelPatch.levelProgress = { ...user.levelProgress, [user.currentLevel]: { ...(user.levelProgress?.[user.currentLevel] || {}), test: { asked: 0, correct: 0 } } };
    }
    updateUser({ ...levelPatch, activeTab: "train", currentFlow: flow, learningStage: st, currentDrillId: first.id, feedback: null, lastCorrectAnswer: "", builderAnswer: [], session: blankSession(), combo: 0 });
    setDrillNonce((n) => n + 1);
    setDraftInput("");
  };

  const startLevel = () => startFlow("level", user.learningStage === "intro" ? "word-choice" : user.learningStage);

  const exitTraining = () => {
    clearTimer();
    lockRef.current = false;
    updateUser({ activeTab: "learn", feedback: null, builderAnswer: [] });
  };

  const nextDrill = () => {
    clearTimer();
    lockRef.current = false;
    const freshPool = getPool(user.currentFlow);
    const recentIds = [current?.id, ...(user.recentIds || [])].filter(Boolean).slice(0, Math.max(0, Math.min(8, freshPool.length - 2)));
    const next = chooseNext(freshPool, user.drillStats, current?.id, user.reviewSchedule, user.currentFlow === "review", recentIds);
    if (!next) {
      const done = user.currentFlow === "review" ? "Reviews done for today 🎉" : user.currentFlow === "weak" ? "No weak items left 💪" : "Nothing left here";
      updateUser({ activeTab: "learn", feedback: { ok: true, text: done, explanation: "Continue your level path or pick a topic." } });
      return;
    }
    updateUser({ currentDrillId: next.id, builderAnswer: [], feedback: null, lastCorrectAnswer: "", recentIds });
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
      currentFlow: "level",
      coins: user.coins + LEVEL_COMPLETE_COINS,
      session: blankSession(),
      feedback: null,
      lastCorrectAnswer: ""
    });
    playSound("level-up");
    buzz([60, 40, 60, 40, 120]);
  };

  const showSessionSummary = () => {
    clearTimer();
    lockRef.current = false;
    const s = user.session || blankSession();
    const accuracy = s.answered ? s.correct / s.answered : 0;
    const bonus = accuracy >= 0.8 ? SESSION_BONUS_COINS : 0;
    updateUser({ activeTab: "session-summary", lastSession: { ...s, accuracy, bonus, flow: user.currentFlow }, coins: user.coins + bonus, session: blankSession(), feedback: null });
    playSound("level-up");
  };

  // Called after feedback: decides between test result, session summary, or next drill.
  const advance = () => {
    clearTimer();
    if (user.currentFlow === "level" && user.learningStage === "test") {
      const t = user.levelProgress?.[user.currentLevel]?.test;
      if (t && t.asked >= TEST_LENGTH) {
        const needed = Math.ceil(TEST_LENGTH * TEST_PASS_RATE);
        if (t.correct >= needed) {
          completeLevel();
          return;
        }
        lockRef.current = false;
        updateUser({
          activeTab: "learn",
          levelProgress: { ...user.levelProgress, [user.currentLevel]: { ...(user.levelProgress?.[user.currentLevel] || {}), test: { asked: 0, correct: 0 } } },
          feedback: { ok: false, text: `Level test: ${t.correct}/${TEST_LENGTH}`, explanation: `You need ${needed}/${TEST_LENGTH} to pass. Do a quick weak-items round, then try the test again.` },
          session: blankSession()
        });
        return;
      }
      nextDrill(); // no session break in the middle of a test
      return;
    }
    if ((user.session?.answered || 0) >= SESSION_LENGTH) {
      showSessionSummary();
      return;
    }
    nextDrill();
  };

  latest.current = { advance };

  const updateStats = (id, result) => {
    const old = user.drillStats?.[id] || { seen: 0, correct: 0, wrong: 0, streak: 0, shown: 0 };
    const sched = user.reviewSchedule?.[id];
    let nextSched;
    if (result === "correct") {
      if (!sched) nextSched = { interval: 1, nextReview: addDays(1), lastResult: "correct" };
      else if (!sched.nextReview || sched.nextReview <= today) {
        // Only lengthen the interval when the item was actually due — drilling it 5x in one day no longer pushes it out a month.
        const interval = Math.min(Math.max(1, sched.interval || 1) * 2, 60);
        nextSched = { interval, nextReview: addDays(interval), lastResult: "correct" };
      } else nextSched = sched;
    } else {
      nextSched = { interval: 1, nextReview: addDays(1), lastResult: result };
    }
    return {
      drillStats: {
        ...user.drillStats,
        [id]: {
          seen: old.seen + 1,
          correct: old.correct + (result === "correct" ? 1 : 0),
          wrong: old.wrong + (result === "wrong" ? 1 : 0),
          shown: (old.shown || 0) + (result === "shown" ? 1 : 0),
          streak: result === "correct" ? old.streak + 1 : 0
        }
      },
      reviewSchedule: { ...user.reviewSchedule, [id]: nextSched }
    };
  };

  const submitAnswer = (answer, showOnly = false) => {
    if (!current || lockRef.current) return;
    lockRef.current = true;
    const result = showOnly ? { ok: false } : checkAnswer(answer, current.answers);
    const ok = result.ok;
    const statsPatch = updateStats(current.id, ok ? "correct" : showOnly ? "shown" : "wrong");
    const lvl = user.currentLevel;
    const inLevel = user.currentFlow === "level";
    const isTest = inLevel && user.learningStage === "test";
    const prevProgress = user.levelProgress?.[lvl] || {};
    const prevTest = prevProgress.test || { asked: 0, correct: 0 };
    const testPatch = isTest ? { levelProgress: { ...user.levelProgress, [lvl]: { ...prevProgress, test: { asked: prevTest.asked + 1, correct: prevTest.correct + (ok ? 1 : 0) } } } } : {};
    const session = user.session || blankSession();
    const chosen = answer;

    if (ok) {
      const combo = user.combo + 1;
      const gained = Math.max(5, 10 + Math.min(combo * 2, 20) - (result.typo ? 4 : 0));
      const daily = dailyPatch(user, today, { xp: gained, answered: 1, correct: 1 });

      let nextStage = null;
      let levelPatch = testPatch;
      if (inLevel && !isTest && STAGES.includes(user.learningStage)) {
        if (stageComplete(stageStats(user.learningStage, statsPatch.drillStats))) {
          nextStage = nextStageAfter(user.learningStage, statsPatch.drillStats);
          if (nextStage === "test") {
            levelPatch = { levelProgress: { ...user.levelProgress, [lvl]: { ...prevProgress, test: { asked: 0, correct: 0 } } } };
          }
        }
      }

      const notes = [
        result.typo ? `You wrote: ${answer}` : "",
        current.explanation,
        nextStage ? `✅ Stage complete — next up: ${STAGE_LABELS[nextStage]}` : "",
        daily.goalHit ? `🎯 Daily goal reached! 🔥 ${daily.patch.dayStreak}-day streak · +${daily.bonusCoins} coins` : ""
      ].filter(Boolean);

      updateUser({
        ...statsPatch,
        ...levelPatch,
        ...daily.patch,
        score: user.score + gained,
        coins: user.coins + Math.max(1, Math.round(gained / 5)) + daily.bonusCoins,
        combo,
        bestCombo: Math.max(user.bestCombo || 0, combo),
        session: { answered: session.answered + 1, correct: session.correct + 1, xp: session.xp + gained, bestCombo: Math.max(session.bestCombo, combo) },
        wrongIds: user.wrongIds.filter((id) => id !== current.id),
        feedback: { ok: true, chosen, text: `${result.typo ? "Correct (small typo)" : "Correct"} · +${gained} XP${combo >= 3 ? ` · 🔥 x${combo}` : ""}`, explanation: notes.join("\n") },
        lastCorrectAnswer: current.answers[0],
        learningStage: nextStage || user.learningStage
      });
      playSound(daily.goalHit ? "level-up" : "correct");
      buzz(daily.goalHit ? [40, 30, 40, 30, 80] : 25);
      if (user.autoPlayAnswer) speak(current.answers[0]);
      setDraftInput("");
      timerRef.current = setTimeout(() => latest.current.advance(), CORRECT_DELAY_MS);
    } else {
      if (!showOnly) {
        playSound("wrong");
        buzz([30, 40, 30]);
      }
      const daily = dailyPatch(user, today, { answered: 1 });
      const recentIds = [current.id, ...(user.recentIds || [])].filter(Boolean).slice(0, 8);
      updateUser({
        ...statsPatch,
        ...testPatch,
        daily: daily.patch.daily,
        combo: 0,
        session: { ...session, answered: session.answered + 1 },
        wrongIds: user.wrongIds.includes(current.id) ? user.wrongIds : [...user.wrongIds, current.id],
        recentIds,
        feedback: {
          ok: false,
          chosen,
          text: showOnly ? "Answer shown" : "Not quite",
          explanation: `${showOnly ? "" : `You wrote: ${answer || "—"}\n`}Correct: ${current.answers[0]}\n${showOnly ? "Added to your weak items for extra practice." : diffHint(answer, current.answers[0])}`
        },
        lastCorrectAnswer: current.answers[0]
      });
    }
  };

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return setVoiceMessage("Voice input isn't available here — type your answer instead.");
    try {
      const rec = new SR();
      rec.lang = "id-ID";
      rec.interimResults = false;
      rec.onresult = (event) => setDraftInput(event.results?.[0]?.[0]?.transcript || "");
      rec.onerror = () => setVoiceMessage("Couldn't hear you. Try Chrome and allow microphone access.");
      rec.onend = () => setRecording(false);
      recognitionRef.current = rec;
      setVoiceMessage("");
      setRecording(true);
      rec.start();
    } catch (e) {
      setRecording(false);
    }
  };

  const addPhrase = () => {
    const idn = draftPhrase.idn.trim();
    const eng = draftPhrase.eng.trim();
    if (!idn || !eng) return updateUser({ feedback: { ok: false, text: "Missing phrase", explanation: "Add both Bahasa and English." } });
    updateUser({ phrasebook: [{ id: Date.now(), idn, eng, note: draftPhrase.note || "" }, ...user.phrasebook], feedback: { ok: true, text: "Added", explanation: "This phrase is now in your training." } });
    setDraftPhrase({ idn: "", eng: "", note: "" });
  };

  const buyFreeze = () => {
    if ((user.streakFreezes || 0) >= MAX_STREAK_FREEZES || user.coins < STREAK_FREEZE_COST) return;
    updateUser({ coins: user.coins - STREAK_FREEZE_COST, streakFreezes: (user.streakFreezes || 0) + 1 });
    playSound("correct");
  };

  /* ---------- small render helpers ---------- */

  const progressFill = (value) => ({ width: `${Math.max(0, Math.min(100, value))}%`, height: "100%", background: "linear-gradient(90deg,#34d399,#10b981)", transition: "width .4s" });
  const footer = <div style={styles.footer}>Created by Tony Charmley · {APP_VERSION_LABEL}</div>;
  const renderFeedback = (fb = user.feedback) =>
    fb ? (
      <div style={{ marginTop: 14, ...(fb.ok ? styles.good : styles.bad) }}>
        <strong>{fb.text}</strong>
        {fb.explanation ? <div style={{ marginTop: 6, color: "#d6deea", lineHeight: 1.45 }}>{fb.explanation}</div> : null}
      </div>
    ) : null;

  const renderRing = (value, goal, size = 92) => {
    const pct = Math.min(1, goal ? value / goal : 0);
    const r = (size - 12) / 2;
    const c = 2 * Math.PI * r;
    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${value} of ${goal} XP today`}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.12)" strokeWidth="9" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={pct >= 1 ? "#facc15" : "#34d399"} strokeWidth="9" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset .6s" }} />
        <text x="50%" y="47%" textAnchor="middle" fill="#fff" fontSize="20" fontWeight="900">{pct >= 1 ? "✓" : value}</text>
        <text x="50%" y="67%" textAnchor="middle" fill="#94a3b8" fontSize="11">{pct >= 1 ? "goal hit" : `/ ${goal} XP`}</text>
      </svg>
    );
  };

  const renderStreakBadge = () => (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 30, filter: goalMetToday ? "none" : "grayscale(1) opacity(.55)" }}>🔥</div>
      <div style={{ fontWeight: 900, fontSize: 20 }}>{user.dayStreak || 0}</div>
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
                <div style={{ width: "100%", height: `${Math.max(4, (xp / max) * 80)}px`, borderRadius: 8, background: hit ? "#facc15" : "rgba(52,211,153,.6)" }} title={`${xp} XP`} />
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
    const answerIsBahasa = current.type === "typing" || current.type === "word-en-id";
    const audioText = isListening || current.type === "word-id-en" || current.type === "word-choice" ? current.prompt : current.type === "conversation" ? current.theySay : null;
    const showText = !isListening || textRevealed || answered;
    const isSign = current.display === "sign" && (current.type === "word-choice" || current.type === "word-id-en");
    const inputPlaceholder = current.type === "word-id-en" ? "Type English meaning" : "Type Bahasa Indonesia";
    const builderIdx = user.builderAnswer.filter((i) => Number.isInteger(i) && i < currentTiles.length);
    const builderText = builderIdx.map((i) => currentTiles[i]).join(" ");

    const inLevel = user.currentFlow === "level";
    const s = inLevel ? stageStats(user.learningStage) : null;
    const barValue = inLevel && s?.target ? (s.done / s.target) * 100 : ((user.session?.answered || 0) / SESSION_LENGTH) * 100;
    const barLabel = inLevel
      ? user.learningStage === "test" ? `Test ${s.done}/${TEST_LENGTH} · ${s.correct || 0} correct` : `${STAGE_LABELS[user.learningStage]} · ${Math.min(s.done, s.target)}/${s.target}`
      : `Session ${user.session?.answered || 0}/${SESSION_LENGTH}`;

    const onEnter = (e) => {
      if (e.key !== "Enter") return;
      if (answered) advance();
      else submitAnswer(draftInput);
    };

    const optionStyle = (option) => {
      if (!answered) return styles.choice;
      if (normalize(option) === normalize(current.answers[0])) return { ...styles.choice, ...styles.choiceRight };
      if (option === fb.chosen && !fb.ok) return { ...styles.choice, ...styles.choiceWrong };
      return { ...styles.choice, opacity: 0.6 };
    };

    return (
      <div style={styles.card}>
        <div style={styles.row}>
          <button style={styles.button} onClick={exitTraining}>← Exit</button>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {user.combo >= 3 ? <span style={styles.combo}>🔥 x{user.combo}</span> : null}
            <span style={styles.badge}>{inLevel ? `Level ${user.currentLevel}` : current.category}</span>
          </div>
        </div>

        <div style={{ ...styles.progress, marginTop: 14 }}><div style={progressFill(barValue)} /></div>
        <div style={{ ...styles.row, marginTop: 6 }}>
          <span style={{ ...styles.muted, fontSize: 12 }}>{barLabel}</span>
          <span style={{ ...styles.muted, fontSize: 12 }}>🎯 {Math.min(dailyXp, dailyGoal)}/{dailyGoal} XP</span>
        </div>

        <div style={{ ...styles.muted, marginTop: 14 }}>
          {current.instruction}
          {current.register === "slang" || current.register === "informal" ? <span style={styles.smallBadge}>casual</span> : null}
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
        ) : isListening ? (
          <div style={{ ...styles.item, marginTop: 12, textAlign: "center" }}>
            <button style={{ ...styles.primary, width: "100%" }} onClick={() => speak(current.prompt)}>🔊 Play again</button>
            {showText ? <h2 style={{ fontSize: 25, lineHeight: 1.15, margin: "14px 0 4px" }}>{current.prompt}</h2> : <button style={{ ...styles.button, marginTop: 10 }} onClick={() => setTextRevealed(true)}>Show text</button>}
          </div>
        ) : isSign ? (
          <div style={{ ...styles.sign, ...(SIGN_COLORS[current.signColor] || SIGN_COLORS.white) }}>{current.prompt}</div>
        ) : (
          <h2 style={{ fontSize: 29, lineHeight: 1.12 }}>{current.prompt}</h2>
        )}

        {isTyping ? (
          <>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={styles.input} value={draftInput} readOnly={answered} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setDraftInput(e.target.value)} onKeyDown={onEnter} placeholder={inputPlaceholder} />
              {voiceSupported && answerIsBahasa && !answered ? <button style={{ ...styles.button, minWidth: 52, ...(recording ? styles.active : {}) }} onClick={startVoice} aria-label="Answer by voice">🎤</button> : null}
            </div>
            {voiceMessage ? <div style={{ ...styles.muted, marginTop: 8 }}>{voiceMessage}</div> : null}
            {!answered ? <button style={{ ...styles.primary, width: "100%", marginTop: 12 }} onClick={() => submitAnswer(draftInput)}>Check</button> : null}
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
        ) : (
          <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
            {currentOptions.map((option) => <button key={option} style={optionStyle(option)} disabled={answered} onClick={() => submitAnswer(option)}>{option}</button>)}
            {audioText && !isListening ? <button style={styles.button} onClick={() => speak(audioText)}>🔊 Play Audio</button> : null}
          </div>
        )}

        <div style={{ ...styles.grid2, marginTop: 12 }}>
          <button style={{ ...styles.button, opacity: answered ? 0.4 : 1 }} disabled={answered} onClick={() => submitAnswer("", true)}>Show Answer</button>
          <button style={answered ? { ...styles.button, ...styles.active } : styles.button} onClick={answered ? advance : nextDrill}>{answered ? "Next →" : "Skip"}</button>
        </div>
        {!answered ? <div style={{ ...styles.muted, marginTop: 12 }}>Hint: {safeHint(current)}</div> : null}
        {user.lastCorrectAnswer ? <button style={{ ...styles.button, width: "100%", marginTop: 10 }} onClick={() => speak(user.lastCorrectAnswer)}>🔊 Play Correct Answer</button> : null}
        {renderFeedback()}
        {answered && current.breakdown?.length ? (
          <details style={{ marginTop: 12 }}>
            <summary style={{ color: "#86efac", fontWeight: 800 }}>Breakdown</summary>
            <div style={{ display: "grid", gap: 6, marginTop: 10 }}>{current.breakdown.map(([p, m]) => <div key={`${p}-${m}`}><strong style={{ color: "#86efac" }}>{p}</strong> = {m}</div>)}</div>
          </details>
        ) : null}
      </div>
    );
  };

  const microLesson = (() => {
    const st = user.learningStage;
    if (st === "word-choice" || st === "word-typing") return { title: "Words First", body: "Recognise the words before you use them in phrases. This makes speaking feel easier." };
    if (st === "phrases") return { title: "Pattern Practice", body: "Now use your words inside short, useful Bali phrases." };
    if (st === "conversation") return { title: "Real Replies", body: "Now choose replies that fit a real situation." };
    if (st === "test") return { title: "Level Test", body: `${TEST_LENGTH} mixed questions. Get ${Math.ceil(TEST_LENGTH * TEST_PASS_RATE)} right to unlock the next level.` };
    if (st === "mastered") return { title: "All Levels Complete", body: "You've finished the path. Keep your streak going with reviews and topic practice." };
    return { title: "Words You'll Learn", body: "Each level starts with new words, then phrases, then conversation, then a short test." };
  })();

  const renderLearn = () => {
    const wordPreview = levelWords.slice(0, 16);
    const phrasePreview = levelPhrases.slice(0, 6);
    const hour = new Date().getHours();
    const atRisk = !goalMetToday && (user.dayStreak || 0) > 0 && hour >= 17;
    const xpLeft = Math.max(0, dailyGoal - dailyXp);
    const stage = user.learningStage;
    const s = STAGES.includes(stage) ? stageStats(stage) : null;
    return (
      <>
        {user.streakNotice ? (
          <div style={user.streakNotice.ok ? styles.good : styles.bad}>
            <div style={styles.row}><strong>{user.streakNotice.text}</strong><button style={{ ...styles.button, minHeight: 32 }} onClick={() => updateUser({ streakNotice: null })}>✕</button></div>
            <div style={{ marginTop: 4, color: "#d6deea" }}>{user.streakNotice.explanation}</div>
          </div>
        ) : null}
        {atRisk ? <div style={styles.banner}><strong>🔥 Your {user.dayStreak}-day streak is at risk!</strong><div style={{ marginTop: 4 }}>{xpLeft} XP to go — about {Math.ceil(xpLeft / 14)} correct answers.</div></div> : null}

        <div style={styles.hero}>
          <div style={{ ...styles.row, alignItems: "center" }}>
            {renderRing(dailyXp, dailyGoal)}
            <div style={{ flex: 1, paddingLeft: 6 }}>
              <div style={styles.pill}>Level {user.currentLevel} · {STAGE_LABELS[stage] || "Preview"}</div>
              <h1 style={{ ...styles.title, fontSize: 26 }}>{levelInfo.title}</h1>
            </div>
            {renderStreakBadge()}
          </div>
          <p style={{ ...styles.text, marginTop: 10 }}>{levelInfo.capability}</p>
          <div style={{ ...styles.progress, marginTop: 14 }}><div style={progressFill(levelFraction * 100)} /></div>
          <div style={{ ...styles.muted, marginTop: 8 }}>
            {stage === "mastered" ? "All levels complete" : `Level ${Math.round(levelFraction * 100)}%`}
            {s && stage !== "test" ? ` · ${STAGE_LABELS[stage]} ${Math.min(s.done, s.target)}/${s.target}` : ""}
            {goalMetToday ? " · 🎯 Goal done today" : ` · ${xpLeft} XP to today's goal`}
          </div>
          <button style={{ ...styles.primary, width: "100%", marginTop: 16 }} onClick={startLevel}>{stage === "intro" ? "Start Level" : stage === "test" ? "Take Level Test" : "Continue Learning"}</button>
        </div>

        {renderFeedback()}

        <div style={styles.grid2}>
          <button style={{ ...styles.choice, opacity: dueItems.length ? 1 : 0.55 }} onClick={() => startFlow("review")}>
            <div style={{ fontSize: 22 }}>🔁</div><strong>{dueItems.length} due</strong><div style={styles.muted}>Spaced review</div>
          </button>
          <button style={{ ...styles.choice, opacity: weakItems.length ? 1 : 0.55 }} onClick={() => startFlow("weak")}>
            <div style={{ fontSize: 22 }}>🎯</div><strong>{weakItems.length} weak</strong><div style={styles.muted}>Fix mistakes</div>
          </button>
        </div>

        <div style={styles.card}>
          <div style={styles.pill}>{microLesson.title}</div>
          <p style={{ ...styles.text, marginTop: 10 }}>{microLesson.body}</p>
          {stage === "intro" ? (
            <>
              <h3>Words You'll Learn First</h3>
              <div style={styles.grid2}>{wordPreview.map((w) => <div key={itemKey(w)} style={styles.item}><strong style={{ color: "#86efac" }}>{w.idn}</strong><div style={styles.muted}>{w.eng}</div></div>)}</div>
              <button style={{ ...styles.primary, width: "100%", marginTop: 14 }} onClick={startLevel}>Start Words</button>
            </>
          ) : stage === "phrases" ? (
            <>
              <h3>Unlocked Phrases</h3>
              <div style={{ display: "grid", gap: 8 }}>{phrasePreview.map((p) => <div key={itemKey(p)} style={styles.item}><strong style={{ color: "#86efac" }}>{p.idn}</strong><div style={styles.muted}>{p.eng}</div></div>)}</div>
            </>
          ) : null}
        </div>

        <div style={styles.grid3}>
          <div style={styles.stat}>📖<br /><strong>{wordsKnown}</strong><div style={styles.muted}>Words known</div></div>
          <div style={styles.stat}>🪙<br /><strong>{user.coins}</strong><div style={styles.muted}>Coins</div></div>
          <button style={{ ...styles.stat, color: "#fff", cursor: "pointer" }} onClick={buyFreeze} title={`Buy a streak freeze for ${STREAK_FREEZE_COST} coins`}>
            🧊<br /><strong>{user.streakFreezes || 0}/{MAX_STREAK_FREEZES}</strong>
            <div style={styles.muted}>{(user.streakFreezes || 0) >= MAX_STREAK_FREEZES ? "Freezes" : `Buy · ${STREAK_FREEZE_COST}🪙`}</div>
          </button>
        </div>
      </>
    );
  };

  const renderSessionSummary = () => {
    const s = user.lastSession || { ...blankSession(), accuracy: 0, bonus: 0 };
    const pct = Math.round((s.accuracy || 0) * 100);
    return (
      <div style={styles.card}>
        <div style={{ fontSize: 54, textAlign: "center" }}>{pct >= 90 ? "🏆" : pct >= 70 ? "🎉" : "💪"}</div>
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
        {s.bonus ? <div style={{ ...styles.good, marginTop: 14, textAlign: "center" }}>Accuracy bonus: +{s.bonus} 🪙</div> : null}
        {!goalMetToday ? <p style={{ ...styles.text, textAlign: "center", marginTop: 12 }}>{Math.max(0, dailyGoal - dailyXp)} XP to today's goal — one more round?</p> : <p style={{ ...styles.text, textAlign: "center", marginTop: 12 }}>Daily goal done. Anything more is a bonus 💪</p>}
        <button style={{ ...styles.primary, width: "100%", marginTop: 14 }} onClick={() => startFlow(s.flow || user.currentFlow)}>Keep Going</button>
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
        <div style={{ fontSize: 58, textAlign: "center" }}>🎉</div>
        <h1 style={{ textAlign: "center" }}>Level {completed.level} Complete</h1>
        <p style={{ ...styles.text, textAlign: "center" }}>{completed.capability}</p>
        <div style={{ ...styles.good, marginTop: 14, textAlign: "center" }}>+{LEVEL_COMPLETE_COINS} 🪙 · {info.wordCount || 0} words · {info.phraseCount || 0} phrases</div>
        <div style={{ ...styles.item, marginTop: 14 }}><strong>Words learned:</strong><div style={{ ...styles.muted, marginTop: 6 }}>{(info.learnedWords || []).join(" · ")}</div></div>
        {next ? (
          <>
            <div style={{ ...styles.item, marginTop: 14 }}><strong>Unlocked: Level {next.level} — {next.title}</strong><div style={styles.muted}>{next.capability}</div></div>
            <button style={{ ...styles.primary, width: "100%", marginTop: 14 }} onClick={() => updateUser({ activeTab: "learn", learningStage: "intro", feedback: null })}>Start Next Level</button>
          </>
        ) : (
          <>
            <div style={{ ...styles.item, marginTop: 14 }}><strong>You've finished every level 🏆</strong><div style={styles.muted}>Keep your streak alive with reviews, weak items, and topic packs.</div></div>
            <button style={{ ...styles.primary, width: "100%", marginTop: 14 }} onClick={() => updateUser({ activeTab: "learn" })}>Continue Practice</button>
          </>
        )}
      </div>
    );
  };

  const renderTopics = () => (
    <>
      <div style={styles.card}>
        <h2 style={{ marginTop: 0 }}>Practice Topic</h2>
        <p style={styles.text}>Optional practice when you need a specific situation.</p>
        <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
          {allTopics.map((topic) => (
            <button key={topic.id} style={{ ...styles.choice, ...(user.selectedTopicId === topic.id ? styles.active : {}) }} onClick={() => updateUser({ selectedTopicId: topic.id })}>
              <strong>{topic.label}</strong>
              {topic.recogniseOnly ? <span style={styles.smallBadge}>recognise only</span> : null}
              {topic.optional ? <span style={styles.smallBadge}>optional</span> : null}
              <div style={styles.muted}>{topic.description}</div>
            </button>
          ))}
        </div>
      </div>
      <div style={styles.card}>
        <h3>Training Style</h3>
        <div style={styles.grid2}>
          <button style={styles.primary} onClick={() => startFlow("topic-words")}>Words First</button>
          <button style={styles.button} onClick={() => startFlow("topic")}>Phrases</button>
          <button style={styles.button} onClick={() => startFlow("topic-builder")}>Builder</button>
          <button style={styles.button} onClick={() => startFlow("topic-listening")}>Listening</button>
          <button style={styles.button} onClick={() => startFlow("topic-choice")}>Multiple Choice</button>
        </div>
        {renderFeedback()}
      </div>
      <div style={styles.card}>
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
    </>
  );

  const renderPhrasebook = () => (
    <>
      <div style={styles.card}>
        <h2>My Phrasebook</h2>
        <p style={styles.text}>Add real phrases you hear, then train them.</p>
        <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
          <input style={styles.input} value={draftPhrase.idn} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setDraftPhrase({ ...draftPhrase, idn: e.target.value })} placeholder="Bahasa: Bisa datang sekarang?" />
          <input style={styles.input} value={draftPhrase.eng} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setDraftPhrase({ ...draftPhrase, eng: e.target.value })} placeholder="English: Can you come now?" />
          <textarea style={styles.textarea} value={draftPhrase.note} onChange={(e) => setDraftPhrase({ ...draftPhrase, note: e.target.value })} placeholder="Note or context" />
          <button style={styles.primary} onClick={addPhrase}>Add to Training</button>
          <button style={styles.button} onClick={() => startFlow("phrasebook")}>Train My Phrases</button>
        </div>
        {renderFeedback()}
      </div>
      <div style={styles.card}>
        <h3>Saved</h3>
        {user.phrasebook.length ? user.phrasebook.map((p) => (
          <div key={p.id} style={{ ...styles.item, marginTop: 8 }}>
            <strong style={{ color: "#86efac" }}>{p.idn}</strong>
            <div>{p.eng}</div>
            {p.note ? <div style={styles.muted}>{p.note}</div> : null}
            <div style={{ ...styles.row, marginTop: 8 }}>
              <button style={styles.button} onClick={() => speak(p.idn)}>🔊</button>
              <button style={styles.button} onClick={() => updateUser({ phrasebook: user.phrasebook.filter((x) => x.id !== p.id) })}>Delete</button>
            </div>
          </div>
        )) : <div style={styles.muted}>No saved phrases yet.</div>}
      </div>
    </>
  );

  const renderProfile = () => {
    const rankLevel = user.completedLevels?.length || 0;
    return (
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
          <h3 style={{ marginTop: 0 }}>This week</h3>
          {renderWeekBars()}
          <h3>Daily goal</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
            {DAILY_GOAL_OPTIONS.map((g) => (
              <button key={g} style={{ ...styles.button, ...(dailyGoal === g ? styles.active : {}) }} onClick={() => updateUser({ dailyGoal: g })}>{g} XP</button>
            ))}
          </div>
          <p style={{ ...styles.muted, marginTop: 8, fontSize: 13 }}>About {Math.ceil(dailyGoal / 14)} correct answers a day. Hitting it keeps your streak alive.</p>
          <button style={{ ...styles.button, width: "100%", marginTop: 6 }} disabled={(user.streakFreezes || 0) >= MAX_STREAK_FREEZES || user.coins < STREAK_FREEZE_COST} onClick={buyFreeze}>
            🧊 Buy streak freeze ({STREAK_FREEZE_COST} 🪙) · own {user.streakFreezes || 0}/{MAX_STREAK_FREEZES}
          </button>
        </div>

        <div style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Settings</h3>
          <div style={{ display: "grid", gap: 8 }}>
            <button style={styles.button} onClick={() => setShowProfileManager(true)}>Switch Profile</button>
            <button style={styles.button} onClick={() => updateUser({ muted: !user.muted })}>{user.muted ? "Unmute Sounds" : "Mute Sounds & Vibration"}</button>
            <button style={styles.button} onClick={() => updateUser({ autoPlayAnswer: !user.autoPlayAnswer })}>{user.autoPlayAnswer ? "Auto-play Answer: On" : "Auto-play Answer: Off"}</button>
            <button style={styles.button} onClick={() => updateUser({ showMature: !user.showMature })}>{user.showMature ? "18+ vulgar words: Shown" : "18+ vulgar words: Hidden"}</button>
            <button style={{ ...styles.button, ...styles.warn }} onClick={() => {
              if (!window.confirm(`Reset all progress for ${activeProfile}? This cannot be undone.`)) return;
              setProfiles((prev) => ({ ...prev, [activeProfile]: blankUser() }));
              setShowProfileManager(true);
            }}>Reset Profile</button>
          </div>
        </div>
      </>
    );
  };

  const renderBottomNav = () => (
    <div style={styles.bottomNav}>
      <div style={styles.navInner}>
        {[["learn", "🏠", "Learn"], ["topics", "📚", "Topics"], ["phrasebook", "⭐", "Phrases"], ["profile", "👤", "Profile"]].map(([tab, icon, label]) => (
          <button key={tab} style={{ ...styles.navBtn, ...(user.activeTab === tab ? styles.navActive : {}) }} onClick={() => updateUser({ activeTab: tab, feedback: null })}>
            <div style={{ fontSize: 20 }}>{icon}</div>{label}
          </button>
        ))}
      </div>
    </div>
  );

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
      <div style={styles.page}>
        <div style={styles.wrap}>
          <div style={styles.hero}>
            <div style={styles.pill}>Bali Bahasa</div>
            <h1 style={styles.title}>Choose learner</h1>
            <p style={styles.text}>Each profile keeps separate levels, streaks, and phrasebook items.</p>
          </div>
          <div style={styles.card}>
            {Object.keys(profiles).map((name) => (
              <button key={name} style={{ ...styles.choice, width: "100%", marginBottom: 8 }} onClick={() => { setActiveProfile(name); setShowProfileManager(false); setProfileMessage(""); }}>
                {name}
                <div style={styles.muted}>Level {profiles[name]?.currentLevel || 1} · 🔥 {profiles[name]?.dayStreak || 0} day streak</div>
              </button>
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

  if (!user.started) {
    return (
      <div style={styles.page}>
        <div style={styles.wrap}>
          <div style={styles.hero}>
            <div style={styles.pill}>Words → Phrases → Conversation</div>
            <h1 style={styles.title}>Speak useful Bahasa faster</h1>
            <p style={styles.text}>A guided path: recognise words, recall words, use phrases, then practise conversation. A few minutes a day keeps your streak alive.</p>
            <h3>Pick a daily goal</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
              {DAILY_GOAL_OPTIONS.map((g) => (
                <button key={g} style={{ ...styles.button, ...(dailyGoal === g ? styles.active : {}) }} onClick={() => updateUser({ dailyGoal: g })}>{g} XP</button>
              ))}
            </div>
            <button style={{ ...styles.primary, width: "100%", marginTop: 16 }} onClick={() => updateUser({ started: true })}>Start</button>
          </div>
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
            : tab === "phrasebook" ? renderPhrasebook()
              : tab === "profile" ? renderProfile()
                : renderLearn();
  const focus = tab === "train" || tab === "level-complete" || tab === "session-summary";

  return (
    <div style={focus ? styles.focusPage : styles.page}>
      <div style={styles.wrap}>
        {screen}
        {!focus ? footer : null}
      </div>
      {!focus ? renderBottomNav() : null}
    </div>
  );
}
