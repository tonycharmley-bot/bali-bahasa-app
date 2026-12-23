// Bali Bahasa Dataset v3.0 Expanded
// Replace your existing src/dataset.js with this file.
// Compatible with Bali Bahasa App v2.7.0+
//
// Item fields (all optional except id/idn/eng):
//   level          1–3 difficulty (lower is taught first)
//   note           context shown after answering (never part of the answer)
//   register       "formal" | "neutral" | "informal" | "slang" | "vulgar"
//   severity       0–3, swearing only (0 = mild exclamation, 3 = very offensive)
//   recogniseOnly  true = only "what does this mean?" drills, never "say this"
//   ageGate        true = hidden unless the profile turns on 18+ words
//   display        "sign" renders the prompt as a road/public sign
//   signColor      "red" | "blue" | "yellow" | "green" | "white"
//
//   casual / standard  casual spoken form and the standard word it stands for (nggak → tidak)
//   sentences      [[Indonesian, English], …] example sentences used for sentence practice
//
// Topic fields: recogniseOnly (default for its items), optional (not part of the level path),
//   levelPath (v4.0 topics: the level that teaches them, 7–10).

export const DATASET_VERSION = "4.4.0";

const makePhrase = (id, idn, eng, level = 1, tags = [], pattern = "", breakdown = [], extra = {}) => ({
  id,
  idn,
  eng,
  level,
  tags,
  pattern,
  breakdown,
  ...extra
});

const makeWord = (id, idn, eng, type = "word", level = 1, tags = [], extra = {}) => ({
  id,
  idn,
  eng,
  type,
  level,
  tags,
  ...extra
});

const sign = (id, idn, eng, signColor, level = 2, note = "") =>
  makeWord(id, idn, eng, "sign", level, ["sign"], { display: "sign", signColor, recogniseOnly: true, ...(note ? { note } : {}) });

// field: which English form of the slot to use ("eng", "base" for verbs in "Can you ___?", "past" for "I have ___").
const buildPatternPhrases = (prefix, patternIdn, patternEng, slots, level, tags, field = "eng") =>
  slots.map((slot, index) =>
    makePhrase(
      `${prefix}${String(index + 1).padStart(3, "0")}`,
      patternIdn.replace("___", slot.idn),
      patternEng.replace("___", slot[field] || slot.eng),
      level,
      tags,
      `${patternIdn} = ${patternEng}`,
      [[slot.idn, slot.eng]]
    )
  );

/* ------------------------------------------------------------------ */
/* Shared slot lists                                                   */
/* ------------------------------------------------------------------ */

const foodItems = [
  { idn: "nasi goreng", eng: "fried rice" },
  { idn: "mie goreng", eng: "fried noodles" },
  { idn: "ayam goreng", eng: "fried chicken" },
  { idn: "ikan bakar", eng: "grilled fish" },
  { idn: "sate ayam", eng: "chicken satay" },
  { idn: "gado-gado", eng: "vegetables with peanut sauce" },
  { idn: "capcay", eng: "stir-fried vegetables" },
  { idn: "bakso", eng: "meatball soup" },
  { idn: "soto ayam", eng: "chicken soup" },
  { idn: "nasi campur", eng: "mixed rice" },
  { idn: "ayam betutu", eng: "Balinese spiced chicken" },
  { idn: "lalapan", eng: "fresh vegetables with sambal" },
  { idn: "tempe", eng: "tempeh" },
  { idn: "tahu", eng: "tofu" },
  { idn: "telur dadar", eng: "omelette" },
  { idn: "sambal", eng: "chilli sauce" },
  { idn: "babi guling", eng: "Balinese roast pork" },
  { idn: "nasi putih", eng: "plain rice" }
];

const drinks = [
  { idn: "air putih", eng: "water" },
  { idn: "kopi", eng: "coffee" },
  { idn: "teh", eng: "tea" },
  { idn: "es teh", eng: "iced tea" },
  { idn: "jus mangga", eng: "mango juice" },
  { idn: "jus alpukat", eng: "avocado juice" },
  { idn: "kelapa muda", eng: "young coconut" },
  { idn: "es jeruk", eng: "iced orange juice" },
  { idn: "kopi susu", eng: "coffee with milk" }
];

const places = [
  { idn: "villa", eng: "the villa" },
  { idn: "pantai", eng: "the beach" },
  { idn: "bandara", eng: "the airport" },
  { idn: "restoran", eng: "the restaurant" },
  { idn: "warung", eng: "the warung" },
  { idn: "supermarket", eng: "the supermarket" },
  { idn: "apotek", eng: "the pharmacy" },
  { idn: "ATM", eng: "the ATM" },
  { idn: "hotel", eng: "the hotel" },
  { idn: "pasar", eng: "the market" },
  { idn: "pura", eng: "the temple" },
  { idn: "Sanur", eng: "Sanur" },
  { idn: "Ubud", eng: "Ubud" },
  { idn: "Canggu", eng: "Canggu" },
  { idn: "Seminyak", eng: "Seminyak" },
  { idn: "Uluwatu", eng: "Uluwatu" }
];

const staffTasks = [
  { idn: "bersihkan kamar", eng: "clean the room" },
  { idn: "bersihkan dapur", eng: "clean the kitchen" },
  { idn: "ganti handuk", eng: "change the towels" },
  { idn: "ganti seprai", eng: "change the sheets" },
  { idn: "matikan AC", eng: "turn off the AC" },
  { idn: "nyalakan lampu", eng: "turn on the light" },
  { idn: "tutup pintu", eng: "close the door" },
  { idn: "buka pintu", eng: "open the door" },
  { idn: "cek kolam", eng: "check the pool" },
  { idn: "buang sampah", eng: "take out the rubbish" },
  { idn: "beli air galon", eng: "buy a water gallon" },
  { idn: "cek kamar mandi", eng: "check the bathroom" }
];

const problems = [
  { idn: "AC tidak dingin", eng: "the AC is not cold" },
  { idn: "air panas tidak jalan", eng: "the hot water is not working" },
  { idn: "lampu mati", eng: "the light is not working" },
  { idn: "wifi tidak jalan", eng: "the wifi is not working" },
  { idn: "pintu tidak bisa dibuka", eng: "the door cannot be opened" },
  { idn: "kunci hilang", eng: "the key is missing" },
  { idn: "toilet mampet", eng: "the toilet is blocked" },
  { idn: "air bocor", eng: "water is leaking" },
  { idn: "listrik mati", eng: "the power is out" },
  { idn: "ada bau tidak enak", eng: "there is a bad smell" },
  { idn: "ada nyamuk", eng: "there are mosquitoes" },
  { idn: "ada semut", eng: "there are ants" }
];

const times = [
  { idn: "sekarang", eng: "now" },
  { idn: "nanti", eng: "later" },
  { idn: "besok pagi", eng: "tomorrow morning" },
  { idn: "besok sore", eng: "tomorrow afternoon" },
  { idn: "malam ini", eng: "tonight" },
  { idn: "jam tujuh", eng: "at seven o'clock" },
  { idn: "jam delapan", eng: "at eight o'clock" },
  { idn: "jam sembilan", eng: "at nine o'clock" },
  { idn: "jam sepuluh", eng: "at ten o'clock" },
  { idn: "setelah makan", eng: "after eating" },
  { idn: "sebelum berangkat", eng: "before leaving" }
];

// base = plain verb for "Can you ___?" / "I want to ___"; past = participle for "I have ___".
const verbs = [
  { idn: "makan", eng: "eat", base: "eat", past: "eaten" },
  { idn: "minum", eng: "drink", base: "drink", past: "drunk" },
  { idn: "pergi", eng: "go", base: "go", past: "gone" },
  { idn: "datang", eng: "come", base: "come", past: "come" },
  { idn: "tidur", eng: "sleep", base: "sleep", past: "slept" },
  { idn: "belajar", eng: "study", base: "study", past: "studied" },
  { idn: "kerja", eng: "work", base: "work", past: "worked" },
  { idn: "beli", eng: "buy", base: "buy", past: "bought" },
  { idn: "bayar", eng: "pay", base: "pay", past: "paid" },
  { idn: "tunggu", eng: "wait", base: "wait", past: "waited" },
  { idn: "lihat", eng: "see / look", base: "look", past: "seen" },
  { idn: "cari", eng: "look for", base: "look for it", past: "looked for it" },
  { idn: "pakai", eng: "use / wear", base: "use it", past: "used it" },
  { idn: "ambil", eng: "take / get", base: "take it", past: "taken it" },
  { idn: "kirim", eng: "send", base: "send it", past: "sent it" },
  { idn: "bantu", eng: "help", base: "help", past: "helped" }
];

const adjectives = [
  { idn: "baik", eng: "good / fine" },
  { idn: "enak", eng: "tasty / nice" },
  { idn: "mahal", eng: "expensive" },
  { idn: "murah", eng: "cheap" },
  { idn: "dekat", eng: "near" },
  { idn: "jauh", eng: "far" },
  { idn: "cepat", eng: "fast" },
  { idn: "lama", eng: "a long time" },
  { idn: "panas", eng: "hot" },
  { idn: "dingin", eng: "cold" },
  { idn: "bersih", eng: "clean" },
  { idn: "kotor", eng: "dirty" },
  { idn: "ramai", eng: "busy / crowded" },
  { idn: "sepi", eng: "quiet" },
  { idn: "mudah", eng: "easy" },
  { idn: "susah", eng: "difficult" }
];

const people = [
  { idn: "saya", eng: "I / me" },
  { idn: "aku", eng: "I / me (informal)", note: "Informal — with friends and family." },
  { idn: "kamu", eng: "you (informal)", note: "Informal. Use Bapak/Ibu or a name with older people." },
  { idn: "Anda", eng: "you (formal)", note: "Formal — signs, business, and strangers." },
  { idn: "dia", eng: "he / she" },
  { idn: "kita", eng: "we / us (including you)", note: "Inclusive — includes the person you're talking to." },
  { idn: "kami", eng: "we / us (not including you)", note: "Exclusive — does NOT include the person you're talking to." },
  { idn: "mereka", eng: "they" },
  { idn: "tamu", eng: "guest" },
  { idn: "sopir", eng: "driver", note: "Also commonly written 'supir'." },
  { idn: "teman", eng: "friend" },
  { idn: "orang", eng: "person / people" }
];

const needs = [
  { idn: "bantuan", eng: "help" },
  { idn: "air", eng: "water" },
  { idn: "taksi", eng: "a taxi" },
  { idn: "uang tunai", eng: "cash" },
  { idn: "istirahat", eng: "a rest" },
  { idn: "obat", eng: "medicine" },
  { idn: "handuk", eng: "a towel" },
  { idn: "charger", eng: "a charger" }
];

// Very common everyday words that were missing. [idn, eng, type, note, sense]
// sense: set when another word has the same spelling (tahu = tofu, tahu = know) so both are kept.
const commonWords = [
  ["dengan", "with", "preposition"],
  ["untuk", "for", "preposition"],
  ["harus", "must / have to", "verb helper"],
  ["boleh", "may / allowed", "verb helper", "Boleh? on its own = Is that OK? / May I?"],
  ["jangan", "don't", "verb helper", "Jangan + verb: Jangan pedas = not spicy, please."],
  ["masih", "still", "adverb"],
  ["baru", "new / just (recently)", "adjective"],
  ["banyak", "a lot / many", "quantity"],
  ["sedikit", "a little / a few", "quantity"],
  ["sangat", "very", "adverb", "In casual talk people say 'banget' after the word: enak banget."],
  ["paling", "most", "adverb", "paling enak = the tastiest"],
  ["semua", "all / everyone", "quantity"],
  ["hanya", "only", "adverb"],
  ["saja", "just", "adverb", "Often shortened to 'aja' in speech."],
  ["lagi", "again / more", "adverb", "Also means 'currently' in casual speech: lagi makan = eating right now."],
  ["bukan", "not (with nouns)", "core", "tidak for verbs and adjectives, bukan for nouns: bukan saya = not me."],
  ["sama", "same", "adjective", "Also 'with' in casual speech: sama teman = with a friend."],
  ["jadi", "so / become", "connector"],
  ["seperti", "like / as", "preposition"],
  ["begitu", "like that", "adverb", "Often 'gitu' in casual speech."],
  ["sering", "often", "adverb"],
  ["waktu", "time / when", "noun"],
  ["dulu", "first (before something else)", "adverb", "Makan dulu = eat first. Also means 'in the past'."],
  ["tadi", "earlier today", "time"],
  ["mana", "where", "question", "Mana? = Where? Usually with di/ke/dari: di mana = where (at), ke mana = where to, dari mana = where from. Which one = yang mana."],
  ["sendiri", "alone / by yourself", "adverb"],
  ["pulang", "go home", "verb"],
  ["bilang", "say / tell", "verb"],
  ["tanya", "ask", "verb"],
  ["kasih", "give", "verb", "Kasih tahu = let someone know. Terima kasih = thank you (literally 'receive giving')."],
  ["rumah", "house / home", "noun"],
  ["nama", "name", "noun"],
  ["air", "water", "noun"],
  ["minta", "ask for / please give", "verb", "Minta air, ya = Some water, please. Very common when ordering."],
  ["tahu", "know", "verb", "Same spelling as tahu (tofu) — context tells you which. Saya tidak tahu = I don't know.", "know"]
];

// Most useful everyday words first: how often they're spoken, nudged so the survival words
// you need on day one in Bali (thank you, please, sorry, eat, drink) come at the very start.
// Levels teach these before topic vocabulary. Words not listed keep their topic order.
// "word#sense" picks one meaning of a word spelled the same as another (tahu#know vs tahu = tofu).
export const commonWordOrder = [
  // Level 1
  "saya", "kamu", "ya", "tidak", "terima kasih", "tolong", "maaf", "ini", "itu", "ada", "apa", "mau", "bisa", "berapa",
  "di", "ke", "dari", "mana", "makan", "minum",
  // Level 2
  "baik", "sudah", "belum", "tahu#know", "yang", "dan", "tapi", "dia", "kita", "dengan", "untuk", "juga", "lagi", "saja", "kalau", "sama",
  "banyak", "sekarang", "nanti", "besok", "enak", "mahal", "minta",
  // Level 3
  "siapa", "kapan", "kenapa", "harus", "boleh", "jangan", "tadi", "masih", "baru", "semua", "sangat", "bukan", "jadi",
  "karena", "pergi", "datang", "pulang", "bilang", "tanya", "kasih",
  // Level 4
  "beli", "bayar", "tunggu", "lihat", "cari", "pakai", "ambil", "mereka", "orang", "rumah", "air", "uang", "hari", "sini",
  "sana", "murah", "besar", "kecil",
  // Level 5
  "dekat", "jauh", "lama", "sedikit", "lebih", "paling", "terlalu", "hanya", "seperti", "begitu", "sering", "waktu",
  "dulu", "sendiri", "nama", "atau",
  // Level 6
  "akan", "sedang", "mungkin", "bagaimana", "perlu", "aku", "kami", "Anda", "teman", "kerja", "tidur", "suka", "coba",
  "jalan", "pagi", "malam", "jam", "kemarin", "cepat"
];

// Word building: a few prefixes and suffixes turn one root into many words.
// examples: [root, root meaning, new word, new word meaning]
export const wordBuilding = [
  {
    id: "ber", affix: "ber-", level: 2,
    meaning: "doing something, or having something — mostly verbs with no object",
    tip: "ber + jalan = berjalan (to walk). In a few words it's just be-: bekerja (to work).",
    examples: [
      ["jalan", "walk / road", "berjalan", "to walk"],
      ["main", "play", "bermain", "to play"],
      ["bicara", "talk", "berbicara", "to speak"],
      ["henti", "stop", "berhenti", "to stop"],
      ["tanya", "ask", "bertanya", "to ask a question"],
      ["istirahat", "rest", "beristirahat", "to take a rest"],
      ["kerja", "work", "bekerja", "to work"],
      ["dua", "two", "berdua", "the two of us / as a pair"]
    ]
  },
  {
    id: "nya", affix: "-nya", level: 2,
    meaning: "his / her / its — and very often just 'the'",
    tip: "Harganya berapa? = How much is it (the price)? You'll hear -nya everywhere.",
    examples: [
      ["nama", "name", "namanya", "his / her name"],
      ["harga", "price", "harganya", "the price (of it)"],
      ["kunci", "key", "kuncinya", "the key"],
      ["kamar", "room", "kamarnya", "the room"],
      ["rumah", "house", "rumahnya", "his / her house"],
      ["mobil", "car", "mobilnya", "the car"],
      ["sopir", "driver", "sopirnya", "the driver"]
    ]
  },
  {
    id: "di", affix: "di-", level: 3,
    meaning: "is done (passive) — the thing it happened to comes first",
    tip: "You'll see it on signs: Dijual (for sale), Dilarang (forbidden), Ditutup (closed). Written joined to the verb — unlike 'di' meaning 'at'.",
    examples: [
      ["jual", "sell", "dijual", "for sale / is sold"],
      ["tutup", "close", "ditutup", "is closed"],
      ["buka", "open", "dibuka", "is opened"],
      ["cuci", "wash", "dicuci", "is washed"],
      ["bayar", "pay", "dibayar", "is paid"],
      ["makan", "eat", "dimakan", "is eaten"],
      ["larang", "forbid", "dilarang", "is forbidden"],
      ["ambil", "take", "diambil", "is taken / picked up"]
    ]
  },
  {
    id: "an", affix: "-an", level: 3,
    meaning: "turns an action into a thing",
    tip: "makan (eat) → makanan (food), minum (drink) → minuman (a drink).",
    examples: [
      ["makan", "eat", "makanan", "food"],
      ["minum", "drink", "minuman", "a drink / drinks"],
      ["main", "play", "mainan", "toy"],
      ["pakai", "wear", "pakaian", "clothes"],
      ["tulis", "write", "tulisan", "writing"],
      ["bayar", "pay", "bayaran", "payment / wages"],
      ["manis", "sweet", "manisan", "sweets / candied fruit"]
    ]
  },
  {
    id: "kan", affix: "-kan", level: 4,
    meaning: "make it happen, or do it to something — perfect for instructions",
    tip: "Tolong matikan AC = Please turn off the AC. Tolong bersihkan kamar = Please clean the room.",
    examples: [
      ["bersih", "clean", "bersihkan", "clean it"],
      ["mati", "off / dead", "matikan", "turn it off"],
      ["nyala", "on / lit", "nyalakan", "turn it on"],
      ["siap", "ready", "siapkan", "get it ready"],
      ["panas", "hot", "panaskan", "heat it up"],
      ["tunjuk", "point", "tunjukkan", "show it"],
      ["pesan", "order", "pesankan", "order it for someone"]
    ]
  },
  {
    id: "meN", affix: "me-", level: 4,
    meaning: "the active 'doing' form — common in writing and polite speech",
    tip: "The start changes: b→mem (membeli), p drops→mem (memakai), t drops→men (menulis), c→men (mencari), k drops→meng (mengirim), a vowel→meng (mengambil), s drops→meny (menyapu), l/m/n/r→me (melihat). In casual talk people often drop it: 'Saya beli'.",
    examples: [
      ["beli", "buy", "membeli", "to buy"],
      ["pakai", "use / wear", "memakai", "to use / wear"],
      ["tulis", "write", "menulis", "to write"],
      ["cari", "look for", "mencari", "to look for"],
      ["kirim", "send", "mengirim", "to send"],
      ["ambil", "take", "mengambil", "to take"],
      ["sapu", "sweep", "menyapu", "to sweep"],
      ["lihat", "see", "melihat", "to see"],
      ["masak", "cook", "memasak", "to cook"],
      ["baca", "read", "membaca", "to read"]
    ]
  },
  {
    id: "peN", affix: "pe-", level: 5,
    meaning: "the person (or thing) that does it — like '-er' in English",
    tip: "Same sound changes as me-: jual → penjual (seller), beli → pembeli (buyer).",
    examples: [
      ["jual", "sell", "penjual", "seller"],
      ["beli", "buy", "pembeli", "buyer"],
      ["tulis", "write", "penulis", "writer"],
      ["main", "play", "pemain", "player"],
      ["jaga", "guard", "penjaga", "guard / attendant"],
      ["curi", "steal", "pencuri", "thief"],
      ["bersih", "clean", "pembersih", "cleaner (product)"]
    ]
  },
  {
    id: "ter", affix: "ter-", level: 5,
    meaning: "the most… — or something that happened by itself or by accident",
    tip: "ATM terdekat = the nearest ATM. Pintunya terkunci = the door is locked.",
    examples: [
      ["besar", "big", "terbesar", "biggest"],
      ["murah", "cheap", "termurah", "cheapest"],
      ["enak", "tasty", "terenak", "tastiest"],
      ["dekat", "near", "terdekat", "nearest"],
      ["kunci", "lock", "terkunci", "locked"],
      ["lambat", "slow", "terlambat", "late"],
      ["jatuh", "fall", "terjatuh", "fell (by accident)"]
    ]
  },
  {
    id: "keAn", affix: "ke-…-an", level: 6,
    meaning: "turns a word into an idea (health, safety) — or 'hit by' something",
    tip: "Kehujanan = got caught in the rain. Kepanasan = suffering from the heat.",
    examples: [
      ["sehat", "healthy", "kesehatan", "health"],
      ["bersih", "clean", "kebersihan", "cleanliness"],
      ["aman", "safe", "keamanan", "security"],
      ["cantik", "beautiful", "kecantikan", "beauty"],
      ["hujan", "rain", "kehujanan", "caught in the rain"],
      ["panas", "hot", "kepanasan", "suffering from the heat"],
      ["dingin", "cold", "kedinginan", "feeling cold"]
    ]
  }
];

// Short dialogues played at normal speed — listen to the whole exchange, then answer.
// lines: [speaker, Indonesian, English]; questions: [question, answer, [wrong answers]]
export const dialogues = [
  {
    id: "dlg01", title: "Lunch at the warung", level: 1, topicId: "warung_food",
    lines: [
      ["Ibu", "Selamat siang. Mau makan apa?", "Good afternoon. What would you like to eat?"],
      ["Tony", "Nasi goreng satu, ya. Tidak pedas.", "One fried rice, please. Not spicy."],
      ["Ibu", "Minumnya apa?", "And to drink?"],
      ["Tony", "Es teh manis satu.", "One sweet iced tea."],
      ["Ibu", "Baik. Tunggu sebentar, ya.", "OK. Just a moment."]
    ],
    questions: [
      ["What does Tony order to eat?", "Fried rice, not spicy", ["Fried noodles, spicy", "Chicken satay", "Fried rice, extra spicy"]],
      ["What does he order to drink?", "Sweet iced tea", ["Coffee with milk", "Water", "Iced orange juice"]]
    ]
  },
  {
    id: "dlg02", title: "Morning, neighbour", level: 1, topicId: "address_politeness",
    lines: [
      ["Pak Budi", "Selamat pagi, Mas. Apa kabar?", "Good morning. How are you?"],
      ["Tony", "Baik, Pak. Bapak bagaimana?", "Good, thanks. And you, sir?"],
      ["Pak Budi", "Baik juga. Mau ke mana?", "Good too. Where are you off to?"],
      ["Tony", "Ke pantai, Pak. Sampai nanti!", "To the beach. See you later!"]
    ],
    questions: [
      ["How is Pak Budi?", "He's well too", ["He's sick", "He's tired", "He's very busy"]],
      ["Where is Tony going?", "To the beach", ["To the market", "Home", "To work"]]
    ]
  },
  {
    id: "dlg03", title: "Paying up", level: 2, topicId: "money_payments",
    lines: [
      ["Tony", "Semuanya berapa, Bu?", "How much is everything?"],
      ["Ibu", "Lima puluh ribu.", "Fifty thousand."],
      ["Tony", "Bisa pakai QRIS?", "Can I pay with QRIS?"],
      ["Ibu", "Bisa. Tunai juga boleh.", "Yes. Cash is fine too."],
      ["Tony", "Pakai QRIS saja. Terima kasih.", "I'll just use QRIS. Thank you."]
    ],
    questions: [
      ["How much is it?", "50,000 rupiah", ["15,000 rupiah", "500,000 rupiah", "5,000 rupiah"]],
      ["How does Tony pay?", "With QRIS", ["In cash", "By card", "He doesn't pay yet"]]
    ]
  },
  {
    id: "dlg04", title: "Finding an ATM", level: 2, topicId: "directions_locations",
    lines: [
      ["Tony", "Permisi, Pak. ATM di mana?", "Excuse me. Where's an ATM?"],
      ["Bapak", "Lurus saja, lalu belok kiri. Di sebelah apotek.", "Go straight, then turn left. It's next to the pharmacy."],
      ["Tony", "Jauh, Pak?", "Is it far?"],
      ["Bapak", "Tidak, dekat. Lima menit jalan kaki.", "No, it's close. Five minutes on foot."]
    ],
    questions: [
      ["Where is the ATM?", "Straight, then left, next to the pharmacy", ["Straight, then right, next to the bank", "Behind the market", "Across from the hotel"]],
      ["How far is it?", "Five minutes on foot", ["Fifteen minutes by car", "Very far", "Right here"]]
    ]
  },
  {
    id: "dlg05", title: "At the pharmacy", level: 2, topicId: "emergency_health",
    lines: [
      ["Apoteker", "Ada yang bisa dibantu?", "Can I help you?"],
      ["Tony", "Perut saya sakit dan saya diare.", "My stomach hurts and I have diarrhoea."],
      ["Apoteker", "Sudah berapa hari?", "For how many days?"],
      ["Tony", "Dari kemarin.", "Since yesterday."],
      ["Apoteker", "Ini obatnya. Minum tiga kali sehari, setelah makan.", "Here's the medicine. Take it three times a day, after meals."]
    ],
    questions: [
      ["What's the problem?", "Stomach ache and diarrhoea", ["Headache and fever", "A bad cough", "A mosquito bite"]],
      ["How should the medicine be taken?", "Three times a day, after meals", ["Once a day, before bed", "Twice a day, before meals", "Every hour"]]
    ]
  },
  {
    id: "dlg06", title: "Where's my Gojek?", level: 3, topicId: "ride_apps",
    lines: [
      ["Driver", "Halo, Pak. Saya sudah di depan Indomaret.", "Hello. I'm already in front of Indomaret."],
      ["Tony", "Oh, saya di seberang jalan. Pakai baju biru.", "Oh, I'm across the road. Wearing a blue shirt."],
      ["Driver", "Oke, saya putar balik, ya. Dua menit.", "OK, I'll turn around. Two minutes."],
      ["Tony", "Siap, saya tunggu.", "Sure, I'll wait."]
    ],
    questions: [
      ["Where is the driver?", "In front of Indomaret", ["Across the road", "At the airport", "Behind the villa"]],
      ["What will the driver do?", "Turn around and arrive in two minutes", ["Cancel the trip", "Wait at Indomaret", "Call back in ten minutes"]]
    ]
  },
  {
    id: "dlg07", title: "Where are you from?", level: 3, topicId: "social_smalltalk",
    lines: [
      ["Andi", "Mas dari mana?", "Where are you from?"],
      ["Tony", "Saya dari Australia, dari Perth.", "I'm from Australia, from Perth."],
      ["Andi", "Sudah lama di Bali?", "Have you been in Bali long?"],
      ["Tony", "Baru tiga bulan. Saya tinggal di Canggu.", "Only three months. I live in Canggu."],
      ["Andi", "Wah, bahasa Indonesianya bagus!", "Wow, your Indonesian is good!"]
    ],
    questions: [
      ["How long has Tony been in Bali?", "Three months", ["Three years", "Three weeks", "Thirteen months"]],
      ["Where does he live?", "Canggu", ["Perth", "Ubud", "Seminyak"]]
    ]
  },
  {
    id: "dlg08", title: "Guests arriving", level: 4, topicId: "villa_staff",
    lines: [
      ["Tony", "Bu Sari, tamu datang jam dua siang.", "Sari, the guests arrive at two this afternoon."],
      ["Bu Sari", "Baik, Pak. Kamarnya sudah bersih.", "OK. The room is already clean."],
      ["Tony", "Terima kasih. Tolong siapkan handuk dan air minum juga.", "Thanks. Please get towels and drinking water ready too."],
      ["Bu Sari", "Siap, Pak. AC-nya dinyalakan sekarang?", "Will do. Shall I turn the AC on now?"],
      ["Tony", "Nyalakan jam satu saja, ya.", "Just turn it on at one o'clock."]
    ],
    questions: [
      ["When do the guests arrive?", "2 pm", ["1 pm", "12 noon", "2 am"]],
      ["What should Bu Sari do at one o'clock?", "Turn on the AC", ["Clean the room", "Buy drinking water", "Pick up the guests"]]
    ]
  },
  {
    id: "dlg09", title: "No water", level: 4, topicId: "problems_help",
    lines: [
      ["Tony", "Pak, air di kamar mandi tidak keluar.", "There's no water coming out in the bathroom."],
      ["Pak Joko", "Oh, mungkin pompanya mati. Saya cek sekarang.", "Oh, maybe the pump is off. I'll check now."],
      ["Tony", "Terima kasih. Kira-kira berapa lama?", "Thanks. About how long?"],
      ["Pak Joko", "Kalau rusak, saya panggil tukang. Mungkin besok pagi.", "If it's broken, I'll call a repairman. Maybe tomorrow morning."]
    ],
    questions: [
      ["What's the problem?", "No water in the bathroom", ["The AC is broken", "The power is off", "The toilet is blocked"]],
      ["If the pump is broken, what happens?", "A repairman comes, maybe tomorrow morning", ["It's fixed in ten minutes", "Tony changes rooms", "Nothing until next week"]]
    ]
  },
  {
    id: "dlg10", title: "Bargaining for T-shirts", level: 5, topicId: "shopping_bargaining",
    lines: [
      ["Tony", "Kaos ini berapa, Bu?", "How much is this T-shirt?"],
      ["Ibu", "Seratus lima puluh ribu.", "One hundred and fifty thousand."],
      ["Tony", "Wah, mahal. Seratus ribu boleh?", "Wow, that's expensive. Would you take a hundred?"],
      ["Ibu", "Tidak bisa. Seratus dua puluh, ya?", "Can't do that. A hundred and twenty?"],
      ["Tony", "Oke, seratus dua puluh. Saya ambil dua.", "OK, a hundred and twenty. I'll take two."]
    ],
    questions: [
      ["What was the first price?", "150,000", ["100,000", "120,000", "50,000"]],
      ["What did they agree on?", "120,000 each, and he takes two", ["100,000 each, and he takes one", "150,000 for two", "120,000 for both"]]
    ]
  },
  {
    id: "dlg11", title: "Booking a massage", level: 5, topicId: "appointments_services",
    lines: [
      ["Tony", "Halo, bisa pijat jam empat sore?", "Hi, can I get a massage at four this afternoon?"],
      ["Spa", "Maaf, jam empat sudah penuh. Jam lima bisa.", "Sorry, four o'clock is full. Five is possible."],
      ["Tony", "Oke, jam lima. Untuk dua orang, ya.", "OK, five then. For two people."],
      ["Spa", "Baik. Atas nama siapa?", "Sure. What name is it under?"],
      ["Tony", "Atas nama Tony.", "Under Tony."]
    ],
    questions: [
      ["Why can't they book at four?", "It's fully booked", ["The spa is closed", "It's too early", "There's no hot water"]],
      ["What did Tony book?", "A massage at five for two people", ["A massage at four for one person", "A massage at five for one person", "A haircut at five"]]
    ]
  },
  {
    id: "dlg12", title: "Renting a scooter", level: 6, topicId: "transport_driver",
    lines: [
      ["Tony", "Sewa motor per hari berapa?", "How much to rent a scooter per day?"],
      ["Mas", "Delapan puluh ribu. Kalau seminggu, lima ratus ribu.", "Eighty thousand. For a week, five hundred thousand."],
      ["Tony", "Helmnya ada dua?", "Are there two helmets?"],
      ["Mas", "Ada. Bensinnya isi sendiri, ya.", "Yes. You fill up the petrol yourself, OK?"]
    ],
    questions: [
      ["How much for a week?", "500,000", ["80,000", "560,000", "800,000"]],
      ["What about petrol?", "You fill it up yourself", ["It's included", "The tank is already full", "The shop fills it every day"]]
    ]
  }
];

const numbers = [
  ["satu", "one"], ["dua", "two"], ["tiga", "three"], ["empat", "four"], ["lima", "five"],
  ["enam", "six"], ["tujuh", "seven"], ["delapan", "eight"], ["sembilan", "nine"], ["sepuluh", "ten"],
  ["sebelas", "eleven"], ["dua belas", "twelve"], ["dua puluh", "twenty"], ["lima puluh", "fifty"],
  ["seratus", "one hundred"], ["seribu", "one thousand"], ["sepuluh ribu", "ten thousand"], ["seratus ribu", "one hundred thousand"]
];

/* ------------------------------------------------------------------ */
/* Existing topics (fixed)                                             */
/* ------------------------------------------------------------------ */

const coreBasicsPhrases = [
  makePhrase("core001", "Nama saya Tony", "My name is Tony", 1, ["intro"], "Nama saya + name", [["nama", "name"], ["saya", "I / my"]]),
  makePhrase("core002", "Saya dari Australia", "I am from Australia", 1, ["intro"], "Saya dari + place", [["dari", "from"]]),
  makePhrase("core003", "Saya tinggal di Sanur", "I live in Sanur", 1, ["intro", "location"], "Saya tinggal di + place", [["tinggal", "live"], ["di", "in / at"]]),
  makePhrase("core004", "Kamu dari mana?", "Where are you from?", 1, ["question"], "Kamu dari mana?", [["dari mana", "from where"]]),
  makePhrase("core005", "Kamu tinggal di mana?", "Where do you live?", 1, ["question"], "Kamu tinggal di mana?", [["di mana", "where"]]),
  makePhrase("core006", "Saya tidak tahu", "I do not know", 1, ["core"], "Saya tidak tahu", [["tidak", "not"], ["tahu", "know"]]),
  makePhrase("core007", "Saya belum tahu", "I do not know yet", 2, ["core"], "Saya belum tahu", [["belum", "not yet"]]),
  makePhrase("core008", "Bisa bantu saya?", "Can you help me?", 1, ["help"], "Bisa + verb?", [["bisa", "can"], ["bantu", "help"]]),
  makePhrase("core009", "Tolong ulangi", "Please repeat", 1, ["classroom", "help"], "Tolong + verb", [["tolong", "please"], ["ulangi", "repeat"]]),
  makePhrase("core010", "Pelan-pelan ya", "Slowly please", 1, ["listening"], "Pelan-pelan ya", [["pelan-pelan", "slowly"], ["ya", "softener — 'okay?'"]]),
  makePhrase("core011", "Apa artinya?", "What does it mean?", 1, ["learning"], "Apa artinya?", [["arti", "meaning"], ["-nya", "its / the"]]),
  makePhrase("core012", "Bagaimana cara bilang ini?", "How do you say this?", 3, ["learning"], "Bagaimana cara bilang + object", [["bagaimana", "how"], ["cara", "way"], ["bilang", "say"]]),
  makePhrase("core013", "Saya sedang belajar Bahasa Indonesia", "I am learning Indonesian", 2, ["learning"], "Saya sedang + verb", [["sedang", "currently"]]),
  makePhrase("core014", "Saya mengerti sedikit", "I understand a little", 2, ["learning"], "Saya mengerti + amount", [["mengerti", "understand"], ["sedikit", "a little"]]),
  makePhrase("core015", "Saya belum mengerti", "I do not understand yet", 2, ["learning"], "Saya belum + verb", [["belum", "not yet"], ["mengerti", "understand"]]),
  makePhrase("core016", "Apa ini?", "What is this?", 1, ["question"], "Apa + ini/itu?", [["apa", "what"], ["ini", "this"]]),
  makePhrase("core017", "Siapa namanya?", "What is his / her name?", 2, ["question"], "Siapa + namanya?", [["siapa", "who"], ["namanya", "his / her name"]]),
  makePhrase("core018", "Kapan?", "When?", 1, ["question"], "Kapan?", [["kapan", "when"]]),
  makePhrase("core019", "Kenapa?", "Why?", 1, ["question"], "Kenapa?", [["kenapa", "why"]])
];

const warungPhrases = [
  makePhrase("food001", "Mau makan di mana?", "Where do you want to eat?", 1, ["food", "question"], "Mau + verb + di mana?"),
  makePhrase("food002", "Saya mau pesan makanan", "I want to order food", 1, ["food", "ordering"], "Saya mau + verb + object", [["pesan", "order"], ["makanan", "food"]]),
  makePhrase("food003", "Mau pesan apa?", "What would you like to order?", 1, ["food", "question"], "Mau pesan apa?"),
  makePhrase("food004", "Yang enak apa?", "What is good?", 1, ["food", "recommendation"], "Yang enak apa?", [["yang", "the one that"]]),
  makePhrase("food005", "Yang paling enak apa?", "What is the best?", 2, ["food", "recommendation"], "Yang paling + adjective + apa?", [["paling", "most"]]),
  makePhrase("food006", "Pedas tidak?", "Is it spicy?", 1, ["food", "question"], "Adjective + tidak?"),
  makePhrase("food007", "Jangan terlalu pedas", "Not too spicy please", 2, ["food", "preference"], "Jangan terlalu + adjective", [["jangan", "don't"], ["terlalu", "too"]]),
  makePhrase("food008", "Sedikit pedas saja", "Just a little spicy", 2, ["food", "preference"], "Sedikit + adjective + saja", [["saja", "just / only"]]),
  makePhrase("food009", "Tidak pakai sambal", "No sambal", 2, ["food", "preference"], "Tidak pakai + noun", [["pakai", "with / use"]]),
  makePhrase("food010", "Tanpa gula", "Without sugar", 2, ["drink", "preference"], "Tanpa + noun", [["tanpa", "without"], ["gula", "sugar"]]),
  makePhrase("food011", "Pakai es?", "With ice?", 2, ["drink", "question"], "Pakai + noun?"),
  makePhrase("food012", "Makan di sini", "Eat here", 1, ["food"], "Makan di sini"),
  makePhrase("food013", "Bungkus ya", "Takeaway please", 2, ["food", "takeaway"], "Bungkus ya"),
  makePhrase("food014", "Berapa semuanya?", "How much is everything?", 2, ["payment"], "Berapa semuanya?"),
  makePhrase("food015", "Bisa bayar pakai kartu?", "Can I pay by card?", 2, ["payment"], "Bisa bayar pakai + method?"),
  makePhrase("food016", "Bisa bayar tunai?", "Can I pay cash?", 2, ["payment"], "Bisa bayar + method?"),
  makePhrase("food017", "Ada menu bahasa Inggris?", "Is there an English menu?", 2, ["food", "question"], "Ada + noun?"),
  makePhrase("food018", "Saya alergi kacang", "I am allergic to peanuts", 3, ["food", "health"], "Saya alergi + noun"),
  makePhrase("food019", "Saya tidak makan babi", "I do not eat pork", 2, ["food", "preference"], "Saya tidak makan + noun"),
  makePhrase("food020", "Ini sudah termasuk pajak?", "Does this include tax?", 3, ["payment", "question"], "Ini sudah termasuk + noun?"),
  makePhrase("food021", "Minta bon", "The bill, please", 2, ["payment"], "Minta + noun", [["minta", "ask for"], ["bon", "bill"]]),
  makePhrase("food022", "Enak sekali!", "Very tasty!", 1, ["food"], "Adjective + sekali", [["sekali", "very"]]),
  ...buildPatternPhrases("foodMau", "Saya mau ___", "I want ___", [...foodItems, ...drinks], 1, ["food", "ordering", "pattern:saya_mau"]),
  ...buildPatternPhrases("foodAda", "Ada ___?", "Do you have ___?", [...foodItems, ...drinks], 2, ["food", "question", "pattern:ada"])
];

const transportPhrases = [
  makePhrase("trans001", "Bisa jemput kami?", "Can you pick us up?", 2, ["driver", "pickup"], "Bisa + verb + object?"),
  makePhrase("trans002", "Bisa jemput kami jam tujuh?", "Can you pick us up at seven?", 2, ["driver", "pickup", "time"], "Bisa jemput + person + time?"),
  makePhrase("trans003", "Saya kirim lokasi sekarang", "I will send the location now", 2, ["driver", "location"], "Saya kirim + object + time"),
  makePhrase("trans004", "Di mana lokasinya?", "Where is the location?", 1, ["location"], "Di mana + noun?"),
  makePhrase("trans005", "Berapa lama ke sana?", "How long to get there?", 2, ["transport", "time"], "Berapa lama ke + place?"),
  makePhrase("trans006", "Macet ya?", "Bad traffic, huh?", 2, ["transport", "spoken"], "Macet ya?"),
  makePhrase("trans007", "Kita berangkat sekarang", "We leave now", 2, ["transport"], "Kita + verb + time"),
  makePhrase("trans008", "Tolong tunggu sebentar", "Please wait a moment", 1, ["driver", "polite"], "Tolong + verb + duration"),
  makePhrase("trans009", "Bisa langsung ke villa?", "Can we go directly to the villa?", 3, ["driver", "villa"], "Bisa langsung ke + place?"),
  makePhrase("trans010", "Berapa ongkosnya?", "How much is the fare?", 1, ["payment"], "Berapa + noun-nya?", [["ongkos", "fare / cost"]]),
  makePhrase("trans011", "Tolong pelan-pelan", "Please go slowly", 2, ["driver", "safety"], "Tolong + adverb"),
  makePhrase("trans012", "Tolong hati-hati", "Please be careful", 2, ["driver", "safety"], "Tolong + adjective"),
  makePhrase("trans013", "Bisa berhenti di sini?", "Can you stop here?", 2, ["driver"], "Bisa + verb + location?"),
  makePhrase("trans014", "Kita hampir sampai?", "Are we almost there?", 2, ["driver", "question"], "Kita hampir + verb?"),
  makePhrase("trans015", "Lewat jalan mana?", "Which road are we taking?", 3, ["driver", "question"], "Lewat jalan mana?"),
  makePhrase("trans016", "Isi penuh", "Fill it up", 2, ["scooter", "fuel"], "Isi penuh", [["isi", "fill"], ["penuh", "full"]]),
  makePhrase("trans017", "Ban saya bocor", "My tyre is flat", 2, ["scooter", "problem"], "Noun + saya + problem", [["ban", "tyre"], ["bocor", "leaking / flat"]]),
  makePhrase("trans018", "Bengkel di mana?", "Where is a repair shop?", 2, ["scooter"], "Noun + di mana?", [["bengkel", "repair shop"]]),
  makePhrase("trans019", "Boleh parkir di sini?", "Can I park here?", 2, ["scooter", "parking"], "Boleh + verb + di sini?"),
  makePhrase("trans020", "Berapa parkirnya?", "How much is parking?", 2, ["scooter", "parking"], "Berapa + noun-nya?"),
  makePhrase("trans021", "Saya punya SIM internasional", "I have an international driving licence", 3, ["scooter", "police"], "Saya punya + noun"),
  makePhrase("trans022", "Saya sewa motor", "I am renting a scooter", 2, ["scooter"], "Saya sewa + noun", [["sewa", "rent"], ["motor", "scooter / motorbike"]]),
  ...buildPatternPhrases("goTo", "Saya mau ke ___", "I want to go to ___", places, 1, ["transport", "pattern:saya_mau_ke"]),
  ...buildPatternPhrases("fromPlace", "Saya dari ___", "I have just come from ___", places, 2, ["transport", "location", "pattern:saya_dari"]),
  ...buildPatternPhrases("howLong", "Berapa lama ke ___?", "How long to ___?", places, 2, ["transport", "time", "pattern:berapa_lama"])
];

const villaPhrases = [
  makePhrase("villa001", "Cleaning jam berapa?", "What time is cleaning?", 1, ["villa", "cleaning"], "Noun + jam berapa?"),
  makePhrase("villa002", "Besok cleaning jam sebelas pagi", "Cleaning tomorrow at eleven in the morning", 2, ["villa", "cleaning"], "Time + activity + time"),
  makePhrase("villa003", "Tolong matikan AC kalau keluar", "Please turn off the AC when going out", 2, ["villa", "instruction"], "Tolong + verb + kalau + action", [["kalau", "if / when"], ["keluar", "go out"]]),
  makePhrase("villa005", "Kunci di mana?", "Where is the key?", 1, ["villa", "question"], "Noun + di mana?"),
  makePhrase("villa006", "Tamu sudah datang", "The guests have arrived", 2, ["villa", "guests"], "Subject + sudah + verb"),
  makePhrase("villa007", "Tamunya sudah datang belum?", "Have the guests arrived yet?", 3, ["villa", "guests"], "Subject + sudah + verb + belum?"),
  makePhrase("villa008", "Tolong siapkan kamar", "Please prepare the room", 2, ["villa", "instruction"], "Tolong + verb + object"),
  makePhrase("villa009", "Tolong cek semuanya", "Please check everything", 2, ["villa", "instruction"], "Tolong + verb + object"),
  makePhrase("villa010", "Tolong kirim foto setelah selesai", "Please send a photo after finishing", 3, ["villa", "whatsapp"], "Tolong + verb + object + time"),
  makePhrase("villa011", "Saya akan datang sebentar lagi", "I will come soon", 2, ["villa", "message"], "Saya akan + verb + time"),
  makePhrase("villa012", "Bisa datang sekarang?", "Can you come now?", 2, ["villa", "request"], "Bisa + verb + time?"),
  makePhrase("villa013", "Jangan lupa kunci pintu", "Do not forget to lock the door", 2, ["villa", "instruction"], "Jangan lupa + verb + object"),
  makePhrase("villa014", "Tolong kabari saya", "Please update me", 2, ["villa", "whatsapp"], "Tolong kabari + person"),
  makePhrase("villa015", "Sudah selesai belum?", "Is it finished yet?", 2, ["villa", "question"], "Sudah + adjective + belum?"),
  ...buildPatternPhrases("villaTask", "Tolong ___", "Please ___", staffTasks, 1, ["villa", "instruction", "pattern:tolong"]),
  ...buildPatternPhrases("villaCan", "Bisa ___ sekarang?", "Can you ___ now?", staffTasks.slice(0, 8), 2, ["villa", "request", "pattern:bisa"]),
  ...buildPatternPhrases("villaProblem", "Ada masalah, ___", "There is a problem, ___", problems, 2, ["villa", "problem", "pattern:ada_masalah"])
];

const shoppingPhrases = [
  makePhrase("shop001", "Ini berapa?", "How much is this?", 1, ["shopping", "price"], "Ini berapa?"),
  makePhrase("shop002", "Berapa harganya?", "How much is the price?", 1, ["shopping", "price"], "Berapa harganya?"),
  makePhrase("shop003", "Bisa kurang?", "Can you lower the price?", 2, ["shopping", "bargaining"], "Bisa + verb?"),
  makePhrase("shop004", "Mahal sekali", "Very expensive", 2, ["shopping", "bargaining"], "Adjective + sekali"),
  makePhrase("shop005", "Saya lihat dulu", "I will just look first", 2, ["shopping", "polite_refusal"], "Saya + verb + dulu", [["dulu", "first"]]),
  makePhrase("shop006", "Ada warna lain?", "Do you have another colour?", 2, ["shopping", "question"], "Ada + noun + lain?", [["lain", "other"]]),
  makePhrase("shop007", "Ada ukuran lain?", "Do you have another size?", 2, ["shopping", "question"], "Ada + noun + lain?"),
  makePhrase("shop008", "Saya mau yang ini", "I want this one", 1, ["shopping", "choosing"], "Saya mau yang + demonstrative"),
  makePhrase("shop009", "Saya tidak jadi", "I changed my mind", 2, ["shopping", "polite_refusal"], "Saya tidak jadi"),
  makePhrase("shop010", "Nanti saya kembali", "I will come back later", 2, ["shopping", "polite_refusal"], "Nanti saya + verb"),
  makePhrase("shop011", "Boleh coba?", "May I try it?", 2, ["shopping", "question"], "Boleh + verb?"),
  makePhrase("shop012", "Ada yang lebih murah?", "Is there a cheaper one?", 2, ["shopping", "question"], "Ada yang lebih + adjective?", [["lebih", "more"]]),
  makePhrase("shop013", "Terlalu mahal untuk saya", "Too expensive for me", 3, ["shopping", "bargaining"], "Terlalu + adjective + untuk saya"),
  makePhrase("shop014", "Harga pas berapa?", "What is the final price?", 3, ["shopping", "bargaining"], "Harga pas berapa?"),
  makePhrase("shop015", "Saya bayar sekarang", "I will pay now", 1, ["shopping", "payment"], "Saya bayar + time"),
  makePhrase("shop016", "Tidak, terima kasih", "No, thank you", 1, ["shopping", "polite_refusal"], "Tidak, terima kasih"),
  makePhrase("shop017", "Sudah punya, terima kasih", "I already have one, thanks", 2, ["shopping", "polite_refusal"], "Sudah punya", [["punya", "have / own"]]),
  makePhrase("shop018", "Ada yang lebih besar?", "Is there a bigger one?", 2, ["shopping", "question"], "Ada yang lebih + adjective?"),
  makePhrase("shop019", "Ada yang lebih kecil?", "Is there a smaller one?", 2, ["shopping", "question"], "Ada yang lebih + adjective?")
];

const problemPhrases = [
  makePhrase("prob001", "Ada masalah", "There is a problem", 2, ["problem"], "Ada + noun"),
  makePhrase("prob002", "Ini tidak bisa", "This does not work", 1, ["problem"], "Ini tidak bisa"),
  makePhrase("prob003", "Tidak jalan", "It is not working", 2, ["problem"], "Tidak jalan"),
  makePhrase("prob004", "Ini rusak", "This is broken", 2, ["problem"], "Ini + adjective"),
  makePhrase("prob005", "Tolong bantu sekarang", "Please help now", 2, ["urgent"], "Tolong + verb + time"),
  makePhrase("prob008", "Bisa datang cepat?", "Can you come quickly?", 3, ["urgent"], "Bisa + verb + adverb?"),
  makePhrase("prob009", "Ini darurat", "This is an emergency", 2, ["emergency"], "Ini + noun/adjective"),
  makePhrase("prob010", "Saya butuh bantuan", "I need help", 2, ["problem"], "Saya butuh + noun"),
  makePhrase("prob011", "Bisa telepon saya?", "Can you call me?", 2, ["problem", "phone"], "Bisa + verb + person?"),
  makePhrase("prob012", "Tolong kirim lokasi", "Please send the location", 2, ["problem", "location"], "Tolong + verb + object"),
  makePhrase("prob013", "Kapan bisa diperbaiki?", "When can it be fixed?", 3, ["problem"], "Kapan bisa di- + verb?", [["diperbaiki", "be fixed"]]),
  makePhrase("prob014", "Tolong panggil tukang", "Please call a tradesman", 2, ["problem"], "Tolong panggil + person", [["panggil", "call"], ["tukang", "tradesman"]]),
  ...problems.map((p, i) => makePhrase(`probX${String(i + 1).padStart(3, "0")}`, `${p.idn[0].toUpperCase()}${p.idn.slice(1)}`, `${p.eng[0].toUpperCase()}${p.eng.slice(1)}`, 2, ["problem", "villa"], "Problem phrase", [[p.idn, p.eng]]))
];

const timeNumberPhrases = [
  makePhrase("time001", "Jam berapa?", "What time?", 1, ["time"], "Jam berapa?"),
  makePhrase("time002", "Berapa lama?", "How long?", 2, ["time"], "Berapa lama?"),
  makePhrase("time003", "Besok pagi", "Tomorrow morning", 1, ["time"], "Day + time"),
  makePhrase("time004", "Nanti sore", "Later this afternoon", 2, ["time"], "Nanti + time"),
  makePhrase("time005", "Hari ini", "Today", 1, ["time"], "Time phrase"),
  makePhrase("time006", "Minggu depan", "Next week", 2, ["time"], "Time phrase"),
  makePhrase("time007", "Bulan depan", "Next month", 2, ["time"], "Time phrase"),
  makePhrase("time008", "Sebentar lagi", "Soon", 2, ["time"], "Time phrase"),
  makePhrase("time009", "Terlambat sedikit", "A little late", 2, ["time"], "Adjective + amount"),
  makePhrase("time010", "Tepat waktu", "On time", 2, ["time"], "Time phrase"),
  makePhrase("time012", "Lusa", "The day after tomorrow", 2, ["time"], "Time phrase"),
  makePhrase("time013", "Jam setengah delapan", "Half past seven", 3, ["time"], "Jam setengah + NEXT hour", [["setengah delapan", "half to eight = 7:30"]], { note: "Careful: 'setengah delapan' means half-way TO eight, i.e. 7:30." }),
  ...buildPatternPhrases("timeAt", "Saya datang ___", "I will come ___", times, 2, ["time", "pattern:saya_datang"]),
  ...buildPatternPhrases("timeCan", "Bisa ___?", "How about ___?", times, 2, ["time", "pattern:bisa"])
];

const socialPhrases = [
  makePhrase("soc001", "Apa kabar?", "How are you?", 1, ["social", "greeting"], "Apa kabar?"),
  makePhrase("soc002", "Baik, terima kasih", "Good, thank you", 1, ["social", "reply"], "Baik, terima kasih"),
  makePhrase("soc003", "Sudah makan?", "Have you eaten yet?", 1, ["social", "daily"], "Sudah + verb?", [], { note: "A common friendly greeting, not an invitation." }),
  makePhrase("soc004", "Belum, nanti", "Not yet, later", 1, ["social", "reply"], "Belum, nanti"),
  makePhrase("soc005", "Sudah lama tinggal di Bali?", "Have you lived in Bali for a long time?", 3, ["social", "question"], "Sudah lama + verb + place?"),
  makePhrase("soc006", "Belum lama", "Not long yet", 2, ["social", "reply"], "Belum + adjective"),
  makePhrase("soc007", "Kerja apa?", "What work do you do?", 2, ["work", "question"], "Kerja apa?"),
  makePhrase("soc008", "Saya kerja online", "I work online", 2, ["work", "reply"], "Saya kerja + method"),
  makePhrase("soc009", "Keluarga kamu di mana?", "Where is your family?", 3, ["family", "question"], "Noun + kamu + di mana?"),
  makePhrase("soc010", "Anak kamu berapa?", "How many children do you have?", 3, ["family", "question"], "Noun + kamu + berapa?"),
  makePhrase("soc011", "Saya punya dua anak", "I have two children", 2, ["family"], "Saya punya + number + noun"),
  makePhrase("soc012", "Bali sangat indah", "Bali is very beautiful", 2, ["social"], "Subject + sangat + adjective"),
  makePhrase("soc013", "Saya suka tinggal di Bali", "I like living in Bali", 2, ["social"], "Saya suka + verb"),
  makePhrase("soc014", "Cuaca panas hari ini", "The weather is hot today", 2, ["weather"], "Noun + adjective + time"),
  makePhrase("soc015", "Hujan sebentar lagi", "It will rain soon", 2, ["weather"], "Weather + time"),
  makePhrase("soc016", "Mau ke mana?", "Where are you going?", 1, ["social", "greeting"], "Mau ke mana?", [], { note: "A friendly greeting. 'Jalan-jalan' (just wandering) is a fine answer." }),
  makePhrase("soc017", "Jalan-jalan saja", "Just wandering around", 1, ["social", "reply"], "Jalan-jalan saja"),
  makePhrase("soc018", "Sudah menikah?", "Are you married?", 2, ["family", "question"], "Sudah + verb?", [], { note: "Personal questions like this are normal small talk in Indonesia." }),
  ...buildPatternPhrases("socAlready", "Sudah ___?", "Have you ___ yet?", verbs.slice(1, 8), 1, ["social", "pattern:sudah"], "past"),
  ...buildPatternPhrases("socWant", "Mau ___?", "Do you want to ___?", verbs.slice(0, 10), 1, ["social", "pattern:mau"], "base")
];

const directionsPhrases = [
  makePhrase("dir001", "Di mana toilet?", "Where is the toilet?", 1, ["direction"], "Di mana + noun?"),
  makePhrase("dir002", "Di mana pintu masuk?", "Where is the entrance?", 2, ["direction"], "Di mana + noun?"),
  makePhrase("dir003", "Di mana pintu keluar?", "Where is the exit?", 2, ["direction"], "Di mana + noun?"),
  makePhrase("dir004", "Belok kiri", "Turn left", 1, ["direction"], "Direction phrase"),
  makePhrase("dir005", "Belok kanan", "Turn right", 1, ["direction"], "Direction phrase"),
  makePhrase("dir006", "Jalan lurus", "Go straight", 1, ["direction"], "Direction phrase"),
  makePhrase("dir007", "Di depan", "In front", 1, ["direction"], "Location phrase"),
  makePhrase("dir008", "Di belakang", "Behind", 1, ["direction"], "Location phrase"),
  makePhrase("dir009", "Di sebelah kiri", "On the left side", 2, ["direction"], "Location phrase"),
  makePhrase("dir010", "Di sebelah kanan", "On the right side", 2, ["direction"], "Location phrase"),
  makePhrase("dir011", "Dekat sini?", "Is it near here?", 1, ["direction"], "Adjective + sini?"),
  makePhrase("dir012", "Jauh dari sini?", "Is it far from here?", 2, ["direction"], "Jauh dari + place?"),
  makePhrase("dir013", "Di seberang jalan", "Across the road", 2, ["direction"], "Location phrase"),
  makePhrase("dir014", "Di pojok", "On the corner", 2, ["direction"], "Location phrase"),
  makePhrase("dir015", "Setelah lampu merah, belok kiri", "After the traffic lights, turn left", 3, ["direction"], "Setelah + place, + direction"),
  makePhrase("dir016", "Masuk gang", "Go into the lane", 2, ["direction"], "Masuk + place", [["gang", "small lane / alley"]]),
  ...buildPatternPhrases("wherePlace", "Di mana ___?", "Where is ___?", places, 1, ["direction", "pattern:di_mana"])
];

const whatsappPhrases = [
  makePhrase("wa001", "Halo, selamat pagi", "Hello, good morning", 1, ["whatsapp", "greeting"], "Greeting"),
  makePhrase("wa002", "Maaf baru balas", "Sorry for the late reply", 2, ["whatsapp"], "Maaf baru + verb"),
  makePhrase("wa003", "Saya cek dulu", "I will check first", 2, ["whatsapp"], "Saya + verb + dulu"),
  makePhrase("wa004", "Saya kabari nanti", "I will update you later", 2, ["whatsapp"], "Saya kabari + time"),
  makePhrase("wa005", "Bisa kirim foto?", "Can you send a photo?", 2, ["whatsapp"], "Bisa + verb + object?"),
  makePhrase("wa006", "Bisa kirim lokasi?", "Can you send the location?", 2, ["whatsapp"], "Bisa + verb + object?"),
  makePhrase("wa007", "Saya sudah kirim", "I already sent it", 2, ["whatsapp"], "Saya sudah + verb"),
  makePhrase("wa008", "Saya belum terima", "I have not received it yet", 3, ["whatsapp"], "Saya belum + verb"),
  makePhrase("wa009", "Tolong balas kalau sudah selesai", "Please reply when finished", 3, ["whatsapp"], "Tolong + verb + kalau + condition"),
  makePhrase("wa010", "Terima kasih banyak", "Thank you very much", 1, ["whatsapp", "polite"], "Terima kasih + amount"),
  makePhrase("wa011", "Baik, saya tunggu", "Okay, I will wait", 2, ["whatsapp"], "Baik, saya + verb"),
  makePhrase("wa012", "Tidak apa-apa", "No problem / It is okay", 1, ["whatsapp"], "Fixed phrase"),
  makePhrase("wa013", "Sampai nanti", "See you later", 1, ["whatsapp"], "Fixed phrase"),
  makePhrase("wa014", "Sampai besok", "See you tomorrow", 1, ["whatsapp"], "Fixed phrase"),
  makePhrase("wa015", "Saya sedang di jalan", "I am on the way", 2, ["whatsapp", "transport"], "Saya sedang + location/activity")
];

const appointmentPhrases = [
  makePhrase("appt001", "Bisa buat janji?", "Can I make an appointment?", 2, ["appointment"], "Bisa + verb + noun?"),
  makePhrase("appt002", "Ada waktu besok?", "Is there time tomorrow?", 2, ["appointment"], "Ada waktu + time?"),
  makePhrase("appt003", "Jam berapa tersedia?", "What time is available?", 3, ["appointment"], "Jam berapa + adjective?"),
  makePhrase("appt004", "Saya mau booking", "I want to book", 2, ["appointment"], "Saya mau + verb"),
  makePhrase("appt005", "Bisa ubah jadwal?", "Can we change the schedule?", 3, ["appointment"], "Bisa + verb + object?"),
  makePhrase("appt006", "Saya terlambat sedikit", "I am a little late", 2, ["appointment"], "Saya + adjective + amount"),
  makePhrase("appt007", "Saya datang tepat waktu", "I will come on time", 2, ["appointment"], "Saya datang + time phrase"),
  makePhrase("appt008", "Bisa mulai sekarang?", "Can we start now?", 2, ["appointment"], "Bisa + verb + time?"),
  makePhrase("appt009", "Bisa selesai jam lima?", "Can it finish at five?", 3, ["appointment"], "Bisa selesai + time?"),
  makePhrase("appt010", "Konfirmasi untuk besok", "Confirming for tomorrow", 3, ["appointment", "whatsapp"], "Konfirmasi untuk + time"),
  makePhrase("appt011", "Saya mau pijat satu jam", "I want a one-hour massage", 2, ["appointment", "spa"], "Saya mau + service + duration", [["pijat", "massage"]]),
  makePhrase("appt012", "Saya mau potong rambut", "I want a haircut", 2, ["appointment"], "Saya mau + service", [["potong rambut", "haircut"]])
];

/* ------------------------------------------------------------------ */
/* NEW: Forms of address & politeness                                 */
/* ------------------------------------------------------------------ */

const addressWords = [
  makeWord("adr001", "Pak", "Sir / Mr", "address", 1, ["address"], { note: "Short for Bapak — both are right. For men older than you or in a service role.", also: ["Bapak"] }),
  makeWord("adr002", "Bu", "Ma'am / Mrs", "address", 1, ["address"], { note: "Short for Ibu — both are right. For women older than you or in a service role.", also: ["Ibu"] }),
  makeWord("adr003", "Mas", "young man (polite address)", "address", 1, ["address"], { note: "Javanese-origin. Widely used for young men in shops and cafés." }),
  makeWord("adr004", "Mbak", "young woman (polite address)", "address", 1, ["address"], { note: "Javanese-origin. Widely used for young women in shops and cafés." }),
  makeWord("adr007", "Kak", "older sibling (polite, any gender)", "address", 2, ["address"], { note: "Short for Kakak. Common, friendly, and safe with young adults." }),
  makeWord("adr008", "Dik", "younger person", "address", 2, ["address"], { note: "Short for Adik. For children or someone clearly younger." }),
  makeWord("adr009", "permisi", "excuse me", "politeness", 1, ["polite"], { note: "To get attention or to pass by someone." }),
  makeWord("adr010", "silakan", "please (go ahead)", "politeness", 1, ["polite"], { note: "Offering: 'silakan duduk' = please sit. Different from 'tolong' (asking for help)." }),
  makeWord("adr011", "sama-sama", "you're welcome", "politeness", 1, ["polite"]),
  makeWord("adr012", "selamat", "safe / congratulations", "politeness", 2, ["polite"], { note: "Used in greetings: selamat pagi, selamat datang." }),
];

const addressPhrases = [
  makePhrase("adrp001", "Selamat pagi", "Good morning", 1, ["greeting"], "Selamat + time of day", [], { note: "Until about 11am." }),
  makePhrase("adrp002", "Selamat siang", "Good day", 1, ["greeting"], "Selamat + time of day", [], { note: "About 11am–3pm." }),
  makePhrase("adrp003", "Selamat sore", "Good afternoon", 1, ["greeting"], "Selamat + time of day", [], { note: "About 3pm–6pm." }),
  makePhrase("adrp004", "Selamat malam", "Good evening", 1, ["greeting"], "Selamat + time of day"),
  makePhrase("adrp005", "Permisi, Pak", "Excuse me, sir", 1, ["polite"], "Permisi + address"),
  makePhrase("adrp006", "Terima kasih, Bu", "Thank you, ma'am", 1, ["polite"], "Terima kasih + address"),
  makePhrase("adrp007", "Silakan masuk", "Please come in", 1, ["polite"], "Silakan + verb"),
  makePhrase("adrp008", "Silakan duduk", "Please sit down", 1, ["polite"], "Silakan + verb"),
  makePhrase("adrp009", "Selamat datang", "Welcome", 1, ["greeting"], "Fixed phrase"),
  makePhrase("adrp010", "Selamat makan", "Enjoy your meal", 1, ["polite"], "Selamat + activity"),
  makePhrase("adrp011", "Hati-hati di jalan", "Take care on the road", 2, ["polite"], "Fixed phrase", [], { note: "A warm goodbye when someone is leaving." }),
  makePhrase("adrp012", "Sampai jumpa", "See you", 1, ["greeting"], "Fixed phrase"),
  makePhrase("adrp013", "Maaf mengganggu", "Sorry to bother you", 2, ["polite"], "Maaf + verb"),
  makePhrase("adrp014", "Boleh saya tanya?", "May I ask something?", 2, ["polite"], "Boleh saya + verb?"),
  makePhrase("adrp015", "Numpang lewat", "Excuse me, coming through", 2, ["polite"], "Fixed phrase"),
  makePhrase("adrp016", "Maaf, saya tidak mengerti", "Sorry, I do not understand", 1, ["polite"], "Maaf, saya tidak + verb"),
  makePhrase("adrp017", "Mas, minta tolong ya", "Could you help me please? (to a young man)", 2, ["polite"], "Address + minta tolong ya", [["minta tolong", "ask for help"]]),
  makePhrase("adrp018", "Terima kasih, Mbak", "Thank you (to a young woman)", 1, ["polite"], "Terima kasih + address")
];

/* ------------------------------------------------------------------ */
/* NEW: Emergency & health                                             */
/* ------------------------------------------------------------------ */

const emergencyWords = [
  makeWord("emw001", "polisi", "police", "noun", 1, ["emergency"]),
  makeWord("emw002", "ambulans", "ambulance", "noun", 1, ["emergency"]),
  makeWord("emw003", "rumah sakit", "hospital", "noun", 1, ["emergency"]),
  makeWord("emw004", "klinik", "clinic", "noun", 1, ["health"]),
  makeWord("emw005", "dokter", "doctor", "noun", 1, ["health"]),
  makeWord("emw006", "kecelakaan", "accident", "noun", 1, ["emergency"]),
  makeWord("emw007", "kebakaran", "fire", "noun", 2, ["emergency"]),
  makeWord("emw008", "darurat", "emergency", "noun", 1, ["emergency"]),
  makeWord("emw009", "obat", "medicine", "noun", 1, ["health"]),
  makeWord("emw010", "resep", "prescription", "noun", 2, ["health"]),
  makeWord("emw011", "demam", "fever", "noun", 1, ["health"]),
  makeWord("emw012", "pusing", "dizzy / headache", "adjective", 1, ["health"]),
  makeWord("emw013", "mual", "nauseous", "adjective", 2, ["health"]),
  makeWord("emw014", "muntah", "vomit", "verb", 2, ["health"]),
  makeWord("emw015", "diare", "diarrhoea", "noun", 1, ["health"], { note: "Hello, Bali belly." }),
  makeWord("emw016", "batuk", "cough", "noun", 2, ["health"]),
  makeWord("emw017", "luka", "wound / injured", "noun", 2, ["health"]),
  makeWord("emw018", "berdarah", "bleeding", "adjective", 2, ["health"]),
  makeWord("emw019", "patah", "broken (bone)", "adjective", 2, ["health"]),
  makeWord("emw020", "digigit", "bitten", "verb", 2, ["health"]),
  makeWord("emw021", "alergi", "allergic / allergy", "noun", 1, ["health"]),
  makeWord("emw022", "sakit perut", "stomach ache", "noun", 1, ["health"]),
  makeWord("emw023", "sakit kepala", "headache", "noun", 1, ["health"]),
  makeWord("emw024", "sakit gigi", "toothache", "noun", 2, ["health"]),
  makeWord("emw025", "dicuri", "stolen", "verb", 2, ["emergency"]),
  makeWord("emw026", "kecopetan", "pickpocketed", "verb", 3, ["emergency"]),
  makeWord("emw027", "sakit", "sick / painful", "adjective", 1, ["health"]),
  makeWord("emw028", "gatal", "itchy", "adjective", 2, ["health"])
];

const emergencyPhrases = [
  makePhrase("emp001", "Tolong!", "Help!", 1, ["emergency"], "Fixed phrase"),
  makePhrase("emp002", "Panggil polisi", "Call the police", 1, ["emergency"], "Panggil + noun", [["panggil", "call"]], { note: "Emergency numbers: 112 (general), 110 (police)." }),
  makePhrase("emp003", "Panggil ambulans", "Call an ambulance", 1, ["emergency"], "Panggil + noun", [["panggil", "call"]], { note: "Ambulance: 118 or 119. General emergency: 112." }),
  makePhrase("emp004", "Di mana rumah sakit terdekat?", "Where is the nearest hospital?", 2, ["emergency"], "Di mana + noun + terdekat?", [["terdekat", "nearest"]]),
  makePhrase("emp005", "Saya perlu dokter", "I need a doctor", 1, ["health"], "Saya perlu + noun"),
  makePhrase("emp006", "Saya sakit perut", "I have a stomach ache", 1, ["health"], "Saya + symptom"),
  makePhrase("emp007", "Saya demam", "I have a fever", 1, ["health"], "Saya + symptom"),
  makePhrase("emp008", "Saya pusing", "I feel dizzy", 1, ["health"], "Saya + symptom"),
  makePhrase("emp009", "Saya digigit anjing", "I was bitten by a dog", 2, ["health"], "Saya digigit + animal", [], { note: "Rabies exists in Bali — get to a clinic the same day for a vaccine." }),
  makePhrase("emp010", "Saya digigit monyet", "I was bitten by a monkey", 2, ["health"], "Saya digigit + animal", [], { note: "Also a rabies risk — get it checked the same day." }),
  makePhrase("emp011", "Saya kena ubur-ubur", "I was stung by a jellyfish", 3, ["health", "beach"], "Saya kena + noun", [["kena", "hit by / affected by"], ["ubur-ubur", "jellyfish"]]),
  makePhrase("emp012", "Ada kecelakaan", "There has been an accident", 1, ["emergency"], "Ada + noun"),
  makePhrase("emp013", "Dompet saya dicuri", "My wallet was stolen", 2, ["emergency"], "Noun + saya + dicuri", [["dompet", "wallet"]]),
  makePhrase("emp014", "HP saya hilang", "I lost my phone", 2, ["emergency"], "Noun + saya + hilang", [["HP", "mobile phone (said 'ha-peh')"]]),
  makePhrase("emp015", "Saya alergi penisilin", "I am allergic to penicillin", 3, ["health"], "Saya alergi + noun"),
  makePhrase("emp016", "Berapa kali sehari?", "How many times a day?", 2, ["health"], "Berapa kali + period?", [["kali", "times"], ["sehari", "a day"]]),
  makePhrase("emp017", "Minum obat ini tiga kali sehari", "Take this medicine three times a day", 3, ["health"], "Minum obat + frequency", [], { note: "Indonesian says 'drink' medicine, not 'take'." }),
  makePhrase("emp018", "Ada yang bisa bahasa Inggris?", "Does anyone speak English?", 2, ["emergency"], "Ada yang bisa + language?"),
  makePhrase("emp019", "Saya tidak bisa bernapas", "I cannot breathe", 2, ["emergency"], "Saya tidak bisa + verb"),
  makePhrase("emp020", "Kaki saya sakit", "My leg hurts", 2, ["health"], "Body part + saya + sakit", [["kaki", "leg / foot"]]),
  makePhrase("emp021", "Tangan saya luka", "My hand is injured", 2, ["health"], "Body part + saya + luka", [["tangan", "hand / arm"]])
];

/* ------------------------------------------------------------------ */
/* NEW: Road signs & scooter                                           */
/* ------------------------------------------------------------------ */

const roadSignWords = [
  sign("rs001", "Dilarang Parkir", "No parking", "red", 1),
  sign("rs002", "Dilarang Berhenti", "No stopping", "red", 1),
  sign("rs003", "Dilarang Masuk", "No entry", "red", 1),
  sign("rs004", "Dilarang Putar Balik", "No U-turn", "red", 2),
  sign("rs005", "Dilarang Belok Kiri", "No left turn", "red", 2),
  sign("rs006", "Dilarang Belok Kanan", "No right turn", "red", 2),
  sign("rs007", "Dilarang Mendahului", "No overtaking", "red", 2),
  sign("rs008", "Jalan Satu Arah", "One-way street", "blue", 1),
  sign("rs009", "Belok Kiri Jalan Terus", "Left turn allowed without stopping", "blue", 2, "Common at traffic lights. Some intersections now require stopping — read the signs."),
  sign("rs010", "Putar Balik", "U-turn", "blue", 1),
  sign("rs011", "Kurangi Kecepatan", "Reduce speed", "yellow", 1),
  sign("rs012", "Hati-hati", "Be careful", "yellow", 1),
  sign("rs013", "Awas", "Watch out", "yellow", 1),
  sign("rs014", "Tikungan Tajam", "Sharp bend", "yellow", 2),
  sign("rs015", "Tanjakan Curam", "Steep climb", "yellow", 2),
  sign("rs016", "Turunan Curam", "Steep descent", "yellow", 2),
  sign("rs017", "Jalan Licin", "Slippery road", "yellow", 2),
  sign("rs018", "Jalan Rusak", "Damaged road", "yellow", 2),
  sign("rs019", "Ada Perbaikan Jalan", "Roadworks ahead", "yellow", 2),
  sign("rs020", "Jalan Ditutup", "Road closed", "red", 1),
  sign("rs021", "Pengalihan Arus", "Traffic diversion", "yellow", 3),
  sign("rs022", "Rawan Kecelakaan", "Accident-prone area", "yellow", 2),
  sign("rs023", "Rawan Longsor", "Landslide risk", "yellow", 3),
  sign("rs024", "Hati-hati Banyak Anak Sekolah", "Careful, school children", "yellow", 2),
  sign("rs025", "Jalur Evakuasi Tsunami", "Tsunami evacuation route", "green", 2, "Follow these signs inland and uphill if the tsunami siren sounds."),
  sign("rs026", "Titik Kumpul", "Assembly point", "green", 2),
  sign("rs027", "Gunakan Helm", "Wear a helmet", "blue", 1),
  sign("rs028", "Parkir Motor", "Scooter parking", "blue", 1),
  sign("rs029", "Jalan Buntu", "Dead end", "blue", 2),
  sign("rs030", "Jalan Tol", "Toll road", "green", 2, "Bali's toll road needs an e-toll card. Scooters use a separate lane."),
  sign("rs031", "Ada Upacara Adat", "Traditional ceremony in progress", "yellow", 2, "Expect road closures and slow traffic. Wait patiently and don't push through."),
  sign("rs032", "Lajur Kiri", "Left lane", "blue", 3)
];

const scooterWords = [
  makeWord("scw001", "lampu merah", "traffic light", "noun", 1, ["scooter"], { note: "Literally 'red light'." }),
  makeWord("scw002", "bensin", "petrol", "noun", 1, ["scooter"]),
  makeWord("scw003", "pom bensin", "petrol station", "noun", 1, ["scooter"]),
  makeWord("scw004", "bengkel", "repair shop", "noun", 2, ["scooter"]),
  makeWord("scw005", "ban", "tyre", "noun", 1, ["scooter"]),
  makeWord("scw006", "helm", "helmet", "noun", 1, ["scooter"]),
  makeWord("scw007", "parkir", "parking / to park", "noun/verb", 1, ["scooter"]),
  makeWord("scw008", "motor", "scooter / motorbike", "noun", 1, ["scooter"]),
  makeWord("scw009", "mobil", "car", "noun", 1, ["scooter"]),
  makeWord("scw010", "SIM", "driving licence", "noun", 2, ["scooter"]),
  makeWord("scw011", "STNK", "vehicle registration papers", "noun", 3, ["scooter"], { note: "Always carry it with the scooter — police check it." }),
  makeWord("scw012", "tilang", "traffic fine", "noun", 2, ["scooter"]),
  makeWord("scw013", "tukang parkir", "parking attendant", "noun", 2, ["scooter"], { note: "Usually 2,000–5,000 rupiah for a scooter." }),
  makeWord("scw014", "sewa", "rent", "verb", 1, ["scooter"]),
  makeWord("scw015", "jalan", "road / street / walk", "noun/verb", 1, ["scooter"])
];

const roadPhrases = [
  makePhrase("rsp001", "Pertalite lima puluh ribu", "Pertalite, fifty thousand worth", 2, ["scooter", "fuel"], "Fuel type + amount", [], { note: "Pertalite is the standard scooter fuel at Pertamina stations." }),
  makePhrase("rsp002", "Kenapa saya ditilang?", "Why am I being fined?", 3, ["scooter", "police"], "Kenapa saya di- + verb?"),
  makePhrase("rsp003", "Ini SIM dan STNK saya", "Here is my licence and registration", 2, ["scooter", "police"], "Ini + noun + saya"),
  makePhrase("rsp004", "Jalannya ditutup", "The road is closed", 2, ["scooter"], "Noun-nya + ditutup"),
  makePhrase("rsp005", "Ada jalan lain?", "Is there another road?", 2, ["scooter"], "Ada + noun + lain?")
];

/* ------------------------------------------------------------------ */
/* NEW: Public signs                                                   */
/* ------------------------------------------------------------------ */

const publicSignWords = [
  sign("ps001", "Masuk", "Entrance / In", "white", 1),
  sign("ps002", "Keluar", "Exit / Out", "white", 1),
  sign("ps003", "Tarik", "Pull", "white", 1),
  sign("ps004", "Dorong", "Push", "white", 1),
  sign("ps005", "Buka", "Open", "green", 1),
  sign("ps006", "Tutup", "Closed", "red", 1),
  sign("ps007", "Dilarang Merokok", "No smoking", "red", 1),
  sign("ps008", "Dilarang Berenang", "No swimming", "red", 1, "Take this seriously — Bali's rip currents are strong."),
  sign("ps009", "Awas Ombak Besar", "Beware of big waves", "yellow", 2),
  sign("ps010", "Arus Kuat", "Strong current", "yellow", 2),
  sign("ps011", "Awas Anjing Galak", "Beware of the dog", "red", 1, "'Galak' means fierce. Believe it."),
  sign("ps012", "Lantai Licin", "Slippery floor", "yellow", 2),
  sign("ps013", "Pria", "Men", "blue", 1),
  sign("ps014", "Wanita", "Women", "red", 1),
  sign("ps015", "Kamar Kecil", "Toilet", "white", 1, "Literally 'small room'."),
  sign("ps016", "Disewakan", "For rent", "white", 1),
  sign("ps017", "Dijual", "For sale", "white", 1),
  sign("ps018", "Dikontrakkan", "For lease (long-term)", "white", 2),
  sign("ps019", "Kosong", "Vacant / Empty", "green", 1),
  sign("ps020", "Penuh", "Full", "red", 1),
  sign("ps021", "Area Pribadi", "Private area", "red", 2),
  sign("ps022", "Selain Karyawan Dilarang Masuk", "Staff only", "red", 2),
  sign("ps023", "Harap Tenang", "Please be quiet", "white", 2),
  sign("ps024", "Harap Antre", "Please queue", "white", 2, "Also spelled 'antri'."),
  sign("ps025", "Buanglah Sampah pada Tempatnya", "Put rubbish in the bin", "green", 2),
  sign("ps026", "Wajib Memakai Kain dan Selendang", "Sarong and sash required", "yellow", 2, "At temples. Many lend or rent them at the entrance."),
  sign("ps027", "Tempat Suci", "Holy place", "yellow", 2),
  sign("ps028", "Wanita Haid Dilarang Masuk", "Menstruating women may not enter", "yellow", 3, "A common rule at Balinese temple entrances."),
  sign("ps029", "Harga Pas", "Fixed price", "white", 2, "No bargaining here."),
  sign("ps030", "Bayar di Kasir", "Pay at the cashier", "white", 2),
  sign("ps031", "Jam Buka", "Opening hours", "white", 2),
  sign("ps032", "Sedang Istirahat", "On a break", "yellow", 2),
  sign("ps033", "Diskon", "Discount / Sale", "red", 1),
  sign("ps034", "Gratis", "Free", "green", 1)
];

/* ------------------------------------------------------------------ */
/* NEW: Slang & texting                                                */
/* ------------------------------------------------------------------ */

const slang = (id, idn, eng, level = 2, note = "", extra = {}) => makeWord(id, idn, eng, "slang", level, ["slang"], { register: "slang", ...(note ? { note } : {}), ...extra });
const texting = (id, idn, eng, full) => makeWord(id, idn, eng, "texting", 2, ["texting"], { register: "slang", recogniseOnly: true, note: `Short for '${full}'.` });

const slangWords = [
  slang("sl001", "gak", "no / not", 1, "Casual form of 'tidak'. Also nggak, enggak."),
  slang("sl002", "udah", "already", 1, "Casual form of 'sudah'."),
  slang("sl003", "belom", "not yet", 2, "Casual form of 'belum'."),
  slang("sl004", "aja", "just / only", 1, "Casual form of 'saja'."),
  slang("sl005", "banget", "very / really", 1, "Goes AFTER the word: enak banget = really tasty."),
  slang("sl006", "dong", "come on / of course (particle)", 2, "Adds emphasis or a gentle push: 'Ayo dong!'"),
  slang("sl007", "sih", "though / anyway (particle)", 3, "Softens a question or statement: 'Kenapa sih?'"),
  slang("sl008", "kok", "how come (particle)", 2, "Shows surprise: 'Kok mahal?' = How come it's so expensive?"),
  slang("sl009", "deh", "okay then (particle)", 3, "Softens a decision: 'Ya udah deh' = okay then, fine."),
  slang("sl010", "kan", "right? / isn't it?", 2, "Tag question: 'Besok libur, kan?' = Tomorrow's a day off, right?"),
  slang("sl011", "emang", "really / indeed", 2, "Casual form of 'memang'."),
  slang("sl012", "gimana", "how", 1, "Casual form of 'bagaimana'."),
  slang("sl013", "ngapain", "what are you doing / why bother", 2),
  slang("sl014", "kayak", "like / similar to", 2, "Casual form of 'seperti'."),
  slang("sl015", "bener", "true / right", 2, "Casual form of 'benar'."),
  slang("sl016", "cewek", "girl / woman", 2),
  slang("sl017", "cowok", "guy / man", 2),
  slang("sl018", "bule", "Westerner / white foreigner", 1, "Very common. Usually neutral or friendly, not an insult."),
  slang("sl019", "bos", "boss (casual address for a man)", 1, "Drivers and sellers often call you 'bos'."),
  slang("sl020", "mantap", "awesome / great", 1),
  slang("sl021", "santai", "relax / chill", 1),
  slang("sl022", "keren", "cool", 1),
  slang("sl023", "gue", "I / me (Jakarta slang)", 3, "Jakarta-style. Sounds odd from a foreigner in Bali — recognise it, use 'saya' or 'aku'.", { recogniseOnly: true }),
  slang("sl024", "lo", "you (Jakarta slang)", 3, "Jakarta-style. Recognise it, don't use it with strangers.", { recogniseOnly: true }),
  slang("sl025", "ngerti", "understand", 2, "Casual form of 'mengerti'."),
  slang("sl026", "tau", "know", 1, "Casual form of 'tahu'."),
  slang("sl027", "pengen", "want", 2, "Casual form of 'ingin'."),
  slang("sl028", "siap", "ready / will do", 1, "Very common reply to an instruction: 'Siap, Pak!'"),
  slang("sl029", "capek", "tired", 1),
  slang("sl030", "ayo", "come on / let's go", 1),
  texting("tx001", "yg", "which / that", "yang"),
  texting("tx002", "sdh", "already", "sudah"),
  texting("tx003", "blm", "not yet", "belum"),
  texting("tx004", "tdk", "no / not", "tidak"),
  texting("tx005", "gpp", "no problem", "gak apa-apa"),
  texting("tx006", "otw", "on the way", "on the way"),
  texting("tx007", "bsk", "tomorrow", "besok"),
  texting("tx008", "mksh", "thanks", "makasih"),
  { ...texting("tx009", "wkwk", "haha", "laughter"), note: "Typed laughter, like 'haha'. More w's and k's = funnier." },
  texting("tx010", "sy", "I / me", "saya"),
  texting("tx011", "dmn", "where", "di mana"),
  texting("tx012", "jg", "also", "juga"),
  texting("tx013", "tp", "but", "tapi"),
  texting("tx014", "utk", "for", "untuk"),
  texting("tx015", "bgt", "very", "banget"),
  texting("tx016", "skrg", "now", "sekarang"),
  texting("tx017", "kalo", "if / when", "kalau")
];

const slangPhrases = [
  makePhrase("slp001", "Gak apa-apa", "It's okay / No worries", 1, ["slang"], "Fixed phrase", [], { register: "informal" }),
  makePhrase("slp002", "Udah makan belum?", "Have you eaten yet? (casual)", 1, ["slang"], "Udah + verb + belum?", [], { register: "informal" }),
  makePhrase("slp003", "Santai aja", "Just relax / No rush", 1, ["slang"], "Santai aja", [], { register: "informal" }),
  makePhrase("slp004", "Mantap!", "Awesome!", 1, ["slang"], "Fixed phrase", [], { register: "slang" }),
  makePhrase("slp005", "Siap, bos", "Will do, boss", 1, ["slang"], "Siap + address", [], { register: "slang" }),
  makePhrase("slp006", "Enak banget", "Really tasty", 1, ["slang"], "Adjective + banget", [], { register: "informal" }),
  makePhrase("slp007", "Kok mahal?", "How come it's so expensive?", 2, ["slang"], "Kok + adjective?", [], { register: "informal" }),
  makePhrase("slp008", "Ya udah", "Okay then / Fine", 1, ["slang"], "Fixed phrase", [], { register: "informal" }),
  makePhrase("slp009", "Gimana kabarnya?", "How's it going?", 1, ["slang"], "Gimana + noun?", [], { register: "informal" }),
  makePhrase("slp010", "Makasih ya", "Thanks", 1, ["slang"], "Fixed phrase", [], { register: "informal" }),
  makePhrase("slp011", "Beneran?", "Really?", 1, ["slang"], "Fixed phrase", [], { register: "informal" }),
  makePhrase("slp012", "Gak usah", "No need", 1, ["slang"], "Gak usah", [], { register: "informal" }),
  makePhrase("slp013", "Bentar ya", "Hang on a sec", 1, ["slang"], "Bentar ya", [], { register: "informal", note: "Short for 'sebentar'." }),
  makePhrase("slp014", "Lagi di mana?", "Where are you right now?", 2, ["slang"], "Lagi + location?", [], { register: "informal" }),
  makePhrase("slp015", "Lagi otw", "I'm on my way", 2, ["slang"], "Lagi + activity", [], { register: "slang" }),
  makePhrase("slp016", "Ayo makan", "Let's eat", 1, ["slang"], "Ayo + verb", [], { register: "informal" }),
  makePhrase("slp017", "Capek banget", "So tired", 1, ["slang"], "Adjective + banget", [], { register: "informal" })
];

/* ------------------------------------------------------------------ */
/* NEW: Swearing & insults (optional, recognise-only)                  */
/* ------------------------------------------------------------------ */

const swear = (id, idn, eng, severity, note, extra = {}) =>
  makeWord(id, idn, eng, "swearing", severity >= 2 ? 3 : 2, ["swearing"], {
    register: severity >= 3 ? "vulgar" : severity >= 1 ? "slang" : "informal",
    severity,
    note,
    ...extra
  });

const swearWords = [
  // Severity 0 — mild exclamations. Safe to say yourself.
  swear("sw001", "aduh", "ouch / oh no", 0, "Mild. Fine to say yourself.", { recogniseOnly: false }),
  swear("sw002", "waduh", "uh-oh / yikes", 0, "Mild. Fine to say yourself.", { recogniseOnly: false }),
  swear("sw003", "astaga", "oh my God", 0, "Mild. Fine to say yourself.", { recogniseOnly: false }),
  swear("sw004", "ya ampun", "oh my gosh", 0, "Mild. Fine to say yourself.", { recogniseOnly: false }),
  swear("sw005", "sial", "damn", 0, "Mild frustration. Fine about a situation, rude if aimed at a person."),
  swear("sw006", "sialan", "damn it / damn you", 1, "Rude when said to someone."),
  swear("sw007", "gila", "crazy / wow", 0, "Can mean 'wow!' or 'you're crazy' — tone decides."),
  // Severity 1 — insults.
  swear("sw008", "bodoh", "stupid", 1, "Insulting when aimed at a person."),
  swear("sw009", "goblok", "idiot", 1, "Rude. Common in traffic arguments."),
  swear("sw010", "tolol", "idiot / moron", 1, "Rude."),
  swear("sw011", "bego", "dumb", 1, "Rude but common among friends."),
  swear("sw012", "brengsek", "jerk / bastard", 2, "Strong insult."),
  swear("sw013", "kampret", "jerk", 1, "Literally a small bat. Rude but sometimes jokey among friends."),
  swear("sw014", "kurang ajar", "rude / insolent", 2, "Sounds mild but is a serious accusation of disrespect. If someone says this to you, apologise and de-escalate."),
  swear("sw015", "anjir", "damn / holy crap", 1, "A softened version of 'anjing'. Young people use it as a casual exclamation."),
  // Severity 2 — strong.
  swear("sw016", "bangsat", "bastard", 2, "Strong insult. Expect a fight."),
  swear("sw017", "bajingan", "scoundrel / bastard", 2, "Strong insult."),
  swear("sw018", "keparat", "damned / bastard", 2, "Strong insult."),
  swear("sw019", "anjing", "dog (as an insult)", 2, "Literally 'dog'. One of the most offensive insults in Indonesia — never say it to someone."),
  swear("sw020", "babi", "pig (as an insult)", 2, "Literally 'pig'. Very offensive as an insult, especially to Muslims."),
  swear("sw022", "setan", "devil / damn", 1, "Used as a curse: 'Dasar setan!'"),
  swear("sw023", "tai", "shit", 2, "Crude."),
  // Severity 3 — vulgar. Hidden unless 18+ is turned on.
  swear("sw024", "ngentot", "fuck", 3, "Extremely vulgar.", { ageGate: true }),
  swear("sw025", "kontol", "dick", 3, "Extremely vulgar.", { ageGate: true }),
  swear("sw026", "memek", "vulgar word for female genitals", 3, "Extremely vulgar.", { ageGate: true }),
];

const swearPhrases = [
  makePhrase("swp001", "Dasar bodoh!", "You idiot!", 2, ["swearing"], "Dasar + insult!", [["dasar", "you're such a…"]], { register: "slang", severity: 1, note: "'Dasar' + insult = 'you're such a…!'" }),
  makePhrase("swp002", "Jangan kurang ajar!", "Don't be rude!", 2, ["swearing"], "Jangan + adjective!", [], { register: "informal", severity: 2, note: "Someone feels disrespected. Time to apologise." }),
  makePhrase("swp003", "Apa lihat-lihat?", "What are you looking at?", 2, ["swearing"], "Fixed phrase", [], { register: "slang", severity: 1, note: "Confrontational. Look away and move on." }),
  makePhrase("swp004", "Awas kamu!", "You'll regret this!", 2, ["swearing"], "Awas + person!", [], { register: "informal", severity: 1, note: "A threat. Leave the situation." }),
  makePhrase("swp005", "Gila kamu!", "You're crazy!", 2, ["swearing"], "Gila + person!", [], { register: "slang", severity: 1 }),
  // De-escalation — these you SHOULD learn to say.
  makePhrase("swp006", "Sabar, sabar", "Calm down, be patient", 1, ["de-escalation"], "Fixed phrase", [], { recogniseOnly: false, note: "Use this to calm a heated moment." }),
  makePhrase("swp007", "Maaf, saya tidak sengaja", "Sorry, I didn't mean to", 1, ["de-escalation"], "Maaf, saya tidak + adverb", [["sengaja", "on purpose"]], { recogniseOnly: false }),
  makePhrase("swp008", "Saya minta maaf", "I apologise", 1, ["de-escalation"], "Saya minta maaf", [], { recogniseOnly: false }),
  makePhrase("swp009", "Tenang, Pak", "Calm down, sir", 2, ["de-escalation"], "Tenang + address", [["tenang", "calm"]], { recogniseOnly: false })
];

/* ------------------------------------------------------------------ */
/* NEW: Money & payments                                               */
/* ------------------------------------------------------------------ */

const moneyWords = [
  makeWord("mw001", "uang", "money", "noun", 1, ["money"]),
  makeWord("mw002", "kembalian", "change (money back)", "noun", 1, ["money"]),
  makeWord("mw003", "uang pas", "exact money", "noun", 2, ["money"]),
  makeWord("mw004", "uang kecil", "small notes / small change", "noun", 2, ["money"]),
  makeWord("mw005", "tunai", "cash", "noun", 1, ["money"]),
  makeWord("mw006", "kartu", "card", "noun", 1, ["money"]),
  makeWord("mw007", "struk", "receipt", "noun", 2, ["money"]),
  makeWord("mw008", "QRIS", "QR code payment", "noun", 2, ["money"], { note: "Indonesia's standard QR payment. Most warungs have a QRIS code." }),
  makeWord("mw009", "ribu", "thousand", "number", 1, ["money"]),
  makeWord("mw010", "juta", "million", "number", 1, ["money"]),
  makeWord("mw011", "ratus", "hundred", "number", 1, ["money"]),
  makeWord("mw012", "setengah", "half", "number", 1, ["money"]),
  makeWord("mw013", "ongkos", "fare / fee", "noun", 2, ["money"]),
  makeWord("mw014", "biaya", "cost / charge", "noun", 2, ["money"]),
  makeWord("mw015", "pajak", "tax", "noun", 2, ["money"]),
  makeWord("mw016", "saldo", "balance (account)", "noun", 3, ["money"]),
  makeWord("mw017", "utang", "debt / owe", "noun", 3, ["money"]),
  makeWord("mw018", "lunas", "paid in full", "adjective", 3, ["money"]),
  makeWord("mw019", "rb", "thousand (written)", "abbreviation", 2, ["money"], { recogniseOnly: true, note: "Prices are written like 50rb = 50,000." }),
  makeWord("mw020", "jt", "million (written)", "abbreviation", 2, ["money"], { recogniseOnly: true, note: "1,5jt = 1.5 million. Indonesia uses a comma for decimals." }),
  makeWord("mw021", "goceng", "five thousand (slang)", "slang", 3, ["money"], { recogniseOnly: true, register: "slang" }),
  makeWord("mw022", "ceban", "ten thousand (slang)", "slang", 3, ["money"], { recogniseOnly: true, register: "slang" }),
  makeWord("mw023", "dua ribu", "two thousand", "number", 1, ["money"]),
  makeWord("mw024", "lima ribu", "five thousand", "number", 1, ["money"]),
  makeWord("mw025", "dua puluh ribu", "twenty thousand", "number", 1, ["money"]),
  makeWord("mw026", "lima puluh ribu", "fifty thousand", "number", 1, ["money"]),
  makeWord("mw027", "dua ratus ribu", "two hundred thousand", "number", 2, ["money"]),
  makeWord("mw028", "lima ratus ribu", "five hundred thousand", "number", 2, ["money"]),
  makeWord("mw029", "satu juta", "one million", "number", 2, ["money"])
];

const moneyPhrases = [
  makePhrase("mp001", "Ada kembalian?", "Do you have change?", 1, ["money"], "Ada + noun?"),
  makePhrase("mp002", "Tidak ada uang kecil", "I don't have small change", 2, ["money"], "Tidak ada + noun"),
  makePhrase("mp003", "Uangnya pas", "It's the exact amount", 2, ["money"], "Noun-nya + adjective"),
  makePhrase("mp004", "Kembaliannya ambil saja", "Keep the change", 2, ["money"], "Noun-nya + ambil saja"),
  makePhrase("mp005", "Bisa pakai QRIS?", "Can I pay with QRIS?", 1, ["money"], "Bisa pakai + method?"),
  makePhrase("mp006", "Bisa transfer?", "Can I pay by bank transfer?", 2, ["money"], "Bisa + verb?"),
  makePhrase("mp007", "Minta struk ya", "Can I have the receipt please?", 2, ["money"], "Minta + noun + ya"),
  makePhrase("mp008", "Totalnya berapa?", "What is the total?", 1, ["money"], "Noun-nya + berapa?"),
  makePhrase("mp009", "Ini uangnya", "Here is the money", 1, ["money"], "Ini + noun-nya"),
  makePhrase("mp010", "ATM terdekat di mana?", "Where is the nearest ATM?", 2, ["money"], "Noun + terdekat di mana?"),
  makePhrase("mp011", "Kartunya ditolak", "The card was declined", 3, ["money"], "Noun-nya + di- + verb", [["ditolak", "rejected"]]),
  makePhrase("mp012", "Ada biaya tambahan?", "Is there an extra fee?", 2, ["money"], "Ada + noun + tambahan?", [["tambahan", "extra"]]),
  makePhrase("mp013", "Saya bayar setengah dulu", "I will pay half first", 2, ["money"], "Saya bayar + amount + dulu"),
  makePhrase("mp014", "Bisa bayar besok?", "Can I pay tomorrow?", 2, ["money"], "Bisa bayar + time?"),
  makePhrase("mp015", "Harganya seratus lima puluh ribu", "The price is one hundred and fifty thousand", 3, ["money", "numbers"], "Harganya + number"),
  makePhrase("mp016", "Dua puluh lima ribu", "Twenty-five thousand", 2, ["money", "numbers"], "Number + ribu")
];

/* ------------------------------------------------------------------ */
/* NEW: Gojek / Grab ride apps                                         */
/* ------------------------------------------------------------------ */

const rideWords = [
  makeWord("rw001", "ojek", "motorbike taxi", "noun", 1, ["ride"]),
  makeWord("rw002", "ojol", "app motorbike taxi", "noun", 2, ["ride"], { note: "Short for 'ojek online' — Gojek, Grab, Maxim." }),
  makeWord("rw003", "aplikasi", "app", "noun", 1, ["ride"]),
  makeWord("rw004", "titik jemput", "pickup point", "noun", 2, ["ride"]),
  makeWord("rw005", "tujuan", "destination", "noun", 2, ["ride"]),
  makeWord("rw006", "bintang", "star (rating)", "noun", 2, ["ride"]),
  makeWord("rw007", "batal", "cancel / cancelled", "verb", 2, ["ride"]),
  makeWord("rw008", "tarif", "fare / rate", "noun", 2, ["ride"]),
  makeWord("rw009", "jas hujan", "raincoat", "noun", 2, ["ride"], { note: "Ojek drivers usually carry a spare one." }),
  makeWord("rw010", "gang", "small lane / alley", "noun", 1, ["ride"], { note: "Many Bali villas are down narrow gangs — cars can't fit." }),
  makeWord("rw011", "posisi", "position / where you are", "noun", 2, ["ride"]),
  makeWord("rw012", "atas nama", "under the name of", "phrase", 2, ["ride"])
];

const ridePhrases = [
  makePhrase("rdp001", "Saya sudah di titik jemput", "I am at the pickup point", 2, ["ride"], "Saya sudah di + place"),
  makePhrase("rdp002", "Saya tunggu di depan", "I will wait out the front", 1, ["ride"], "Saya tunggu di + place"),
  makePhrase("rdp003", "Sesuai aplikasi ya", "As per the app, okay?", 2, ["ride"], "Sesuai + noun", [["sesuai", "according to"]]),
  makePhrase("rdp004", "Bayar tunai ya", "I'll pay cash, okay?", 1, ["ride", "money"], "Bayar + method + ya"),
  makePhrase("rdp005", "Saya pakai baju merah", "I am wearing a red shirt", 2, ["ride"], "Saya pakai + clothing", [["baju", "shirt / top"], ["merah", "red"]]),
  makePhrase("rdp006", "Bisa masuk gang?", "Can you come into the lane?", 2, ["ride"], "Bisa masuk + place?"),
  makePhrase("rdp007", "Mobilnya tidak bisa masuk", "The car cannot get in", 2, ["ride"], "Noun-nya + tidak bisa + verb"),
  makePhrase("rdp008", "Posisi di mana?", "Where are you now?", 1, ["ride"], "Posisi di mana?", [], { note: "What drivers message you when they arrive." }),
  makePhrase("rdp009", "Sudah dekat?", "Are you close?", 1, ["ride"], "Sudah + adjective?"),
  makePhrase("rdp010", "Jangan dibatalkan ya", "Please don't cancel", 2, ["ride"], "Jangan + di- + verb + ya"),
  makePhrase("rdp011", "Ada jas hujan?", "Do you have a raincoat?", 2, ["ride"], "Ada + noun?"),
  makePhrase("rdp012", "Turun di sini saja", "I'll get off here", 1, ["ride"], "Turun di + place + saja", [["turun", "get off / go down"]]),
  makePhrase("rdp013", "Lewat sini lebih cepat", "This way is faster", 2, ["ride"], "Lewat + place + lebih + adjective"),
  makePhrase("rdp014", "Tolong ikuti maps", "Please follow the map", 2, ["ride"], "Tolong + verb + object"),
  makePhrase("rdp015", "Atas nama Tony", "Under the name Tony", 1, ["ride"], "Atas nama + name"),
  makePhrase("rdp016", "Saya kasih bintang lima", "I will give you five stars", 2, ["ride"], "Saya kasih + object", [["kasih", "give"]])
];

/* ------------------------------------------------------------------ */
/* Core word lists per topic (each word appears once)                  */
/* ------------------------------------------------------------------ */

const topicCoreWords = {
  core_basics: [
    ...people.map((p, i) => makeWord(`cwP${i}`, p.idn, p.eng, "pronoun/person", 1, ["core"], p.note ? { note: p.note } : {})),
    ...verbs.map((v, i) => makeWord(`cwV${i}`, v.idn, v.eng, "verb", i < 8 ? 1 : 2, ["verb"])),
    ...adjectives.map((a, i) => makeWord(`cwA${i}`, a.idn, a.eng, "adjective", i < 8 ? 1 : 2, ["adjective"])),
    makeWord("cw001", "di", "in / at / on", "preposition", 1, ["core"]),
    makeWord("cw002", "ke", "to", "preposition", 1, ["core"]),
    makeWord("cw003", "dari", "from", "preposition", 1, ["core"]),
    makeWord("cw004", "dan", "and", "connector", 1, ["core"]),
    makeWord("cw005", "tapi", "but", "connector", 1, ["core"]),
    makeWord("cw006", "atau", "or", "connector", 2, ["core"]),
    makeWord("cw007", "karena", "because", "connector", 2, ["core"]),
    makeWord("cw008", "sudah", "already", "aspect", 1, ["core"]),
    makeWord("cw009", "belum", "not yet", "aspect", 1, ["core"]),
    makeWord("cw010", "sedang", "currently", "aspect", 2, ["core"]),
    makeWord("cw011", "akan", "will", "future marker", 2, ["core"]),
    makeWord("cw012", "mungkin", "maybe", "adverb", 2, ["core"]),
    makeWord("cw013", "tolong", "please (asking for help)", "politeness", 1, ["core"]),
    makeWord("cw014", "maaf", "sorry / excuse me", "politeness", 1, ["core"]),
    makeWord("cw015", "terima kasih", "thank you", "politeness", 1, ["core"]),
    makeWord("cw016", "apa", "what", "question", 1, ["question"]),
    makeWord("cw017", "siapa", "who", "question", 1, ["question"]),
    makeWord("cw018", "kapan", "when", "question", 1, ["question"]),
    makeWord("cw019", "kenapa", "why", "question", 1, ["question"]),
    makeWord("cw020", "bagaimana", "how", "question", 2, ["question"]),
    makeWord("cw021", "berapa", "how much / how many", "question", 1, ["question"]),
    makeWord("cw022", "ya", "yes", "core", 1, ["core"]),
    makeWord("cw023", "tidak", "no / not", "core", 1, ["core"]),
    makeWord("cw024", "ini", "this", "demonstrative", 1, ["core"]),
    makeWord("cw025", "itu", "that", "demonstrative", 1, ["core"]),
    makeWord("cw026", "ada", "there is / have", "core", 1, ["core"]),
    makeWord("cw027", "bisa", "can", "core", 1, ["core"]),
    makeWord("cw028", "mau", "want", "core", 1, ["core"]),
    makeWord("cw029", "perlu", "need", "core", 2, ["core"]),
    makeWord("cw030", "yang", "which / that / the one", "connector", 2, ["core"]),
    makeWord("cw031", "kalau", "if / when", "connector", 2, ["core"]),
    makeWord("cw032", "juga", "also", "adverb", 2, ["core"]),
    // High-frequency everyday words (v3.3) — taught early via the common-words track.
    ...commonWords.map(([idn, eng, type, note, sense], i) => makeWord(`cwC${String(i + 1).padStart(2, "0")}`, idn, eng, type, 1, ["core", "common"], { ...(note ? { note } : {}), ...(sense ? { sense } : {}) }))
  ],
  warung_food: [
    ...foodItems.map((f, i) => makeWord(`fwF${i}`, f.idn, f.eng, "food", 1, ["food"])),
    ...drinks.map((d, i) => makeWord(`fwD${i}`, d.idn, d.eng, "drink", 1, ["drink"])),
    makeWord("fw001", "pedas", "spicy", "adjective", 1, ["food"]),
    makeWord("fw002", "manis", "sweet", "adjective", 2, ["food"]),
    makeWord("fw003", "asin", "salty", "adjective", 2, ["food"]),
    makeWord("fw004", "bungkus", "takeaway", "verb/noun", 2, ["food"]),
    makeWord("fw006", "gula", "sugar", "noun", 1, ["food"]),
    makeWord("fw007", "es", "ice", "noun", 1, ["food"]),
    makeWord("fw008", "makanan", "food", "noun", 1, ["food"]),
    makeWord("fw009", "minuman", "drink", "noun", 1, ["food"]),
    makeWord("fw010", "pesan", "order / message", "verb/noun", 1, ["food"]),
    makeWord("fw011", "kacang", "peanuts / nuts", "noun", 2, ["food"]),
    makeWord("fw012", "sayur", "vegetables", "noun", 2, ["food"]),
    makeWord("fw013", "daging", "meat", "noun", 2, ["food"]),
    makeWord("fw014", "ikan", "fish", "noun", 1, ["food"]),
    makeWord("fw015", "ayam", "chicken", "noun", 1, ["food"]),
    makeWord("fw016", "babi", "pork / pig", "noun", 2, ["food"], { note: "Fine on a menu. As an insult it's very offensive." })
  ],
  transport_driver: [
    makeWord("tw001", "jemput", "pick up", "verb", 2, ["driver"]),
    makeWord("tw002", "antar", "drop off / take", "verb", 2, ["driver"]),
    makeWord("tw003", "lokasi", "location", "noun", 1, ["location"]),
    makeWord("tw004", "alamat", "address", "noun", 2, ["location"]),
    makeWord("tw005", "macet", "traffic jam", "noun/adjective", 2, ["transport"]),
    makeWord("tw006", "langsung", "directly", "adverb", 3, ["transport"]),
    makeWord("tw007", "berangkat", "leave / depart", "verb", 2, ["transport"]),
    makeWord("tw008", "sampai", "arrive / until", "verb", 2, ["transport"]),
    makeWord("tw009", "berhenti", "stop", "verb", 2, ["transport"]),
    makeWord("tw010", "hampir", "almost", "adverb", 2, ["transport"]),
    ...places.map((p, i) => makeWord(`twP${i}`, p.idn, p.eng, "place", 1, ["place"])),
    ...scooterWords
  ],
  villa_staff: [
    makeWord("vw001", "kamar", "room", "noun", 1, ["villa"]),
    makeWord("vw002", "kunci", "key / lock", "noun", 1, ["villa"]),
    makeWord("vw003", "pintu", "door", "noun", 1, ["villa"]),
    makeWord("vw004", "AC", "air conditioner", "noun", 1, ["villa"]),
    makeWord("vw005", "kolam", "pool", "noun", 2, ["villa"]),
    makeWord("vw007", "sampah", "rubbish", "noun", 2, ["villa"]),
    makeWord("vw008", "handuk", "towel", "noun", 1, ["villa"]),
    makeWord("vw009", "seprai", "bed sheet", "noun", 2, ["villa"]),
    makeWord("vw010", "dapur", "kitchen", "noun", 1, ["villa"]),
    makeWord("vw011", "kamar mandi", "bathroom", "noun", 1, ["villa"]),
    makeWord("vw012", "lampu", "light / lamp", "noun", 1, ["villa"]),
    makeWord("vw013", "bersihkan", "clean (something)", "verb", 2, ["villa"]),
    makeWord("vw014", "ganti", "change / replace", "verb", 2, ["villa"]),
    makeWord("vw015", "matikan", "turn off", "verb", 2, ["villa"]),
    makeWord("vw016", "nyalakan", "turn on", "verb", 2, ["villa"]),
    makeWord("vw017", "siapkan", "prepare", "verb", 2, ["villa"]),
    makeWord("vw018", "selesai", "finished / done", "adjective", 1, ["villa"])
  ],
  shopping_bargaining: [
    makeWord("sw001", "harga", "price", "noun", 1, ["shopping"]),
    makeWord("sw005", "jual", "sell", "verb", 2, ["shopping"]),
    makeWord("sw006", "warna", "colour", "noun", 2, ["shopping"]),
    makeWord("sw007", "ukuran", "size", "noun", 2, ["shopping"]),
    makeWord("sw008", "kurang", "less / lower", "verb/adjective", 2, ["shopping"]),
    makeWord("sw009", "toko", "shop", "noun", 1, ["shopping"]),
    makeWord("sw010", "besar", "big", "adjective", 1, ["shopping"]),
    makeWord("sw011", "kecil", "small", "adjective", 1, ["shopping"]),
    makeWord("sw012", "coba", "try", "verb", 2, ["shopping"]),
    makeWord("sw013", "lain", "other / different", "adjective", 2, ["shopping"]),
    makeWord("sw014", "lebih", "more", "adverb", 2, ["shopping"]),
    makeWord("sw015", "terlalu", "too (much)", "adverb", 2, ["shopping"])
  ].map((w) => ({ ...w, id: `shop_${w.id}` })), // keep ids unique vs swearing (sw###)
  problems_help: [
    makeWord("pw001", "masalah", "problem", "noun", 1, ["problem"]),
    makeWord("pw002", "rusak", "broken", "adjective", 1, ["problem"]),
    makeWord("pw003", "mati", "dead / off / not working", "adjective", 1, ["problem"]),
    makeWord("pw004", "bocor", "leaking", "adjective", 2, ["problem"]),
    makeWord("pw005", "hilang", "lost / missing", "adjective", 1, ["problem"]),
    makeWord("pw006", "mampet", "blocked", "adjective", 2, ["problem"]),
    makeWord("pw007", "bantuan", "help (noun)", "noun", 2, ["problem"]),
    makeWord("pw008", "bau", "smell", "noun", 2, ["problem"]),
    makeWord("pw009", "nyamuk", "mosquito", "noun", 1, ["problem"]),
    makeWord("pw010", "semut", "ant", "noun", 2, ["problem"]),
    makeWord("pw011", "listrik", "electricity", "noun", 2, ["problem"]),
    makeWord("pw012", "air panas", "hot water", "noun", 1, ["problem"]),
    makeWord("pw013", "tukang", "tradesman / handyman", "noun", 2, ["problem"]),
    makeWord("pw014", "perbaiki", "fix / repair", "verb", 2, ["problem"]),
    makeWord("pw015", "panggil", "call (someone over)", "verb", 2, ["problem"])
  ],
  time_numbers: [
    ...numbers.map(([idn, eng], i) => makeWord(`nw${i}`, idn, eng, "number", i < 10 ? 1 : 2, ["number"])),
    ...times.map((t, i) => makeWord(`twTime${i}`, t.idn, t.eng, "time", 1, ["time"])),
    makeWord("tn001", "jam", "hour / o'clock", "noun", 1, ["time"]),
    makeWord("tn002", "menit", "minute", "noun", 1, ["time"]),
    makeWord("tn003", "hari", "day", "noun", 1, ["time"]),
    makeWord("tn004", "minggu", "week", "noun", 1, ["time"], { note: "Capitalised, 'Minggu' also means Sunday." }),
    makeWord("tn005", "bulan", "month / moon", "noun", 1, ["time"]),
    makeWord("tn006", "tahun", "year", "noun", 1, ["time"]),
    makeWord("tn007", "pagi", "morning", "noun", 1, ["time"]),
    makeWord("tn008", "siang", "midday", "noun", 1, ["time"]),
    makeWord("tn009", "sore", "afternoon", "noun", 1, ["time"]),
    makeWord("tn010", "malam", "night / evening", "noun", 1, ["time"]),
    makeWord("tn011", "kemarin", "yesterday", "noun", 1, ["time"]),
    makeWord("tn012", "besok", "tomorrow", "noun", 1, ["time"]),
    makeWord("tn013", "sebentar", "a moment", "noun", 1, ["time"])
  ],
  social_smalltalk: [
    makeWord("socw001", "apa kabar", "how are you", "expression", 1, ["social"]),
    makeWord("socw002", "keluarga", "family", "noun", 1, ["family"]),
    makeWord("socw003", "anak", "child", "noun", 1, ["family"]),
    makeWord("socw004", "istri", "wife", "noun", 2, ["family"]),
    makeWord("socw005", "suami", "husband", "noun", 2, ["family"]),
    makeWord("socw006", "pekerjaan", "job", "noun", 2, ["work"]),
    makeWord("socw007", "libur", "holiday / day off", "noun/verb", 2, ["daily"]),
    makeWord("socw008", "cuaca", "weather", "noun", 2, ["weather"]),
    makeWord("socw009", "hujan", "rain", "noun/verb", 2, ["weather"]),
    makeWord("socw010", "suka", "like", "verb", 1, ["social"]),
    makeWord("socw011", "tinggal", "live / stay", "verb", 1, ["social"]),
    makeWord("socw012", "menikah", "married", "verb", 2, ["family"]),
    makeWord("socw013", "indah", "beautiful", "adjective", 2, ["social"]),
    makeWord("socw014", "senang", "happy", "adjective", 1, ["social"]),
    makeWord("socw015", "punya", "have / own", "verb", 1, ["social"])
  ],
  directions_locations: [
    makeWord("dw001", "kiri", "left", "direction", 1, ["direction"]),
    makeWord("dw002", "kanan", "right", "direction", 1, ["direction"]),
    makeWord("dw003", "lurus", "straight", "direction", 1, ["direction"]),
    makeWord("dw004", "belok", "turn", "verb", 1, ["direction"]),
    makeWord("dw005", "depan", "front", "direction", 1, ["direction"]),
    makeWord("dw006", "belakang", "back / behind", "direction", 1, ["direction"]),
    makeWord("dw007", "sebelah", "next to / side", "direction", 2, ["direction"]),
    makeWord("dw008", "seberang", "across / opposite", "direction", 2, ["direction"]),
    makeWord("dw009", "pojok", "corner", "direction", 2, ["direction"]),
    makeWord("dw010", "sini", "here", "direction", 1, ["direction"]),
    makeWord("dw011", "sana", "there", "direction", 1, ["direction"]),
    makeWord("dw012", "situ", "there (near you)", "direction", 2, ["direction"]),
    makeWord("dw013", "atas", "up / above", "direction", 2, ["direction"]),
    makeWord("dw014", "bawah", "down / below", "direction", 2, ["direction"]),
    makeWord("dw015", "samping", "beside", "direction", 2, ["direction"]),
    makeWord("dw016", "jalan raya", "main road", "noun", 2, ["direction"])
  ],
  whatsapp_messages: [
    makeWord("waw002", "balas", "reply", "verb", 2, ["whatsapp"]),
    makeWord("waw003", "foto", "photo", "noun", 1, ["whatsapp"]),
    makeWord("waw005", "kabari", "update / let know", "verb", 2, ["whatsapp"]),
    makeWord("waw006", "telepon", "phone / call", "noun/verb", 1, ["whatsapp"]),
    makeWord("waw007", "terima", "receive", "verb", 2, ["whatsapp"]),
    makeWord("waw008", "cek", "check", "verb", 1, ["whatsapp"])
  ],
  appointments_services: [
    makeWord("appw001", "janji", "appointment / promise", "noun", 2, ["appointment"]),
    makeWord("appw002", "jadwal", "schedule", "noun", 2, ["appointment"]),
    makeWord("appw004", "tersedia", "available", "adjective", 3, ["appointment"]),
    makeWord("appw005", "konfirmasi", "confirmation", "noun/verb", 3, ["appointment"]),
    makeWord("appw006", "pijat", "massage", "noun", 1, ["appointment"]),
    makeWord("appw007", "potong rambut", "haircut", "noun", 2, ["appointment"]),
    makeWord("appw008", "ubah", "change", "verb", 2, ["appointment"]),
    makeWord("appw009", "mulai", "start", "verb", 2, ["appointment"]),
    makeWord("appw010", "terlambat", "late", "adjective", 2, ["appointment"])
  ],
  address_politeness: addressWords,
  emergency_health: emergencyWords,
  road_signs: roadSignWords,
  public_signs: publicSignWords,
  slang_texting: slangWords,
  swearing: swearWords,
  money_payments: moneyWords,
  ride_apps: rideWords
};

/* ------------------------------------------------------------------ */
/* Conversation chains                                                 */
/* ------------------------------------------------------------------ */

const conversations = {
  warung_food: [
    {
      id: "ccFood001",
      title: "Ordering Fried Rice",
      level: 1,
      turns: [
        { speaker: "staff", idn: "Mau pesan apa?", eng: "What would you like to order?" },
        { speaker: "user", idn: "Saya mau nasi goreng", eng: "I want fried rice" },
        { speaker: "staff", idn: "Pedas?", eng: "Spicy?" },
        { speaker: "user", idn: "Sedikit pedas saja", eng: "Just a little spicy" },
        { speaker: "staff", idn: "Minum apa?", eng: "What drink?" },
        { speaker: "user", idn: "Air putih satu", eng: "One water" }
      ]
    },
    {
      id: "ccFood002",
      title: "Asking Recommendation",
      level: 2,
      turns: [
        { speaker: "user", idn: "Yang paling enak apa?", eng: "What is the best?" },
        { speaker: "staff", idn: "Nasi campur enak", eng: "The mixed rice is good" },
        { speaker: "user", idn: "Oke, saya mau nasi campur", eng: "Okay, I want mixed rice" }
      ]
    },
    {
      id: "ccFood003",
      title: "Paying at the Warung",
      level: 1,
      turns: [
        { speaker: "user", idn: "Berapa semuanya?", eng: "How much is everything?" },
        { speaker: "staff", idn: "Empat puluh lima ribu", eng: "Forty-five thousand" },
        { speaker: "user", idn: "Bisa pakai QRIS?", eng: "Can I pay with QRIS?" },
        { speaker: "staff", idn: "Bisa, Pak", eng: "Yes, sir" },
        { speaker: "user", idn: "Terima kasih, enak sekali", eng: "Thank you, it was delicious" }
      ]
    }
  ],
  transport_driver: [
    {
      id: "ccTrans001",
      title: "Arrange Pickup",
      level: 2,
      turns: [
        { speaker: "user", idn: "Bisa jemput kami jam tujuh?", eng: "Can you pick us up at seven?" },
        { speaker: "driver", idn: "Bisa. Lokasinya di mana?", eng: "Sure. Where is the location?" },
        { speaker: "user", idn: "Saya kirim lokasi sekarang", eng: "I will send the location now" },
        { speaker: "driver", idn: "Oke, sampai nanti", eng: "Okay, see you later" }
      ]
    },
    {
      id: "ccTrans002",
      title: "Traffic Delay",
      level: 2,
      turns: [
        { speaker: "driver", idn: "Maaf, jalan macet", eng: "Sorry, the traffic is bad" },
        { speaker: "user", idn: "Tidak apa-apa, hati-hati", eng: "No problem, be careful" },
        { speaker: "driver", idn: "Saya datang sebentar lagi", eng: "I will arrive soon" },
        { speaker: "user", idn: "Baik, saya tunggu", eng: "Okay, I will wait" }
      ]
    },
    {
      id: "ccTrans003",
      title: "Petrol Station",
      level: 2,
      turns: [
        { speaker: "attendant", idn: "Berapa, Pak?", eng: "How much, sir?" },
        { speaker: "user", idn: "Isi penuh", eng: "Fill it up" },
        { speaker: "attendant", idn: "Dua puluh lima ribu", eng: "Twenty-five thousand" },
        { speaker: "user", idn: "Ini uangnya", eng: "Here is the money" }
      ]
    }
  ],
  villa_staff: [
    {
      id: "ccVilla001",
      title: "Arrange Cleaning",
      level: 2,
      turns: [
        { speaker: "staff", idn: "Besok cleaning jam berapa?", eng: "What time is cleaning tomorrow?" },
        { speaker: "user", idn: "Jam sebelas pagi ya", eng: "Eleven in the morning please" },
        { speaker: "staff", idn: "Baik, Pak", eng: "Okay, sir" },
        { speaker: "user", idn: "Terima kasih", eng: "Thank you" }
      ]
    },
    {
      id: "ccVilla002",
      title: "Fix AC",
      level: 2,
      turns: [
        { speaker: "user", idn: "Ada masalah, AC tidak dingin", eng: "There is a problem, the AC is not cold" },
        { speaker: "staff", idn: "Baik, saya cek sekarang", eng: "Okay, I will check now" },
        { speaker: "user", idn: "Tolong kabari saya", eng: "Please update me" }
      ]
    }
  ],
  shopping_bargaining: [
    {
      id: "ccShop001",
      title: "Market Price",
      level: 2,
      turns: [
        { speaker: "user", idn: "Ini berapa?", eng: "How much is this?" },
        { speaker: "seller", idn: "Seratus ribu", eng: "One hundred thousand" },
        { speaker: "user", idn: "Bisa kurang?", eng: "Can you lower the price?" },
        { speaker: "seller", idn: "Bisa sedikit", eng: "A little" },
        { speaker: "user", idn: "Oke, saya mau yang ini", eng: "Okay, I want this one" }
      ]
    },
    {
      id: "ccShop002",
      title: "Saying No to a Hawker",
      level: 1,
      turns: [
        { speaker: "seller", idn: "Mampir dulu, Bos! Murah!", eng: "Come in, boss! Cheap!" },
        { speaker: "user", idn: "Tidak, terima kasih", eng: "No, thank you" },
        { speaker: "seller", idn: "Lihat-lihat saja", eng: "Just have a look" },
        { speaker: "user", idn: "Nanti saya kembali", eng: "I will come back later" }
      ]
    }
  ],
  problems_help: [
    {
      id: "ccProb001",
      title: "Ask for Help",
      level: 2,
      turns: [
        { speaker: "user", idn: "Tolong bantu sekarang", eng: "Please help now" },
        { speaker: "staff", idn: "Ada masalah apa?", eng: "What is the problem?" },
        { speaker: "user", idn: "Air bocor", eng: "Water is leaking" },
        { speaker: "staff", idn: "Saya datang cepat", eng: "I will come quickly" }
      ]
    }
  ],
  social_smalltalk: [
    {
      id: "ccSoc001",
      title: "Friendly Small Talk",
      level: 2,
      turns: [
        { speaker: "local", idn: "Apa kabar?", eng: "How are you?" },
        { speaker: "user", idn: "Baik, terima kasih", eng: "Good, thank you" },
        { speaker: "local", idn: "Sudah lama tinggal di Bali?", eng: "Have you lived in Bali long?" },
        { speaker: "user", idn: "Belum lama", eng: "Not long yet" }
      ]
    },
    {
      id: "ccSoc002",
      title: "Family Chat",
      level: 3,
      turns: [
        { speaker: "local", idn: "Anak kamu berapa?", eng: "How many children do you have?" },
        { speaker: "user", idn: "Saya punya dua anak", eng: "I have two children" },
        { speaker: "local", idn: "Keluarga kamu di Bali?", eng: "Is your family in Bali?" },
        { speaker: "user", idn: "Ya, kami tinggal di Sanur", eng: "Yes, we live in Sanur" }
      ]
    },
    {
      id: "ccSoc003",
      title: "Where Are You Going?",
      level: 1,
      turns: [
        { speaker: "local", idn: "Mau ke mana?", eng: "Where are you going?" },
        { speaker: "user", idn: "Jalan-jalan saja", eng: "Just wandering around" },
        { speaker: "local", idn: "Hati-hati di jalan", eng: "Take care on the road" },
        { speaker: "user", idn: "Terima kasih, Pak", eng: "Thank you, sir" }
      ]
    }
  ],
  whatsapp_messages: [
    {
      id: "ccWa001",
      title: "WhatsApp Update",
      level: 2,
      turns: [
        { speaker: "staff", idn: "Sudah selesai, Pak", eng: "It is finished, sir" },
        { speaker: "user", idn: "Tolong kirim foto", eng: "Please send a photo" },
        { speaker: "staff", idn: "Baik, saya kirim sekarang", eng: "Okay, I will send it now" },
        { speaker: "user", idn: "Terima kasih banyak", eng: "Thank you very much" }
      ]
    }
  ],
  appointments_services: [
    {
      id: "ccApp001",
      title: "Make Appointment",
      level: 3,
      turns: [
        { speaker: "user", idn: "Bisa buat janji besok?", eng: "Can I make an appointment tomorrow?" },
        { speaker: "staff", idn: "Jam berapa?", eng: "What time?" },
        { speaker: "user", idn: "Jam sepuluh pagi", eng: "Ten in the morning" }
      ]
    },
    {
      id: "ccApp002",
      title: "Booking a Massage",
      level: 2,
      turns: [
        { speaker: "staff", idn: "Selamat datang. Mau pijat?", eng: "Welcome. Would you like a massage?" },
        { speaker: "user", idn: "Saya mau pijat satu jam", eng: "I want a one-hour massage" },
        { speaker: "staff", idn: "Bisa sekarang. Silakan masuk", eng: "We can do it now. Please come in" },
        { speaker: "user", idn: "Terima kasih", eng: "Thank you" }
      ]
    }
  ],
  address_politeness: [
    {
      id: "ccAdr001",
      title: "Arriving at a Shop",
      level: 1,
      turns: [
        { speaker: "staff", idn: "Selamat pagi, Pak", eng: "Good morning, sir" },
        { speaker: "user", idn: "Selamat pagi, Mbak", eng: "Good morning (to a young woman)" },
        { speaker: "staff", idn: "Silakan masuk", eng: "Please come in" },
        { speaker: "user", idn: "Terima kasih", eng: "Thank you" }
      ]
    }
  ],
  emergency_health: [
    {
      id: "ccEm001",
      title: "At the Pharmacy",
      level: 2,
      turns: [
        { speaker: "pharmacist", idn: "Ada yang bisa dibantu?", eng: "Can I help you?" },
        { speaker: "user", idn: "Saya sakit perut", eng: "I have a stomach ache" },
        { speaker: "pharmacist", idn: "Sudah berapa lama?", eng: "For how long?" },
        { speaker: "user", idn: "Sejak kemarin", eng: "Since yesterday" },
        { speaker: "pharmacist", idn: "Minum obat ini tiga kali sehari", eng: "Take this medicine three times a day" },
        { speaker: "user", idn: "Baik, terima kasih", eng: "Okay, thank you" }
      ]
    },
    {
      id: "ccEm002",
      title: "Scooter Accident",
      level: 2,
      turns: [
        { speaker: "local", idn: "Pak, tidak apa-apa?", eng: "Sir, are you okay?" },
        { speaker: "user", idn: "Kaki saya sakit", eng: "My leg hurts" },
        { speaker: "local", idn: "Saya panggil ambulans?", eng: "Shall I call an ambulance?" },
        { speaker: "user", idn: "Ya, tolong", eng: "Yes, please" }
      ]
    }
  ],
  money_payments: [
    {
      id: "ccMon001",
      title: "No Small Change",
      level: 2,
      turns: [
        { speaker: "seller", idn: "Lima belas ribu", eng: "Fifteen thousand" },
        { speaker: "user", idn: "Ada kembalian?", eng: "Do you have change?" },
        { speaker: "seller", idn: "Tidak ada uang kecil", eng: "I don't have small change" },
        { speaker: "user", idn: "Bisa pakai QRIS?", eng: "Can I pay with QRIS?" }
      ]
    }
  ],
  ride_apps: [
    {
      id: "ccRide001",
      title: "Gojek Pickup",
      level: 2,
      turns: [
        { speaker: "driver", idn: "Posisi di mana, Pak?", eng: "Where are you, sir?" },
        { speaker: "user", idn: "Saya tunggu di depan", eng: "I will wait out the front" },
        { speaker: "driver", idn: "Atas nama siapa?", eng: "What name is it under?" },
        { speaker: "user", idn: "Atas nama Tony", eng: "Under the name Tony" },
        { speaker: "driver", idn: "Oke, saya sudah dekat", eng: "Okay, I am close" },
        { speaker: "user", idn: "Saya pakai baju merah", eng: "I am wearing a red shirt" }
      ]
    },
    {
      id: "ccRide002",
      title: "Narrow Lane",
      level: 2,
      turns: [
        { speaker: "driver", idn: "Mobilnya tidak bisa masuk gang", eng: "The car can't get into the lane" },
        { speaker: "user", idn: "Saya tunggu di depan", eng: "I will wait out the front" },
        { speaker: "driver", idn: "Oke, terima kasih", eng: "Okay, thank you" }
      ]
    }
  ],
  slang_texting: [
    {
      id: "ccSlang001",
      title: "Casual Chat with a Friend",
      level: 2,
      turns: [
        { speaker: "friend", idn: "Lagi di mana?", eng: "Where are you right now?" },
        { speaker: "user", idn: "Lagi otw", eng: "I'm on my way" },
        { speaker: "friend", idn: "Oke, santai aja", eng: "Okay, no rush" },
        { speaker: "user", idn: "Makasih ya", eng: "Thanks" }
      ]
    }
  ],
  swearing: [
    {
      id: "ccSwear001",
      title: "Calming a Traffic Argument",
      level: 2,
      turns: [
        { speaker: "rider", idn: "Woi, kurang ajar!", eng: "Hey, how rude!" },
        { speaker: "user", idn: "Maaf, saya tidak sengaja", eng: "Sorry, I didn't mean to" },
        { speaker: "rider", idn: "Hati-hati dong!", eng: "Be careful, come on!" },
        { speaker: "user", idn: "Saya minta maaf", eng: "I apologise" }
      ]
    }
  ]
};

/* ------------------------------------------------------------------ */
/* Topics                                                              */
/* ------------------------------------------------------------------ */


/* ------------------------------------------------------------------ */
/* v4.0 — Levels 7–10: basic conversation (about 500 new words).      */
/* Every new word has two example sentences made from simpler words.  */
/* ------------------------------------------------------------------ */

const family_peopleWords = [
  makeWord("fam001", "ayah", "father", "noun", 1, ["v4"], {"sentences": [["Ayah saya tinggal di Perth.", "My father lives in Perth."], ["Ayah dia sudah pulang.", "His father has gone home."]]}),
  makeWord("fam002", "ibu", "mother", "noun", 1, ["v4"], {"sentences": [["Ibu saya suka kopi.", "My mother likes coffee."], ["Ibu dia baik sekali.", "Her mother is very kind."]]}),
  makeWord("fam003", "orang tua", "parents", "noun", 1, ["v4"], {"sentences": [["Orang tua saya datang besok.", "My parents are coming tomorrow."], ["Orang tua dia tinggal di Ubud.", "His parents live in Ubud."]]}),
  makeWord("fam004", "kakak", "older brother / sister", "noun", 1, ["v4"], {"sentences": [["Kakak saya kerja di Jakarta.", "My older sister works in Jakarta."], ["Saya punya dua kakak.", "I have two older siblings."]]}),
  makeWord("fam005", "adik", "younger brother / sister", "noun", 1, ["v4"], {"sentences": [["Adik saya masih kecil.", "My younger brother is still small."], ["Adik dia mau datang.", "Her younger sister wants to come."]]}),
  makeWord("fam006", "kakek", "grandfather", "noun", 1, ["v4"], {"sentences": [["Kakek saya sudah tua.", "My grandfather is old now."], ["Kakek dia tinggal di sini.", "His grandfather lives here."]]}),
  makeWord("fam007", "nenek", "grandmother", "noun", 1, ["v4"], {"sentences": [["Nenek saya suka masak.", "My grandmother likes cooking."], ["Nenek ada di rumah.", "Grandma is at home."]]}),
  makeWord("fam008", "cucu", "grandchild", "noun", 1, ["v4"], {"sentences": [["Nenek punya lima cucu.", "Grandma has five grandchildren."], ["Cucu dia baru lahir.", "Her grandchild was just born."]]}),
  makeWord("fam009", "saudara", "relative / sibling", "noun", 1, ["v4"], {"sentences": [["Saudara saya datang dari Jakarta.", "My relative is coming from Jakarta."], ["Dia saudara saya.", "He is my relative."]]}),
  makeWord("fam010", "sepupu", "cousin", "noun", 1, ["v4"], {"sentences": [["Sepupu saya tinggal di Sanur.", "My cousin lives in Sanur."], ["Saya punya banyak sepupu.", "I have a lot of cousins."]]}),
  makeWord("fam011", "paman", "uncle", "noun", 1, ["v4"], {"sentences": [["Paman saya punya warung.", "My uncle has a warung."], ["Paman dia sopir.", "His uncle is a driver."]]}),
  makeWord("fam012", "bibi", "aunt", "noun", 1, ["v4"], {"sentences": [["Bibi saya suka masak.", "My aunt likes cooking."], ["Bibi dia tinggal dekat sini.", "Her aunt lives near here."]]}),
  makeWord("fam013", "tante", "auntie (casual)", "noun", 1, ["v4"], {"sentences": [["Tante datang hari ini.", "Auntie is coming today."], ["Tante saya baik sekali.", "My auntie is very kind."]]}),
  makeWord("fam014", "om", "uncle (casual)", "noun", 1, ["v4"], {"sentences": [["Om saya punya mobil.", "My uncle has a car."], ["Terima kasih, Om.", "Thank you, uncle."]]}),
  makeWord("fam015", "laki-laki", "man / male", "noun", 1, ["v4"], {"sentences": [["Anak dia laki-laki.", "Her child is a boy."], ["Ada dua laki-laki di depan.", "There are two men out the front."]]}),
  makeWord("fam016", "perempuan", "woman / female", "noun", 1, ["v4"], {"sentences": [["Anak saya perempuan.", "My child is a girl."], ["Dia perempuan yang baik.", "She is a good woman."]]}),
  makeWord("fam017", "pacar", "boyfriend / girlfriend", "noun", 1, ["v4"], {"sentences": [["Pacar saya dari Bali.", "My girlfriend is from Bali."], ["Kamu sudah punya pacar?", "Do you have a boyfriend yet?"]]}),
  makeWord("fam018", "bayi", "baby", "noun", 1, ["v4"], {"sentences": [["Bayi itu sedang tidur.", "The baby is sleeping."], ["Istri saya punya bayi.", "My wife has a baby."]]}),
  makeWord("fam019", "tetangga", "neighbour", "noun", 1, ["v4"], {"sentences": [["Tetangga saya baik sekali.", "My neighbour is very kind."], ["Tetangga kita orang Bali.", "Our neighbour is Balinese."]]}),
  makeWord("fam020", "mertua", "parents-in-law", "noun", 1, ["v4"], {"sentences": [["Mertua saya tinggal di Bali.", "My parents-in-law live in Bali."], ["Mertua dia datang besok.", "Her in-laws are coming tomorrow."]]}),
  makeWord("fam021", "keponakan", "niece / nephew", "noun", 1, ["v4"], {"sentences": [["Keponakan saya masih kecil.", "My nephew is still small."], ["Saya punya tiga keponakan.", "I have three nieces and nephews."]]}),
  makeWord("fam022", "lahir", "born", "verb", 1, ["v4"], {"sentences": [["Saya lahir di Perth.", "I was born in Perth."], ["Anak dia lahir kemarin.", "Her child was born yesterday."]]}),
  makeWord("fam023", "umur", "age", "noun", 1, ["v4"], {"sentences": [["Umur kamu berapa?", "How old are you?"], ["Umur anak saya lima tahun.", "My child is five years old."]]}),
  makeWord("fam024", "tua", "old (people)", "adjective", 1, ["v4"], {"sentences": [["Kakek saya sudah tua.", "My grandfather is old now."], ["Rumah itu sangat tua.", "That house is very old."]]}),
  makeWord("fam025", "muda", "young", "adjective", 1, ["v4"], {"sentences": [["Dia masih muda.", "She is still young."], ["Ibu saya kelihatan muda.", "My mother looks young."]]}),
  makeWord("fam026", "kembar", "twins", "noun", 1, ["v4"], {"sentences": [["Anak dia kembar.", "Her children are twins."], ["Mereka kembar, ya?", "They're twins, right?"]]}),
  makeWord("fam027", "kenal", "know (a person)", "verb", 1, ["v4"], {"sentences": [["Saya kenal dia.", "I know him."], ["Kamu kenal tetangga saya?", "Do you know my neighbour?"]]}),
  makeWord("fam028", "kenalkan", "let me introduce", "verb", 1, ["v4"], {"sentences": [["Kenalkan, ini istri saya.", "Let me introduce my wife."], ["Kenalkan, ini teman saya.", "This is my friend."]]}),
  makeWord("fam029", "mirip", "look like / similar", "adjective", 1, ["v4"], {"sentences": [["Dia mirip ayah dia.", "He looks like his father."], ["Kalian mirip sekali.", "You look very alike."]]}),
  makeWord("fam030", "sayang", "love / dear", "noun", 1, ["v4"], {"sentences": [["Saya sayang keluarga saya.", "I love my family."], ["Ayo makan, sayang.", "Let's eat, dear."]]}),
  makeWord("fam031", "cinta", "love (romantic)", "noun", 1, ["v4"], {"sentences": [["Saya cinta kamu.", "I love you."], ["Mereka cinta Bali.", "They love Bali."]]}),
  makeWord("fam032", "rindu", "miss (someone)", "verb", 1, ["v4"], {"sentences": [["Saya rindu keluarga saya.", "I miss my family."], ["Ibu rindu kamu.", "Mum misses you."]]}),
  makeWord("fam033", "pernikahan", "wedding", "noun", 1, ["v4"], {"sentences": [["Pernikahan dia besok.", "Her wedding is tomorrow."], ["Pernikahan itu sangat ramai.", "The wedding was very busy."]]}),
  makeWord("fam034", "hamil", "pregnant", "adjective", 1, ["v4"], {"sentences": [["Istri saya hamil.", "My wife is pregnant."], ["Dia sedang hamil.", "She is pregnant at the moment."]]}),
  makeWord("fam035", "anak-anak", "children / kids", "noun", 1, ["v4"], {"sentences": [["Anak-anak sedang main.", "The kids are playing."], ["Anak-anak sudah tidur.", "The children are already asleep."]]}),
  makeWord("fam036", "sekolah", "school", "noun", 1, ["v4"], {"sentences": [["Anak saya sudah sekolah.", "My child goes to school now."], ["Sekolah dekat dari rumah.", "The school is close to home."]]}),
  makeWord("fam037", "murid", "student / pupil", "noun", 1, ["v4"], {"sentences": [["Murid itu sangat pintar.", "That student is very clever."], ["Ada banyak murid di sini.", "There are lots of students here."]]}),
  makeWord("fam038", "bersama", "together", "adverb", 1, ["v4"], {"sentences": [["Kita makan bersama, ya.", "Let's eat together."], ["Mereka tinggal bersama.", "They live together."]]}),
  makeWord("fam039", "lajang", "single (not married)", "adjective", 1, ["v4"], {"sentences": [["Saya masih lajang.", "I'm still single."], ["Kakak saya lajang.", "My older sister is single."]]}),
  makeWord("fam040", "cerai", "divorced", "adjective", 1, ["v4"], {"sentences": [["Orang tua dia sudah cerai.", "Her parents are divorced."], ["Dia sudah cerai.", "He's divorced."]]}),
  makeWord("fam041", "main", "play", "verb", 1, ["v4"], {"sentences": [["Anak-anak suka main di pantai.", "The kids like playing at the beach."], ["Ayo main!", "Let's play!"]]}),
  makeWord("fam042", "pintar", "clever / smart", "adjective", 1, ["v4"], {"sentences": [["Anak kamu pintar sekali.", "Your child is very clever."], ["Dia murid yang pintar.", "She's a smart student."]]}),
  makeWord("fam043", "sekali", "very / really (after a word)", "adverb", 1, ["v4"], {"sentences": [["Enak sekali!", "Really delicious!"], ["Ibu saya baik sekali.", "My mother is very kind."]]}),
  makeWord("fam044", "kelihatan", "look / seem", "verb", 1, ["v4"], {"sentences": [["Kamu kelihatan capek.", "You look tired."], ["Dia kelihatan senang.", "She looks happy."]]}),
  makeWord("fam045", "salam", "greetings / regards", "noun", 1, ["v4"], {"sentences": [["Salam untuk keluarga kamu.", "Say hi to your family."], ["Salam dari Australia!", "Greetings from Australia!"]]}),
  makeWord("fam046", "kalian", "you (plural)", "pronoun", 1, ["v4"], {"sentences": [["Kalian dari mana?", "Where are you all from?"], ["Terima kasih, kalian baik sekali.", "Thank you, you're all very kind."]]}),
];
const family_peoplePhrases = [
  makePhrase("famP001", "Saya punya dua anak.", "I have two children.", 1, ["v4"]),
  makePhrase("famP002", "Kamu punya saudara?", "Do you have brothers or sisters?", 1, ["v4"]),
  makePhrase("famP003", "Anak kamu umur berapa?", "How old is your child?", 1, ["v4"]),
  makePhrase("famP004", "Kenalkan, ini keluarga saya.", "Let me introduce my family.", 1, ["v4"]),
  makePhrase("famP005", "Orang tua saya tinggal di Australia.", "My parents live in Australia.", 1, ["v4"]),
  makePhrase("famP006", "Kamu sudah menikah?", "Are you married?", 1, ["v4"]),
  makePhrase("famP007", "Belum, saya masih lajang.", "Not yet, I'm still single.", 1, ["v4"]),
  makePhrase("famP008", "Saya rindu keluarga saya.", "I miss my family.", 1, ["v4"]),
  makePhrase("famP009", "Anak kamu pintar sekali.", "Your child is very clever.", 1, ["v4"]),
  makePhrase("famP010", "Keluarga kamu tinggal di mana?", "Where does your family live?", 1, ["v4"]),
  makePhrase("famP011", "Dia mirip ibunya.", "She looks like her mother.", 1, ["v4"]),
  makePhrase("famP012", "Salam untuk keluarga, ya.", "Say hi to your family.", 1, ["v4"]),
];
const home_houseWords = [
  makeWord("hom001", "ruang tamu", "living room", "noun", 1, ["v4"], {"sentences": [["Tamu ada di ruang tamu.", "The guests are in the living room."], ["Ruang tamu sangat besar.", "The living room is very big."]]}),
  makeWord("hom002", "kamar tidur", "bedroom", "noun", 1, ["v4"], {"sentences": [["Rumah saya punya tiga kamar tidur.", "My house has three bedrooms."], ["Kamar tidur ada di atas.", "The bedroom is upstairs."]]}),
  makeWord("hom003", "teras", "veranda / terrace", "noun", 1, ["v4"], {"sentences": [["Kita minum kopi di teras.", "We drink coffee on the veranda."], ["Teras sangat bersih.", "The terrace is very clean."]]}),
  makeWord("hom004", "taman", "garden / park", "noun", 1, ["v4"], {"sentences": [["Anak-anak main di taman.", "The kids play in the garden."], ["Taman itu indah sekali.", "That garden is really beautiful."]]}),
  makeWord("hom005", "halaman", "yard", "noun", 1, ["v4"], {"sentences": [["Mobil ada di halaman.", "The car is in the yard."], ["Tolong bersihkan halaman.", "Please clean the yard."]]}),
  makeWord("hom006", "lantai", "floor", "noun", 1, ["v4"], {"sentences": [["Lantai masih basah.", "The floor is still wet."], ["Kamar saya di lantai dua.", "My room is on the second floor."]]}),
  makeWord("hom007", "dinding", "wall", "noun", 1, ["v4"], {"sentences": [["Ada foto di dinding.", "There's a photo on the wall."], ["Dinding itu kotor.", "That wall is dirty."]]}),
  makeWord("hom008", "atap", "roof", "noun", 1, ["v4"], {"sentences": [["Atap rumah bocor.", "The roof is leaking."], ["Atap itu sudah tua.", "That roof is old."]]}),
  makeWord("hom009", "jendela", "window", "noun", 1, ["v4"], {"sentences": [["Tolong buka jendela.", "Please open the window."], ["Jendela kamar rusak.", "The bedroom window is broken."]]}),
  makeWord("hom010", "tangga", "stairs", "noun", 1, ["v4"], {"sentences": [["Hati-hati di tangga.", "Be careful on the stairs."], ["Tangga itu licin.", "Those stairs are slippery."]]}),
  makeWord("hom011", "meja", "table", "noun", 1, ["v4"], {"sentences": [["Makanan ada di meja.", "The food is on the table."], ["Meja ini terlalu kecil.", "This table is too small."]]}),
  makeWord("hom012", "kursi", "chair", "noun", 1, ["v4"], {"sentences": [["Silakan duduk di kursi.", "Please sit on the chair."], ["Kita perlu dua kursi lagi.", "We need two more chairs."]]}),
  makeWord("hom013", "tempat tidur", "bed", "noun", 1, ["v4"], {"sentences": [["Tempat tidur ini besar.", "This bed is big."], ["Tolong ganti seprai tempat tidur.", "Please change the bed sheets."]]}),
  makeWord("hom014", "lemari", "cupboard / wardrobe", "noun", 1, ["v4"], {"sentences": [["Handuk ada di lemari.", "The towels are in the cupboard."], ["Lemari itu penuh.", "That wardrobe is full."]]}),
  makeWord("hom015", "kulkas", "fridge", "noun", 1, ["v4"], {"sentences": [["Air ada di kulkas.", "The water is in the fridge."], ["Kulkas mati.", "The fridge isn't working."]]}),
  makeWord("hom016", "kipas angin", "fan", "noun", 1, ["v4"], {"sentences": [["Tolong nyalakan kipas angin.", "Please turn on the fan."], ["Kipas angin rusak.", "The fan is broken."]]}),
  makeWord("hom017", "televisi", "television", "noun", 1, ["v4"], {"sentences": [["Anak-anak suka televisi.", "The kids like TV."], ["Televisi di kamar rusak.", "The TV in the room is broken."]]}),
  makeWord("hom018", "piring", "plate", "noun", 1, ["v4"], {"sentences": [["Tolong ambil dua piring.", "Please get two plates."], ["Piring itu kotor.", "That plate is dirty."]]}),
  makeWord("hom019", "gelas", "glass (for drinking)", "noun", 1, ["v4"], {"sentences": [["Minta satu gelas air.", "A glass of water, please."], ["Gelas ada di dapur.", "The glasses are in the kitchen."]]}),
  makeWord("hom020", "sendok", "spoon", "noun", 1, ["v4"], {"sentences": [["Saya perlu sendok.", "I need a spoon."], ["Sendok ada di meja.", "The spoons are on the table."]]}),
  makeWord("hom021", "garpu", "fork", "noun", 1, ["v4"], {"sentences": [["Minta garpu, ya.", "A fork, please."], ["Garpu ini kotor.", "This fork is dirty."]]}),
  makeWord("hom022", "pisau", "knife", "noun", 1, ["v4"], {"sentences": [["Hati-hati, pisau itu tajam.", "Careful, that knife is sharp."], ["Pisau ada di dapur.", "The knife is in the kitchen."]]}),
  makeWord("hom023", "panci", "pot / saucepan", "noun", 1, ["v4"], {"sentences": [["Panci itu panas.", "That pot is hot."], ["Saya perlu panci besar.", "I need a big pot."]]}),
  makeWord("hom024", "kompor", "stove", "noun", 1, ["v4"], {"sentences": [["Tolong matikan kompor.", "Please turn off the stove."], ["Kompor ada di dapur.", "The stove is in the kitchen."]]}),
  makeWord("hom025", "sabun", "soap", "noun", 1, ["v4"], {"sentences": [["Sabun ada di kamar mandi.", "The soap is in the bathroom."], ["Kita perlu sabun baru.", "We need new soap."]]}),
  makeWord("hom026", "sikat gigi", "toothbrush", "noun", 1, ["v4"], {"sentences": [["Saya lupa sikat gigi.", "I forgot my toothbrush."], ["Sikat gigi ada di kamar mandi.", "The toothbrush is in the bathroom."]]}),
  makeWord("hom027", "bantal", "pillow", "noun", 1, ["v4"], {"sentences": [["Minta satu bantal lagi.", "One more pillow, please."], ["Bantal ini terlalu keras.", "This pillow is too hard."]]}),
  makeWord("hom028", "keras", "hard / loud", "adjective", 1, ["v4"], {"sentences": [["Bantal ini terlalu keras.", "This pillow is too hard."], ["Musik itu terlalu keras.", "That music is too loud."]]}),
  makeWord("hom029", "pecah", "broken / smashed (glass)", "adjective", 1, ["v4"], {"sentences": [["Gelas itu pecah.", "That glass is broken."], ["Hati-hati, ada gelas pecah.", "Careful, there's broken glass."]]}),
  makeWord("hom030", "gas", "gas (for cooking)", "noun", 1, ["v4"], {"sentences": [["Gas habis.", "The gas has run out."], ["Tolong beli gas, ya.", "Please buy gas."]]}),
  makeWord("hom031", "selimut", "blanket", "noun", 1, ["v4"], {"sentences": [["Malam ini dingin, perlu selimut.", "It's cold tonight, I need a blanket."], ["Selimut ada di lemari.", "The blanket is in the wardrobe."]]}),
  makeWord("hom032", "cermin", "mirror", "noun", 1, ["v4"], {"sentences": [["Cermin di kamar mandi pecah.", "The bathroom mirror is broken."], ["Ada cermin besar di kamar.", "There's a big mirror in the room."]]}),
  makeWord("hom033", "keran", "tap", "noun", 1, ["v4"], {"sentences": [["Keran bocor.", "The tap is leaking."], ["Tolong tutup keran.", "Please turn off the tap."]]}),
  makeWord("hom034", "toilet", "toilet", "noun", 1, ["v4"], {"sentences": [["Toilet di mana?", "Where is the toilet?"], ["Toilet mampet.", "The toilet is blocked."]]}),
  makeWord("hom035", "tetangga sebelah", "next-door neighbour", "noun", 1, ["v4"], {"sentences": [["Tetangga sebelah punya anjing.", "The next-door neighbour has a dog."], ["Tetangga sebelah orang baik.", "The next-door neighbour is nice."]]}),
  makeWord("hom036", "pagar", "fence / gate", "noun", 1, ["v4"], {"sentences": [["Tolong tutup pagar.", "Please close the gate."], ["Pagar rumah rusak.", "The house fence is broken."]]}),
  makeWord("hom037", "garasi", "garage", "noun", 1, ["v4"], {"sentences": [["Mobil ada di garasi.", "The car is in the garage."], ["Motor saya di garasi.", "My scooter is in the garage."]]}),
  makeWord("hom038", "luar", "outside", "adverb", 1, ["v4"], {"sentences": [["Anak-anak main di luar.", "The kids are playing outside."], ["Kita makan di luar malam ini.", "We're eating out tonight."]]}),
  makeWord("hom039", "barang", "things / stuff / goods", "noun", 1, ["v4"], {"sentences": [["Barang saya di kamar.", "My things are in the room."], ["Jangan tinggal barang di motor.", "Don't leave things on the scooter."]]}),
  makeWord("hom040", "kos", "boarding house / room for rent", "noun", 1, ["v4"], {"sentences": [["Dia tinggal di kos.", "She lives in a boarding house."], ["Kos itu murah.", "That boarding room is cheap."]]}),
  makeWord("hom041", "kontrak", "lease / rent (a house)", "noun", 1, ["v4"], {"sentences": [["Kontrak rumah satu tahun.", "The house lease is one year."], ["Kontrak saya habis bulan ini.", "My lease ends this month."]]}),
  makeWord("hom042", "habis", "finished / run out", "adjective", 1, ["v4"], {"sentences": [["Gas habis.", "The gas has run out."], ["Air minum habis.", "The drinking water has run out."]]}),
  makeWord("hom043", "pindah", "move (house)", "verb", 1, ["v4"], {"sentences": [["Kami pindah bulan depan.", "We're moving next month."], ["Dia pindah ke Ubud.", "He moved to Ubud."]]}),
  makeWord("hom044", "listrik mati", "power cut", "noun", 1, ["v4"], {"sentences": [["Listrik mati lagi.", "The power is out again."], ["Kalau listrik mati, telepon saya.", "If the power goes out, call me."]]}),
  makeWord("hom045", "basah", "wet", "adjective", 1, ["v4"], {"sentences": [["Lantai basah, hati-hati.", "The floor is wet, be careful."], ["Handuk masih basah.", "The towel is still wet."]]}),
  makeWord("hom046", "kering", "dry", "adjective", 1, ["v4"], {"sentences": [["Baju sudah kering.", "The clothes are dry."], ["Handuk sudah kering.", "The towel is dry now."]]}),
  makeWord("hom047", "baju", "clothes / shirt", "noun", 1, ["v4"], {"sentences": [["Baju saya kotor.", "My clothes are dirty."], ["Tolong cuci baju saya.", "Please wash my clothes."]]}),
  makeWord("hom048", "cuci", "wash", "verb", 1, ["v4"], {"sentences": [["Tolong cuci piring.", "Please wash the dishes."], ["Saya cuci baju hari ini.", "I'm washing clothes today."]]}),
  makeWord("hom049", "sapu", "sweep / broom", "verb", 1, ["v4"], {"sentences": [["Tolong sapu lantai.", "Please sweep the floor."], ["Sapu ada di belakang.", "The broom is out the back."]]}),
  makeWord("hom050", "rapi", "tidy / neat", "adjective", 1, ["v4"], {"sentences": [["Kamar kamu rapi sekali.", "Your room is really tidy."], ["Tolong buat rapi, ya.", "Please make it tidy."]]}),
  makeWord("hom051", "buat", "make", "verb", 1, ["v4"], {"sentences": [["Saya buat kopi.", "I'm making coffee."], ["Ibu buat nasi goreng.", "Mum is making fried rice."]]}),
];
const home_housePhrases = [
  makePhrase("homP001", "Rumah saya dekat pantai.", "My house is near the beach.", 1, ["v4"]),
  makePhrase("homP002", "Kamar tidur ada di atas.", "The bedroom is upstairs.", 1, ["v4"]),
  makePhrase("homP003", "Tolong buka jendela.", "Please open the window.", 1, ["v4"]),
  makePhrase("homP004", "Air di kulkas, ya.", "The water's in the fridge.", 1, ["v4"]),
  makePhrase("homP005", "Tolong matikan kipas angin.", "Please turn off the fan.", 1, ["v4"]),
  makePhrase("homP006", "Gas habis, kita perlu beli.", "The gas has run out, we need to buy some.", 1, ["v4"]),
  makePhrase("homP007", "Kami pindah bulan depan.", "We're moving next month.", 1, ["v4"]),
  makePhrase("homP008", "Tolong cuci piring, ya.", "Please wash the dishes.", 1, ["v4"]),
  makePhrase("homP009", "Kamar kamu rapi sekali.", "Your room is really tidy.", 1, ["v4"]),
  makePhrase("homP010", "Atap rumah bocor lagi.", "The roof is leaking again.", 1, ["v4"]),
  makePhrase("homP011", "Silakan duduk di sini.", "Please sit here.", 1, ["v4"]),
  makePhrase("homP012", "Tolong tutup pagar.", "Please close the gate.", 1, ["v4"]),
];
const daily_routineWords = [
  makeWord("day001", "bangun", "wake up / get up", "verb", 1, ["v4"], {"sentences": [["Saya bangun jam enam.", "I get up at six."], ["Kamu sudah bangun?", "Are you awake yet?"]]}),
  makeWord("day002", "mandi", "shower / bathe", "verb", 1, ["v4"], {"sentences": [["Saya mau mandi dulu.", "I want to shower first."], ["Anak-anak sudah mandi.", "The kids have had their bath."]]}),
  makeWord("day003", "gosok gigi", "brush (your) teeth", "verb", 1, ["v4"], {"sentences": [["Jangan lupa gosok gigi.", "Don't forget to brush your teeth."], ["Saya gosok gigi sebelum tidur.", "I brush my teeth before bed."]]}),
  makeWord("day004", "sarapan", "breakfast", "noun", 1, ["v4"], {"sentences": [["Saya sarapan jam tujuh.", "I have breakfast at seven."], ["Sarapan sudah siap.", "Breakfast is ready."]]}),
  makeWord("day005", "makan siang", "lunch", "noun", 1, ["v4"], {"sentences": [["Kita makan siang di warung.", "We have lunch at a warung."], ["Makan siang jam berapa?", "What time is lunch?"]]}),
  makeWord("day006", "makan malam", "dinner", "noun", 1, ["v4"], {"sentences": [["Makan malam sudah siap.", "Dinner is ready."], ["Ayo makan malam bersama.", "Let's have dinner together."]]}),
  makeWord("day007", "masak", "cook", "verb", 1, ["v4"], {"sentences": [["Saya suka masak.", "I like cooking."], ["Ibu sedang masak di dapur.", "Mum is cooking in the kitchen."]]}),
  makeWord("day008", "bawa", "bring / carry", "verb", 1, ["v4"], {"sentences": [["Jangan lupa bawa kunci.", "Don't forget to bring the keys."], ["Saya bawa air minum.", "I'm bringing drinking water."]]}),
  makeWord("day009", "lupa", "forget", "verb", 1, ["v4"], {"sentences": [["Saya lupa nama dia.", "I forgot his name."], ["Jangan lupa kunci, ya.", "Don't forget the keys."]]}),
  makeWord("day010", "ingat", "remember", "verb", 1, ["v4"], {"sentences": [["Kamu ingat saya?", "Do you remember me?"], ["Saya tidak ingat.", "I don't remember."]]}),
  makeWord("day011", "duduk", "sit", "verb", 1, ["v4"], {"sentences": [["Silakan duduk.", "Please sit down."], ["Saya duduk di teras.", "I'm sitting on the veranda."]]}),
  makeWord("day012", "berdiri", "stand", "verb", 1, ["v4"], {"sentences": [["Dia berdiri di depan.", "He's standing out the front."], ["Jangan berdiri di sana.", "Don't stand there."]]}),
  makeWord("day013", "jalan kaki", "walk / on foot", "verb", 1, ["v4"], {"sentences": [["Saya jalan kaki ke pantai.", "I walk to the beach."], ["Jalan kaki lima menit.", "It's a five-minute walk."]]}),
  makeWord("day014", "olahraga", "exercise / sport", "noun", 1, ["v4"], {"sentences": [["Saya olahraga setiap pagi.", "I exercise every morning."], ["Olahraga apa yang kamu suka?", "What sport do you like?"]]}),
  makeWord("day015", "berenang", "swim", "verb", 1, ["v4"], {"sentences": [["Kita berenang di pantai.", "We swim at the beach."], ["Anak-anak suka berenang.", "The kids love swimming."]]}),
  makeWord("day016", "istirahat", "rest / break", "verb", 1, ["v4"], {"sentences": [["Saya mau istirahat dulu.", "I want to rest first."], ["Kita istirahat sebentar.", "Let's take a short break."]]}),
  makeWord("day017", "belanja", "go shopping", "verb", 1, ["v4"], {"sentences": [["Saya belanja di pasar.", "I shop at the market."], ["Ibu pergi belanja.", "Mum has gone shopping."]]}),
  makeWord("day018", "setiap", "every", "adverb", 1, ["v4"], {"sentences": [["Saya minum kopi setiap pagi.", "I drink coffee every morning."], ["Dia datang setiap hari.", "She comes every day."]]}),
  makeWord("day019", "biasanya", "usually", "adverb", 1, ["v4"], {"sentences": [["Biasanya saya bangun jam enam.", "I usually get up at six."], ["Biasanya dia pulang jam lima.", "He usually gets home at five."]]}),
  makeWord("day020", "kadang-kadang", "sometimes", "adverb", 1, ["v4"], {"sentences": [["Kadang-kadang saya masak.", "Sometimes I cook."], ["Kadang-kadang hujan sore.", "Sometimes it rains in the afternoon."]]}),
  makeWord("day021", "selalu", "always", "adverb", 1, ["v4"], {"sentences": [["Dia selalu datang tepat waktu.", "She always comes on time."], ["Saya selalu minum kopi pagi.", "I always drink coffee in the morning."]]}),
  makeWord("day022", "jarang", "rarely", "adverb", 1, ["v4"], {"sentences": [["Saya jarang masak.", "I rarely cook."], ["Dia jarang datang ke sini.", "He rarely comes here."]]}),
  makeWord("day023", "tidak pernah", "never", "adverb", 1, ["v4"], {"sentences": [["Saya tidak pernah ke Jakarta.", "I've never been to Jakarta."], ["Dia tidak pernah lupa.", "She never forgets."]]}),
  makeWord("day024", "pernah", "ever / have been", "adverb", 1, ["v4"], {"sentences": [["Kamu pernah ke Ubud?", "Have you ever been to Ubud?"], ["Saya pernah makan durian.", "I've eaten durian before."]]}),
  makeWord("day025", "tepat waktu", "on time", "adverb", 1, ["v4"], {"sentences": [["Tolong datang tepat waktu.", "Please come on time."], ["Sopir selalu tepat waktu.", "The driver is always on time."]]}),
  makeWord("day026", "pagi-pagi", "early in the morning", "adverb", 1, ["v4"], {"sentences": [["Saya berangkat pagi-pagi.", "I leave early in the morning."], ["Pasar ramai pagi-pagi.", "The market is busy early in the morning."]]}),
  makeWord("day027", "tengah malam", "midnight", "noun", 1, ["v4"], {"sentences": [["Dia pulang tengah malam.", "He came home at midnight."], ["Jangan telepon tengah malam.", "Don't call at midnight."]]}),
  makeWord("day028", "hari ini", "today", "noun", 1, ["v4"], {"sentences": [["Hari ini saya libur.", "Today I'm off."], ["Hari ini panas sekali.", "It's really hot today."]]}),
  makeWord("day029", "sebelum", "before", "conjunction", 1, ["v4"], {"sentences": [["Cuci tangan sebelum makan.", "Wash your hands before eating."], ["Saya mandi sebelum tidur.", "I shower before bed."]]}),
  makeWord("day030", "setelah", "after", "conjunction", 1, ["v4"], {"sentences": [["Setelah makan, kita jalan-jalan.", "After eating, we'll go for a walk."], ["Saya telepon setelah sampai.", "I'll call after I arrive."]]}),
  makeWord("day031", "lalu", "then", "conjunction", 1, ["v4"], {"sentences": [["Saya mandi, lalu sarapan.", "I shower, then have breakfast."], ["Belok kiri, lalu lurus.", "Turn left, then go straight."]]}),
  makeWord("day032", "jalan-jalan", "go out / go for a walk", "verb", 1, ["v4"], {"sentences": [["Kita jalan-jalan ke pantai.", "Let's go out to the beach."], ["Saya suka jalan-jalan sore.", "I like going for a walk in the afternoon."]]}),
  makeWord("day033", "nonton", "watch (TV / a film)", "verb", 1, ["v4"], {"sentences": [["Kita nonton film malam ini.", "We're watching a film tonight."], ["Anak-anak suka nonton televisi.", "The kids like watching TV."]]}),
  makeWord("day034", "film", "film / movie", "noun", 1, ["v4"], {"sentences": [["Film itu bagus.", "That film is good."], ["Kamu suka film apa?", "What films do you like?"]]}),
  makeWord("day035", "baca", "read", "verb", 1, ["v4"], {"sentences": [["Saya suka baca buku.", "I like reading books."], ["Tolong baca ini.", "Please read this."]]}),
  makeWord("day036", "buku", "book", "noun", 1, ["v4"], {"sentences": [["Buku itu bagus sekali.", "That book is really good."], ["Buku saya hilang.", "My book is lost."]]}),
  makeWord("day037", "tulis", "write", "verb", 1, ["v4"], {"sentences": [["Tolong tulis nama kamu.", "Please write your name."], ["Saya tulis di sini.", "I'll write it here."]]}),
  makeWord("day038", "dengar", "hear / listen", "verb", 1, ["v4"], {"sentences": [["Saya tidak dengar.", "I didn't hear."], ["Kamu dengar itu?", "Did you hear that?"]]}),
  makeWord("day039", "musik", "music", "noun", 1, ["v4"], {"sentences": [["Saya suka musik Bali.", "I like Balinese music."], ["Musik itu terlalu keras.", "That music is too loud."]]}),
  makeWord("day040", "bagus", "good / nice", "adjective", 1, ["v4"], {"sentences": [["Rumah kamu bagus.", "Your house is nice."], ["Bagus sekali!", "Very good!"]]}),
  makeWord("day041", "lapar", "hungry", "adjective", 1, ["v4"], {"sentences": [["Saya lapar.", "I'm hungry."], ["Anak-anak sudah lapar.", "The kids are hungry now."]]}),
  makeWord("day042", "haus", "thirsty", "adjective", 1, ["v4"], {"sentences": [["Saya haus, minta air.", "I'm thirsty, some water please."], ["Kamu haus?", "Are you thirsty?"]]}),
  makeWord("day043", "ngantuk", "sleepy", "adjective", 1, ["v4"], {"sentences": [["Saya ngantuk sekali.", "I'm really sleepy."], ["Dia sudah ngantuk.", "She's sleepy now."]]}),
  makeWord("day044", "cuci tangan", "wash (your) hands", "verb", 1, ["v4"], {"sentences": [["Cuci tangan dulu, ya.", "Wash your hands first."], ["Anak-anak sudah cuci tangan.", "The kids have washed their hands."]]}),
];
const daily_routinePhrases = [
  makePhrase("dayP001", "Saya bangun jam enam pagi.", "I get up at six in the morning.", 1, ["v4"]),
  makePhrase("dayP002", "Sudah sarapan?", "Have you had breakfast?", 1, ["v4"]),
  makePhrase("dayP003", "Saya mau mandi dulu.", "I want to shower first.", 1, ["v4"]),
  makePhrase("dayP004", "Biasanya saya olahraga pagi.", "I usually exercise in the morning.", 1, ["v4"]),
  makePhrase("dayP005", "Kamu pernah ke Ubud?", "Have you ever been to Ubud?", 1, ["v4"]),
  makePhrase("dayP006", "Saya lupa, maaf.", "I forgot, sorry.", 1, ["v4"]),
  makePhrase("dayP007", "Hari ini saya santai saja.", "Today I'm just relaxing.", 1, ["v4"]),
  makePhrase("dayP008", "Saya capek, mau istirahat.", "I'm tired, I want to rest.", 1, ["v4"]),
  makePhrase("dayP009", "Ayo jalan-jalan ke pantai.", "Let's go out to the beach.", 1, ["v4"]),
  makePhrase("dayP010", "Jangan lupa, ya.", "Don't forget, OK?", 1, ["v4"]),
  makePhrase("dayP011", "Saya lapar, ayo makan.", "I'm hungry, let's eat.", 1, ["v4"]),
  makePhrase("dayP012", "Makan malam jam berapa?", "What time is dinner?", 1, ["v4"]),
  makePhrase("dayP013", "Saya jarang masak di rumah.", "I rarely cook at home.", 1, ["v4"]),
];
const work_jobsWords = [
  makeWord("wrk001", "kantor", "office", "noun", 1, ["v4"], {"sentences": [["Saya kerja di kantor.", "I work in an office."], ["Kantor dia dekat pantai.", "Her office is near the beach."]]}),
  makeWord("wrk002", "teman kerja", "colleague", "noun", 1, ["v4"], {"sentences": [["Teman kerja saya dari Jawa.", "My colleague is from Java."], ["Saya makan siang dengan teman kerja.", "I have lunch with colleagues."]]}),
  makeWord("wrk003", "gaji", "salary / wages", "noun", 1, ["v4"], {"sentences": [["Gaji dia kecil.", "His salary is small."], ["Saya dapat gaji setiap bulan.", "I get paid every month."]]}),
  makeWord("wrk004", "rapat", "meeting", "noun", 1, ["v4"], {"sentences": [["Saya ada rapat jam sepuluh.", "I have a meeting at ten."], ["Rapat sudah selesai.", "The meeting is finished."]]}),
  makeWord("wrk005", "tugas", "task / job to do", "noun", 1, ["v4"], {"sentences": [["Tugas saya banyak hari ini.", "I have lots of tasks today."], ["Ini tugas kamu, ya.", "This is your task, OK?"]]}),
  makeWord("wrk006", "proyek", "project", "noun", 1, ["v4"], {"sentences": [["Proyek ini besar.", "This project is big."], ["Proyek itu sudah selesai.", "That project is finished."]]}),
  makeWord("wrk007", "usaha", "business / effort", "noun", 1, ["v4"], {"sentences": [["Dia punya usaha kecil.", "She has a small business."], ["Usaha saya di Bali.", "My business is in Bali."]]}),
  makeWord("wrk008", "bisnis", "business", "noun", 1, ["v4"], {"sentences": [["Bisnis kamu apa?", "What's your business?"], ["Bisnis dia bagus.", "His business is doing well."]]}),
  makeWord("wrk009", "pelanggan", "customer", "noun", 1, ["v4"], {"sentences": [["Pelanggan sudah datang.", "The customer has arrived."], ["Pelanggan kami dari Australia.", "Our customers are from Australia."]]}),
  makeWord("wrk010", "karyawan", "employee / staff", "noun", 1, ["v4"], {"sentences": [["Dia karyawan hotel.", "He's a hotel employee."], ["Kami punya lima karyawan.", "We have five staff."]]}),
  makeWord("wrk011", "guru", "teacher", "noun", 1, ["v4"], {"sentences": [["Ibu saya guru.", "My mother is a teacher."], ["Guru itu baik sekali.", "That teacher is very kind."]]}),
  makeWord("wrk012", "koki", "chef / cook", "noun", 1, ["v4"], {"sentences": [["Dia koki di restoran.", "He's a chef at a restaurant."], ["Koki itu masak enak sekali.", "That chef cooks really well."]]}),
  makeWord("wrk013", "petani", "farmer", "noun", 1, ["v4"], {"sentences": [["Kakek saya petani.", "My grandfather is a farmer."], ["Petani kerja di sawah.", "Farmers work in the rice fields."]]}),
  makeWord("wrk014", "sawah", "rice field", "noun", 1, ["v4"], {"sentences": [["Sawah itu indah sekali.", "That rice field is really beautiful."], ["Rumah saya dekat sawah.", "My house is near the rice fields."]]}),
  makeWord("wrk015", "nelayan", "fisherman", "noun", 1, ["v4"], {"sentences": [["Ayah dia nelayan.", "His father is a fisherman."], ["Nelayan pergi pagi-pagi.", "Fishermen go out early in the morning."]]}),
  makeWord("wrk016", "pengusaha", "businessperson", "noun", 1, ["v4"], {"sentences": [["Dia pengusaha dari Jakarta.", "She's a businessperson from Jakarta."], ["Paman saya pengusaha.", "My uncle is a businessman."]]}),
  makeWord("wrk017", "pemilik", "owner", "noun", 1, ["v4"], {"sentences": [["Saya pemilik villa ini.", "I'm the owner of this villa."], ["Pemilik warung baik sekali.", "The warung owner is very kind."]]}),
  makeWord("wrk018", "manajer", "manager", "noun", 1, ["v4"], {"sentences": [["Manajer hotel ada di kantor.", "The hotel manager is in the office."], ["Saya mau bicara dengan manajer.", "I want to talk to the manager."]]}),
  makeWord("wrk019", "bicara", "talk / speak", "verb", 1, ["v4"], {"sentences": [["Bisa bicara pelan-pelan?", "Can you speak slowly?"], ["Saya mau bicara dengan bos.", "I want to talk to the boss."]]}),
  makeWord("wrk020", "pelan-pelan", "slowly", "adverb", 1, ["v4"], {"sentences": [["Tolong bicara pelan-pelan.", "Please speak slowly."], ["Pelan-pelan saja.", "Just take it slowly."]]}),
  makeWord("wrk021", "sibuk", "busy", "adjective", 1, ["v4"], {"sentences": [["Saya sibuk hari ini.", "I'm busy today."], ["Kantor sangat sibuk.", "The office is very busy."]]}),
  makeWord("wrk022", "lembur", "overtime", "noun", 1, ["v4"], {"sentences": [["Saya lembur malam ini.", "I'm working overtime tonight."], ["Kalau lembur, dapat uang lagi?", "If I do overtime, do I get extra money?"]]}),
  makeWord("wrk023", "cuti", "leave / time off", "noun", 1, ["v4"], {"sentences": [["Saya cuti minggu depan.", "I'm on leave next week."], ["Dia sedang cuti.", "She's on leave."]]}),
  makeWord("wrk024", "pensiun", "retired", "adjective", 1, ["v4"], {"sentences": [["Ayah saya sudah pensiun.", "My father is retired."], ["Saya pensiun di Bali.", "I'm retired in Bali."]]}),
  makeWord("wrk025", "melamar", "apply (for a job)", "verb", 1, ["v4"], {"sentences": [["Dia melamar kerja di hotel.", "She applied for a job at a hotel."], ["Saya mau melamar kerja.", "I want to apply for a job."]]}),
  makeWord("wrk026", "lowongan", "job vacancy", "noun", 1, ["v4"], {"sentences": [["Ada lowongan di restoran.", "There's a vacancy at the restaurant."], ["Lowongan itu untuk koki.", "That vacancy is for a cook."]]}),
  makeWord("wrk027", "pengalaman", "experience", "noun", 1, ["v4"], {"sentences": [["Kamu punya pengalaman?", "Do you have experience?"], ["Dia punya banyak pengalaman.", "He has a lot of experience."]]}),
  makeWord("wrk028", "bahasa Inggris", "English (language)", "noun", 1, ["v4"], {"sentences": [["Dia bisa bahasa Inggris.", "She can speak English."], ["Bahasa Inggris saya baik.", "My English is good."]]}),
  makeWord("wrk029", "bahasa Indonesia", "Indonesian (language)", "noun", 1, ["v4"], {"sentences": [["Saya belajar bahasa Indonesia.", "I'm learning Indonesian."], ["Bahasa Indonesia tidak susah.", "Indonesian isn't hard."]]}),
  makeWord("wrk030", "pelajari", "learn (something)", "verb", 1, ["v4"], {"sentences": [["Saya mau pelajari bahasa Indonesia.", "I want to learn Indonesian."], ["Kamu mau pelajari apa?", "What do you want to learn?"]]}),
  makeWord("wrk031", "komputer", "computer", "noun", 1, ["v4"], {"sentences": [["Komputer saya rusak.", "My computer is broken."], ["Saya kerja dengan komputer.", "I work on a computer."]]}),
  makeWord("wrk032", "internet", "internet", "noun", 1, ["v4"], {"sentences": [["Internet di sini lambat.", "The internet here is slow."], ["Internet mati lagi.", "The internet is down again."]]}),
  makeWord("wrk033", "lambat", "slow", "adjective", 1, ["v4"], {"sentences": [["Internet lambat sekali.", "The internet is really slow."], ["Sopir itu lambat.", "That driver is slow."]]}),
  makeWord("wrk034", "email", "email", "noun", 1, ["v4"], {"sentences": [["Saya kirim email nanti.", "I'll send an email later."], ["Kamu sudah cek email?", "Have you checked your email?"]]}),
  makeWord("wrk035", "kontrak kerja", "work contract", "noun", 1, ["v4"], {"sentences": [["Kontrak kerja saya satu tahun.", "My work contract is one year."], ["Tolong baca kontrak kerja ini.", "Please read this work contract."]]}),
  makeWord("wrk036", "izin", "permission / permit", "noun", 1, ["v4"], {"sentences": [["Saya perlu izin kerja.", "I need a work permit."], ["Minta izin dulu, ya.", "Ask permission first."]]}),
  makeWord("wrk037", "visa", "visa", "noun", 1, ["v4"], {"sentences": [["Visa saya habis bulan depan.", "My visa runs out next month."], ["Saya perlu visa baru.", "I need a new visa."]]}),
  makeWord("wrk038", "berhasil", "succeed / successful", "verb", 1, ["v4"], {"sentences": [["Proyek itu berhasil.", "That project was a success."], ["Selamat, kamu berhasil!", "Congratulations, you did it!"]]}),
  makeWord("wrk039", "gagal", "fail", "verb", 1, ["v4"], {"sentences": [["Rencana itu gagal.", "That plan failed."], ["Saya gagal lagi.", "I failed again."]]}),
  makeWord("wrk040", "rajin", "hardworking / diligent", "adjective", 1, ["v4"], {"sentences": [["Karyawan itu rajin sekali.", "That employee is very hardworking."], ["Dia murid yang rajin.", "She's a diligent student."]]}),
  makeWord("wrk041", "malas", "lazy", "adjective", 1, ["v4"], {"sentences": [["Saya malas hari ini.", "I feel lazy today."], ["Jangan malas, ya.", "Don't be lazy."]]}),
  makeWord("wrk042", "uang lembur", "overtime pay", "noun", 1, ["v4"], {"sentences": [["Kami bayar uang lembur besok.", "We pay the overtime tomorrow."], ["Berapa uang lembur?", "How much is the overtime pay?"]]}),
  makeWord("wrk043", "profesi", "profession", "noun", 1, ["v4"], {"sentences": [["Profesi kamu apa?", "What's your profession?"], ["Profesi dia dokter.", "Her profession is doctor."]]}),
];
const work_jobsPhrases = [
  makePhrase("wrkP001", "Kamu kerja di mana?", "Where do you work?", 1, ["v4"]),
  makePhrase("wrkP002", "Saya kerja di hotel.", "I work at a hotel.", 1, ["v4"]),
  makePhrase("wrkP003", "Pekerjaan kamu apa?", "What do you do for work?", 1, ["v4"]),
  makePhrase("wrkP004", "Saya sudah pensiun.", "I'm retired.", 1, ["v4"]),
  makePhrase("wrkP005", "Saya sibuk hari ini.", "I'm busy today.", 1, ["v4"]),
  makePhrase("wrkP006", "Bisa bicara pelan-pelan?", "Can you speak slowly?", 1, ["v4"]),
  makePhrase("wrkP007", "Dia rajin sekali.", "He's very hardworking.", 1, ["v4"]),
  makePhrase("wrkP008", "Saya punya usaha kecil.", "I have a small business.", 1, ["v4"]),
  makePhrase("wrkP009", "Ada lowongan kerja?", "Are there any job vacancies?", 1, ["v4"]),
  makePhrase("wrkP010", "Kamu bisa bahasa Inggris?", "Can you speak English?", 1, ["v4"]),
  makePhrase("wrkP011", "Saya belajar bahasa Indonesia.", "I'm learning Indonesian.", 1, ["v4"]),
  makePhrase("wrkP012", "Internet mati lagi.", "The internet is down again.", 1, ["v4"]),
  makePhrase("wrkP013", "Saya mau bicara dengan manajer.", "I'd like to talk to the manager.", 1, ["v4"]),
];
const plans_timeWords = [
  makeWord("pln001", "rencana", "plan", "noun", 1, ["v4"], {"sentences": [["Rencana kamu apa besok?", "What's your plan for tomorrow?"], ["Rencana kita berubah.", "Our plans have changed."]]}),
  makeWord("pln002", "berubah", "change (become different)", "verb", 1, ["v4"], {"sentences": [["Jadwal berubah.", "The schedule has changed."], ["Rencana saya berubah.", "My plan changed."]]}),
  makeWord("pln003", "ingin", "want / wish", "verb", 1, ["v4"], {"sentences": [["Saya ingin ke Lombok.", "I want to go to Lombok."], ["Dia ingin belajar masak.", "She wants to learn to cook."]]}),
  makeWord("pln004", "minggu depan", "next week", "noun", 1, ["v4"], {"sentences": [["Saya pulang minggu depan.", "I'm going home next week."], ["Minggu depan kita libur.", "Next week we're off."]]}),
  makeWord("pln005", "bulan depan", "next month", "noun", 1, ["v4"], {"sentences": [["Kami pindah bulan depan.", "We're moving next month."], ["Bulan depan saya ke Jakarta.", "Next month I'm going to Jakarta."]]}),
  makeWord("pln006", "tahun depan", "next year", "noun", 1, ["v4"], {"sentences": [["Tahun depan saya mau ke Bali lagi.", "Next year I want to come to Bali again."], ["Dia menikah tahun depan.", "She's getting married next year."]]}),
  makeWord("pln007", "minggu lalu", "last week", "noun", 1, ["v4"], {"sentences": [["Minggu lalu saya sakit.", "Last week I was sick."], ["Dia datang minggu lalu.", "He came last week."]]}),
  makeWord("pln008", "bulan lalu", "last month", "noun", 1, ["v4"], {"sentences": [["Saya pindah bulan lalu.", "I moved last month."], ["Bulan lalu banyak hujan.", "It rained a lot last month."]]}),
  makeWord("pln009", "tahun lalu", "last year", "noun", 1, ["v4"], {"sentences": [["Tahun lalu saya ke Bali.", "Last year I came to Bali."], ["Dia lahir tahun lalu.", "She was born last year."]]}),
  makeWord("pln010", "lusa", "the day after tomorrow", "noun", 1, ["v4"], {"sentences": [["Saya pulang lusa.", "I'm going home the day after tomorrow."], ["Kita bertemu lusa, ya.", "Let's meet the day after tomorrow."]]}),
  makeWord("pln011", "bertemu", "meet", "verb", 1, ["v4"], {"sentences": [["Kita bertemu di kafe.", "Let's meet at the café."], ["Senang bertemu kamu.", "Nice to meet you."]]}),
  makeWord("pln012", "kafe", "café", "noun", 1, ["v4"], {"sentences": [["Ada kafe bagus dekat sini.", "There's a good café near here."], ["Kita minum kopi di kafe.", "We drink coffee at the café."]]}),
  makeWord("pln013", "acara", "event / plans", "noun", 1, ["v4"], {"sentences": [["Ada acara apa malam ini?", "What's on tonight?"], ["Saya ada acara keluarga.", "I have a family event."]]}),
  makeWord("pln014", "pesta", "party", "noun", 1, ["v4"], {"sentences": [["Ada pesta di villa malam ini.", "There's a party at the villa tonight."], ["Pesta itu ramai sekali.", "That party was really lively."]]}),
  makeWord("pln015", "undang", "invite", "verb", 1, ["v4"], {"sentences": [["Saya undang kamu ke pesta.", "I'm inviting you to the party."], ["Terima kasih sudah undang saya.", "Thanks for inviting me."]]}),
  makeWord("pln016", "ikut", "come along / join", "verb", 1, ["v4"], {"sentences": [["Boleh saya ikut?", "Can I come along?"], ["Kamu mau ikut?", "Do you want to come?"]]}),
  makeWord("pln017", "tunda", "postpone", "verb", 1, ["v4"], {"sentences": [["Kita tunda rapat sampai besok.", "Let's postpone the meeting until tomorrow."], ["Bisa kita tunda?", "Can we postpone?"]]}),
  makeWord("pln018", "siap-siap", "get ready", "verb", 1, ["v4"], {"sentences": [["Ayo siap-siap, kita berangkat.", "Get ready, we're leaving."], ["Saya sedang siap-siap.", "I'm getting ready."]]}),
  makeWord("pln019", "segera", "soon / right away", "adverb", 1, ["v4"], {"sentences": [["Saya datang segera.", "I'll come right away."], ["Tolong segera telepon.", "Please call soon."]]}),
  makeWord("pln020", "nanti malam", "tonight / later tonight", "noun", 1, ["v4"], {"sentences": [["Nanti malam kita makan di luar.", "Tonight we're eating out."], ["Saya telepon nanti malam.", "I'll call later tonight."]]}),
  makeWord("pln021", "tadi pagi", "this morning (earlier)", "noun", 1, ["v4"], {"sentences": [["Tadi pagi hujan.", "It rained this morning."], ["Saya bertemu dia tadi pagi.", "I met him this morning."]]}),
  makeWord("pln022", "akhir pekan", "weekend", "noun", 1, ["v4"], {"sentences": [["Akhir pekan ini kita ke pantai.", "This weekend we're going to the beach."], ["Akhir pekan saya libur.", "I'm off on weekends."]]}),
  makeWord("pln023", "Senin", "Monday", "noun", 1, ["v4"], {"sentences": [["Saya mulai kerja hari Senin.", "I start work on Monday."], ["Senin depan saya libur.", "I'm off next Monday."]]}),
  makeWord("pln024", "Selasa", "Tuesday", "noun", 1, ["v4"], {"sentences": [["Rapat hari Selasa.", "The meeting is on Tuesday."], ["Selasa saya ke Ubud.", "On Tuesday I'm going to Ubud."]]}),
  makeWord("pln025", "Rabu", "Wednesday", "noun", 1, ["v4"], {"sentences": [["Hari Rabu pasar ramai.", "On Wednesday the market is busy."], ["Kita bertemu hari Rabu.", "Let's meet on Wednesday."]]}),
  makeWord("pln026", "Kamis", "Thursday", "noun", 1, ["v4"], {"sentences": [["Tukang datang hari Kamis.", "The tradesman is coming on Thursday."], ["Kamis ini saya sibuk.", "This Thursday I'm busy."]]}),
  makeWord("pln027", "Jumat", "Friday", "noun", 1, ["v4"], {"sentences": [["Hari Jumat saya pulang cepat.", "On Friday I go home early."], ["Jumat malam ada pesta.", "There's a party on Friday night."]]}),
  makeWord("pln028", "Sabtu", "Saturday", "noun", 1, ["v4"], {"sentences": [["Sabtu kita ke pantai.", "On Saturday we're going to the beach."], ["Hari Sabtu saya libur.", "I'm off on Saturday."]]}),
  makeWord("pln029", "Minggu", "Sunday", "noun", 1, ["v4"], {"sense": "sunday", "sentences": [["Hari Minggu saya santai.", "On Sunday I relax."], ["Minggu pagi kita sarapan bersama.", "On Sunday morning we have breakfast together."]]}),
  makeWord("pln030", "tanggal", "date (day of month)", "noun", 1, ["v4"], {"sentences": [["Hari ini tanggal berapa?", "What's the date today?"], ["Tanggal lima saya pulang.", "On the fifth I'm going home."]]}),
  makeWord("pln031", "liburan", "holiday / vacation", "noun", 1, ["v4"], {"sentences": [["Saya liburan di Bali.", "I'm on holiday in Bali."], ["Liburan kamu berapa lama?", "How long is your holiday?"]]}),
  makeWord("pln032", "saat", "when / at the time", "conjunction", 1, ["v4"], {"sentences": [["Saat hujan, saya di rumah.", "When it rains, I stay home."], ["Saya senang saat liburan.", "I'm happy on holidays."]]}),
  makeWord("pln033", "dapat", "get / can", "verb", 1, ["v4"], {"sentences": [["Saya dapat tiket murah.", "I got a cheap ticket."], ["Kamu dapat kabar dari dia?", "Did you get news from him?"]]}),
  makeWord("pln034", "rencanakan", "plan (something)", "verb", 1, ["v4"], {"sentences": [["Kita rencanakan pesta.", "We're planning a party."], ["Kamu sudah rencanakan liburan?", "Have you planned your holiday?"]]}),
  makeWord("pln035", "pasti", "definitely / sure", "adverb", 1, ["v4"], {"sentences": [["Saya pasti datang.", "I'll definitely come."], ["Pasti enak!", "It's sure to be delicious!"]]}),
  makeWord("pln036", "kira-kira", "about / roughly", "adverb", 1, ["v4"], {"sentences": [["Kira-kira jam berapa?", "About what time?"], ["Kira-kira dua jam.", "About two hours."]]}),
  makeWord("pln037", "sejak", "since", "preposition", 1, ["v4"], {"sentences": [["Saya di Bali sejak bulan lalu.", "I've been in Bali since last month."], ["Sejak kapan?", "Since when?"]]}),
  makeWord("pln038", "selama", "for (a period) / during", "preposition", 1, ["v4"], {"sentences": [["Saya di sini selama dua minggu.", "I'm here for two weeks."], ["Selama liburan saya santai.", "During the holiday I relax."]]}),
  makeWord("pln039", "tiba", "arrive", "verb", 1, ["v4"], {"sentences": [["Pesawat tiba jam lima.", "The plane arrives at five."], ["Kapan kamu tiba?", "When do you arrive?"]]}),
  makeWord("pln040", "pesawat", "plane", "noun", 1, ["v4"], {"sentences": [["Pesawat saya jam tujuh pagi.", "My plane is at seven in the morning."], ["Pesawat terlambat satu jam.", "The plane is an hour late."]]}),
  makeWord("pln041", "tiket", "ticket", "noun", 1, ["v4"], {"sentences": [["Saya sudah beli tiket.", "I've already bought a ticket."], ["Tiket pesawat mahal.", "Plane tickets are expensive."]]}),
  makeWord("pln042", "perjalanan", "trip / journey", "noun", 1, ["v4"], {"sentences": [["Perjalanan ke Ubud satu jam.", "The trip to Ubud is an hour."], ["Selamat jalan, hati-hati di perjalanan.", "Safe travels, take care on the trip."]]}),
  makeWord("pln043", "selamat jalan", "have a good trip / goodbye", "phrase", 1, ["v4"], {"sentences": [["Selamat jalan, sampai bertemu lagi.", "Goodbye, see you again."], ["Selamat jalan, Pak.", "Have a good trip, sir."]]}),
  makeWord("pln044", "cepat-cepat", "hurry / quickly", "adverb", 1, ["v4"], {"sentences": [["Ayo cepat-cepat!", "Come on, hurry!"], ["Jangan cepat-cepat.", "Don't rush."]]}),
  makeWord("pln045", "terus", "keep going / then", "adverb", 1, ["v4"], {"sentences": [["Lurus terus.", "Keep going straight."], ["Terus kita makan.", "Then we eat."]]}),
];
const plans_timePhrases = [
  makePhrase("plnP001", "Rencana kamu apa besok?", "What are your plans tomorrow?", 1, ["v4"]),
  makePhrase("plnP002", "Kamu mau ikut?", "Do you want to come along?", 1, ["v4"]),
  makePhrase("plnP003", "Boleh saya ikut?", "Can I come too?", 1, ["v4"]),
  makePhrase("plnP004", "Kita bertemu jam berapa?", "What time shall we meet?", 1, ["v4"]),
  makePhrase("plnP005", "Bisa kita tunda sampai besok?", "Can we put it off until tomorrow?", 1, ["v4"]),
  makePhrase("plnP006", "Saya pasti datang.", "I'll definitely come.", 1, ["v4"]),
  makePhrase("plnP007", "Akhir pekan ini kamu sibuk?", "Are you busy this weekend?", 1, ["v4"]),
  makePhrase("plnP008", "Hari ini tanggal berapa?", "What's the date today?", 1, ["v4"]),
  makePhrase("plnP009", "Saya di Bali selama dua minggu.", "I'm in Bali for two weeks.", 1, ["v4"]),
  makePhrase("plnP010", "Kapan kamu tiba?", "When do you arrive?", 1, ["v4"]),
  makePhrase("plnP011", "Senang bertemu kamu.", "Nice to meet you.", 1, ["v4"]),
  makePhrase("plnP012", "Sampai bertemu lagi.", "See you again.", 1, ["v4"]),
  makePhrase("plnP013", "Selamat jalan, hati-hati.", "Goodbye, take care.", 1, ["v4"]),
];
const weather_natureWords = [
  makeWord("wth001", "cerah", "sunny / clear", "adjective", 1, ["v4"], {"sentences": [["Hari ini cerah.", "It's sunny today."], ["Langit cerah sekali.", "The sky is very clear."]]}),
  makeWord("wth002", "mendung", "cloudy / overcast", "adjective", 1, ["v4"], {"sentences": [["Sore ini mendung.", "It's cloudy this afternoon."], ["Mendung, mungkin hujan.", "It's overcast, maybe it'll rain."]]}),
  makeWord("wth003", "berawan", "cloudy", "adjective", 1, ["v4"], {"sentences": [["Pagi ini berawan.", "It's cloudy this morning."], ["Langit berawan hari ini.", "The sky is cloudy today."]]}),
  makeWord("wth004", "angin", "wind", "noun", 1, ["v4"], {"sentences": [["Angin kencang hari ini.", "The wind is strong today."], ["Ada angin di pantai.", "There's wind at the beach."]]}),
  makeWord("wth005", "kencang", "strong / fast (wind, speed)", "adjective", 1, ["v4"], {"sentences": [["Angin kencang sekali.", "The wind is really strong."], ["Jangan bawa motor kencang.", "Don't ride the scooter fast."]]}),
  makeWord("wth006", "badai", "storm", "noun", 1, ["v4"], {"sentences": [["Ada badai malam ini.", "There's a storm tonight."], ["Badai sudah lewat.", "The storm has passed."]]}),
  makeWord("wth007", "petir", "lightning / thunder", "noun", 1, ["v4"], {"sentences": [["Ada petir, jangan berenang.", "There's lightning, don't swim."], ["Petir keras sekali.", "The thunder is really loud."]]}),
  makeWord("wth008", "banjir", "flood", "noun", 1, ["v4"], {"sentences": [["Jalan banjir.", "The road is flooded."], ["Kalau hujan, ada banjir.", "When it rains, there's flooding."]]}),
  makeWord("wth009", "musim hujan", "rainy season", "noun", 1, ["v4"], {"sentences": [["Musim hujan mulai bulan November.", "The rainy season starts in November."], ["Musim hujan banyak nyamuk.", "There are lots of mosquitoes in the rainy season."]]}),
  makeWord("wth010", "musim kemarau", "dry season", "noun", 1, ["v4"], {"sentences": [["Musim kemarau sangat panas.", "The dry season is very hot."], ["Musim kemarau tidak ada hujan.", "In the dry season there's no rain."]]}),
  makeWord("wth011", "lembap", "humid", "adjective", 1, ["v4"], {"sentences": [["Udara sangat lembap.", "The air is very humid."], ["Bali panas dan lembap.", "Bali is hot and humid."]]}),
  makeWord("wth012", "udara", "air / weather", "noun", 1, ["v4"], {"sentences": [["Udara di Ubud sejuk.", "The air in Ubud is cool."], ["Udara pagi segar.", "The morning air is fresh."]]}),
  makeWord("wth013", "sejuk", "cool (pleasant)", "adjective", 1, ["v4"], {"sentences": [["Malam ini sejuk.", "It's cool tonight."], ["Di gunung udara sejuk.", "In the mountains the air is cool."]]}),
  makeWord("wth014", "segar", "fresh", "adjective", 1, ["v4"], {"sentences": [["Ikan ini segar.", "This fish is fresh."], ["Udara pagi segar sekali.", "The morning air is really fresh."]]}),
  makeWord("wth015", "matahari", "sun", "noun", 1, ["v4"], {"sentences": [["Matahari sangat panas.", "The sun is very hot."], ["Kita lihat matahari terbenam.", "We watch the sunset."]]}),
  makeWord("wth016", "matahari terbenam", "sunset", "noun", 1, ["v4"], {"sentences": [["Matahari terbenam indah sekali.", "The sunset is really beautiful."], ["Ayo lihat matahari terbenam.", "Let's watch the sunset."]]}),
  makeWord("wth017", "matahari terbit", "sunrise", "noun", 1, ["v4"], {"sentences": [["Kita bangun pagi-pagi untuk matahari terbit.", "We get up early for the sunrise."], ["Matahari terbit jam enam.", "The sun rises at six."]]}),
  makeWord("wth018", "bulan purnama", "full moon", "noun", 1, ["v4"], {"sentences": [["Malam ini bulan purnama.", "Tonight is the full moon."], ["Ada upacara saat bulan purnama.", "There's a ceremony at the full moon."]]}),
  makeWord("wth019", "langit", "sky", "noun", 1, ["v4"], {"sentences": [["Langit biru hari ini.", "The sky is blue today."], ["Lihat langit, mau hujan.", "Look at the sky, it's going to rain."]]}),
  makeWord("wth020", "laut", "sea", "noun", 1, ["v4"], {"sentences": [["Laut hari ini tenang.", "The sea is calm today."], ["Saya suka berenang di laut.", "I like swimming in the sea."]]}),
  makeWord("wth021", "ombak", "wave", "noun", 1, ["v4"], {"sentences": [["Ombak besar hari ini.", "The waves are big today."], ["Hati-hati, ombak kencang.", "Careful, the waves are strong."]]}),
  makeWord("wth022", "pasir", "sand", "noun", 1, ["v4"], {"sentences": [["Pasir di pantai panas.", "The sand on the beach is hot."], ["Ada pasir di mobil.", "There's sand in the car."]]}),
  makeWord("wth023", "gunung", "mountain / volcano", "noun", 1, ["v4"], {"sentences": [["Kita naik gunung pagi-pagi.", "We climb the mountain early in the morning."], ["Gunung itu tinggi sekali.", "That mountain is really high."]]}),
  makeWord("wth024", "danau", "lake", "noun", 1, ["v4"], {"sentences": [["Danau itu indah sekali.", "That lake is really beautiful."], ["Ada danau dekat gunung.", "There's a lake near the mountain."]]}),
  makeWord("wth025", "sungai", "river", "noun", 1, ["v4"], {"sentences": [["Sungai itu dalam.", "That river is deep."], ["Anak-anak main di sungai.", "The kids play in the river."]]}),
  makeWord("wth026", "air terjun", "waterfall", "noun", 1, ["v4"], {"sentences": [["Ayo lihat air terjun.", "Let's go see the waterfall."], ["Air terjun itu tinggi.", "That waterfall is high."]]}),
  makeWord("wth027", "hutan", "forest / jungle", "noun", 1, ["v4"], {"sentences": [["Ada monyet di hutan.", "There are monkeys in the forest."], ["Hutan itu sangat hijau.", "That forest is very green."]]}),
  makeWord("wth028", "pohon", "tree", "noun", 1, ["v4"], {"sentences": [["Pohon itu tinggi sekali.", "That tree is really tall."], ["Ada banyak pohon kelapa.", "There are lots of coconut trees."]]}),
  makeWord("wth029", "bunga", "flower", "noun", 1, ["v4"], {"sentences": [["Bunga itu cantik sekali.", "That flower is really pretty."], ["Ibu suka bunga.", "Mum likes flowers."]]}),
  makeWord("wth030", "cantik", "pretty / beautiful", "adjective", 1, ["v4"], {"sentences": [["Pantai ini cantik sekali.", "This beach is really pretty."], ["Bunga itu cantik.", "That flower is pretty."]]}),
  makeWord("wth031", "lucu", "cute / funny", "adjective", 1, ["v4"], {"sentences": [["Anjing kecil itu lucu.", "That little dog is cute."], ["Kucing kamu lucu sekali.", "Your cat is really cute."]]}),
  makeWord("wth032", "nakal", "naughty", "adjective", 1, ["v4"], {"sentences": [["Anak itu nakal.", "That kid is naughty."], ["Monyet di sana nakal.", "The monkeys there are naughty."]]}),
  makeWord("wth033", "kucing", "cat", "noun", 1, ["v4"], {"sentences": [["Kucing itu lucu.", "That cat is cute."], ["Ada kucing di dapur.", "There's a cat in the kitchen."]]}),
  makeWord("wth034", "monyet", "monkey", "noun", 1, ["v4"], {"sentences": [["Hati-hati, monyet ambil barang.", "Careful, monkeys take things."], ["Monyet itu nakal.", "That monkey is naughty."]]}),
  makeWord("wth035", "burung", "bird", "noun", 1, ["v4"], {"sentences": [["Ada burung di pohon.", "There's a bird in the tree."], ["Burung itu cantik.", "That bird is pretty."]]}),
  makeWord("wth036", "ular", "snake", "noun", 1, ["v4"], {"sentences": [["Ada ular di taman!", "There's a snake in the garden!"], ["Hati-hati, ada ular.", "Careful, there's a snake."]]}),
  makeWord("wth037", "kodok", "frog", "noun", 1, ["v4"], {"sentences": [["Banyak kodok saat musim hujan.", "Lots of frogs in the rainy season."], ["Kodok itu keras sekali.", "That frog is really loud."]]}),
  makeWord("wth038", "tikus", "rat / mouse", "noun", 1, ["v4"], {"sentences": [["Ada tikus di dapur.", "There's a rat in the kitchen."], ["Tolong cari tikus itu.", "Please find that rat."]]}),
  makeWord("wth039", "cicak", "gecko (small)", "noun", 1, ["v4"], {"sentences": [["Ada cicak di dinding.", "There's a gecko on the wall."], ["Cicak tidak bahaya.", "Geckos aren't dangerous."]]}),
  makeWord("wth040", "bahaya", "danger / dangerous", "noun", 1, ["v4"], {"sentences": [["Ombak itu bahaya.", "Those waves are dangerous."], ["Hati-hati, bahaya!", "Careful, danger!"]]}),
  makeWord("wth041", "aman", "safe", "adjective", 1, ["v4"], {"sentences": [["Pantai ini aman.", "This beach is safe."], ["Apa aman berenang di sini?", "Is it safe to swim here?"]]}),
  makeWord("wth042", "tenang", "calm / quiet", "adjective", 1, ["v4"], {"sentences": [["Laut hari ini tenang.", "The sea is calm today."], ["Tenang saja, tidak apa-apa.", "Stay calm, it's fine."]]}),
  makeWord("wth043", "tinggi", "high / tall", "adjective", 1, ["v4"], {"sentences": [["Ombak tinggi sekali.", "The waves are really high."], ["Gunung itu tinggi.", "That mountain is high."]]}),
  makeWord("wth044", "dalam", "deep / inside", "adjective", 1, ["v4"], {"sentences": [["Laut di sini dalam.", "The sea here is deep."], ["Kunci ada di dalam.", "The key is inside."]]}),
  makeWord("wth045", "hijau", "green", "adjective", 1, ["v4"], {"sentences": [["Sawah hijau sekali.", "The rice fields are really green."], ["Saya suka warna hijau.", "I like the colour green."]]}),
  makeWord("wth046", "biru", "blue", "adjective", 1, ["v4"], {"sentences": [["Laut biru sekali.", "The sea is really blue."], ["Baju saya biru.", "My shirt is blue."]]}),
  makeWord("wth047", "lewat", "pass / go past", "verb", 1, ["v4"], {"sentences": [["Hujan sudah lewat.", "The rain has passed."], ["Kita lewat pantai.", "We go past the beach."]]}),
  makeWord("wth048", "naik", "go up / ride", "verb", 1, ["v4"], {"sentences": [["Kita naik gunung.", "We're climbing the mountain."], ["Saya naik motor ke pasar.", "I ride my scooter to the market."]]}),
];
const weather_naturePhrases = [
  makePhrase("wthP001", "Hari ini panas sekali.", "It's really hot today.", 1, ["v4"]),
  makePhrase("wthP002", "Mendung, mungkin mau hujan.", "It's cloudy, it might rain.", 1, ["v4"]),
  makePhrase("wthP003", "Ombak besar hari ini.", "The waves are big today.", 1, ["v4"]),
  makePhrase("wthP004", "Apa aman berenang di sini?", "Is it safe to swim here?", 1, ["v4"]),
  makePhrase("wthP005", "Ayo lihat matahari terbenam.", "Let's watch the sunset.", 1, ["v4"]),
  makePhrase("wthP006", "Udara di gunung sejuk.", "The air in the mountains is cool.", 1, ["v4"]),
  makePhrase("wthP007", "Jalan banjir, hati-hati.", "The road's flooded, be careful.", 1, ["v4"]),
  makePhrase("wthP008", "Musim hujan sudah mulai.", "The rainy season has started.", 1, ["v4"]),
  makePhrase("wthP009", "Hati-hati, ada monyet.", "Careful, there are monkeys.", 1, ["v4"]),
  makePhrase("wthP010", "Ada ular di taman!", "There's a snake in the garden!", 1, ["v4"]),
  makePhrase("wthP011", "Laut hari ini tenang.", "The sea is calm today.", 1, ["v4"]),
  makePhrase("wthP012", "Angin kencang sekali.", "The wind is really strong.", 1, ["v4"]),
];
const feelings_opinionsWords = [
  makeWord("fee001", "sedih", "sad", "adjective", 1, ["v4"], {"sentences": [["Saya sedih hari ini.", "I'm sad today."], ["Kenapa kamu sedih?", "Why are you sad?"]]}),
  makeWord("fee002", "marah", "angry", "adjective", 1, ["v4"], {"sentences": [["Bos saya marah.", "My boss is angry."], ["Jangan marah, ya.", "Don't be angry."]]}),
  makeWord("fee003", "takut", "afraid / scared", "adjective", 1, ["v4"], {"sentences": [["Saya takut ular.", "I'm scared of snakes."], ["Jangan takut.", "Don't be afraid."]]}),
  makeWord("fee004", "khawatir", "worried", "adjective", 1, ["v4"], {"sentences": [["Saya khawatir dengan anak saya.", "I'm worried about my child."], ["Jangan khawatir.", "Don't worry."]]}),
  makeWord("fee005", "bosan", "bored", "adjective", 1, ["v4"], {"sentences": [["Saya bosan di rumah.", "I'm bored at home."], ["Anak-anak sudah bosan.", "The kids are bored now."]]}),
  makeWord("fee006", "kecewa", "disappointed", "adjective", 1, ["v4"], {"sentences": [["Saya kecewa sekali.", "I'm really disappointed."], ["Dia kecewa dengan hotel itu.", "She was disappointed with that hotel."]]}),
  makeWord("fee007", "bangga", "proud", "adjective", 1, ["v4"], {"sentences": [["Saya bangga dengan kamu.", "I'm proud of you."], ["Ibu bangga sekali.", "Mum is very proud."]]}),
  makeWord("fee008", "malu", "shy / embarrassed", "adjective", 1, ["v4"], {"sentences": [["Anak itu malu.", "That child is shy."], ["Jangan malu, ayo bicara.", "Don't be shy, go on and talk."]]}),
  makeWord("fee009", "kaget", "surprised / shocked", "adjective", 1, ["v4"], {"sentences": [["Saya kaget sekali!", "I was really shocked!"], ["Dia kaget lihat ular.", "He got a fright seeing the snake."]]}),
  makeWord("fee010", "bingung", "confused", "adjective", 1, ["v4"], {"sentences": [["Saya bingung.", "I'm confused."], ["Maaf, saya masih bingung.", "Sorry, I'm still confused."]]}),
  makeWord("fee011", "bahagia", "happy (deeply)", "adjective", 1, ["v4"], {"sentences": [["Saya bahagia di Bali.", "I'm happy in Bali."], ["Keluarga kami bahagia.", "Our family is happy."]]}),
  makeWord("fee012", "gembira", "cheerful / glad", "adjective", 1, ["v4"], {"sentences": [["Anak-anak gembira sekali.", "The kids are really cheerful."], ["Saya gembira dengar itu.", "I'm glad to hear that."]]}),
  makeWord("fee013", "kesal", "annoyed", "adjective", 1, ["v4"], {"sentences": [["Saya kesal dengan macet.", "I'm annoyed by the traffic."], ["Dia kesal karena terlambat.", "He's annoyed because he's late."]]}),
  makeWord("fee014", "stres", "stressed", "adjective", 1, ["v4"], {"sentences": [["Saya stres dengan pekerjaan.", "I'm stressed about work."], ["Jangan stres, santai saja.", "Don't stress, just relax."]]}),
  makeWord("fee015", "kangen", "miss (casual)", "verb", 1, ["v4"], {"sentences": [["Saya kangen kamu.", "I miss you."], ["Kami kangen Bali.", "We miss Bali."]]}),
  makeWord("fee016", "perasaan", "feeling", "noun", 1, ["v4"], {"sentences": [["Bagaimana perasaan kamu?", "How are you feeling?"], ["Perasaan saya lebih baik.", "I'm feeling better."]]}),
  makeWord("fee017", "rasa", "taste / feel", "noun", 1, ["v4"], {"sentences": [["Rasa sambal ini enak.", "This sambal tastes good."], ["Rasa apa?", "What flavour?"]]}),
  makeWord("fee018", "pikir", "think", "verb", 1, ["v4"], {"sentences": [["Saya pikir dia benar.", "I think he's right."], ["Saya pikir dulu, ya.", "Let me think about it first."]]}),
  makeWord("fee019", "kira", "think / guess", "verb", 1, ["v4"], {"sentences": [["Saya kira dia sudah pulang.", "I thought he'd already gone home."], ["Kamu kira berapa?", "How much do you reckon?"]]}),
  makeWord("fee020", "percaya", "believe / trust", "verb", 1, ["v4"], {"sentences": [["Saya percaya kamu.", "I trust you."], ["Saya tidak percaya!", "I don't believe it!"]]}),
  makeWord("fee021", "setuju", "agree", "verb", 1, ["v4"], {"sentences": [["Saya setuju.", "I agree."], ["Kamu setuju?", "Do you agree?"]]}),
  makeWord("fee022", "benar", "right / true / correct", "adjective", 1, ["v4"], {"sentences": [["Itu benar.", "That's right."], ["Jawaban kamu benar.", "Your answer is correct."]]}),
  makeWord("fee023", "salah", "wrong", "adjective", 1, ["v4"], {"sentences": [["Maaf, saya salah.", "Sorry, I was wrong."], ["Alamat ini salah.", "This address is wrong."]]}),
  makeWord("fee024", "jawaban", "answer", "noun", 1, ["v4"], {"sentences": [["Jawaban kamu benar.", "Your answer is right."], ["Apa jawaban dia?", "What was her answer?"]]}),
  makeWord("fee025", "pendapat", "opinion", "noun", 1, ["v4"], {"sentences": [["Apa pendapat kamu?", "What's your opinion?"], ["Menurut pendapat saya, ini bagus.", "In my opinion, this is good."]]}),
  makeWord("fee026", "menurut", "according to", "preposition", 1, ["v4"], {"sentences": [["Menurut saya, ini enak.", "I think this is delicious."], ["Menurut dia, besok hujan.", "According to him, it'll rain tomorrow."]]}),
  makeWord("fee027", "tentu", "of course / certainly", "adverb", 1, ["v4"], {"sentences": [["Tentu, boleh.", "Of course, go ahead."], ["Tentu saya datang.", "Of course I'll come."]]}),
  makeWord("fee028", "memang", "indeed / really", "adverb", 1, ["v4"], {"sentences": [["Memang enak sekali.", "It really is delicious."], ["Dia memang rajin.", "He really is hardworking."]]}),
  makeWord("fee029", "sebenarnya", "actually", "adverb", 1, ["v4"], {"sentences": [["Sebenarnya saya tidak suka pedas.", "Actually, I don't like spicy food."], ["Sebenarnya dia baik.", "Actually, he's nice."]]}),
  makeWord("fee030", "tidak apa-apa", "it's OK / no problem", "phrase", 1, ["v4"], {"sentences": [["Tidak apa-apa, santai saja.", "It's fine, relax."], ["Tidak apa-apa, jangan khawatir.", "It's OK, don't worry."]]}),
  makeWord("fee031", "sayangnya", "unfortunately", "adverb", 1, ["v4"], {"sentences": [["Sayangnya, toko itu tutup.", "Unfortunately, that shop is closed."], ["Sayangnya hujan hari ini.", "Unfortunately it's raining today."]]}),
  makeWord("fee032", "untung", "luckily / lucky", "adverb", 1, ["v4"], {"sentences": [["Untung kamu datang.", "Luckily you came."], ["Untung tidak hujan.", "Luckily it didn't rain."]]}),
  makeWord("fee033", "semoga", "hopefully", "adverb", 1, ["v4"], {"sentences": [["Semoga cepat sembuh.", "Hope you get well soon."], ["Semoga besok cerah.", "Hopefully tomorrow is sunny."]]}),
  makeWord("fee034", "harap", "hope", "verb", 1, ["v4"], {"sentences": [["Saya harap kamu suka.", "I hope you like it."], ["Kami harap kamu datang lagi.", "We hope you come again."]]}),
  makeWord("fee035", "benci", "hate", "verb", 1, ["v4"], {"sentences": [["Saya benci macet.", "I hate traffic jams."], ["Dia benci nyamuk.", "She hates mosquitoes."]]}),
  makeWord("fee036", "lebih suka", "prefer", "verb", 1, ["v4"], {"sentences": [["Saya lebih suka teh.", "I prefer tea."], ["Kamu lebih suka pantai atau gunung?", "Do you prefer the beach or the mountains?"]]}),
  makeWord("fee037", "ulang", "repeat / again", "verb", 1, ["v4"], {"sentences": [["Bisa ulang, ya?", "Can you repeat that?"], ["Tolong ulang sekali lagi.", "Please say it once more."]]}),
  makeWord("fee038", "hebat", "great / impressive", "adjective", 1, ["v4"], {"sentences": [["Hebat sekali!", "That's great!"], ["Anak kamu hebat.", "Your child is amazing."]]}),
  makeWord("fee039", "luar biasa", "amazing / extraordinary", "adjective", 1, ["v4"], {"sentences": [["Pemandangan ini luar biasa.", "This view is amazing."], ["Makanan itu luar biasa.", "That food was amazing."]]}),
  makeWord("fee040", "pemandangan", "view / scenery", "noun", 1, ["v4"], {"sentences": [["Pemandangan dari sini indah.", "The view from here is beautiful."], ["Saya suka pemandangan sawah.", "I love the rice field scenery."]]}),
  makeWord("fee041", "jelek", "ugly / bad", "adjective", 1, ["v4"], {"sentences": [["Cuaca jelek hari ini.", "The weather is bad today."], ["Foto ini jelek.", "This photo is bad."]]}),
  makeWord("fee042", "aneh", "strange / weird", "adjective", 1, ["v4"], {"sentences": [["Rasa ini aneh.", "This tastes strange."], ["Itu aneh sekali.", "That's really weird."]]}),
  makeWord("fee043", "penting", "important", "adjective", 1, ["v4"], {"sentences": [["Ini sangat penting.", "This is very important."], ["Keluarga paling penting.", "Family is the most important."]]}),
  makeWord("fee044", "serius", "serious", "adjective", 1, ["v4"], {"sentences": [["Kamu serius?", "Are you serious?"], ["Masalah ini serius.", "This problem is serious."]]}),
  makeWord("fee045", "bercanda", "joke / kidding", "verb", 1, ["v4"], {"sentences": [["Saya bercanda saja.", "I'm only joking."], ["Jangan bercanda!", "Don't joke around!"]]}),
  makeWord("fee046", "tertawa", "laugh", "verb", 1, ["v4"], {"sentences": [["Anak-anak tertawa.", "The kids are laughing."], ["Dia tertawa keras sekali.", "She laughed really loudly."]]}),
  makeWord("fee047", "menangis", "cry", "verb", 1, ["v4"], {"sentences": [["Bayi itu menangis.", "The baby is crying."], ["Jangan menangis.", "Don't cry."]]}),
  makeWord("fee048", "senyum", "smile", "verb", 1, ["v4"], {"sentences": [["Dia selalu senyum.", "She always smiles."], ["Senyum, ya!", "Smile!"]]}),
  makeWord("fee049", "peduli", "care (about)", "verb", 1, ["v4"], {"sentences": [["Saya peduli dengan kamu.", "I care about you."], ["Dia tidak peduli.", "He doesn't care."]]}),
];
const feelings_opinionsPhrases = [
  makePhrase("feeP001", "Bagaimana perasaan kamu?", "How are you feeling?", 1, ["v4"]),
  makePhrase("feeP002", "Saya setuju dengan kamu.", "I agree with you.", 1, ["v4"]),
  makePhrase("feeP003", "Menurut saya, ini enak sekali.", "I think this is really delicious.", 1, ["v4"]),
  makePhrase("feeP004", "Apa pendapat kamu?", "What do you think?", 1, ["v4"]),
  makePhrase("feeP005", "Jangan khawatir, tidak apa-apa.", "Don't worry, it's fine.", 1, ["v4"]),
  makePhrase("feeP006", "Saya bingung, bisa ulang?", "I'm confused, can you repeat that?", 1, ["v4"]),
  makePhrase("feeP007", "Saya bercanda saja.", "I'm only joking.", 1, ["v4"]),
  makePhrase("feeP008", "Kamu serius?", "Are you serious?", 1, ["v4"]),
  makePhrase("feeP009", "Semoga cepat sembuh.", "Get well soon.", 1, ["v4"]),
  makePhrase("feeP010", "Saya bangga dengan kamu.", "I'm proud of you.", 1, ["v4"]),
  makePhrase("feeP011", "Untung tidak hujan.", "Luckily it didn't rain.", 1, ["v4"]),
  makePhrase("feeP012", "Sebenarnya saya lebih suka teh.", "Actually, I prefer tea.", 1, ["v4"]),
  makePhrase("feeP013", "Saya kangen keluarga saya.", "I miss my family.", 1, ["v4"]),
];
const describingWords = [
  makeWord("dsc001", "merah", "red", "adjective", 1, ["v4"], {"sentences": [["Baju dia merah.", "Her shirt is red."], ["Saya suka warna merah.", "I like the colour red."]]}),
  makeWord("dsc002", "putih", "white", "adjective", 1, ["v4"], {"sentences": [["Rumah itu putih.", "That house is white."], ["Mobil saya putih.", "My car is white."]]}),
  makeWord("dsc003", "hitam", "black", "adjective", 1, ["v4"], {"sentences": [["Kucing saya hitam.", "My cat is black."], ["Kopi hitam, tidak pakai gula.", "Black coffee, no sugar."]]}),
  makeWord("dsc004", "kuning", "yellow", "adjective", 1, ["v4"], {"sentences": [["Bunga itu kuning.", "That flower is yellow."], ["Mobil kuning ada di depan.", "The yellow car is out the front."]]}),
  makeWord("dsc005", "cokelat", "brown / chocolate", "adjective", 1, ["v4"], {"sentences": [["Anjing itu cokelat.", "That dog is brown."], ["Saya suka es cokelat.", "I like iced chocolate."]]}),
  makeWord("dsc006", "abu-abu", "grey", "adjective", 1, ["v4"], {"sentences": [["Langit abu-abu, mau hujan.", "The sky is grey, it's going to rain."], ["Motor saya abu-abu.", "My scooter is grey."]]}),
  makeWord("dsc007", "oranye", "orange (colour)", "adjective", 1, ["v4"], {"sentences": [["Matahari terbenam oranye.", "The sunset is orange."], ["Helm saya oranye.", "My helmet is orange."]]}),
  makeWord("dsc008", "ungu", "purple", "adjective", 1, ["v4"], {"sentences": [["Bunga itu ungu.", "That flower is purple."], ["Dia suka warna ungu.", "She likes the colour purple."]]}),
  makeWord("dsc009", "terang", "bright / light", "adjective", 1, ["v4"], {"sentences": [["Kamar ini terang.", "This room is bright."], ["Warna itu terlalu terang.", "That colour is too bright."]]}),
  makeWord("dsc010", "gelap", "dark", "adjective", 1, ["v4"], {"sentences": [["Jalan itu gelap di malam hari.", "That road is dark at night."], ["Sudah gelap, ayo pulang.", "It's dark now, let's go home."]]}),
  makeWord("dsc011", "panjang", "long", "adjective", 1, ["v4"], {"sentences": [["Rambut dia panjang.", "Her hair is long."], ["Jalan ini panjang sekali.", "This road is really long."]]}),
  makeWord("dsc012", "pendek", "short", "adjective", 1, ["v4"], {"sentences": [["Rambut saya pendek.", "My hair is short."], ["Celana ini terlalu pendek.", "These trousers are too short."]]}),
  makeWord("dsc013", "rambut", "hair", "noun", 1, ["v4"], {"sentences": [["Rambut dia hitam.", "His hair is black."], ["Saya mau potong rambut.", "I want a haircut."]]}),
  makeWord("dsc014", "celana", "trousers / pants", "noun", 1, ["v4"], {"sentences": [["Celana saya kotor.", "My trousers are dirty."], ["Celana pendek nyaman.", "Shorts are comfortable."]]}),
  makeWord("dsc015", "nyaman", "comfortable", "adjective", 1, ["v4"], {"sentences": [["Kursi ini nyaman.", "This chair is comfortable."], ["Villa itu nyaman sekali.", "That villa is really comfortable."]]}),
  makeWord("dsc016", "lebar", "wide", "adjective", 1, ["v4"], {"sentences": [["Jalan ini lebar.", "This road is wide."], ["Pintu itu tidak lebar.", "That door isn't wide."]]}),
  makeWord("dsc017", "sempit", "narrow / tight", "adjective", 1, ["v4"], {"sentences": [["Gang ini sempit.", "This lane is narrow."], ["Celana ini sempit.", "These trousers are tight."]]}),
  makeWord("dsc018", "berat", "heavy", "adjective", 1, ["v4"], {"sentences": [["Tas ini berat.", "This bag is heavy."], ["Barang itu berat sekali.", "That thing is really heavy."]]}),
  makeWord("dsc019", "ringan", "light (weight)", "adjective", 1, ["v4"], {"sentences": [["Tas saya ringan.", "My bag is light."], ["Kursi ini ringan.", "This chair is light."]]}),
  makeWord("dsc020", "tas", "bag", "noun", 1, ["v4"], {"sentences": [["Tas saya di mobil.", "My bag is in the car."], ["Tolong bawa tas ini.", "Please carry this bag."]]}),
  makeWord("dsc021", "gemuk", "fat / chubby", "adjective", 1, ["v4"], {"sentences": [["Kucing itu gemuk.", "That cat is fat."], ["Bayi itu gemuk dan lucu.", "That baby is chubby and cute."]]}),
  makeWord("dsc022", "kurus", "thin / skinny", "adjective", 1, ["v4"], {"sentences": [["Anjing itu kurus.", "That dog is skinny."], ["Dia kurus sekali.", "She's really thin."]]}),
  makeWord("dsc023", "ganteng", "handsome", "adjective", 1, ["v4"], {"sentences": [["Pacar kamu ganteng.", "Your boyfriend is handsome."], ["Anak itu ganteng sekali.", "That boy is really handsome."]]}),
  makeWord("dsc024", "ramah", "friendly", "adjective", 1, ["v4"], {"sentences": [["Orang Bali ramah.", "Balinese people are friendly."], ["Pemilik warung ramah sekali.", "The warung owner is really friendly."]]}),
  makeWord("dsc025", "sopan", "polite", "adjective", 1, ["v4"], {"sentences": [["Anak itu sopan sekali.", "That child is very polite."], ["Tolong sopan, ya.", "Please be polite."]]}),
  makeWord("dsc026", "jujur", "honest", "adjective", 1, ["v4"], {"sentences": [["Sopir itu jujur.", "That driver is honest."], ["Terima kasih sudah jujur.", "Thanks for being honest."]]}),
  makeWord("dsc027", "baik hati", "kind-hearted", "adjective", 1, ["v4"], {"sentences": [["Tetangga saya baik hati.", "My neighbour is kind-hearted."], ["Dia orang yang baik hati.", "She's a kind person."]]}),
  makeWord("dsc028", "sombong", "arrogant / stuck-up", "adjective", 1, ["v4"], {"sentences": [["Orang itu sombong.", "That person is arrogant."], ["Jangan sombong, ya.", "Don't be arrogant."]]}),
  makeWord("dsc029", "pemalu", "shy (person)", "adjective", 1, ["v4"], {"sentences": [["Anak saya pemalu.", "My child is shy."], ["Dia pemalu, tapi baik.", "He's shy, but nice."]]}),
  makeWord("dsc030", "tajam", "sharp", "adjective", 1, ["v4"], {"sentences": [["Pisau ini tajam.", "This knife is sharp."], ["Hati-hati, tajam!", "Careful, it's sharp!"]]}),
  makeWord("dsc031", "lembut", "soft / gentle", "adjective", 1, ["v4"], {"sentences": [["Bantal ini lembut.", "This pillow is soft."], ["Suara dia lembut.", "Her voice is gentle."]]}),
  makeWord("dsc032", "suara", "voice / sound", "noun", 1, ["v4"], {"sentences": [["Suara apa itu?", "What's that sound?"], ["Suara musik terlalu keras.", "The music is too loud."]]}),
  makeWord("dsc033", "bulat", "round", "adjective", 1, ["v4"], {"sentences": [["Meja itu bulat.", "That table is round."], ["Bulan bulat malam ini.", "The moon is round tonight."]]}),
  makeWord("dsc034", "kosong", "empty", "adjective", 1, ["v4"], {"sense": "empty", "sentences": [["Botol ini kosong.", "This bottle is empty."], ["Kamar itu kosong.", "That room is empty."]]}),
  makeWord("dsc035", "botol", "bottle", "noun", 1, ["v4"], {"sentences": [["Minta satu botol air.", "A bottle of water, please."], ["Botol itu kosong.", "That bottle is empty."]]}),
  makeWord("dsc036", "penuh", "full", "adjective", 1, ["v4"], {"sense": "full", "sentences": [["Restoran itu penuh.", "That restaurant is full."], ["Gelas saya penuh.", "My glass is full."]]}),
  makeWord("dsc037", "sama sekali", "at all", "adverb", 1, ["v4"], {"sentences": [["Saya tidak lapar sama sekali.", "I'm not hungry at all."], ["Tidak pedas sama sekali.", "Not spicy at all."]]}),
  makeWord("dsc038", "agak", "rather / a bit", "adverb", 1, ["v4"], {"sentences": [["Agak pedas.", "A bit spicy."], ["Saya agak capek.", "I'm a bit tired."]]}),
  makeWord("dsc039", "cukup", "enough / quite", "adverb", 1, ["v4"], {"sentences": [["Sudah cukup, terima kasih.", "That's enough, thank you."], ["Rumah ini cukup besar.", "This house is quite big."]]}),
  makeWord("dsc040", "mewah", "luxurious / fancy", "adjective", 1, ["v4"], {"sentences": [["Villa itu mewah sekali.", "That villa is really luxurious."], ["Hotel mewah mahal.", "Fancy hotels are expensive."]]}),
  makeWord("dsc041", "sederhana", "simple / modest", "adjective", 1, ["v4"], {"sentences": [["Rumah saya sederhana.", "My house is simple."], ["Makanan sederhana, tapi enak.", "Simple food, but delicious."]]}),
  makeWord("dsc042", "modern", "modern", "adjective", 1, ["v4"], {"sentences": [["Dapur itu modern.", "That kitchen is modern."], ["Villa ini modern sekali.", "This villa is very modern."]]}),
  makeWord("dsc043", "tradisional", "traditional", "adjective", 1, ["v4"], {"sentences": [["Rumah tradisional Bali indah.", "Traditional Balinese houses are beautiful."], ["Saya suka musik tradisional.", "I like traditional music."]]}),
  makeWord("dsc044", "terkenal", "famous", "adjective", 1, ["v4"], {"sentences": [["Restoran itu terkenal.", "That restaurant is famous."], ["Pantai ini terkenal sekali.", "This beach is really famous."]]}),
  makeWord("dsc045", "dekat sekali", "very close", "adverb", 1, ["v4"], {"sentences": [["Pantai dekat sekali.", "The beach is very close."], ["Rumah dia dekat sekali dari sini.", "Her house is very close to here."]]}),
  makeWord("dsc046", "persis", "exactly", "adverb", 1, ["v4"], {"sentences": [["Persis seperti ini.", "Exactly like this."], ["Dia persis seperti ayah dia.", "He's exactly like his father."]]}),
  makeWord("dsc047", "berbeda", "different", "adjective", 1, ["v4"], {"sentences": [["Rasa ini berbeda.", "This tastes different."], ["Kami sangat berbeda.", "We're very different."]]}),
  makeWord("dsc048", "sama dengan", "the same as", "phrase", 1, ["v4"], {"sentences": [["Ini sama dengan itu.", "This is the same as that."], ["Harga sama dengan kemarin.", "The price is the same as yesterday."]]}),
];
const describingPhrases = [
  makePhrase("dscP001", "Ada warna lain?", "Do you have another colour?", 1, ["v4"]),
  makePhrase("dscP002", "Saya mau yang biru.", "I'd like the blue one.", 1, ["v4"]),
  makePhrase("dscP003", "Ini terlalu sempit.", "This is too tight.", 1, ["v4"]),
  makePhrase("dscP004", "Ada yang lebih besar?", "Is there a bigger one?", 1, ["v4"]),
  makePhrase("dscP005", "Tas ini berat sekali.", "This bag is really heavy.", 1, ["v4"]),
  makePhrase("dscP006", "Orang di sini ramah sekali.", "People here are really friendly.", 1, ["v4"]),
  makePhrase("dscP007", "Villa ini nyaman sekali.", "This villa is really comfortable.", 1, ["v4"]),
  makePhrase("dscP008", "Agak pedas, tidak apa-apa.", "A bit spicy is fine.", 1, ["v4"]),
  makePhrase("dscP009", "Sudah cukup, terima kasih.", "That's enough, thank you.", 1, ["v4"]),
  makePhrase("dscP010", "Rasa ini berbeda dari kemarin.", "This tastes different from yesterday.", 1, ["v4"]),
  makePhrase("dscP011", "Restoran itu terkenal.", "That restaurant is famous.", 1, ["v4"]),
  makePhrase("dscP012", "Botol ini kosong.", "This bottle is empty.", 1, ["v4"]),
];
const body_healthWords = [
  makeWord("bod001", "kepala", "head", "noun", 1, ["v4"], {"sentences": [["Kepala saya sakit.", "My head hurts."], ["Hati-hati kepala kamu.", "Mind your head."]]}),
  makeWord("bod002", "mata", "eye", "noun", 1, ["v4"], {"sentences": [["Mata saya merah.", "My eyes are red."], ["Ada pasir di mata saya.", "There's sand in my eye."]]}),
  makeWord("bod003", "telinga", "ear", "noun", 1, ["v4"], {"sentences": [["Telinga saya sakit.", "My ear hurts."], ["Ada air di telinga saya.", "There's water in my ear."]]}),
  makeWord("bod004", "hidung", "nose", "noun", 1, ["v4"], {"sentences": [["Hidung saya merah.", "My nose is red."], ["Hidung dia berdarah.", "His nose is bleeding."]]}),
  makeWord("bod005", "mulut", "mouth", "noun", 1, ["v4"], {"sentences": [["Mulut saya kering.", "My mouth is dry."], ["Buka mulut, ya.", "Open your mouth."]]}),
  makeWord("bod006", "gigi", "tooth / teeth", "noun", 1, ["v4"], {"sentences": [["Gigi saya sakit.", "My tooth hurts."], ["Gosok gigi dua kali sehari.", "Brush your teeth twice a day."]]}),
  makeWord("bod007", "leher", "neck", "noun", 1, ["v4"], {"sentences": [["Leher saya sakit.", "My neck hurts."], ["Ada nyamuk di leher kamu.", "There's a mosquito on your neck."]]}),
  makeWord("bod008", "bahu", "shoulder", "noun", 1, ["v4"], {"sentences": [["Bahu saya sakit.", "My shoulder hurts."], ["Pijat bahu, ya.", "A shoulder massage, please."]]}),
  makeWord("bod009", "tangan", "hand / arm", "noun", 1, ["v4"], {"sentences": [["Tangan saya luka.", "My hand is cut."], ["Cuci tangan dulu.", "Wash your hands first."]]}),
  makeWord("bod010", "jari", "finger", "noun", 1, ["v4"], {"sentences": [["Jari saya luka.", "My finger is cut."], ["Jari dia patah.", "Her finger is broken."]]}),
  makeWord("bod011", "perut", "stomach", "noun", 1, ["v4"], {"sentences": [["Perut saya sakit.", "My stomach hurts."], ["Perut saya penuh.", "My stomach is full."]]}),
  makeWord("bod012", "punggung", "back (body)", "noun", 1, ["v4"], {"sentences": [["Punggung saya sakit.", "My back hurts."], ["Pijat punggung, ya.", "A back massage, please."]]}),
  makeWord("bod013", "kaki", "leg / foot", "noun", 1, ["v4"], {"sentences": [["Kaki saya capek.", "My legs are tired."], ["Kaki dia luka.", "His foot is cut."]]}),
  makeWord("bod014", "lutut", "knee", "noun", 1, ["v4"], {"sentences": [["Lutut saya sakit.", "My knee hurts."], ["Lutut dia luka.", "His knee is grazed."]]}),
  makeWord("bod015", "kulit", "skin", "noun", 1, ["v4"], {"sentences": [["Kulit saya merah karena matahari.", "My skin is red from the sun."], ["Kulit saya gatal.", "My skin is itchy."]]}),
  makeWord("bod016", "badan", "body", "noun", 1, ["v4"], {"sentences": [["Badan saya panas.", "I feel feverish."], ["Badan saya capek sekali.", "My body is really tired."]]}),
  makeWord("bod017", "jantung", "heart (organ)", "noun", 1, ["v4"], {"sentences": [["Dia sakit jantung.", "He has a heart condition."], ["Jantung saya kuat.", "My heart is strong."]]}),
  makeWord("bod018", "darah", "blood", "noun", 1, ["v4"], {"sentences": [["Ada darah di baju.", "There's blood on the shirt."], ["Dokter mau cek darah.", "The doctor wants to check your blood."]]}),
  makeWord("bod019", "sehat", "healthy / well", "adjective", 1, ["v4"], {"sentences": [["Saya sehat, terima kasih.", "I'm well, thank you."], ["Makanan ini sehat.", "This food is healthy."]]}),
  makeWord("bod020", "sembuh", "get better / recover", "verb", 1, ["v4"], {"sentences": [["Semoga cepat sembuh.", "Get well soon."], ["Saya sudah sembuh.", "I've recovered."]]}),
  makeWord("bod021", "kuat", "strong", "adjective", 1, ["v4"], {"sentences": [["Dia kuat sekali.", "He's really strong."], ["Kopi ini kuat.", "This coffee is strong."]]}),
  makeWord("bod022", "lemas", "weak / drained", "adjective", 1, ["v4"], {"sentences": [["Saya lemas sekali.", "I feel really weak."], ["Badan saya lemas.", "My body feels drained."]]}),
  makeWord("bod023", "pilek", "cold (runny nose)", "noun", 1, ["v4"], {"sentences": [["Saya pilek.", "I have a cold."], ["Anak saya pilek.", "My child has a cold."]]}),
  makeWord("bod024", "flu", "flu", "noun", 1, ["v4"], {"sentences": [["Saya kena flu.", "I've got the flu."], ["Banyak orang flu sekarang.", "Lots of people have the flu now."]]}),
  makeWord("bod025", "kena", "get hit by / catch", "verb", 1, ["v4"], {"sentences": [["Saya kena hujan.", "I got caught in the rain."], ["Dia kena flu.", "She caught the flu."]]}),
  makeWord("bod026", "perawat", "nurse", "noun", 1, ["v4"], {"sentences": [["Perawat itu ramah.", "That nurse is friendly."], ["Tolong panggil perawat.", "Please call the nurse."]]}),
  makeWord("bod027", "pasien", "patient", "noun", 1, ["v4"], {"sentences": [["Pasien itu sudah sembuh.", "That patient has recovered."], ["Ada banyak pasien hari ini.", "There are lots of patients today."]]}),
  makeWord("bod028", "periksa", "check / examine", "verb", 1, ["v4"], {"sentences": [["Dokter mau periksa kamu.", "The doctor wants to examine you."], ["Tolong periksa mata saya.", "Please check my eyes."]]}),
  makeWord("bod029", "suntik", "injection / jab", "noun", 1, ["v4"], {"sentences": [["Saya takut suntik.", "I'm scared of injections."], ["Perlu suntik?", "Do I need an injection?"]]}),
  makeWord("bod030", "kali", "times (how often)", "noun", 1, ["v4"], {"sentences": [["Minum obat dua kali.", "Take the medicine twice."], ["Saya sudah tiga kali ke Bali.", "I've been to Bali three times."]]}),
  makeWord("bod031", "sehari", "a day / per day", "noun", 1, ["v4"], {"sentences": [["Minum obat tiga kali sehari.", "Take the medicine three times a day."], ["Sehari saya minum dua botol air.", "I drink two bottles of water a day."]]}),
  makeWord("bod032", "tablet", "tablet / pill", "noun", 1, ["v4"], {"sentences": [["Minum dua tablet sehari.", "Take two tablets a day."], ["Tablet ini untuk sakit kepala.", "This tablet is for headaches."]]}),
  makeWord("bod033", "istirahat cukup", "get enough rest", "phrase", 1, ["v4"], {"sentences": [["Kamu perlu istirahat cukup.", "You need enough rest."], ["Istirahat cukup, ya.", "Get enough rest."]]}),
  makeWord("bod034", "napas", "breath / breathe", "noun", 1, ["v4"], {"sentences": [["Saya susah napas.", "I'm having trouble breathing."], ["Tarik napas pelan-pelan.", "Breathe in slowly."]]}),
  makeWord("bod035", "bengkak", "swollen", "adjective", 1, ["v4"], {"sentences": [["Kaki saya bengkak.", "My foot is swollen."], ["Mata dia bengkak.", "Her eye is swollen."]]}),
  makeWord("bod036", "terbakar matahari", "sunburnt", "adjective", 1, ["v4"], {"sentences": [["Kulit saya terbakar matahari.", "I'm sunburnt."], ["Hati-hati, nanti terbakar matahari.", "Careful, you'll get sunburnt."]]}),
  makeWord("bod037", "dehidrasi", "dehydrated", "adjective", 1, ["v4"], {"sentences": [["Dia dehidrasi.", "She's dehydrated."], ["Minum air, jangan sampai dehidrasi.", "Drink water so you don't get dehydrated."]]}),
  makeWord("bod038", "vitamin", "vitamin", "noun", 1, ["v4"], {"sentences": [["Saya minum vitamin setiap pagi.", "I take vitamins every morning."], ["Vitamin bagus untuk badan.", "Vitamins are good for your body."]]}),
  makeWord("bod039", "gemetar", "shaking / trembling", "adjective", 1, ["v4"], {"sentences": [["Tangan saya gemetar.", "My hands are shaking."], ["Dia gemetar karena dingin.", "She's shaking from the cold."]]}),
  makeWord("bod040", "keringat", "sweat", "noun", 1, ["v4"], {"sentences": [["Baju saya penuh keringat.", "My shirt is full of sweat."], ["Banyak keringat karena panas.", "Lots of sweat because of the heat."]]}),
  makeWord("bod041", "jatuh", "fall", "verb", 1, ["v4"], {"sentences": [["Saya jatuh dari motor.", "I fell off my scooter."], ["Hati-hati, nanti jatuh.", "Careful, you'll fall."]]}),
  makeWord("bod042", "sakit apa", "what's wrong (illness)?", "phrase", 1, ["v4"], {"sentences": [["Kamu sakit apa?", "What's wrong with you?"], ["Anak saya sakit apa, dokter?", "What's wrong with my child, doctor?"]]}),
];
const body_healthPhrases = [
  makePhrase("bodP001", "Kepala saya sakit.", "I have a headache.", 1, ["v4"]),
  makePhrase("bodP002", "Saya tidak enak badan.", "I don't feel well.", 1, ["v4"]),
  makePhrase("bodP003", "Saya perlu ke dokter.", "I need to see a doctor.", 1, ["v4"]),
  makePhrase("bodP004", "Kaki saya bengkak.", "My foot is swollen.", 1, ["v4"]),
  makePhrase("bodP005", "Saya jatuh dari motor.", "I fell off my scooter.", 1, ["v4"]),
  makePhrase("bodP006", "Kulit saya terbakar matahari.", "I'm sunburnt.", 1, ["v4"]),
  makePhrase("bodP007", "Saya susah napas.", "I'm having trouble breathing.", 1, ["v4"]),
  makePhrase("bodP008", "Minum obat ini tiga kali sehari.", "Take this medicine three times a day.", 1, ["v4"]),
  makePhrase("bodP009", "Saya sudah lebih baik.", "I'm feeling better now.", 1, ["v4"]),
  makePhrase("bodP010", "Kamu sakit apa?", "What's wrong with you?", 1, ["v4"]),
  makePhrase("bodP011", "Tolong panggil dokter.", "Please call a doctor.", 1, ["v4"]),
  makePhrase("bodP012", "Saya pilek dan batuk.", "I have a cold and a cough.", 1, ["v4"]),
];
const conversation_glueWords = [
  makeWord("cnv001", "kata", "word", "noun", 1, ["v4"], {"sentences": [["Kata ini artinya apa?", "What does this word mean?"], ["Saya belajar kata baru setiap hari.", "I learn new words every day."]]}),
  makeWord("cnv002", "arti", "meaning", "noun", 1, ["v4"], {"sentences": [["Apa arti kata ini?", "What's the meaning of this word?"], ["Saya tidak tahu artinya.", "I don't know what it means."]]}),
  makeWord("cnv003", "cerita", "story / tell", "noun", 1, ["v4"], {"sentences": [["Ceritanya lucu sekali.", "The story is really funny."], ["Ayo cerita, ada apa?", "Come on, tell me, what happened?"]]}),
  makeWord("cnv004", "jelaskan", "explain", "verb", 1, ["v4"], {"sentences": [["Bisa jelaskan lagi?", "Can you explain again?"], ["Tolong jelaskan pelan-pelan.", "Please explain slowly."]]}),
  makeWord("cnv005", "mengerti", "understand", "verb", 1, ["v4"], {"sentences": [["Saya mengerti.", "I understand."], ["Maaf, saya tidak mengerti.", "Sorry, I don't understand."]]}),
  makeWord("cnv006", "paham", "understand / get it", "verb", 1, ["v4"], {"sentences": [["Kamu paham?", "Do you get it?"], ["Sekarang saya paham.", "Now I get it."]]}),
  makeWord("cnv007", "maksud", "meaning / intention", "noun", 1, ["v4"], {"sentences": [["Apa maksud kamu?", "What do you mean?"], ["Maksud saya, besok.", "I mean tomorrow."]]}),
  makeWord("cnv008", "contoh", "example", "noun", 1, ["v4"], {"sentences": [["Bisa kasih contoh?", "Can you give an example?"], ["Ini contoh yang bagus.", "This is a good example."]]}),
  makeWord("cnv009", "misalnya", "for example", "adverb", 1, ["v4"], {"sentences": [["Misalnya, nasi goreng.", "For example, fried rice."], ["Saya suka jus, misalnya jus mangga.", "I like juice, for example mango juice."]]}),
  makeWord("cnv010", "tentang", "about", "preposition", 1, ["v4"], {"sentences": [["Cerita tentang apa?", "What's the story about?"], ["Kita bicara tentang rencana besok.", "We're talking about tomorrow's plans."]]}),
  makeWord("cnv011", "soal", "about / matter", "noun", 1, ["v4"], {"sentences": [["Soal harga, nanti saja.", "About the price, later."], ["Ini soal penting.", "This is an important matter."]]}),
  makeWord("cnv012", "tetapi", "but (formal)", "conjunction", 1, ["v4"], {"sentences": [["Saya mau, tetapi saya sibuk.", "I want to, but I'm busy."], ["Mahal, tetapi bagus.", "Expensive, but good."]]}),
  makeWord("cnv013", "walaupun", "although / even though", "conjunction", 1, ["v4"], {"sentences": [["Walaupun hujan, kita tetap pergi.", "Even though it's raining, we're still going."], ["Walaupun capek, dia kerja.", "Although tired, she works."]]}),
  makeWord("cnv014", "tetap", "still / remain", "adverb", 1, ["v4"], {"sentences": [["Dia tetap tenang.", "She stayed calm."], ["Harga tetap sama.", "The price stays the same."]]}),
  makeWord("cnv015", "supaya", "so that", "conjunction", 1, ["v4"], {"sentences": [["Datang pagi supaya tidak macet.", "Come early so it's not busy on the roads."], ["Bicara pelan supaya saya mengerti.", "Speak slowly so I understand."]]}),
  makeWord("cnv016", "kemudian", "afterwards / then", "adverb", 1, ["v4"], {"sentences": [["Kemudian kita makan.", "Afterwards we eat."], ["Saya mandi, kemudian tidur.", "I shower, then sleep."]]}),
  makeWord("cnv017", "akhirnya", "finally / in the end", "adverb", 1, ["v4"], {"sentences": [["Akhirnya dia datang.", "Finally she came."], ["Akhirnya hujan berhenti.", "In the end the rain stopped."]]}),
  makeWord("cnv018", "pertama", "first", "adjective", 1, ["v4"], {"sentences": [["Ini pertama kali saya ke Bali.", "This is my first time in Bali."], ["Pertama, belok kiri.", "First, turn left."]]}),
  makeWord("cnv019", "kedua", "second", "adjective", 1, ["v4"], {"sentences": [["Ini kedua kali saya ke sini.", "This is my second time here."], ["Rumah kedua dari kiri.", "The second house from the left."]]}),
  makeWord("cnv020", "terakhir", "last / final", "adjective", 1, ["v4"], {"sentences": [["Ini yang terakhir.", "This is the last one."], ["Kapan terakhir kamu ke Ubud?", "When were you last in Ubud?"]]}),
  makeWord("cnv021", "selain", "besides / apart from", "preposition", 1, ["v4"], {"sentences": [["Selain nasi, ada apa?", "Besides rice, what is there?"], ["Selain kopi, saya suka teh.", "Apart from coffee, I like tea."]]}),
  makeWord("cnv022", "bahkan", "even", "adverb", 1, ["v4"], {"sentences": [["Bahkan anak-anak suka.", "Even the kids like it."], ["Dia bahkan tidak telepon.", "He didn't even call."]]}),
  makeWord("cnv023", "tiba-tiba", "suddenly", "adverb", 1, ["v4"], {"sentences": [["Tiba-tiba hujan.", "Suddenly it rained."], ["Listrik tiba-tiba mati.", "The power suddenly went out."]]}),
  makeWord("cnv024", "sekitar", "around / about", "adverb", 1, ["v4"], {"sentences": [["Sekitar jam tujuh.", "Around seven o'clock."], ["Harganya sekitar seratus ribu.", "It's about a hundred thousand."]]}),
  makeWord("cnv025", "antara", "between", "preposition", 1, ["v4"], {"sentences": [["Rumah saya antara pantai dan pasar.", "My house is between the beach and the market."], ["Pilih antara ini dan itu.", "Choose between this and that."]]}),
  makeWord("cnv026", "mengapa", "why (formal)", "adverb", 1, ["v4"], {"sentences": [["Mengapa kamu terlambat?", "Why are you late?"], ["Mengapa toko itu tutup?", "Why is that shop closed?"]]}),
  makeWord("cnv027", "apakah", "(question word) is it / do", "adverb", 1, ["v4"], {"sentences": [["Apakah kamu sudah makan?", "Have you eaten?"], ["Apakah ini benar?", "Is this right?"]]}),
  makeWord("cnv028", "yang mana", "which one", "phrase", 1, ["v4"], {"sentences": [["Yang mana punya kamu?", "Which one is yours?"], ["Kamu mau yang mana?", "Which one do you want?"]]}),
  makeWord("cnv029", "jawab", "answer (verb)", "verb", 1, ["v4"], {"sentences": [["Dia tidak jawab telepon.", "He didn't answer the phone."], ["Tolong jawab pertanyaan ini.", "Please answer this question."]]}),
  makeWord("cnv030", "pertanyaan", "question", "noun", 1, ["v4"], {"sentences": [["Saya ada pertanyaan.", "I have a question."], ["Pertanyaan bagus!", "Good question!"]]}),
  makeWord("cnv031", "ajak", "invite along / take (someone)", "verb", 1, ["v4"], {"sentences": [["Saya ajak teman saya.", "I'm bringing my friend."], ["Ajak anak-anak ke pantai.", "Take the kids to the beach."]]}),
  makeWord("cnv032", "pinjam", "borrow", "verb", 1, ["v4"], {"sentences": [["Boleh saya pinjam helm?", "Can I borrow a helmet?"], ["Saya pinjam motor teman.", "I borrowed a friend's scooter."]]}),
  makeWord("cnv033", "kembali", "return / go back", "verb", 1, ["v4"], {"sentences": [["Saya kembali jam lima.", "I'll be back at five."], ["Kapan kamu kembali ke Australia?", "When are you going back to Australia?"]]}),
  makeWord("cnv034", "simpan", "keep / store", "verb", 1, ["v4"], {"sentences": [["Tolong simpan kunci ini.", "Please keep this key."], ["Simpan di kulkas, ya.", "Keep it in the fridge."]]}),
  makeWord("cnv035", "buang", "throw away", "verb", 1, ["v4"], {"sentences": [["Tolong buang sampah.", "Please throw out the rubbish."], ["Jangan buang sampah di sini.", "Don't throw rubbish here."]]}),
  makeWord("cnv036", "pilih", "choose", "verb", 1, ["v4"], {"sentences": [["Kamu pilih yang mana?", "Which one do you choose?"], ["Silakan pilih.", "Please choose."]]}),
  makeWord("cnv037", "temukan", "find", "verb", 1, ["v4"], {"sentences": [["Saya temukan kunci di mobil.", "I found the key in the car."], ["Kamu temukan dompet kamu?", "Did you find your wallet?"]]}),
  makeWord("cnv038", "dompet", "wallet", "noun", 1, ["v4"], {"sentences": [["Dompet saya hilang.", "My wallet is lost."], ["Dompet ada di tas.", "The wallet is in the bag."]]}),
  makeWord("cnv039", "tukar", "exchange / swap", "verb", 1, ["v4"], {"sentences": [["Bisa tukar uang di sini?", "Can I change money here?"], ["Mau tukar tempat?", "Want to swap places?"]]}),
  makeWord("cnv040", "buka", "open", "verb", 1, ["v4"], {"sense": "verb", "sentences": [["Tolong buka pintu.", "Please open the door."], ["Toko buka jam delapan.", "The shop opens at eight."]]}),
  makeWord("cnv041", "tutup", "close / closed", "verb", 1, ["v4"], {"sense": "verb", "sentences": [["Tolong tutup jendela.", "Please close the window."], ["Warung tutup hari ini.", "The warung is closed today."]]}),
  makeWord("cnv042", "kesempatan", "chance / opportunity", "noun", 1, ["v4"], {"sentences": [["Ini kesempatan bagus.", "This is a good opportunity."], ["Kalau ada kesempatan, saya datang.", "If I get the chance, I'll come."]]}),
  makeWord("cnv043", "alasan", "reason", "noun", 1, ["v4"], {"sentences": [["Apa alasan kamu?", "What's your reason?"], ["Ada alasan penting.", "There's an important reason."]]}),
  makeWord("cnv044", "hal", "thing / matter", "noun", 1, ["v4"], {"sentences": [["Ada satu hal lagi.", "There's one more thing."], ["Hal ini penting.", "This matter is important."]]}),
  makeWord("cnv045", "cara", "way / how to", "noun", 1, ["v4"], {"sentences": [["Bagaimana caranya?", "How do you do it?"], ["Ini cara yang mudah.", "This is an easy way."]]}),
  makeWord("cnv046", "tempat", "place", "noun", 1, ["v4"], {"sentences": [["Tempat ini indah sekali.", "This place is really beautiful."], ["Ada tempat parkir?", "Is there a parking place?"]]}),
  makeWord("cnv047", "sesuatu", "something", "noun", 1, ["v4"], {"sentences": [["Saya mau tanya sesuatu.", "I want to ask something."], ["Ada sesuatu di mobil.", "There's something in the car."]]}),
  makeWord("cnv048", "seseorang", "someone", "noun", 1, ["v4"], {"sentences": [["Ada seseorang di depan.", "There's someone out the front."], ["Seseorang telepon tadi.", "Someone called earlier."]]}),
  makeWord("cnv049", "semua orang", "everyone", "noun", 1, ["v4"], {"sentences": [["Semua orang suka Bali.", "Everyone loves Bali."], ["Semua orang sudah datang.", "Everyone has arrived."]]}),
  makeWord("cnv050", "apa saja", "anything / whatever", "phrase", 1, ["v4"], {"sentences": [["Saya makan apa saja.", "I'll eat anything."], ["Apa saja boleh.", "Anything is fine."]]}),
  makeWord("cnv051", "kapan saja", "any time", "phrase", 1, ["v4"], {"sentences": [["Telepon saya kapan saja.", "Call me any time."], ["Datang kapan saja.", "Come any time."]]}),
  makeWord("cnv052", "di mana saja", "anywhere", "phrase", 1, ["v4"], {"sentences": [["Kita bisa makan di mana saja.", "We can eat anywhere."], ["Ada warung di mana saja.", "There are warungs everywhere."]]}),
  makeWord("cnv053", "siapa saja", "anyone", "phrase", 1, ["v4"], {"sentences": [["Siapa saja boleh ikut.", "Anyone can come."], ["Tanya siapa saja.", "Ask anyone."]]}),
  makeWord("cnv054", "sekali lagi", "once more / again", "phrase", 1, ["v4"], {"sentences": [["Tolong ulang sekali lagi.", "Please repeat it once more."], ["Terima kasih sekali lagi.", "Thank you once again."]]}),
  makeWord("cnv055", "lain kali", "next time", "phrase", 1, ["v4"], {"sentences": [["Lain kali saja, ya.", "Maybe next time."], ["Lain kali saya bawa teman.", "Next time I'll bring a friend."]]}),
  makeWord("cnv056", "omong-omong", "by the way", "phrase", 1, ["v4"], {"sentences": [["Omong-omong, kamu dari mana?", "By the way, where are you from?"], ["Omong-omong, besok libur?", "By the way, is tomorrow a day off?"]]}),
  makeWord("cnv057", "oh begitu", "oh, I see", "phrase", 1, ["v4"], {"sentences": [["Oh begitu, terima kasih.", "Oh, I see, thanks."], ["Oh begitu, saya mengerti.", "Oh I see, I understand."]]}),
  makeWord("cnv058", "betul", "correct / that's right", "adjective", 1, ["v4"], {"sentences": [["Betul sekali!", "Exactly right!"], ["Itu betul.", "That's correct."]]}),
  makeWord("cnv059", "pokoknya", "basically / the point is", "adverb", 1, ["v4"], {"sentences": [["Pokoknya, datang jam tujuh.", "Basically, come at seven."], ["Pokoknya enak sekali.", "Basically, it's really delicious."]]}),
  makeWord("cnv060", "begini", "like this", "adverb", 1, ["v4"], {"sentences": [["Caranya begini.", "It's done like this."], ["Begini saja, kita makan dulu.", "How about this — we eat first."]]}),
  makeWord("cnv061", "sepertinya", "it seems / looks like", "adverb", 1, ["v4"], {"sentences": [["Sepertinya mau hujan.", "It looks like it's going to rain."], ["Sepertinya dia sibuk.", "It seems he's busy."]]}),
];
const conversation_gluePhrases = [
  makePhrase("cnvP001", "Maaf, saya tidak mengerti.", "Sorry, I don't understand.", 1, ["v4"]),
  makePhrase("cnvP002", "Apa arti kata ini?", "What does this word mean?", 1, ["v4"]),
  makePhrase("cnvP003", "Bisa jelaskan lagi?", "Can you explain again?", 1, ["v4"]),
  makePhrase("cnvP004", "Apa maksud kamu?", "What do you mean?", 1, ["v4"]),
  makePhrase("cnvP005", "Oh begitu, terima kasih.", "Oh, I see, thanks.", 1, ["v4"]),
  makePhrase("cnvP006", "Saya ada pertanyaan.", "I have a question.", 1, ["v4"]),
  makePhrase("cnvP007", "Bisa kasih contoh?", "Can you give an example?", 1, ["v4"]),
  makePhrase("cnvP008", "Omong-omong, kamu dari mana?", "By the way, where are you from?", 1, ["v4"]),
  makePhrase("cnvP009", "Lain kali saja, ya.", "Maybe next time.", 1, ["v4"]),
  makePhrase("cnvP010", "Telepon saya kapan saja.", "Call me any time.", 1, ["v4"]),
  makePhrase("cnvP011", "Boleh saya pinjam ini?", "Can I borrow this?", 1, ["v4"]),
  makePhrase("cnvP012", "Saya kembali jam lima.", "I'll be back at five.", 1, ["v4"]),
  makePhrase("cnvP013", "Kamu mau yang mana?", "Which one do you want?", 1, ["v4"]),
  makePhrase("cnvP014", "Tiba-tiba listrik mati.", "Suddenly the power went out.", 1, ["v4"]),
];
const culture_lifeWords = [
  makeWord("cul001", "upacara", "ceremony", "noun", 1, ["v4"], {"sentences": [["Ada upacara di pura hari ini.", "There's a ceremony at the temple today."], ["Jalan ditutup karena upacara.", "The road is closed because of a ceremony."]]}),
  makeWord("cul002", "sembahyang", "pray (worship)", "verb", 1, ["v4"], {"sentences": [["Ibu sedang sembahyang.", "Mum is praying."], ["Mereka sembahyang setiap pagi.", "They pray every morning."]]}),
  makeWord("cul003", "doa", "prayer", "noun", 1, ["v4"], {"sentences": [["Terima kasih untuk doa kamu.", "Thank you for your prayers."], ["Kami kirim doa untuk keluarga kamu.", "We're sending prayers to your family."]]}),
  makeWord("cul004", "agama", "religion", "noun", 1, ["v4"], {"sentences": [["Agama dia Hindu.", "His religion is Hindu."], ["Di Indonesia ada banyak agama.", "There are many religions in Indonesia."]]}),
  makeWord("cul005", "adat", "custom / tradition", "noun", 1, ["v4"], {"sentences": [["Ini adat di desa kami.", "This is the custom in our village."], ["Tolong hormati adat di sini.", "Please respect the customs here."]]}),
  makeWord("cul006", "budaya", "culture", "noun", 1, ["v4"], {"sentences": [["Budaya Bali sangat indah.", "Balinese culture is very beautiful."], ["Saya suka belajar budaya Indonesia.", "I like learning about Indonesian culture."]]}),
  makeWord("cul007", "tradisi", "tradition", "noun", 1, ["v4"], {"sentences": [["Ini tradisi keluarga kami.", "This is our family tradition."], ["Tradisi itu sudah lama sekali.", "That tradition is very old."]]}),
  makeWord("cul008", "tari", "dance", "noun", 1, ["v4"], {"sentences": [["Tari Bali indah sekali.", "Balinese dance is really beautiful."], ["Kita nonton tari malam ini.", "We're watching a dance tonight."]]}),
  makeWord("cul009", "penari", "dancer", "noun", 1, ["v4"], {"sentences": [["Penari itu masih muda.", "That dancer is still young."], ["Anak dia penari.", "Her child is a dancer."]]}),
  makeWord("cul010", "gamelan", "gamelan (orchestra)", "noun", 1, ["v4"], {"sentences": [["Saya suka suara gamelan.", "I love the sound of the gamelan."], ["Anak-anak belajar gamelan.", "The kids are learning gamelan."]]}),
  makeWord("cul011", "pakaian adat", "traditional dress", "noun", 1, ["v4"], {"sentences": [["Pakai pakaian adat ke pura.", "Wear traditional dress to the temple."], ["Pakaian adat Bali cantik.", "Balinese traditional dress is beautiful."]]}),
  makeWord("cul012", "sarung", "sarong", "noun", 1, ["v4"], {"sentences": [["Pakai sarung di pura, ya.", "Wear a sarong at the temple."], ["Saya beli sarung di pasar.", "I bought a sarong at the market."]]}),
  makeWord("cul013", "kain", "cloth / fabric", "noun", 1, ["v4"], {"sentences": [["Kain ini bagus sekali.", "This fabric is really nice."], ["Berapa harga kain ini?", "How much is this cloth?"]]}),
  makeWord("cul014", "hari raya", "religious holiday", "noun", 1, ["v4"], {"sentences": [["Besok hari raya.", "Tomorrow is a religious holiday."], ["Saat hari raya, toko tutup.", "On holy days, shops are closed."]]}),
  makeWord("cul015", "libur nasional", "public holiday", "noun", 1, ["v4"], {"sentences": [["Hari ini libur nasional.", "Today is a public holiday."], ["Bank tutup saat libur nasional.", "Banks are closed on public holidays."]]}),
  makeWord("cul016", "bank", "bank", "noun", 1, ["v4"], {"sentences": [["Bank buka jam delapan.", "The bank opens at eight."], ["Saya perlu ke bank.", "I need to go to the bank."]]}),
  makeWord("cul017", "desa", "village", "noun", 1, ["v4"], {"sentences": [["Desa ini tenang sekali.", "This village is very peaceful."], ["Dia tinggal di desa.", "She lives in a village."]]}),
  makeWord("cul018", "kota", "city / town", "noun", 1, ["v4"], {"sentences": [["Kota itu ramai sekali.", "That town is really busy."], ["Saya mau ke kota.", "I want to go to town."]]}),
  makeWord("cul019", "turis", "tourist", "noun", 1, ["v4"], {"sentences": [["Banyak turis di Canggu.", "There are lots of tourists in Canggu."], ["Saya bukan turis, saya tinggal di sini.", "I'm not a tourist, I live here."]]}),
  makeWord("cul020", "pemandu", "guide", "noun", 1, ["v4"], {"sentences": [["Pemandu kami ramah sekali.", "Our guide is really friendly."], ["Kita perlu pemandu ke gunung.", "We need a guide for the mountain."]]}),
  makeWord("cul021", "sopan santun", "manners", "noun", 1, ["v4"], {"sentences": [["Sopan santun penting di Bali.", "Manners are important in Bali."], ["Anak itu punya sopan santun.", "That child has good manners."]]}),
  makeWord("cul022", "hormat", "respect", "noun", 1, ["v4"], {"sentences": [["Tolong hormat di pura.", "Please be respectful at the temple."], ["Saya hormat pada budaya Bali.", "I respect Balinese culture."]]}),
  makeWord("cul023", "hormati", "respect (something)", "verb", 1, ["v4"], {"sentences": [["Hormati orang tua.", "Respect your elders."], ["Kita harus hormati adat.", "We must respect the customs."]]}),
  makeWord("cul024", "masjid", "mosque", "noun", 1, ["v4"], {"sentences": [["Ada masjid dekat pasar.", "There's a mosque near the market."], ["Masjid itu besar.", "That mosque is big."]]}),
  makeWord("cul025", "gereja", "church", "noun", 1, ["v4"], {"sentences": [["Ada gereja di Kuta.", "There's a church in Kuta."], ["Gereja itu tua sekali.", "That church is very old."]]}),
  makeWord("cul026", "suci", "holy / sacred", "adjective", 1, ["v4"], {"sentences": [["Gunung itu suci.", "That mountain is sacred."], ["Ini tempat suci.", "This is a holy place."]]}),
  makeWord("cul027", "perayaan", "celebration", "noun", 1, ["v4"], {"sentences": [["Ada perayaan besar di desa.", "There's a big celebration in the village."], ["Perayaan itu ramai sekali.", "The celebration was really lively."]]}),
  makeWord("cul028", "rayakan", "celebrate", "verb", 1, ["v4"], {"sentences": [["Kita rayakan ulang tahun dia.", "We're celebrating her birthday."], ["Bagaimana kamu rayakan Natal?", "How do you celebrate Christmas?"]]}),
  makeWord("cul029", "ulang tahun", "birthday", "noun", 1, ["v4"], {"sentences": [["Selamat ulang tahun!", "Happy birthday!"], ["Ulang tahun saya bulan depan.", "My birthday is next month."]]}),
  makeWord("cul030", "hadiah", "gift / present", "noun", 1, ["v4"], {"sentences": [["Ini hadiah untuk kamu.", "This is a present for you."], ["Terima kasih untuk hadiahnya.", "Thanks for the gift."]]}),
  makeWord("cul031", "oleh-oleh", "souvenir / gift from a trip", "noun", 1, ["v4"], {"sentences": [["Saya beli oleh-oleh untuk keluarga.", "I bought souvenirs for my family."], ["Ini oleh-oleh dari Australia.", "This is a gift from Australia."]]}),
  makeWord("cul032", "kerajinan", "handicraft", "noun", 1, ["v4"], {"sentences": [["Kerajinan Bali terkenal.", "Balinese handicrafts are famous."], ["Ada pasar kerajinan di Ubud.", "There's a craft market in Ubud."]]}),
  makeWord("cul033", "lukisan", "painting", "noun", 1, ["v4"], {"sentences": [["Lukisan ini indah sekali.", "This painting is really beautiful."], ["Saya beli lukisan di Ubud.", "I bought a painting in Ubud."]]}),
  makeWord("cul034", "seni", "art", "noun", 1, ["v4"], {"sentences": [["Ubud terkenal dengan seni.", "Ubud is famous for art."], ["Saya suka seni Bali.", "I like Balinese art."]]}),
  makeWord("cul035", "seniman", "artist", "noun", 1, ["v4"], {"sentences": [["Dia seniman terkenal.", "He's a famous artist."], ["Banyak seniman tinggal di Ubud.", "Lots of artists live in Ubud."]]}),
  makeWord("cul036", "patung", "statue", "noun", 1, ["v4"], {"sentences": [["Patung itu besar sekali.", "That statue is really big."], ["Ada patung di depan rumah.", "There's a statue in front of the house."]]}),
  makeWord("cul037", "kayu", "wood", "noun", 1, ["v4"], {"sentences": [["Meja ini dari kayu.", "This table is made of wood."], ["Patung kayu itu bagus.", "That wooden statue is nice."]]}),
  makeWord("cul038", "batu", "stone / rock", "noun", 1, ["v4"], {"sentences": [["Patung batu itu tua.", "That stone statue is old."], ["Ada batu besar di jalan.", "There's a big rock on the road."]]}),
  makeWord("cul039", "sunyi", "silent / very quiet", "adjective", 1, ["v4"], {"sentences": [["Saat Nyepi, Bali sunyi sekali.", "On Nyepi, Bali is completely silent."], ["Malam ini sunyi.", "It's very quiet tonight."]]}),
  makeWord("cul040", "penduduk", "residents / locals", "noun", 1, ["v4"], {"sentences": [["Penduduk desa ramah.", "The village residents are friendly."], ["Banyak penduduk kerja di hotel.", "Lots of locals work in hotels."]]}),
  makeWord("cul041", "lokal", "local", "adjective", 1, ["v4"], {"sentences": [["Saya suka makanan lokal.", "I like local food."], ["Dia pemandu lokal.", "He's a local guide."]]}),
  makeWord("cul042", "orang asing", "foreigner", "noun", 1, ["v4"], {"sentences": [["Banyak orang asing tinggal di Bali.", "Lots of foreigners live in Bali."], ["Saya orang asing, tapi saya suka di sini.", "I'm a foreigner, but I like it here."]]}),
  makeWord("cul043", "bahasa daerah", "local language", "noun", 1, ["v4"], {"sentences": [["Di Bali ada bahasa daerah.", "In Bali there's a local language."], ["Saya belum bisa bahasa daerah.", "I can't speak the local language yet."]]}),
];
const culture_lifePhrases = [
  makePhrase("culP001", "Ada upacara hari ini?", "Is there a ceremony today?", 1, ["v4"]),
  makePhrase("culP002", "Saya harus pakai sarung?", "Do I need to wear a sarong?", 1, ["v4"]),
  makePhrase("culP003", "Boleh masuk ke pura?", "Can I go into the temple?", 1, ["v4"]),
  makePhrase("culP004", "Selamat hari raya!", "Happy holiday!", 1, ["v4"]),
  makePhrase("culP005", "Selamat ulang tahun!", "Happy birthday!", 1, ["v4"]),
  makePhrase("culP006", "Ini hadiah untuk kamu.", "This is a present for you.", 1, ["v4"]),
  makePhrase("culP007", "Saya suka budaya Bali.", "I love Balinese culture.", 1, ["v4"]),
  makePhrase("culP008", "Saya bukan turis, saya tinggal di sini.", "I'm not a tourist, I live here.", 1, ["v4"]),
  makePhrase("culP009", "Toko tutup karena hari raya.", "The shop's closed for the holiday.", 1, ["v4"]),
  makePhrase("culP010", "Saya mau beli oleh-oleh.", "I want to buy some souvenirs.", 1, ["v4"]),
  makePhrase("culP011", "Dia seniman lokal.", "She's a local artist.", 1, ["v4"]),
  makePhrase("culP012", "Hari ini libur nasional.", "Today is a public holiday.", 1, ["v4"]),
];

// Casual spoken forms (taught from Level 3 in Slang & Texting), each linked to its standard word.
const casualWords = [
  makeWord("cas001", "nggak", "no / not (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "tidak", "register": "informal", "sentences": [["Saya nggak tahu.", "I dunno."], ["Nggak apa-apa.", "It's fine."]]}),
  makeWord("cas002", "makasih", "thanks (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "terima kasih", "register": "informal", "sentences": [["Makasih, ya!", "Thanks!"], ["Makasih banyak, Mbak.", "Thanks a lot."]]}),
  makeWord("cas003", "gitu", "like that (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "begitu", "register": "informal", "sentences": [["Oh, gitu.", "Oh, I see."], ["Jangan gitu, dong.", "Don't be like that."]]}),
  makeWord("cas004", "gini", "like this (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "begini", "register": "informal", "sentences": [["Caranya gini.", "You do it like this."], ["Gini aja, kita pergi besok.", "How about this — we go tomorrow."]]}),
  makeWord("cas005", "cuma", "only / just (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "hanya", "register": "informal", "sentences": [["Saya cuma mau teh.", "I just want tea."], ["Cuma lima menit.", "Only five minutes."]]}),
  makeWord("cas006", "bikin", "make (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "buat", "register": "informal", "sentences": [["Saya bikin kopi.", "I'm making coffee."], ["Siapa bikin ini?", "Who made this?"]]}),
  makeWord("cas007", "ketemu", "meet (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "bertemu", "register": "informal", "sentences": [["Ketemu di mana?", "Where shall we meet?"], ["Sampai ketemu besok!", "See you tomorrow!"]]}),
  makeWord("cas008", "sampe", "until / arrive (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "sampai", "register": "informal", "sentences": [["Udah sampe?", "Have you arrived?"], ["Sampe besok, ya.", "Until tomorrow."]]}),
  makeWord("cas009", "nih", "here / this (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "ini", "register": "informal", "sentences": [["Ini nih, kopinya.", "Here you go, your coffee."], ["Enak nih!", "This is good!"]]}),
  makeWord("cas010", "tuh", "there / that (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "itu", "register": "informal", "sentences": [["Itu tuh, di sana.", "That one, over there."], ["Lihat tuh!", "Look at that!"]]}),
  makeWord("cas011", "mending", "better to (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "lebih baik", "register": "informal", "sentences": [["Mending naik ojek.", "Better to take an ojek."], ["Mending besok aja.", "Better make it tomorrow."]]}),
  makeWord("cas012", "soalnya", "because (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "karena", "register": "informal", "sentences": [["Saya nggak ikut, soalnya capek.", "I'm not coming, because I'm tired."], ["Macet, soalnya hujan.", "It's jammed because of the rain."]]}),
  makeWord("cas013", "nanya", "ask (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "tanya", "register": "informal", "sentences": [["Boleh nanya?", "Can I ask something?"], ["Saya mau nanya harga.", "I want to ask the price."]]}),
  makeWord("cas014", "nunggu", "wait (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "tunggu", "register": "informal", "sentences": [["Saya nunggu di depan.", "I'm waiting out the front."], ["Lagi nunggu ojek.", "Waiting for an ojek."]]}),
  makeWord("cas015", "nyari", "look for (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "cari", "register": "informal", "sentences": [["Lagi nyari apa?", "What are you looking for?"], ["Saya nyari kunci.", "I'm looking for the key."]]}),
  makeWord("cas016", "ngomong", "talk / say (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "bicara", "register": "informal", "sentences": [["Dia ngomong apa?", "What did he say?"], ["Jangan ngomong gitu.", "Don't say that."]]}),
  makeWord("cas017", "pake", "use / wear (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "pakai", "register": "informal", "sentences": [["Pake helm, ya!", "Wear a helmet!"], ["Bisa pake QRIS?", "Can I use QRIS?"]]}),
  makeWord("cas018", "abis", "finished / run out (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "habis", "register": "informal", "sentences": [["Air minum abis.", "The drinking water's run out."], ["Abis makan, kita jalan.", "After eating, we'll head off."]]}),
  makeWord("cas019", "kayaknya", "seems like (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "sepertinya", "register": "informal", "sentences": [["Kayaknya mau hujan.", "Looks like rain."], ["Kayaknya dia udah pulang.", "Seems like he's gone home."]]}),
  makeWord("cas020", "iya", "yes (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "ya", "register": "informal", "sentences": [["Iya, betul.", "Yeah, that's right."], ["Iya, saya datang.", "Yes, I'm coming."]]}),
  makeWord("cas021", "dateng", "come (casual)", "casual", 2, ["casual", "v4"], {"casual": true, "standard": "datang", "register": "informal", "sentences": [["Kapan dateng?", "When are you coming?"], ["Dia udah dateng.", "He's arrived."]]}),
];
const casualPhrases = [
  makePhrase("casP001", "Nggak apa-apa, santai aja.", "It's fine, no worries.", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP002", "Udah makan belom?", "Have you eaten yet?", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP003", "Makasih banyak, ya!", "Thanks heaps!", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP004", "Gimana kabarnya?", "How's it going?", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP005", "Lagi ngapain?", "What are you up to?", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP006", "Enak banget!", "So good!", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP007", "Saya nggak ngerti.", "I don't get it.", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP008", "Sampai ketemu besok!", "See you tomorrow!", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP009", "Mending besok aja.", "Better make it tomorrow.", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP010", "Saya cuma mau lihat-lihat.", "I'm just looking.", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP011", "Kok mahal banget?", "How come it's so expensive?", 2, ["casual", "v4"], "", [], { register: "informal" }),
  makePhrase("casP012", "Iya, bener.", "Yeah, that's right.", 2, ["casual", "v4"], "", [], { register: "informal" }),
];
topicCoreWords.slang_texting.push(...casualWords);
slangPhrases.push(...casualPhrases);

// Existing slang words: casual, linked to the standard word (shown in Words, accepted as answers).
const CASUAL_LINKS = {"gak": "tidak", "udah": "sudah", "belom": "belum", "aja": "saja", "banget": "sangat", "emang": "memang", "gimana": "bagaimana", "kayak": "seperti", "bener": "benar", "ngerti": "mengerti", "tau": "tahu", "pengen": "ingin", "kalo": "kalau", "yg": "yang", "sdh": "sudah", "blm": "belum", "tdk": "tidak", "jg": "juga", "tp": "tapi", "utk": "untuk", "bgt": "sangat", "skrg": "sekarang", "sy": "saya", "dmn": "di mana", "bsk": "besok", "mksh": "terima kasih", "gpp": "tidak apa-apa"};
// Example sentences for existing words that had none (or only one) — used for sentence practice.
const EXTRA_SENTENCES = {
  "mana": [["Mau ke mana?", "Where are you going?"], ["Toilet di mana?", "Where is the toilet?"], ["Kamu dari mana?", "Where are you from?"]],
  "aku": [["Aku mau kopi.", "I want coffee."], ["Aku sangat capek.", "I'm really tired."]],
  "Anda": [["Anda dari mana?", "Where are you from?"], ["Terima kasih, Anda sangat baik.", "Thank you, you're very kind."]],
  "sepi": [["Pantai ini sepi.", "This beach is quiet."], ["Jalan sepi malam ini.", "The road is quiet tonight."]],
  "juga": [["Saya juga mau.", "I want one too."], ["Dia juga dari Australia.", "She's from Australia too."]],
  "hanya": [["Saya hanya mau air.", "I only want water."], ["Hanya lima menit.", "Only five minutes."]],
  "sering": [["Saya sering ke pantai.", "I often go to the beach."], ["Dia sering terlambat.", "He's often late."]],
  "sendiri": [["Saya datang sendiri.", "I came by myself."], ["Dia tinggal sendiri.", "She lives alone."]],
  "Kak": [["Terima kasih, Kak.", "Thank you."], ["Kak, ini berapa?", "Excuse me, how much is this?"]],
  "Dik": [["Dik, mau ke mana?", "Where are you going?"], ["Terima kasih, Dik.", "Thanks."]],
  "sama-sama": [["Terima kasih! — Sama-sama.", "Thank you! — You're welcome."], ["Sama-sama, Pak.", "You're welcome, sir."]],
  "klinik": [["Klinik di mana?", "Where's the clinic?"], ["Saya perlu ke klinik.", "I need to go to the clinic."]],
  "kebakaran": [["Ada kebakaran!", "There's a fire!"], ["Tolong, ada kebakaran di dapur!", "Help, there's a fire in the kitchen!"]],
  "resep": [["Saya punya resep dokter.", "I have a doctor's prescription."], ["Obat ini perlu resep.", "This medicine needs a prescription."]],
  "mual": [["Saya mual.", "I feel nauseous."], ["Dia mual dan pusing.", "She feels sick and dizzy."]],
  "muntah": [["Anak saya muntah.", "My child is vomiting."], ["Saya muntah tadi malam.", "I vomited last night."]],
  "diare": [["Saya diare.", "I have diarrhoea."], ["Ada obat diare?", "Do you have medicine for diarrhoea?"]],
  "sakit gigi": [["Saya sakit gigi.", "I have a toothache."], ["Ada dokter untuk sakit gigi?", "Is there a doctor for toothache?"]],
  "kecopetan": [["Saya kecopetan di pasar.", "I got pickpocketed at the market."], ["Dia kecopetan tadi.", "She got pickpocketed earlier."]],
  "manis": [["Teh ini terlalu manis.", "This tea is too sweet."], ["Jangan terlalu manis, ya.", "Not too sweet, please."]],
  "asin": [["Ikan ini terlalu asin.", "This fish is too salty."], ["Sambal ini asin.", "This sambal is salty."]],
  "minuman": [["Mau minuman apa?", "What drink would you like?"], ["Minuman di sini murah.", "The drinks here are cheap."]],
  "sayur": [["Saya mau sayur saja.", "I just want vegetables."], ["Ada sayur?", "Do you have vegetables?"]],
  "daging": [["Saya tidak makan daging.", "I don't eat meat."], ["Ada daging di sini?", "Is there meat in this?"]],
  "uang pas": [["Saya ada uang pas.", "I have the exact money."], ["Tolong bayar pakai uang pas.", "Please pay with exact money."]],
  "juta": [["Harga motor itu sepuluh juta.", "That scooter costs ten million."], ["Sewa villa satu bulan berapa juta?", "How many million is the villa per month?"]],
  "ratus": [["Harganya tiga ratus ribu.", "It's three hundred thousand."], ["Lima ratus ribu terlalu mahal.", "Five hundred thousand is too expensive."]],
  "ongkos": [["Ongkos ke bandara berapa?", "What's the fare to the airport?"], ["Ongkos sudah bayar.", "The fare's already paid."]],
  "saldo": [["Saldo saya sedikit.", "My balance is low."], ["Tolong cek saldo.", "Please check the balance."]],
  "utang": [["Saya masih ada utang.", "I still owe money."], ["Utang saya berapa?", "How much do I owe?"]],
  "lunas": [["Sudah lunas.", "It's fully paid."], ["Utang saya sudah lunas.", "My debt is paid off."]],
  "goceng": [["Parkir goceng.", "Parking is five thousand."], ["Ini goceng, ya.", "Here's five thousand."]],
  "ceban": [["Kopi ceban.", "The coffee is ten thousand."], ["Ongkos parkir ceban.", "Parking costs ten thousand."]],
  "dua ribu": [["Parkir dua ribu.", "Parking is two thousand."], ["Ini dua ribu, Pak.", "Here's two thousand."]],
  "dua puluh ribu": [["Nasi goreng dua puluh ribu.", "The fried rice is twenty thousand."], ["Bensin dua puluh ribu, ya.", "Twenty thousand of petrol, please."]],
  "dua ratus ribu": [["Pijat dua ratus ribu.", "The massage is two hundred thousand."], ["Saya bayar dua ratus ribu.", "I'll pay two hundred thousand."]],
  "lima ratus ribu": [["Sewa motor lima ratus ribu satu minggu.", "Scooter hire is five hundred thousand a week."], ["Ada kembalian untuk lima ratus ribu?", "Do you have change for five hundred thousand?"]],
  "satu juta": [["Harganya satu juta.", "It costs one million."], ["Satu juta terlalu mahal.", "One million is too expensive."]],
  "antar": [["Bisa antar saya ke pantai?", "Can you take me to the beach?"], ["Tolong antar makanan ke villa.", "Please deliver the food to the villa."]],
  "bensin": [["Bensin di sini mahal.", "Petrol is expensive here."], ["Saya perlu beli bensin.", "I need to buy petrol."]],
  "pom bensin": [["Pom bensin di mana?", "Where's the petrol station?"], ["Ada pom bensin dekat sini.", "There's a petrol station near here."]],
  "tilang": [["Polisi kasih saya tilang.", "The police gave me a fine."], ["Saya kena tilang kemarin.", "I got a traffic fine yesterday."]],
  "tukang parkir": [["Bayar tukang parkir dua ribu.", "Pay the parking attendant two thousand."], ["Tukang parkir ada di depan.", "The parking attendant is out the front."]],
  "ojol": [["Saya pesan ojol.", "I'm ordering an app ojek."], ["Ojol sudah datang.", "The ojek has arrived."]],
  "tujuan": [["Tujuan saya ke Ubud.", "My destination is Ubud."], ["Tujuan kamu di mana?", "Where's your destination?"]],
  "batal": [["Ojek saya batal.", "My ojek cancelled."], ["Jangan batal, ya.", "Please don't cancel."]],
  "tarif": [["Tarif ke bandara berapa?", "What's the fare to the airport?"], ["Tarif malam lebih mahal.", "The night rate is more expensive."]],
  "jual": [["Mereka jual kopi di sini.", "They sell coffee here."], ["Dia jual kelapa muda.", "She sells young coconuts."]],
  "perbaiki": [["Bisa perbaiki AC?", "Can you fix the AC?"], ["Tolong perbaiki pintu ini.", "Please fix this door."]],
  "empat": [["Kami empat orang.", "There are four of us."], ["Saya mau empat kopi.", "I'd like four coffees."]],
  "dua belas": [["Sekarang jam dua belas.", "It's twelve o'clock now."], ["Ada dua belas orang.", "There are twelve people."]],
  "seribu": [["Ini seribu.", "This is one thousand."], ["Harganya seribu saja.", "It's only one thousand."]],
  "sepuluh ribu": [["Kopi sepuluh ribu.", "The coffee is ten thousand."], ["Parkir sepuluh ribu? Mahal!", "Ten thousand for parking? Expensive!"]],
  "apa kabar": [["Apa kabar, Pak?", "How are you, sir?"], ["Apa kabar, Bu?", "How are you, ma'am?"]],
  "suami": [["Suami saya dari Australia.", "My husband is from Australia."], ["Suami dia sopir.", "Her husband is a driver."]],
  "situ": [["Tunggu di situ, ya.", "Wait there."], ["Kunci ada di situ.", "The key is there."]],
  "bawah": [["Kunci ada di bawah.", "The key is down below."], ["Saya tunggu di bawah.", "I'll wait downstairs."]],
  "samping": [["Warung di samping hotel.", "The warung is beside the hotel."], ["Parkir di samping, ya.", "Park at the side."]],
  "jalan raya": [["Rumah saya dekat jalan raya.", "My house is near the main road."], ["Tunggu di jalan raya.", "Wait on the main road."]],
  "sih": [["Kenapa sih?", "What's up, then?"], ["Enak sih, tapi mahal.", "It's good, though expensive."]],
  "deh": [["Ya udah deh.", "OK then."], ["Coba deh!", "Go on, try it!"]],
  "kan": [["Enak, kan?", "It's good, isn't it?"], ["Kamu dari Australia, kan?", "You're from Australia, right?"]],
  "emang": [["Emang enak!", "It really is good!"], ["Emang kenapa?", "Why, what's wrong?"]],
  "kayak": [["Kayak gini, ya?", "Like this?"], ["Kayak gitu.", "Like that."]],
  "cewek": [["Cewek itu teman saya.", "That girl is my friend."], ["Ada dua cewek di depan.", "There are two girls out the front."]],
  "cowok": [["Cowok itu sopir.", "That guy is a driver."], ["Ada cowok di depan.", "There's a guy out the front."]],
  "bule": [["Banyak bule di Canggu.", "There are lots of Westerners in Canggu."], ["Saya bule, tapi tinggal di sini.", "I'm a Westerner, but I live here."]],
  "mantap": [["Mantap!", "Awesome!"], ["Nasi goreng ini mantap.", "This fried rice is great."]],
  "keren": [["Motor kamu keren.", "Your scooter is cool."], ["Keren banget!", "So cool!"]],
  "gue": [["Gue dari Jakarta.", "I'm from Jakarta."], ["Gue mau kopi.", "I want a coffee."]],
  "lo": [["Lo mau ke mana?", "Where are you going?"], ["Lo udah makan?", "Have you eaten?"]],
  "tau": [["Saya nggak tau.", "I don't know."], ["Kamu tau alamatnya?", "Do you know the address?"]],
  "pengen": [["Saya pengen makan sate.", "I feel like eating satay."], ["Pengen ke pantai.", "I wanna go to the beach."]],
  "kalo": [["Kalo hujan, kita di rumah.", "If it rains, we'll stay home."], ["Kalo bisa, besok.", "If possible, tomorrow."]],
  "jauh": [["Pantai tidak jauh dari sini.", "The beach isn't far from here."]],
  "bersih": [["Kamar ini sangat bersih.", "This room is very clean."]],
  "mudah": [["Ini mudah.", "This is easy."]],
  "atau": [["Kopi atau teh?", "Coffee or tea?"]],
  "akan": [["Saya akan datang besok.", "I will come tomorrow."]],
  "jadi": [["Jadi, berapa semua?", "So, how much is everything?"]],
  "bilang": [["Dia bilang besok.", "He said tomorrow."]],
  "Bu": [["Terima kasih, Bu.", "Thank you, ma'am."]],
  "Mas": [["Mas, minta struk, ya.", "A receipt, please."]],
  "permisi": [["Permisi, Pak.", "Excuse me, sir."]],
  "polisi": [["Tolong panggil polisi!", "Please call the police!"]],
  "ambulans": [["Panggil ambulans sekarang!", "Call an ambulance now!"]],
  "rumah sakit": [["Rumah sakit di mana?", "Where's the hospital?"]],
  "kecelakaan": [["Ada kecelakaan di jalan.", "There's been an accident on the road."]],
  "darurat": [["Ini darurat!", "This is an emergency!"]],
  "demam": [["Anak saya demam.", "My child has a fever."]],
  "pusing": [["Saya sangat pusing.", "I feel really dizzy."]],
  "batuk": [["Saya batuk dari kemarin.", "I've had a cough since yesterday."]],
  "berdarah": [["Saya berdarah, tolong!", "I'm bleeding, help!"]],
  "patah": [["Dokter bilang patah.", "The doctor said it's broken."]],
  "sakit perut": [["Saya sakit perut.", "I have a stomach ache."]],
  "sakit kepala": [["Saya sakit kepala dari pagi.", "I've had a headache since this morning."]],
  "dicuri": [["Motor saya dicuri.", "My scooter was stolen."]],
  "gatal": [["Saya gatal karena nyamuk.", "I'm itchy from the mosquitoes."]],
  "bungkus": [["Nasi goreng satu, bungkus.", "One fried rice, takeaway."]],
  "kacang": [["Saya alergi kacang.", "I'm allergic to peanuts."]],
  "kembalian": [["Ini kembalian kamu.", "Here's your change."]],
  "uang kecil": [["Maaf, saya tidak ada uang kecil.", "Sorry, I don't have small notes."]],
  "kartu": [["Bisa bayar pakai kartu?", "Can I pay by card?"]],
  "struk": [["Minta struk, ya.", "A receipt, please."]],
  "biaya": [["Biaya ke bandara berapa?", "How much does it cost to the airport?"]],
  "pajak": [["Ada pajak?", "Is there tax?"]],
  "lima ribu": [["Air minum lima ribu.", "The water is five thousand."]],
  "alamat": [["Alamat villa saya kirim di WhatsApp.", "I'll send the villa address on WhatsApp."]],
  "langsung": [["Langsung ke bandara, ya.", "Straight to the airport, please."]],
  "hampir": [["Saya hampir sampai.", "I'm almost there."]],
  "lampu merah": [["Belok kiri di lampu merah.", "Turn left at the traffic lights."]],
  "bengkel": [["Ada bengkel dekat sini?", "Is there a repair shop near here?"]],
  "ban": [["Ban motor saya bocor.", "My scooter has a flat tyre."]],
  "STNK": [["STNK ada di motor.", "The registration papers are on the scooter."]],
  "sewa": [["Saya mau sewa motor.", "I want to rent a scooter."]],
  "aplikasi": [["Pesan di aplikasi saja.", "Just order it on the app."]],
  "titik jemput": [["Titik jemput di depan hotel.", "The pickup point is in front of the hotel."]],
  "bintang": [["Saya kasih bintang lima.", "I'll give five stars."]],
  "jas hujan": [["Ada jas hujan?", "Do you have a raincoat?"]],
  "posisi": [["Posisi kamu di mana?", "Where are you right now?"]],
  "atas nama": [["Atas nama siapa? Atas nama Tony.", "Under what name? Under Tony."]],
  "kolam": [["Tolong bersihkan kolam.", "Please clean the pool."]],
  "siapkan": [["Tolong siapkan kamar.", "Please get the room ready."]],
  "ukuran": [["Ada ukuran besar?", "Is there a large size?"]],
  "kurang": [["Bisa kurang sedikit?", "Can you lower it a bit?"]],
  "coba": [["Boleh saya coba?", "Can I try?"]],
  "sebelas": [["Saya tidur jam sebelas.", "I go to bed at eleven."]],
  "dua puluh": [["Saya tunggu dua puluh menit.", "I'll wait twenty minutes."]],
  "seratus ribu": [["Harganya seratus ribu.", "It's a hundred thousand."]],
  "seberang": [["Warung itu di seberang jalan.", "That warung is across the road."]],
  "pojok": [["Tokonya di pojok.", "The shop is on the corner."]],
  "belom": [["Saya belom makan.", "I haven't eaten yet."]],
  "dong": [["Ayo dong!", "Come on!"]],
  "ngapain": [["Lagi ngapain?", "What are you doing?"]],
  "bener": [["Bener, ya?", "Is that right?"]],
  "ngerti": [["Saya nggak ngerti.", "I don't get it."]],
  "otw": [["Saya otw, ya.", "I'm on my way."]],
  "janji": [["Saya ada janji jam tiga.", "I have an appointment at three."]],
  "tersedia": [["Kamar masih tersedia?", "Is the room still available?"]],
  "konfirmasi": [["Tolong kirim konfirmasi.", "Please send a confirmation."]],
  "ubah": [["Bisa ubah jadwal?", "Can I change the schedule?"]],
};

const topic = (id, label, priority, description, phrases, extra = {}) => ({
  id,
  label,
  priority,
  description,
  coreWords: topicCoreWords[id] || [],
  phrases,
  conversationChains: conversations[id] || [],
  ...extra
});

const topics = [
  topic("core_basics", "Core Basics", 1, "Pronouns, glue words, question words, common verbs, and survival patterns.", [
    ...coreBasicsPhrases,
    ...buildPatternPhrases("coreCan", "Bisa ___?", "Can you ___?", verbs.slice(0, 12), 1, ["core", "pattern:bisa"], "base"),
    ...buildPatternPhrases("coreWant", "Saya mau ___", "I want to ___", verbs.slice(0, 12), 1, ["core", "pattern:saya_mau"], "base"),
    ...buildPatternPhrases("coreAlready", "Saya sudah ___", "I have already ___", verbs.slice(0, 10), 2, ["core", "pattern:sudah"], "past"),
    ...buildPatternPhrases("coreNotYet", "Saya belum ___", "I have not ___ yet", verbs.slice(0, 10), 2, ["core", "pattern:belum"], "past"),
    ...buildPatternPhrases("coreNeed", "Saya perlu ___", "I need ___", needs, 2, ["core", "pattern:perlu"])
  ]),
  topic("address_politeness", "Greetings & Politeness", 2, "Pak, Bu, Mas, Mbak — greetings and polite requests.", addressPhrases),
  topic("emergency_health", "Emergency & Health", 3, "Police, hospitals, symptoms, bites, theft, and getting help fast.", emergencyPhrases),
  topic("warung_food", "Warung & Food", 4, "Ordering food, drinks, spice level, preferences, bills, and recommendations.", warungPhrases),
  topic("money_payments", "Money & Payments", 5, "Cash, change, QRIS, receipts, big rupiah numbers, and price shorthand.", moneyPhrases),
  topic("transport_driver", "Transport & Scooters", 6, "Drivers, pickups, traffic, petrol, parking, and scooter rental.", [...transportPhrases, ...roadPhrases]),
  topic("ride_apps", "Gojek & Grab", 7, "Pickup points, driver messages, narrow lanes, and ratings.", ridePhrases),
  topic("road_signs", "Road Signs", 8, "Signs you'll see riding around Bali — warnings, bans, and ceremony closures.", [], { recogniseOnly: true }),
  topic("villa_staff", "Villa & Staff", 9, "Housekeeping, guest arrivals, maintenance, AC, cleaning, and WhatsApp instructions.", villaPhrases),
  topic("shopping_bargaining", "Shopping & Bargaining", 10, "Prices, bargaining, choosing items, polite refusal, colours, and sizes.", shoppingPhrases),
  topic("problems_help", "Problems & Repairs", 11, "Broken things, leaks, power cuts, missing items, and calling a tradesman.", problemPhrases),
  topic("time_numbers", "Time & Numbers", 12, "Numbers, telling time, days, delays, and scheduling.", timeNumberPhrases),
  topic("social_smalltalk", "Social & Small Talk", 13, "Friendly local conversations, family, work, weather, and daily life.", socialPhrases),
  topic("directions_locations", "Directions & Locations", 14, "Left, right, across, the corner, lanes, and finding places.", directionsPhrases),
  topic("public_signs", "Public Signs", 15, "Doors, toilets, shops, beaches, temples, and property signs.", [], { recogniseOnly: true }),
  topic("whatsapp_messages", "WhatsApp Messages", 16, "Short, natural messages for staff, drivers, services, and daily coordination.", whatsappPhrases),
  topic("slang_texting", "Slang & Texting", 17, "How people actually talk and text — gak, udah, banget, otw, gpp.", slangPhrases),
  topic("appointments_services", "Appointments & Services", 18, "Booking, massages, haircuts, rescheduling, and confirming.", appointmentPhrases),
  topic("swearing", "Swearing & Insults", 19, "Recognise rude words so you know when a situation is turning — plus how to calm it down.", swearPhrases, { recogniseOnly: true, optional: true }),
  // v4.0: Levels 7–10 (levelPath = the level that teaches them)
  topic("family_people", "Family & People", 20, "Parents, siblings, relatives, neighbours and talking about the people in your life.", family_peoplePhrases, { coreWords: family_peopleWords, levelPath: 7 }),
  topic("home_house", "Home & House", 21, "Rooms, furniture, things around the house, and talking about where you live.", home_housePhrases, { coreWords: home_houseWords, levelPath: 7 }),
  topic("daily_routine", "Daily Routine", 22, "Waking up, getting ready, meals, errands and your day from morning to night.", daily_routinePhrases, { coreWords: daily_routineWords, levelPath: 7 }),
  topic("work_jobs", "Work & Jobs", 23, "Jobs, workplaces, bosses and colleagues, salary, and talking about what you do.", work_jobsPhrases, { coreWords: work_jobsWords, levelPath: 8 }),
  topic("plans_time", "Plans & Time", 24, "Making, changing and cancelling plans; past, present and future; dates and durations.", plans_timePhrases, { coreWords: plans_timeWords, levelPath: 8 }),
  topic("weather_nature", "Weather & Nature", 25, "Rain, heat and wind, the seasons, the beach and mountains, and animals you'll see in Bali.", weather_naturePhrases, { coreWords: weather_natureWords, levelPath: 8 }),
  topic("feelings_opinions", "Feelings & Opinions", 26, "How you feel, what you think, agreeing and disagreeing, and reacting naturally.", feelings_opinionsPhrases, { coreWords: feelings_opinionsWords, levelPath: 9 }),
  topic("describing", "Describing Things", 27, "Colours, sizes, shapes, quality and describing people and places.", describingPhrases, { coreWords: describingWords, levelPath: 9 }),
  topic("body_health", "Body & Health", 28, "Parts of the body, feeling unwell, at the doctor, and looking after yourself.", body_healthPhrases, { coreWords: body_healthWords, levelPath: 9 }),
  topic("conversation_glue", "Conversation Builders", 29, "Linking words, explaining, asking what things mean, and keeping a conversation going.", conversation_gluePhrases, { coreWords: conversation_glueWords, levelPath: 10 }),
  topic("culture_life", "Culture & Bali Life", 30, "Ceremonies, religion and customs, the arts, villages and towns, and being a respectful guest.", culture_lifePhrases, { coreWords: culture_lifeWords, levelPath: 10 }),
];

// Attach example sentences, and mark Slang & Texting words as casual with their standard form.
topics.forEach((t) => t.coreWords.forEach((w) => {
  if (EXTRA_SENTENCES[w.idn]) w.sentences = [...(w.sentences || []), ...EXTRA_SENTENCES[w.idn]];
  if (t.id === "slang_texting") {
    w.casual = true;
    const std = CASUAL_LINKS[w.idn.toLowerCase()];
    if (std && !w.standard) w.standard = std;
  }
}));


/* Natural English for pattern phrases whose word-for-word English reads oddly. */
const PHRASE_ENGLISH = {
  coreAlready002: "I've already had a drink", coreAlready003: "I've already left", coreAlready004: "I've already arrived",
  coreAlready007: "I'm already working", coreAlready008: "I've already bought it",
  coreNotYet002: "I haven't had a drink yet", coreNotYet003: "I haven't left yet", coreNotYet004: "I haven't arrived yet",
  coreNotYet007: "I'm not working yet", coreNotYet008: "I haven't bought it yet",
  socAlready001: "Have you had a drink yet?", socAlready002: "Have you left yet?", socAlready003: "Have you arrived yet?",
  socAlready006: "Are you working yet?", socAlready007: "Have you bought it yet?"
};
topics.forEach((t) => t.phrases.forEach((p) => { if (PHRASE_ENGLISH[p.id]) p.eng = PHRASE_ENGLISH[p.id]; }));

/* Removed content (filtered here so other items keep their ids and learners keep their progress). */
const REMOVED = /\bbetutu\b/i; // Balinese dish name — this app teaches Indonesian only
topics.forEach((t) => {
  t.coreWords = t.coreWords.filter((w) => !REMOVED.test(w.idn));
  t.phrases = t.phrases.filter((p) => !REMOVED.test(p.idn));
});


/* ------------------------------------------------------------------ */
/* Daily real-world missions (one shown per day)                       */
/* ------------------------------------------------------------------ */

const missions = [
  { id: "m01", title: "Order your coffee in Bahasa", idn: "Saya mau kopi susu satu", eng: "I'd like one coffee with milk", tip: "Add 'ya' at the end to sound friendly: '…satu, ya.'" },
  { id: "m02", title: "Greet a shopkeeper first", idn: "Selamat pagi, Bu", eng: "Good morning, ma'am", tip: "Switch to 'siang' after about 11am and 'sore' after 3pm." },
  { id: "m03", title: "Ask a price at a shop or market", idn: "Ini berapa?", eng: "How much is this?", tip: "Point at the item as you ask." },
  { id: "m04", title: "Thank someone politely", idn: "Terima kasih banyak, Bu", eng: "Thank you very much, ma'am", tip: "Use 'Pak' for a man, 'Mas' or 'Mbak' for someone younger." },
  { id: "m05", title: "Ask your driver how long it will take", idn: "Berapa lama ke sana?", eng: "How long to get there?", tip: "Listen for 'menit' (minutes) and 'jam' (hours) in the reply." },
  { id: "m06", title: "Ask for the bill in Bahasa", idn: "Minta bon, ya", eng: "The bill, please", tip: "A small hand-signal of writing helps too." },
  { id: "m07", title: "Order something not too spicy", idn: "Jangan terlalu pedas, ya", eng: "Not too spicy, please", tip: "'Tidak pedas' if you want no chilli at all." },
  { id: "m08", title: "Ask someone how they are", idn: "Apa kabar?", eng: "How are you?", tip: "Expect 'Baik' (good) — then ask back: 'Kamu?'" },
  { id: "m09", title: "Pay with QRIS and ask first", idn: "Bisa pakai QRIS?", eng: "Can I pay with QRIS?", tip: "Most warungs have a QRIS sign by the till." },
  { id: "m10", title: "Send one WhatsApp message in Bahasa", idn: "Terima kasih banyak, ya", eng: "Thank you very much", tip: "Staff and drivers love it when you try." },
  { id: "m11", title: "Ask where the toilet is", idn: "Permisi, toilet di mana?", eng: "Excuse me, where is the toilet?", tip: "You may hear 'di belakang' (at the back)." },
  { id: "m12", title: "Politely decline a hawker", idn: "Tidak, terima kasih", eng: "No, thank you", tip: "Smile and keep walking — no need to explain." },
  { id: "m13", title: "Tell your Gojek driver where you are", idn: "Saya tunggu di depan", eng: "I'll wait out the front", tip: "Add what you're wearing: 'Saya pakai baju biru.'" },
  { id: "m14", title: "Ask a friend or staff member if they've eaten", idn: "Sudah makan?", eng: "Have you eaten yet?", tip: "It's a friendly greeting, not an invitation." },
  { id: "m15", title: "Ask someone to slow down", idn: "Pelan-pelan, ya", eng: "Slowly, please", tip: "Perfect when someone answers you in rapid Bahasa." },
  { id: "m16", title: "Ask what a word means", idn: "Apa artinya?", eng: "What does it mean?", tip: "Save the answer to My words afterwards." },
  { id: "m17", title: "Fill up your scooter in Bahasa", idn: "Isi penuh, ya", eng: "Fill it up, please", tip: "Or give an amount: 'Dua puluh ribu.'" },
  { id: "m18", title: "Ask for takeaway", idn: "Bungkus, ya", eng: "Takeaway, please", tip: "'Makan di sini' if you're eating in." },
  { id: "m19", title: "Say goodbye until tomorrow", idn: "Sampai besok", eng: "See you tomorrow", tip: "Add a name or 'Pak/Bu' to make it warmer." },
  { id: "m20", title: "Ask if they have change", idn: "Ada kembalian?", eng: "Do you have change?", tip: "Big notes are often a problem at small warungs." },
  { id: "m21", title: "Learn one new word from a local", idn: "Bahasa Indonesianya apa?", eng: "What is it in Indonesian?", tip: "Point at something and ask — then add it to My words." }
];

// Speaking styles (v4.1): polite and casual versions of each phrase, [polite, casual].
// null = same as the phrase as written; "" = no polite form (insults). Drafted for native-speaker review.
const PHRASE_STYLES = {
  core008: [null, "Bisa bantu aku?"],
  core004: ["Bapak dari mana?", null],
  core005: ["Bapak tinggal di mana?", null],
  core001: [null, "Namaku Tony"],
  core002: [null, "Aku dari Australia"],
  core006: [null, "Aku nggak tahu"],
  core003: [null, "Aku tinggal di Sanur"],
  adrp004: [null, "Malam!"],
  adrp001: [null, "Pagi!"],
  adrp002: [null, "Siang!"],
  adrp003: [null, "Sore!"],
  adrp006: [null, "Makasih, Bu"],
  food022: [null, "Enak banget!"],
  food001: ["Bapak mau makan di mana?", null],
  food003: ["Bapak mau pesan apa?", null],
  food006: [null, "Pedes nggak?"],
  foodMau002: [null, "Aku mau mie goreng"],
  foodMau001: [null, "Aku mau nasi goreng"],
  food002: [null, "Aku mau pesan makanan"],
  emp007: [null, "Aku demam"],
  emp005: [null, "Aku perlu dokter"],
  emp008: [null, "Aku pusing"],
  emp006: [null, "Aku sakit perut"],
  mp005: [null, "Bisa pake QRIS?"],
  foodMau003: [null, "Aku mau ayam goreng"],
  foodMau017: [null, "Aku mau babi guling"],
  foodMau008: [null, "Aku mau bakso"],
  foodMau007: [null, "Aku mau capcay"],
  foodMau006: [null, "Aku mau gado-gado"],
  foodMau004: [null, "Aku mau ikan bakar"],
  foodMau012: [null, "Aku mau lalapan"],
  foodMau010: [null, "Aku mau nasi campur"],
  foodMau016: [null, "Aku mau sambal"],
  foodMau005: [null, "Aku mau sate ayam"],
  foodMau009: [null, "Aku mau soto ayam"],
  foodMau014: [null, "Aku mau tahu"],
  foodMau015: [null, "Aku mau telur dadar"],
  foodMau013: [null, "Aku mau tempe"],
  rdp002: [null, "Aku tunggu di depan"],
  rdp009: [null, "Udah deket?"],
  rdp012: [null, "Turun sini aja"],
  slp016: ["Mari makan", null],
  slp011: ["Sungguh?", null],
  slp013: ["Sebentar ya", null],
  slp006: ["Enak sekali", null],
  casP006: ["Enak sekali!", null],
  slp001: ["Tidak apa-apa", null],
  slp012: ["Tidak usah", null],
  slp009: ["Apa kabar?", null],
  casP004: ["Apa kabar?", null],
  slp010: ["Terima kasih", null],
  slp004: ["Bagus sekali!", null],
  slp003: ["Santai saja", null],
  slp005: ["Baik, Pak.", null],
  slp002: ["Bapak sudah makan?", null],
  slp008: ["Baiklah", null],
  soc001: [null, "Gimana kabarnya?"],
  soc002: [null, "Baik, makasih"],
  soc017: [null, "Jalan-jalan aja"],
  socAlready005: ["Bapak sudah belajar?", "Udah belajar?"],
  socAlready007: ["Bapak sudah beli?", "Udah beli?"],
  socAlready003: ["Bapak sudah datang?", "Udah datang?"],
  socAlready006: ["Bapak sudah kerja?", "Udah kerja?"],
  soc003: ["Bapak sudah makan?", "Udah makan?"],
  socAlready001: ["Bapak sudah minum?", "Udah minum?"],
  socAlready002: ["Bapak sudah pergi?", "Udah pergi?"],
  socAlready004: ["Bapak sudah tidur?", "Udah tidur?"],
  goTo007: [null, "Aku mau ke apotek"],
  goTo008: [null, "Aku mau ke ATM"],
  goTo003: [null, "Aku mau ke bandara"],
  goTo009: [null, "Aku mau ke hotel"],
  goTo002: [null, "Aku mau ke pantai"],
  goTo010: [null, "Aku mau ke pasar"],
  goTo004: [null, "Aku mau ke restoran"],
  goTo006: [null, "Aku mau ke supermarket"],
  goTo001: [null, "Aku mau ke villa"],
  goTo005: [null, "Aku mau ke warung"],
  wa001: [null, "Halo, pagi!"],
  wa010: [null, "Makasih banyak"],
  wa012: [null, "Nggak apa-apa"],
  probX001: [null, "AC nggak dingin"],
  probX002: [null, "Air panas nggak jalan"],
  prob011: [null, "Bisa telepon aku?"],
  prob002: [null, "Ini nggak bisa"],
  prob010: [null, "Aku butuh bantuan"],
  prob003: [null, "Nggak jalan"],
  trans003: [null, "Aku kirim lokasi sekarang"],
  goTo014: [null, "Aku mau ke Canggu"],
  goTo011: [null, "Aku mau ke pura"],
  goTo012: [null, "Aku mau ke Sanur"],
  goTo015: [null, "Aku mau ke Seminyak"],
  goTo013: [null, "Aku mau ke Ubud"],
  goTo016: [null, "Aku mau ke Uluwatu"],
  villa002: ["Besok kamar dibersihkan jam sebelas pagi", null],
  villa001: ["Jam berapa kamar dibersihkan?", null],
  villa011: [null, "Bentar lagi aku datang"],
  villa015: [null, "Udah selesai belum?"],
  villa006: [null, "Tamu udah datang"],
  villa014: [null, "Kabarin aku, ya"],
  appt007: [null, "Aku datang tepat waktu"],
  appt004: [null, "Aku mau booking"],
  appt011: [null, "Aku mau pijat satu jam"],
  appt006: [null, "Aku telat dikit"],
  emp013: [null, "Dompetku dicuri"],
  emp014: [null, "HP-ku hilang"],
  emp009: [null, "Aku digigit anjing"],
  emp010: [null, "Aku digigit monyet"],
  famP001: [null, "Aku punya dua anak."],
  mp004: [null, "Kembaliannya ambil aja"],
  mp002: [null, "Nggak ada uang kecil"],
  shop004: [null, "Mahal banget"],
  shop010: [null, "Nanti aku balik lagi"],
  shop015: [null, "Aku bayar sekarang"],
  shop005: [null, "Aku lihat dulu"],
  shop008: [null, "Aku mau yang ini"],
  shop009: [null, "Aku nggak jadi"],
  shop016: [null, "Nggak, makasih"],
  slp017: ["Capek sekali", null],
  slp007: ["Kenapa mahal sekali?", null],
  slp014: ["Bapak sedang di mana?", null],
  casP005: ["Bapak sedang apa?", null],
  slp015: ["Saya sedang dalam perjalanan", null],
  casP003: ["Terima kasih banyak, ya!", null],
  casP001: ["Tidak apa-apa, santai saja.", null],
  casP002: ["Bapak sudah makan?", null],
  socWant009: ["Bapak mau bayar?", null],
  socWant006: ["Bapak mau belajar?", null],
  socWant008: ["Bapak mau beli?", null],
  socWant004: ["Bapak mau datang?", null],
  socWant007: ["Bapak mau kerja?", null],
  socWant001: ["Bapak mau makan?", null],
  socWant002: ["Bapak mau minum?", null],
  socWant003: ["Bapak mau pergi?", null],
  socWant005: ["Bapak mau tidur?", null],
  socWant010: ["Bapak mau menunggu?", "Mau nunggu?"],
  soc008: [null, "Aku kerja online"],
  soc011: [null, "Aku punya dua anak"],
  soc013: [null, "Aku suka tinggal di Bali"],
  appt012: [null, "Aku mau potong rambut"],
  cnvP001: [null, "Maaf, aku nggak ngerti."],
  core007: [null, "Aku belum tahu"],
  coreWant009: [null, "Aku mau bayar"],
  coreWant006: [null, "Aku mau belajar"],
  coreWant008: [null, "Aku mau beli"],
  coreWant012: [null, "Aku mau cari"],
  coreWant004: [null, "Aku mau datang"],
  coreWant007: [null, "Aku mau kerja"],
  coreWant011: [null, "Aku mau lihat"],
  coreWant001: [null, "Aku mau makan"],
  coreWant002: [null, "Aku mau minum"],
  coreWant003: [null, "Aku mau pergi"],
  coreWant005: [null, "Aku mau tidur"],
  coreWant010: ["Saya mau menunggu", "Aku nunggu aja"],
  core013: [null, "Aku lagi belajar Bahasa Indonesia"],
  emp020: [null, "Kakiku sakit"],
  emp019: [null, "Aku nggak bisa napas"],
  rdp001: [null, "Aku udah di titik jemput"],
  adrp013: [null, "Maaf ganggu"],
  adrp016: [null, "Maaf, aku nggak ngerti"],
  adrp012: [null, "Sampai ketemu"],
  adrp018: [null, "Makasih, Mbak"],
  mp013: [null, "Aku bayar setengah dulu"],
  casP007: ["Saya tidak mengerti.", "Aku nggak ngerti."],
  trans017: [null, "Banku bocor"],
  food007: [null, "Jangan pedes-pedes, ya"],
  foodMau019: [null, "Aku mau air putih"],
  foodMau026: [null, "Aku mau es jeruk"],
  foodMau022: [null, "Aku mau es teh"],
  foodMau024: [null, "Aku mau jus alpukat"],
  foodMau023: [null, "Aku mau jus mangga"],
  foodMau025: [null, "Aku mau kelapa muda"],
  foodMau020: [null, "Aku mau kopi"],
  foodMau027: [null, "Aku mau kopi susu"],
  foodMau018: [null, "Aku mau nasi putih"],
  foodMau021: [null, "Aku mau teh"],
  wa002: [null, "Maaf baru bales"],
  dayP004: [null, "Biasanya aku olahraga pagi."],
  dayP007: [null, "Hari ini aku santai aja."],
  dayP005: ["Bapak pernah ke Ubud?", null],
  dayP001: [null, "Aku bangun jam enam pagi."],
  dayP008: [null, "Aku capek, mau istirahat."],
  dayP013: [null, "Aku jarang masak di rumah."],
  dayP011: [null, "Aku lapar, ayo makan."],
  dayP006: [null, "Aku lupa, maaf."],
  dayP003: [null, "Aku mau mandi dulu."],
  dayP002: ["Bapak sudah sarapan?", "Udah sarapan?"],
  famP009: ["Anak Bapak pintar sekali.", "Anak kamu pintar banget."],
  famP003: ["Anak Bapak umur berapa?", null],
  famP007: [null, "Belum, aku masih single."],
  famP002: ["Bapak punya saudara?", null],
  famP006: ["Bapak sudah menikah?", "Kamu udah nikah?"],
  famP010: ["Keluarga Bapak tinggal di mana?", null],
  famP004: [null, "Kenalin, ini keluargaku."],
  famP005: [null, "Orang tuaku tinggal di Australia."],
  famP012: [null, "Salam buat keluarga, ya."],
  famP008: [null, "Aku kangen keluargaku."],
  homP006: [null, "Gas abis, kita perlu beli."],
  homP009: ["Kamar Bapak rapi sekali.", "Kamar kamu rapi banget."],
  homP001: [null, "Rumahku dekat pantai."],
  plnP007: ["Akhir pekan ini Bapak sibuk?", "Weekend ini kamu sibuk?"],
  plnP005: [null, "Bisa diundur sampai besok?"],
  plnP003: [null, "Boleh aku ikut?"],
  plnP002: ["Bapak mau ikut?", null],
  plnP010: ["Kapan Bapak tiba?", "Kapan kamu sampai?"],
  plnP004: [null, "Kita ketemu jam berapa?"],
  plnP001: ["Rencana Bapak apa besok?", null],
  plnP012: [null, "Sampai ketemu lagi."],
  plnP009: [null, "Aku di Bali selama dua minggu."],
  plnP006: [null, "Aku pasti datang."],
  plnP011: ["Senang bertemu Bapak.", "Senang ketemu kamu."],
  wthP012: [null, "Angin kencang banget."],
  wthP004: [null, "Aman nggak berenang di sini?"],
  wthP001: [null, "Hari ini panas banget."],
  wthP008: [null, "Musim hujan udah mulai."],
  wrkP006: [null, "Bisa ngomong pelan-pelan?"],
  wrkP007: [null, "Dia rajin banget."],
  wrkP010: ["Bapak bisa bahasa Inggris?", null],
  wrkP001: ["Bapak kerja di mana?", null],
  wrkP003: ["Pekerjaan Bapak apa?", null],
  wrkP011: [null, "Aku belajar bahasa Indonesia."],
  wrkP002: [null, "Aku kerja di hotel."],
  wrkP013: [null, "Aku mau ngomong sama manajer."],
  wrkP008: [null, "Aku punya usaha kecil."],
  wrkP005: [null, "Aku sibuk hari ini."],
  wrkP004: [null, "Aku udah pensiun."],
  bodP004: [null, "Kakiku bengkak."],
  bodP010: ["Bapak sakit apa?", null],
  bodP001: [null, "Kepalaku sakit."],
  bodP006: [null, "Kulitku kebakar matahari."],
  bodP005: [null, "Aku jatuh dari motor."],
  bodP003: [null, "Aku perlu ke dokter."],
  bodP012: [null, "Aku pilek dan batuk."],
  bodP009: [null, "Aku udah lebih baik."],
  bodP007: [null, "Aku susah napas."],
  bodP002: [null, "Aku nggak enak badan."],
  dscP008: [null, "Agak pedas, nggak apa-apa."],
  dscP006: [null, "Orang di sini ramah banget."],
  dscP010: [null, "Rasanya beda dari kemarin."],
  dscP002: [null, "Aku mau yang biru."],
  dscP009: [null, "Udah cukup, makasih."],
  dscP005: [null, "Tas ini berat banget."],
  dscP007: [null, "Villa ini nyaman banget."],
  feeP004: ["Apa pendapat Bapak?", "Menurut kamu gimana?"],
  feeP001: ["Bagaimana perasaan Bapak?", "Gimana perasaan kamu?"],
  feeP005: [null, "Jangan khawatir, nggak apa-apa."],
  feeP008: ["Bapak serius?", null],
  feeP003: [null, "Menurutku, ini enak banget."],
  feeP010: ["Saya bangga dengan Anda.", "Aku bangga sama kamu."],
  feeP007: [null, "Aku bercanda aja."],
  feeP006: [null, "Aku bingung, bisa ulang?"],
  feeP013: [null, "Aku kangen keluargaku."],
  feeP002: ["Saya setuju dengan Bapak.", "Aku setuju sama kamu."],
  feeP012: [null, "Sebenarnya aku lebih suka teh."],
  feeP011: [null, "Untung nggak hujan."],
  cnvP004: ["Apa maksud Bapak?", "Maksud kamu apa?"],
  cnvP007: ["Bisa beri contoh?", null],
  cnvP011: [null, "Boleh aku pinjam ini?"],
  cnvP013: ["Bapak mau yang mana?", null],
  cnvP009: [null, "Lain kali aja, ya."],
  cnvP005: [null, "Oh gitu, makasih."],
  cnvP008: ["Omong-omong, Bapak dari mana?", "Ngomong-ngomong, kamu dari mana?"],
  cnvP006: [null, "Aku ada pertanyaan."],
  cnvP012: [null, "Aku balik jam lima."],
  cnvP010: [null, "Telepon aku kapan aja."],
  culP006: ["Ini hadiah untuk Bapak.", "Ini hadiah buat kamu."],
  culP008: [null, "Aku bukan turis, aku tinggal di sini."],
  culP002: [null, "Aku harus pake sarung?"],
  culP010: [null, "Aku mau beli oleh-oleh."],
  culP007: [null, "Aku suka budaya Bali."],
  casP012: ["Ya, benar.", null],
  casP011: ["Kenapa mahal sekali?", null],
  casP009: ["Lebih baik besok saja.", null],
  casP008: ["Sampai jumpa besok!", null],
  casP010: ["Saya hanya ingin lihat-lihat.", "Aku cuma mau lihat-lihat."],
  appt010: [null, "Konfirmasi buat besok"],
  core012: ["Ini dalam bahasa Indonesia apa?", "Ini bahasa Indonesianya apa?"],
  coreNotYet009: [null, "Aku belum bayar"],
  coreNotYet006: [null, "Aku belum belajar"],
  coreNotYet008: [null, "Aku belum beli"],
  coreNotYet004: [null, "Aku belum datang"],
  coreNotYet007: [null, "Aku belum kerja"],
  coreNotYet001: [null, "Aku belum makan"],
  core015: [null, "Aku belum ngerti"],
  coreNotYet002: [null, "Aku belum minum"],
  coreNotYet003: [null, "Aku belum pergi"],
  coreNotYet005: [null, "Aku belum tidur"],
  coreNotYet010: ["Saya belum menunggu", "Aku belum nunggu"],
  core014: [null, "Aku ngerti sedikit"],
  coreNeed002: [null, "Aku perlu air"],
  coreNeed001: [null, "Aku perlu bantuan"],
  coreNeed008: [null, "Aku perlu charger"],
  coreNeed007: [null, "Aku perlu handuk"],
  coreNeed005: [null, "Aku perlu istirahat"],
  coreNeed006: [null, "Aku perlu obat"],
  coreNeed003: [null, "Aku perlu taksi"],
  coreNeed004: [null, "Aku perlu uang tunai"],
  coreAlready009: [null, "Aku udah bayar"],
  coreAlready006: [null, "Aku udah belajar"],
  coreAlready008: [null, "Aku udah beli"],
  coreAlready004: [null, "Aku udah datang"],
  coreAlready007: [null, "Aku udah kerja"],
  coreAlready001: [null, "Aku udah makan"],
  coreAlready002: [null, "Aku udah minum"],
  coreAlready003: [null, "Aku udah pergi"],
  coreAlready005: [null, "Aku udah tidur"],
  coreAlready010: ["Saya sudah menunggu", "Aku udah nunggu"],
  emp015: [null, "Aku alergi penisilin"],
  emp011: [null, "Aku kena ubur-ubur"],
  emp021: [null, "Tanganku luka"],
  rdp007: [null, "Mobilnya nggak bisa masuk"],
  rdp016: ["Saya beri bintang lima", "Aku kasih bintang lima"],
  rdp005: [null, "Aku pake baju merah"],
  adrp014: ["Permisi, boleh saya bertanya?", "Boleh nanya?"],
  adrp015: ["Permisi, numpang lewat", null],
  probX010: [null, "Ada bau nggak enak"],
  probX005: [null, "Pintu nggak bisa dibuka"],
  probX004: [null, "Wifi nggak jalan"],
  shop017: [null, "Udah punya, makasih"],
  shop013: [null, "Kemahalan buat aku"],
  soc010: ["Anak Bapak berapa?", null],
  soc009: ["Keluarga Bapak di mana?", null],
  soc005: ["Bapak sudah lama tinggal di Bali?", "Udah lama tinggal di Bali?"],
  soc018: ["Bapak sudah menikah?", "Udah nikah?"],
  swp003: ["", null],
  swp004: ["", null],
  swp001: ["", null],
  swp005: ["", null],
  swp002: ["", null],
  swp007: [null, "Maaf, aku nggak sengaja"],
  swp008: [null, "Aku minta maaf"],
  timeAt003: [null, "Aku datang besok pagi"],
  timeAt004: [null, "Aku datang besok sore"],
  timeAt007: [null, "Aku datang jam delapan"],
  timeAt008: [null, "Aku datang jam sembilan"],
  timeAt009: [null, "Aku datang jam sepuluh"],
  timeAt006: [null, "Aku datang jam tujuh"],
  timeAt005: [null, "Aku datang malam ini"],
  timeAt002: [null, "Aku datang nanti"],
  timeAt011: [null, "Aku datang sebelum berangkat"],
  timeAt001: [null, "Aku datang sekarang"],
  timeAt010: [null, "Aku datang setelah makan"],
  time009: [null, "Telat dikit"],
  rsp003: [null, "Ini SIM sama STNK-ku"],
  rsp002: ["Kenapa saya ditilang, Pak?", "Kenapa aku ditilang?"],
  fromPlace007: [null, "Aku dari apotek"],
  fromPlace008: [null, "Aku dari ATM"],
  fromPlace003: [null, "Aku dari bandara"],
  fromPlace014: [null, "Aku dari Canggu"],
  fromPlace009: [null, "Aku dari hotel"],
  fromPlace002: [null, "Aku dari pantai"],
  fromPlace010: [null, "Aku dari pasar"],
  fromPlace011: [null, "Aku dari pura"],
  fromPlace004: [null, "Aku dari restoran"],
  fromPlace012: [null, "Aku dari Sanur"],
  fromPlace015: [null, "Aku dari Seminyak"],
  fromPlace006: [null, "Aku dari supermarket"],
  fromPlace013: [null, "Aku dari Ubud"],
  fromPlace016: [null, "Aku dari Uluwatu"],
  fromPlace001: [null, "Aku dari villa"],
  fromPlace005: [null, "Aku dari warung"],
  trans021: [null, "Aku punya SIM internasional"],
  trans022: [null, "Aku sewa motor"],
  villaProblem001: [null, "Ada masalah, AC nggak dingin"],
  villaProblem010: [null, "Ada masalah, ada bau nggak enak"],
  villaProblem002: [null, "Ada masalah, air panas nggak jalan"],
  villaProblem005: [null, "Ada masalah, pintu nggak bisa dibuka"],
  villaProblem004: [null, "Ada masalah, wifi nggak jalan"],
  villa007: [null, "Tamunya udah datang belum?"],
  food015: [null, "Bisa bayar pake kartu?"],
  food020: [null, "Ini udah termasuk pajak?"],
  food011: [null, "Pake es?"],
  food018: [null, "Aku alergi kacang"],
  food019: [null, "Aku nggak makan babi"],
  food008: [null, "Pedesnya dikit aja"],
  food009: [null, "Nggak pake sambal"],
  wa011: [null, "Oke, aku tunggu"],
  wa008: [null, "Aku belum terima"],
  wa003: [null, "Aku cek dulu"],
  wa004: [null, "Nanti aku kabarin"],
  wa015: [null, "Aku lagi di jalan"],
  wa007: [null, "Aku udah kirim"],
  wa009: [null, "Kabarin kalau udah selesai, ya"]
};
topics.forEach((t) => t.phrases.forEach((p) => {
  const s = PHRASE_STYLES[p.id];
  p.polite = s ? (s[0] === "" ? null : s[0] || p.idn) : p.idn;
  p.casual = s ? s[1] || p.idn : p.idn;
  if (s && s[0] === "") p.noPolite = true;
}));

// Conversation scenes (v4.6): talk with a local. Each node is something the local says (one of
// several versions, chosen at random), the replies that work (each leads on), and plausible wrong
// replies with the local's natural reaction. {name} = the learner's profile name.
// Reply fields: t (as written), casual / polite (other styles), e (English), next, alt (other accepted
// wordings), match (pattern for free answers like a name or a place).
export const scenes = [
  {
    id: "sc-neighbour", title: "Meeting your neighbour", level: 1, topicId: "social_smalltalk",
    who: { id: "ani", name: "Bu Ani", role: "your new neighbour", voice: "female" },
    setting: "Your new neighbour says hello outside your gate.",
    start: "n1",
    nodes: {
      n1: {
        say: [["Selamat pagi!", "Good morning!"], ["Pagi!", "Morning!"]],
        replies: [{ t: "Selamat pagi, Bu!", casual: "Pagi, Bu!", e: "Good morning!", next: "n2" }],
        wrong: [
          { t: "Selamat malam, Bu!", react: ["Malam? Ini masih pagi!", "Night? It's still morning!"] },
          { t: "Terima kasih, Bu.", react: ["Hehe, sama-sama. Selamat pagi!", "Hehe, you're welcome. Good morning!"] }
        ]
      },
      n2: {
        say: [["Apa kabar?", "How are you?"], ["Gimana kabarnya?", "How are things?"]],
        replies: [
          { t: "Baik, terima kasih. Ibu apa kabar?", casual: "Baik, makasih. Ibu gimana?", e: "Good, thanks. How are you?", next: "n3", alt: ["Baik, terima kasih.", "Baik, makasih.", "Baik."] }
        ],
        wrong: [
          { t: "Saya dari Australia.", react: ["Oh, dari Australia! Tapi apa kabar?", "Oh, from Australia! But how are you?"] },
          { t: "Selamat tinggal.", react: ["Lho, sudah mau pergi? Apa kabar dulu?", "Huh, leaving already? How are you, first?"] }
        ]
      },
      n3: {
        say: [["Baik juga. Nama saya Ani. Namanya siapa?", "I'm good too. My name's Ani. What's your name?"]],
        replies: [{ t: "Nama saya {name}.", casual: "Namaku {name}.", e: "My name is {name}.", next: "n4", match: "^(nama saya|namaku|nama aku)\\s+\\S+|^(saya|aku)\\s+\\S+$" }],
        wrong: [
          { t: "Saya tinggal di sini.", react: ["Oh iya, tetangga baru! Tapi namanya siapa?", "Oh right, the new neighbour! But what's your name?"] },
          { t: "Baik, terima kasih.", react: ["Hehe. Maksud saya, namanya siapa?", "Hehe. I mean, what's your name?"] }
        ]
      },
      n4: {
        say: [["Senang kenalan! Asalnya dari mana?", "Nice to meet you! Where are you from?"]],
        replies: [{ t: "Saya dari Australia.", casual: "Aku dari Australia.", e: "I'm from Australia.", next: "n5", match: "^((saya|aku)\\s+)?(dari|orang)\\s+\\S+" }],
        wrong: [
          { t: "Saya mau ke pantai.", react: ["Oh, ke pantai? Tapi asalnya dari mana?", "Oh, to the beach? But where are you from?"] },
          { t: "Nama saya {name}.", react: ["Iya, {name}. Tapi asalnya dari mana?", "Yes, {name}. But where are you from?"] }
        ]
      },
      n5: {
        say: [["Oh, jauh, ya! Sudah lama di Bali?", "Oh, that's far! Have you been in Bali long?"]],
        replies: [
          { t: "Belum, baru satu minggu.", e: "No, only one week.", next: "n6", match: "^(belum|baru)" },
          { t: "Sudah, dua tahun.", casual: "Udah, dua tahun.", e: "Yes, two years.", next: "n6", match: "^(sudah|udah)" }
        ],
        wrong: [
          { t: "Ya, terima kasih.", react: ["Hehe. Maksud saya, sudah berapa lama di sini?", "Hehe. I mean, how long have you been here?"] },
          { t: "Saya dari Australia.", react: ["Iya, saya tahu. Sudah lama di sini?", "Yes, I know. Have you been here long?"] }
        ]
      },
      n6: {
        say: [["Oh, begitu. Kalau perlu apa-apa, bilang saja, ya!", "I see. If you need anything, just tell me, okay!"]],
        replies: [{ t: "Terima kasih banyak, Bu!", casual: "Makasih banyak, Bu!", e: "Thank you very much!", next: "end", alt: ["Terima kasih, Bu.", "Makasih, Bu."] }],
        wrong: [{ t: "Selamat pagi!", react: ["Hehe, pagi juga! Kalau perlu apa-apa, bilang saja.", "Hehe, morning to you too! If you need anything, just say."] }]
      },
      end: { say: [["Sama-sama! Sampai nanti, ya!", "You're welcome! See you later!"]], end: true }
    }
  },
  {
    id: "sc-shop", title: "Buying water at the shop", level: 1, topicId: "shopping_bargaining",
    who: { id: "budi", name: "Mas Budi", role: "the shopkeeper", voice: "male" },
    setting: "You walk into a small shop on a hot day.",
    start: "n1",
    nodes: {
      n1: {
        say: [["Cari apa?", "What are you looking for?"], ["Mari, cari apa?", "Hi, what are you looking for?"]],
        replies: [
          { t: "Ada air mineral?", e: "Do you have bottled water?", next: "n2", alt: ["Ada air?"] },
          { t: "Saya cari air mineral.", casual: "Aku cari air mineral.", e: "I'm looking for bottled water.", next: "n2" }
        ],
        wrong: [
          { t: "Saya mau makan.", react: ["Oh, di sini cuma toko. Cari apa?", "Oh, this is just a shop. What are you after?"] },
          { t: "Berapa?", react: ["Berapa apa? Cari apa dulu?", "How much for what? What are you after first?"] }
        ]
      },
      n2: {
        say: [["Ada. Yang besar atau yang kecil?", "Yes. A big one or a small one?"]],
        replies: [
          { t: "Yang besar, satu.", e: "One big one.", next: "n3", match: "(yang\\s+)?besar" },
          { t: "Yang kecil, dua.", e: "Two small ones.", next: "n3", match: "(yang\\s+)?kecil" }
        ],
        wrong: [
          { t: "Ya, terima kasih.", react: ["Hehe, besar atau kecil?", "Hehe, big or small?"] },
          { t: "Air mineral.", react: ["Iya, air mineral. Yang besar atau kecil?", "Yes, bottled water. Big or small?"] }
        ]
      },
      n3: {
        say: [["Ini. Ada lagi?", "Here you go. Anything else?"], ["Ini, ya. Ada lagi?", "Here you are. Anything else?"]],
        replies: [
          { t: "Sudah, itu saja.", casual: "Udah, itu aja.", e: "No, that's all.", next: "n4", alt: ["Itu saja.", "Itu aja.", "Sudah.", "Udah."] },
          { t: "Berapa semuanya?", e: "How much altogether?", next: "n4" }
        ],
        wrong: [{ t: "Ada.", react: ["Ada apa? Mau tambah apa?", "There's what? What do you want to add?"] }, { t: "Yang besar.", react: ["Iya, sudah. Ada lagi?", "Yes, got it. Anything else?"] }]
      },
      n4: {
        say: [["Semuanya sepuluh ribu.", "That's ten thousand altogether."]],
        replies: [
          { t: "Ini uangnya.", e: "Here's the money.", next: "n5" },
          { t: "Bisa pakai QRIS?", casual: "Bisa QRIS?", e: "Can I pay with QRIS?", next: "n5q" }
        ],
        wrong: [{ t: "Mahal sekali!", casual: "Mahal banget!", react: ["Hehe, itu harga biasa.", "Hehe, that's the normal price."] }, { t: "Sepuluh, ya.", react: ["Iya, sepuluh ribu. Mau bayar pakai apa?", "Yes, ten thousand. How do you want to pay?"] }]
      },
      n5q: {
        say: [["Bisa. Scan di sini, ya.", "Sure. Scan here."]],
        replies: [{ t: "Sudah, ya.", casual: "Udah, ya.", e: "Done.", next: "end", alt: ["Sudah.", "Udah."] }],
        wrong: [{ t: "Berapa?", react: ["Sepuluh ribu. Scan di sini.", "Ten thousand. Scan here."] }]
      },
      n5: {
        say: [["Lima puluh ribu, ya? Ini kembaliannya.", "Fifty thousand? Here's your change."]],
        replies: [{ t: "Terima kasih, Mas.", casual: "Makasih, Mas.", e: "Thank you.", next: "end", alt: ["Terima kasih.", "Makasih."] }],
        wrong: [{ t: "Selamat pagi.", react: ["Hehe, pagi! Ini kembaliannya.", "Hehe, morning! Here's your change."] }]
      },
      end: { say: [["Sama-sama. Hati-hati, ya!", "You're welcome. Take care!"]], end: true }
    }
  },
  {
    id: "sc-warung", title: "Lunch at the warung", level: 2, topicId: "warung_food",
    who: { id: "sari", name: "Bu Sari", role: "the warung owner", voice: "female" },
    setting: "You've sat down for lunch. Order something.",
    start: "n1",
    nodes: {
      n1: {
        say: [["Siang! Mau makan apa?", "Afternoon! What would you like to eat?"], ["Mau pesan apa?", "What would you like to order?"]],
        replies: [
          { t: "Nasi goreng satu, ya.", e: "One fried rice, please.", next: "n2", match: "(nasi|mi|mie)\\s+goreng" },
          { t: "Saya mau mi goreng.", casual: "Aku mau mi goreng.", e: "I'd like fried noodles.", next: "n2" }
        ],
        wrong: [
          { t: "Terima kasih, Bu.", react: ["Lho, belum makan! Mau makan apa?", "Hey, you haven't eaten yet! What would you like?"] },
          { t: "Di mana toilet?", react: ["Di belakang. Terus, mau makan apa?", "Out the back. So, what would you like to eat?"] }
        ]
      },
      n2: {
        say: [["Pedas atau tidak?", "Spicy or not?"], ["Pakai cabai?", "With chilli?"]],
        replies: [
          { t: "Tidak pedas, ya.", casual: "Nggak pedas, ya.", e: "Not spicy, please.", next: "n3", alt: ["Tidak pedas.", "Nggak pedas.", "Tidak.", "Nggak."] },
          { t: "Sedikit pedas saja.", casual: "Sedikit pedas aja.", e: "Just a little spicy.", next: "n3", alt: ["Sedikit pedas.", "Pedas sedikit."] }
        ],
        wrong: [
          { t: "Nasi goreng dua.", react: ["Dua? Oke. Tapi pedas atau tidak?", "Two? Okay. But spicy or not?"] },
          { t: "Terima kasih, Bu.", casual: "Makasih, Bu.", react: ["Sama-sama. Jadi, pedas atau tidak?", "You're welcome. So, spicy or not?"] }
        ]
      },
      n3: {
        say: [["Oke. Minumnya apa?", "Okay. And to drink?"]],
        replies: [
          { t: "Es teh manis, satu.", e: "One sweet iced tea.", next: "n5", match: "(es\\s+)?teh" },
          { t: "Air putih saja.", casual: "Air putih aja.", e: "Just plain water.", next: "n5", match: "air\\s+putih" },
          { t: "Saya mau air.", casual: "Aku mau air.", e: "I'd like water.", next: "n4", match: "^((saya|aku)\\s+mau\\s+)?air\\.?$" }
        ],
        wrong: [
          { t: "Nasi goreng, ya.", react: ["Nasi gorengnya sudah. Minumnya apa?", "The fried rice is ordered. What to drink?"] },
          { t: "Tidak pedas.", casual: "Nggak pedas.", react: ["Iya, tidak pedas. Terus minumnya apa?", "Yes, not spicy. And to drink?"] }
        ]
      },
      n4: {
        say: [["Air putih biasa atau air botol?", "Ordinary water or bottled?"]],
        tip: "She didn't expect that! She's asking: ordinary water (plain, often free) or bottled?",
        replies: [
          { t: "Air putih biasa saja.", casual: "Air putih biasa aja.", e: "Just ordinary water.", next: "n5", match: "biasa" },
          { t: "Air botol, ya.", e: "Bottled, please.", next: "n5", match: "botol" }
        ],
        wrong: [{ t: "Ya.", react: ["Ya yang mana? Biasa atau botol?", "Yes to which one? Ordinary or bottled?"] }, { t: "Es teh.", react: ["Oh, mau es teh? Atau air? Biasa atau botol?", "Oh, iced tea? Or water? Ordinary or bottled?"] }]
      },
      n5: {
        say: [["Tunggu sebentar, ya.", "Just a moment."]],
        replies: [{ t: "Oke, terima kasih.", casual: "Oke, makasih.", e: "Okay, thanks.", next: "n6", alt: ["Oke.", "Terima kasih.", "Makasih.", "Baik."] }],
        wrong: [{ t: "Berapa?", react: ["Nanti saja bayarnya, ya.", "Pay afterwards, okay."] }]
      },
      n6: {
        say: [["Ini, silakan. Selamat makan!", "Here you go. Enjoy your meal!"]],
        replies: [{ t: "Terima kasih, Bu!", casual: "Makasih, Bu!", e: "Thank you!", next: "end", alt: ["Terima kasih.", "Makasih."] }],
        wrong: [{ t: "Selamat tinggal.", react: ["Lho, makan dulu! Selamat makan, ya.", "Hey, eat first! Enjoy your meal."] }]
      },
      end: { say: [["Sama-sama!", "You're welcome!"]], end: true }
    }
  },
  {
    id: "sc-driver", title: "Your driver calls", level: 2, topicId: "ride_apps",
    who: { id: "andi", name: "Mas Andi", role: "your Gojek driver", voice: "male" },
    setting: "You booked a motorbike ride to the beach. The driver is calling.",
    start: "n1",
    nodes: {
      n1: {
        say: [["Halo, saya driver-nya. Posisi di mana?", "Hi, I'm your driver. Where are you?"], ["Halo, posisinya di mana, ya?", "Hello, where are you exactly?"]],
        replies: [
          { t: "Saya di depan Indomaret.", casual: "Aku di depan Indomaret.", e: "I'm in front of Indomaret.", next: "n2", match: "^((saya|aku)\\s+)?(di|dekat)\\s+\\S+" },
          { t: "Saya di depan hotel.", casual: "Aku di depan hotel.", e: "I'm in front of the hotel.", next: "n2" }
        ],
        wrong: [
          { t: "Saya mau ke pantai.", react: ["Iya, tujuannya pantai. Tapi sekarang posisinya di mana?", "Yes, you're going to the beach. But where are you now?"] },
          { t: "Baik, terima kasih.", react: ["Hehe. Maksud saya, sekarang di mana?", "Hehe. I mean, where are you right now?"] }
        ]
      },
      n2: {
        say: [["Oke. Saya sampai lima menit lagi.", "Okay. I'll be there in five minutes."]],
        replies: [{ t: "Oke, saya tunggu.", casual: "Oke, aku tunggu.", e: "Okay, I'll wait.", next: "n3", alt: ["Oke.", "Baik.", "Saya tunggu.", "Aku tunggu."] }],
        wrong: [{ t: "Lima ribu?", react: ["Bukan, lima menit. Tunggu, ya.", "No, five minutes. Wait, okay."] }, { t: "Di mana?", react: ["Saya masih di jalan. Lima menit lagi, ya.", "I'm still on the road. Five more minutes."] }]
      },
      n3: {
        say: [["Saya sudah di depan. Bajunya warna apa?", "I'm out the front now. What colour are you wearing?"]],
        replies: [
          { t: "Baju saya warna biru.", casual: "Bajuku warna biru.", e: "My shirt is blue.", next: "n4", match: "(baju|pakai|warna)\\s*\\S*" },
          { t: "Saya pakai baju putih.", casual: "Aku pakai baju putih.", e: "I'm wearing a white shirt.", next: "n4" }
        ],
        wrong: [{ t: "Saya di Indomaret.", react: ["Iya, saya juga di sini. Bajunya warna apa?", "Yes, I'm here too. What colour is your shirt?"] }, { t: "Lima menit.", react: ["Saya sudah sampai! Bajunya warna apa?", "I'm already here! What colour are you wearing?"] }]
      },
      n4: {
        say: [["Oh, kelihatan! Ini helmnya. Ke pantai, ya?", "Oh, I can see you! Here's your helmet. To the beach, right?"]],
        replies: [{ t: "Ya, betul.", casual: "Iya, bener.", e: "Yes, that's right.", next: "n5", alt: ["Ya.", "Iya.", "Betul."] }],
        wrong: [{ t: "Tidak, terima kasih.", casual: "Nggak, makasih.", react: ["Lho? Tidak jadi?", "Huh? Not going after all?"] }, { t: "Warna biru.", react: ["Iya, sudah kelihatan. Ke pantai, kan?", "Yes, I can see you. To the beach, right?"] }]
      },
      n5: {
        say: [["Siap. Pegangan, ya!", "Ready. Hold on!"]],
        replies: [{ t: "Oke. Pelan-pelan, ya.", e: "Okay. Slowly, please.", next: "end", alt: ["Oke.", "Pelan-pelan, ya.", "Pelan-pelan."] }],
        wrong: [{ t: "Berapa?", react: ["Sudah bayar di aplikasi. Ayo, pegangan!", "You've paid in the app. Come on, hold on!"] }]
      },
      end: { say: [["Siap!", "You got it!"]], end: true }
    }
  }
];

// Sentence frames (v4.8): high-frequency patterns from Level 1. Swap a word into the gap and you
// can say something new. eng uses {x} for the swapped-in part; a filler's third item overrides
// the whole English sentence. casual: the informal version of the frame (when it differs).
export const sentenceFrames = [
  { id: "ada", level: 1, frame: "Ada ___?", eng: "Do you have {x}?", meaning: "Do you have …? / Is there …?", tip: "Ada = there is / have. Put a thing after it to ask if they've got it.",
    fillers: [["kopi", "coffee"], ["air", "water"], ["es teh", "iced tea"], ["toilet", "a toilet", "Is there a toilet?"], ["wifi", "wifi"], ["kamar kosong", "a free room"], ["handuk", "a towel"], ["nasi goreng", "fried rice"]] },
  { id: "sayamau", level: 1, frame: "Saya mau ___.", casual: "Aku mau ___.", eng: "I'd like {x}.", meaning: "I'd like … / I want …", tip: "Mau = want. Works for things (kopi) and actions (bayar, pulang).",
    fillers: [["kopi", "a coffee"], ["air", "water"], ["nasi goreng", "fried rice"], ["ke pantai", "to go to the beach"], ["bayar", "to pay"], ["pulang", "to go home"]] },
  { id: "mau", level: 1, frame: "Mau ___?", eng: "Do you want {x}?", meaning: "Do you want …? / Would you like …?", tip: "Mau on its own, as a question, is how people offer things.",
    fillers: [["kopi", "a coffee"], ["makan", "to eat"], ["minum", "a drink"], ["pulang", "to go home"], ["ke pantai", "to go to the beach"], ["coba", "to try"]] },
  { id: "berapa", level: 1, frame: "___ berapa?", eng: "How much is {x}?", meaning: "How much is …?", tip: "Name the thing, then berapa. The quickest way to ask a price.",
    fillers: [["Ini", "this"], ["Itu", "that"], ["Kopi", "the coffee"], ["Kelapa", "a coconut"], ["Satu kilo", "one kilo"], ["Sewa motor", "scooter hire"]] },
  { id: "dimana", level: 1, frame: "Di mana ___?", eng: "Where is {x}?", meaning: "Where is …?", tip: "You can also put the place first: Toilet di mana?",
    fillers: [["toilet", "the toilet"], ["pantai", "the beach"], ["ATM", "the ATM"], ["apotek", "the pharmacy"], ["pasar", "the market"], ["pintu keluar", "the exit"]] },
  { id: "boleh", level: 2, frame: "Boleh ___?", eng: "May I {x}?", meaning: "May I …? / Is it OK to …?", tip: "Boleh = allowed. A polite way to ask permission.",
    fillers: [["duduk di sini", "sit here"], ["foto", "take a photo"], ["coba", "try it"], ["parkir di sini", "park here"], ["bayar pakai kartu", "pay by card"], ["minta air", "have some water"]] },
  { id: "bisa", level: 2, frame: "Bisa ___?", eng: "Can you {x}?", meaning: "Can you …?", tip: "Bisa = can. Use it to ask someone to do something.",
    fillers: [["bantu saya", "help me"], ["ulang", "say that again"], ["tunggu sebentar", "wait a moment"], ["pelan-pelan", "slow down", "Can you go slowly?"], ["kurang", "go a bit lower", "Can you go a bit lower? (bargaining)"], ["antar saya", "take me"]] },
  { id: "sudah", level: 2, frame: "Sudah ___ belum?", casual: "Udah ___ belum?", eng: "Have you {x} yet?", meaning: "Have you … yet?", tip: "Sudah … belum? = already … or not yet? Very common, and friendly.",
    fillers: [["makan", "eaten"], ["sampai", "arrived"], ["bayar", "paid"], ["selesai", "finished"], ["siap", "ready", "Are you ready yet?"], ["mandi", "showered"]] }
];

// How locals really talk (v4.9): particles and fillers. They rarely translate word for word, so the
// questions ask how a line *sounds* (feel) and which particle fits. lines: [Indonesian, English].
export const particles = [
  { id: "ya", word: "ya", level: 2, feel: "Friendly — softens a request", gist: "“…okay?” / “please”", tip: "Put it at the end to sound warm, not bossy.",
    lines: [["Tunggu sebentar, ya.", "Wait a moment, okay?"], ["Jangan lupa, ya!", "Don't forget, okay!"], ["Dua kopi, ya.", "Two coffees, please."]] },
  { id: "kan", word: "kan", level: 2, feel: "Checking — “right?”", gist: "“…right?” / “isn't it?”", tip: "Says something you think is true and checks the other person agrees.",
    lines: [["Kamu dari Australia, kan?", "You're from Australia, right?"], ["Besok libur, kan?", "Tomorrow's a day off, right?"], ["Enak, kan?", "It's good, isn't it?"]] },
  { id: "kok", word: "kok", level: 2, feel: "Surprised — “how come?”", gist: "“how come…?”", tip: "Usually at the start. Shows something isn't what you expected.",
    lines: [["Kok mahal?", "How come it's so expensive?"], ["Kok belum datang?", "How come they're not here yet?"], ["Kok sepi hari ini?", "How come it's so quiet today?"]] },
  { id: "dong", word: "dong", level: 2, feel: "Pushing — “come on” / “of course”", gist: "“come on!” / “obviously”", tip: "Friendly pressure, or 'that's obvious'. Use it with friends, not officials.",
    lines: [["Ayo, dong!", "Come on!"], ["Bantu, dong!", "Help me out, come on!"], ["Ya iya, dong.", "Well, of course!"]] },
  { id: "sih", word: "sih", level: 2, feel: "Softening — “though” / “anyway”", gist: "“…though” / “…anyway?”", tip: "Takes the edge off. In a question it sounds curious, or a little impatient.",
    lines: [["Enak sih, tapi mahal.", "It's good, though it's expensive."], ["Kenapa sih?", "Why, though? / What's up?"], ["Siapa sih dia?", "Who is that, anyway?"]] },
  { id: "deh", word: "deh", level: 2, feel: "Deciding — “okay then” / “go on”", gist: "“…then” / “go on”", tip: "Settles something, or gently persuades someone to try.",
    lines: [["Ya udah, deh.", "Okay then, fine."], ["Coba, deh!", "Go on, try it!"], ["Saya ambil yang ini, deh.", "I'll take this one, then."]] },
  { id: "lho", word: "lho", level: 2, feel: "Surprise — or “you know!”", gist: "“oh!” / “…you know”", tip: "At the start: surprise. At the end: a friendly heads-up. Also written loh.",
    lines: [["Lho, kamu di sini?", "Oh! You're here?"], ["Ini enak, lho!", "This is really good, you know!"], ["Hati-hati, lho. Licin.", "Careful, you know. It's slippery."]] },
  { id: "nih", word: "nih", level: 2, feel: "Here and now — pointing at something", gist: "“here” / “this one”", tip: "Casual ini. Points at something right in front of you, or how things are right now.",
    lines: [["Ini nih, kopinya.", "Here you go, your coffee."], ["Panas nih hari ini.", "It's really hot today."], ["Enak nih!", "This is good!"]] },
  { id: "gitu", word: "gitu", level: 2, feel: "“Like that” / “I see”", gist: "“like that” / “so”", tip: "Casual begitu. Oh, gitu = Oh, I see.",
    lines: [["Oh, gitu.", "Oh, I see."], ["Jangan gitu, dong.", "Don't be like that."], ["Katanya gitu.", "That's what they say."]] },
  { id: "anu", word: "anu", level: 2, feel: "Searching for a word — “um…”", gist: "“um…” / “what's-it”", tip: "Fills the gap while you think. Handy when a word won't come!",
    lines: [["Anu, Pak, saya mau tanya.", "Um, sir, I'd like to ask something."], ["Saya mau, anu, yang merah itu.", "I'd like, um, that red one."], ["Anu, di mana, ya, kuncinya?", "Um, where's the key, again?"]] }
];

export const baliBahasaDataset = {
  meta: {
    name: "Bali Bahasa Conversation Dataset",
    version: DATASET_VERSION,
    designGoal: "Fast, practical Indonesian for daily Bali life",
    contentStyle: "Conversation-first, pattern-heavy, Bali-context focused",
    spelling: "Australian English",
    estimatedItems: topics.reduce((sum, t) => sum + t.phrases.length + t.coreWords.length + (t.conversationChains || []).length, 0),
    levels: ["first_steps", "daily_basics", "real_conversations", "villa_driver_confidence", "local_flow", "survival_ready", "family_home", "work_plans_weather", "feelings_opinions", "real_talk"]
  },
  topics,
  missions,
  scenes,
  sentenceFrames,
  particles,
  wordBuilding,
  commonWordOrder,
  dialogues,
  recommendedConversationTopics: [
    { id: "ct001", label: "Introducing yourself", priority: 1, neededFor: "first conversations" },
    { id: "ct002", label: "Greetings and polite address", priority: 2, neededFor: "every interaction" },
    { id: "ct003", label: "Emergencies and health", priority: 3, neededFor: "real-world safety" },
    { id: "ct004", label: "Ordering food and drinks", priority: 4, neededFor: "daily life" },
    { id: "ct005", label: "Money and paying", priority: 5, neededFor: "daily life" },
    { id: "ct006", label: "Drivers, scooters, and ride apps", priority: 6, neededFor: "transport in Bali" },
    { id: "ct007", label: "Villa staff instructions", priority: 7, neededFor: "Tony's villa operations" },
    { id: "ct008", label: "Asking prices and bargaining", priority: 8, neededFor: "markets and shopping" },
    { id: "ct009", label: "Small talk and slang", priority: 9, neededFor: "relationship building" },
    { id: "ct010", label: "Reading signs", priority: 10, neededFor: "moving around Bali" }
  ],
  drillGenerationRules: {
    translate: "Show English, learner types Bahasa Indonesia. Skipped for recogniseOnly items.",
    multipleChoice: "Same-topic distractors first, then other-topic. Never two options that would both be correct.",
    listening: "Play the Indonesian phrase with the text hidden; learner chooses the English meaning.",
    builder: "Break Indonesian phrase into word tiles and rebuild the sentence.",
    conversation: "Show previous speaker turn (or the situation, for openers) and ask for the best reply.",
    signs: "Items with display='sign' render as a sign; learner chooses or types the meaning.",
    patternTraining: "Prioritise reusable patterns: Saya mau, Bisa, Tolong, Di mana, Sudah/belum, Berapa."
  }
};

export default baliBahasaDataset;
