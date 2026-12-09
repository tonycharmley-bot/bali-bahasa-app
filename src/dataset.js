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
// Topic fields: recogniseOnly (default for its items), optional (not part of the level path).

export const DATASET_VERSION = "3.6.1";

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
  ["mana", "which", "question", "di mana = where, yang mana = which one"],
  ["sendiri", "alone / by yourself", "adverb"],
  ["pulang", "go home", "verb"],
  ["bilang", "say / tell", "verb"],
  ["tanya", "ask", "verb"],
  ["kasih", "give", "verb", "Kasih tahu = let someone know. Terima kasih = thank you (literally 'receive giving')."],
  ["rumah", "house / home", "noun"],
  ["nama", "name", "noun"],
  ["air", "water", "noun"],
  ["tahu", "know", "verb", "Same spelling as tahu (tofu) — context tells you which. Saya tidak tahu = I don't know.", "know"]
];

// Most useful everyday words first: how often they're spoken, nudged so the survival words
// you need on day one in Bali (thank you, please, sorry, eat, drink) come at the very start.
// Levels teach these before topic vocabulary. Words not listed keep their topic order.
// "word#sense" picks one meaning of a word spelled the same as another (tahu#know vs tahu = tofu).
export const commonWordOrder = [
  // Level 1
  "saya", "kamu", "ya", "tidak", "terima kasih", "tolong", "maaf", "ini", "itu", "ada", "apa", "mau", "bisa", "berapa",
  "di", "ke", "dari", "makan", "minum", "baik",
  // Level 2
  "sudah", "belum", "tahu#know", "yang", "dan", "tapi", "dia", "kita", "dengan", "untuk", "juga", "lagi", "saja", "kalau", "sama",
  "banyak", "sekarang", "nanti", "besok", "enak", "mahal",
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
  texting("tx009", "wkwk", "haha", "laughter"),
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
  topic("swearing", "Swearing & Insults", 19, "Recognise rude words so you know when a situation is turning — plus how to calm it down.", swearPhrases, { recogniseOnly: true, optional: true })
];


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

export const baliBahasaDataset = {
  meta: {
    name: "Bali Bahasa Conversation Dataset",
    version: DATASET_VERSION,
    designGoal: "Fast, practical Indonesian for daily Bali life",
    contentStyle: "Conversation-first, pattern-heavy, Bali-context focused",
    spelling: "Australian English",
    estimatedItems: topics.reduce((sum, t) => sum + t.phrases.length + t.coreWords.length + (t.conversationChains || []).length, 0),
    levels: ["first_steps", "daily_basics", "real_conversations", "villa_driver_confidence", "local_flow", "confident_speaker"]
  },
  topics,
  missions,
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
