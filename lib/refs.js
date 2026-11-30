// Scripture reference checking and ChurchofJesusChrist.org links.
// Port of Porter Assistant's skills/gospel-study/scripts/refs.py; keep the two in step.
// Book URL segments were copied from the scripture tables of contents on
// ChurchofJesusChrist.org (Nov 2026). Books and chapter counts are checked;
// verse numbers are not checked against the text.

export const BASE = "https://www.churchofjesuschrist.org/study/scriptures";

// [canonical name, volume, url segment, chapters, extra aliases]
export const BOOKS = [
  // Old Testament
  ["Genesis", "ot", "gen", 50, ["gen", "gn"]],
  ["Exodus", "ot", "ex", 40, ["ex", "exo", "exod"]],
  ["Leviticus", "ot", "lev", 27, ["lev"]],
  ["Numbers", "ot", "num", 36, ["num"]],
  ["Deuteronomy", "ot", "deut", 34, ["deut", "dt"]],
  ["Joshua", "ot", "josh", 24, ["josh"]],
  ["Judges", "ot", "judg", 21, ["judg"]],
  ["Ruth", "ot", "ruth", 4, []],
  ["1 Samuel", "ot", "1-sam", 31, ["1 sam"]],
  ["2 Samuel", "ot", "2-sam", 24, ["2 sam"]],
  ["1 Kings", "ot", "1-kgs", 22, ["1 kgs", "1 kings", "1 ki"]],
  ["2 Kings", "ot", "2-kgs", 25, ["2 kgs", "2 kings", "2 ki"]],
  ["1 Chronicles", "ot", "1-chr", 29, ["1 chr", "1 chron"]],
  ["2 Chronicles", "ot", "2-chr", 36, ["2 chr", "2 chron"]],
  ["Ezra", "ot", "ezra", 10, []],
  ["Nehemiah", "ot", "neh", 13, ["neh"]],
  ["Esther", "ot", "esth", 10, ["esth"]],
  ["Job", "ot", "job", 42, []],
  ["Psalms", "ot", "ps", 150, ["ps", "psa", "psalm"]],
  ["Proverbs", "ot", "prov", 31, ["prov"]],
  ["Ecclesiastes", "ot", "eccl", 12, ["eccl", "eccles"]],
  ["Song of Solomon", "ot", "song", 8, ["song", "song of songs"]],
  ["Isaiah", "ot", "isa", 66, ["isa"]],
  ["Jeremiah", "ot", "jer", 52, ["jer"]],
  ["Lamentations", "ot", "lam", 5, ["lam"]],
  ["Ezekiel", "ot", "ezek", 48, ["ezek"]],
  ["Daniel", "ot", "dan", 12, ["dan"]],
  ["Hosea", "ot", "hosea", 14, ["hos"]],
  ["Joel", "ot", "joel", 3, []],
  ["Amos", "ot", "amos", 9, []],
  ["Obadiah", "ot", "obad", 1, ["obad"]],
  ["Jonah", "ot", "jonah", 4, []],
  ["Micah", "ot", "micah", 7, ["mic"]],
  ["Nahum", "ot", "nahum", 3, ["nah"]],
  ["Habakkuk", "ot", "hab", 3, ["hab"]],
  ["Zephaniah", "ot", "zeph", 3, ["zeph"]],
  ["Haggai", "ot", "hag", 2, ["hag"]],
  ["Zechariah", "ot", "zech", 14, ["zech"]],
  ["Malachi", "ot", "mal", 4, ["mal"]],
  // New Testament
  ["Matthew", "nt", "matt", 28, ["matt", "mt"]],
  ["Mark", "nt", "mark", 16, ["mk"]],
  ["Luke", "nt", "luke", 24, ["lk"]],
  ["John", "nt", "john", 21, ["jn"]],
  ["Acts", "nt", "acts", 28, []],
  ["Romans", "nt", "rom", 16, ["rom"]],
  ["1 Corinthians", "nt", "1-cor", 16, ["1 cor"]],
  ["2 Corinthians", "nt", "2-cor", 13, ["2 cor"]],
  ["Galatians", "nt", "gal", 6, ["gal"]],
  ["Ephesians", "nt", "eph", 6, ["eph"]],
  ["Philippians", "nt", "philip", 4, ["philip", "phil"]],
  ["Colossians", "nt", "col", 4, ["col"]],
  ["1 Thessalonians", "nt", "1-thes", 5, ["1 thes", "1 thess"]],
  ["2 Thessalonians", "nt", "2-thes", 3, ["2 thes", "2 thess"]],
  ["1 Timothy", "nt", "1-tim", 6, ["1 tim"]],
  ["2 Timothy", "nt", "2-tim", 4, ["2 tim"]],
  ["Titus", "nt", "titus", 3, []],
  ["Philemon", "nt", "philem", 1, ["philem", "phlm"]],
  ["Hebrews", "nt", "heb", 13, ["heb"]],
  ["James", "nt", "james", 5, ["jas"]],
  ["1 Peter", "nt", "1-pet", 5, ["1 pet"]],
  ["2 Peter", "nt", "2-pet", 3, ["2 pet"]],
  ["1 John", "nt", "1-jn", 5, ["1 jn"]],
  ["2 John", "nt", "2-jn", 1, ["2 jn"]],
  ["3 John", "nt", "3-jn", 1, ["3 jn"]],
  ["Jude", "nt", "jude", 1, []],
  ["Revelation", "nt", "rev", 22, ["rev", "revelations"]],
  // Book of Mormon
  ["1 Nephi", "bofm", "1-ne", 22, ["1 ne", "1 nep"]],
  ["2 Nephi", "bofm", "2-ne", 33, ["2 ne", "2 nep"]],
  ["Jacob", "bofm", "jacob", 7, []],
  ["Enos", "bofm", "enos", 1, []],
  ["Jarom", "bofm", "jarom", 1, []],
  ["Omni", "bofm", "omni", 1, []],
  ["Words of Mormon", "bofm", "w-of-m", 1, ["w of m", "wom"]],
  ["Mosiah", "bofm", "mosiah", 29, []],
  ["Alma", "bofm", "alma", 63, []],
  ["Helaman", "bofm", "hel", 16, ["hel"]],
  ["3 Nephi", "bofm", "3-ne", 30, ["3 ne", "3 nep"]],
  ["4 Nephi", "bofm", "4-ne", 1, ["4 ne", "4 nep"]],
  ["Mormon", "bofm", "morm", 9, ["morm"]],
  ["Ether", "bofm", "ether", 15, []],
  ["Moroni", "bofm", "moro", 10, ["moro"]],
  // Doctrine and Covenants
  ["Doctrine and Covenants", "dc-testament", "dc", 138, ["d&c", "d & c", "dc", "d and c", "doctrine & covenants"]],
  ["Official Declaration", "dc-testament", "od", 2, ["od", "official declarations"]],
  // Pearl of Great Price
  ["Moses", "pgp", "moses", 8, []],
  ["Abraham", "pgp", "abr", 5, ["abr"]],
  ["Joseph Smith—Matthew", "pgp", "js-m", 1, ["js-m", "js m", "jsm", "joseph smith-matthew", "joseph smith matthew"]],
  ["Joseph Smith—History", "pgp", "js-h", 1, ["js-h", "js h", "jsh", "joseph smith-history", "joseph smith history"]],
  ["Articles of Faith", "pgp", "a-of-f", 1, ["a of f", "aof", "a-of-f"]],
];

function key(s) {
  s = s.toLowerCase().replace(/—/g, "-").replace(/–/g, "-").replace(/\./g, " ");
  s = s.replace(/\s*-\s*/g, "-");
  s = s.replace(/\s+/g, " ").trim();
  s = s.replace(/^(first|i)\s/, "1 ");
  s = s.replace(/^(second|ii)\s/, "2 ");
  s = s.replace(/^(third|iii)\s/, "3 ");
  s = s.replace(/^(fourth|iv)\s/, "4 ");
  s = s.replace(/^([1-4])(?=[a-z])/, "$1 "); // "1Ne" -> "1 ne"
  return s;
}

const ALIASES = new Map();
for (const [name, vol, seg, chapters, extra] of BOOKS) {
  const entry = { name, vol, seg, chapters };
  for (const a of [name, ...extra]) {
    const k = key(a);
    if (ALIASES.has(k) && ALIASES.get(k).name !== name) throw new Error(`duplicate alias: ${a}`);
    ALIASES.set(k, entry);
  }
}

const REF = /^\s*(?<book>.+?)\s*(?<ch>\d+)(?:\s*:\s*(?<verses>\d+(?:\s*[-–—]\s*\d+(?:\s*:\s*\d+)?)?(?:\s*,\s*\d+(?:\s*[-–—]\s*\d+)?)*))?\s*$/;

export function check(ref) {
  const raw = ref.trim();
  const m = raw.match(REF);
  if (!m) return { input: raw, ok: false, error: "couldn't read this as a scripture reference" };
  let { book, ch, verses } = m.groups;
  ch = parseInt(ch, 10);
  const entry = ALIASES.get(key(book));
  if (!entry) return { input: raw, ok: false, error: `unknown book: '${book.trim()}'` };
  const { name, vol, seg, chapters } = entry;
  // single-chapter books written as "Jude 3" or "Enos 27": the number is a verse
  if (chapters === 1 && verses === undefined && ch !== 1 && name !== "Official Declaration") {
    verses = String(ch);
    ch = 1;
  }
  if (ch < 1 || ch > chapters) {
    const unit = seg === "dc" ? "section" : seg === "od" ? "declaration" : "chapter";
    const plural = chapters === 1 ? unit : unit + "s";
    return { input: raw, ok: false, error: `${name} has ${chapters} ${plural}; there is no ${unit} ${ch}` };
  }
  let display = seg === "dc" ? `D&C ${ch}` : seg === "od" ? `Official Declaration ${ch}` : `${name} ${ch}`;
  let url = `${BASE}/${vol}/${seg}/${ch}?lang=eng`;
  const out = { input: raw, ok: true };
  if (verses !== undefined) {
    const vtxt = verses.replace(/\s+/g, "").replace(/-/g, "–").replace(/—/g, "–");
    display += `:${vtxt}`;
    const first = parseInt(vtxt.match(/\d+/)[0], 10);
    if (first < 1) return { input: raw, ok: false, error: "verse numbers start at 1" };
    url = `${BASE}/${vol}/${seg}/${ch}?lang=eng&id=p${first}#p${first}`;
    out.note = "verse numbers not checked against the text";
  }
  out.reference = display;
  out.url = url;
  return out;
}

// Split on semicolons and newlines, and on a comma or "and" that follows a number and
// precedes a book name ("1 Ne 3:7, Moroni 10:4 and D&C 4:2"), but not on a comma between
// verses ("John 3:16, 18"). Carry the book forward for "Alma 32:21; 33:5".
const LIST_SPLIT = /(?<=\d)\s*(?:,\s*(?:and\s+)?|\s+and\s+)(?=(?:[1-4]\s*)?[A-Za-z])/;
export function splitRefs(text) {
  const parts = [];
  let lastBook = null;
  const pieces = text.split(/[;\n]+/).flatMap((p) => p.split(LIST_SPLIT)).map((p) => p.replace(/[,\s]+$/, ""));
  for (const piece of pieces) {
    let p = piece.trim();
    if (!p) continue;
    if (/^\d+\s*:/.test(p) && lastBook) p = `${lastBook} ${p}`;
    const m = p.match(REF);
    if (m) lastBook = m.groups.book;
    parts.push(p);
  }
  return parts;
}

export function checkAll(text) {
  return splitRefs(text).map(check);
}
