// Porter's public-domain library: loading, search, passage lookup and citations.
// Data files are built from the plugin's bundled texts by scripts/build_library.py.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const WORK_IDS = ["jtc", "aof", "ga", "dby", "lof"];
const SEARCHABLE = new Set(["text", "note", "qa"]);

const STOP = new Set(
  ("a an and are as at be but by for from had has have he her his i if in into is it its me my no not " +
    "of on or our she so than that the their them then there these they this those thus to unto upon us " +
    "was we were what when which who whom will with ye you your shall all also do did does done hath " +
    "doth thee thou thy").split(" ")
);

// ---------- text normalization ----------
export function normalize(s) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Light suffix stripping so "embrace", "embraces" and "embraced" meet at "embrac".
function stem(w) {
  if (/^\d/.test(w)) return w;
  if (w.length > 4) {
    if (w.endsWith("ies")) w = w.slice(0, -3) + "y";
    else {
      for (const suf of ["ing", "edst", "eth", "est", "ed", "es", "s"]) {
        if (w.endsWith(suf) && w.length - suf.length >= 3) { w = w.slice(0, -suf.length); break; }
      }
    }
  }
  if (w.length > 3 && w.endsWith("e")) w = w.slice(0, -1);
  return w;
}

const terms = (norm) => norm.split(" ").filter((w) => w && !STOP.has(w)).map(stem);

// ---------- loading ----------
let LIB = null;

export function library() {
  if (LIB) return LIB;
  const works = {};
  const passages = [];
  const df = new Map();
  for (const id of WORK_IDS) {
    const w = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${id}.json`), "utf8"));
    works[id] = w;
    for (const d of w.divisions) {
      d.byIndex = new Map(d.paragraphs.map((p) => [p.i, p]));
      for (const p of d.paragraphs) {
        if (!SEARCHABLE.has(p.kind)) continue;
        const norm = normalize(p.text);
        const tf = new Map();
        for (const t of terms(norm)) tf.set(t, (tf.get(t) || 0) + 1);
        // Section headings give topical context the paragraph may not repeat
        // ("The Lord's Agony in Gethsemane"); count each heading term once.
        if (p.section) for (const t of new Set(terms(normalize(p.section)))) tf.set(t, (tf.get(t) || 0) + 1);
        for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
        passages.push({ work: w, div: d, p, norm, tf, len: norm.split(" ").length });
      }
    }
  }
  const avgLen = passages.reduce((a, x) => a + x.len, 0) / passages.length;
  LIB = { works, passages, df, avgLen, N: passages.length };
  return LIB;
}

// ---------- ids and citations ----------
export const passageId = (w, d, p) => `${w.id}.${d.key}.${p.i}`;

export function parseId(id) {
  const m = /^\s*([a-z]+)\.([a-z0-9]+)\.(\d+)\s*$/i.exec(id || "");
  return m ? { work: m[1].toLowerCase(), div: m[2].toLowerCase(), i: Number(m[3]) } : null;
}

function unitPhrase(w, d) {
  if (d.key === "appendix") return "Appendix";
  return `${w.unit === "Lecture" ? "Lecture" : "chapter"} ${d.n}`;
}

function workPhrase(w) {
  switch (w.id) {
    case "dby": return "Discourses of Brigham Young, selected by John A. Widtsoe (1925)";
    case "lof": return "Lectures on Faith (1835)";
    case "aof": return "James E. Talmage, The Articles of Faith (11th ed., 1919)";
    default: return `${w.author}, ${w.title} (${w.year})`;
  }
}

export function citation(w, d, p) {
  let s = `${workPhrase(w)}, ${unitPhrase(w, d)}`;
  if (d.title && d.key !== "appendix") s += `, “${d.title.replace(/[“”"]/g, "")}”`;
  if (p.kind === "note") {
    s += w.printedNumbers && p.num != null ? `, note ${p.num}` : `, notes to chapter ${d.n}`;
  } else if (p.kind === "footnote") {
    s += `, footnote ${p.marker ?? ""}`.trimEnd();
  } else if (p.kind === "qa") {
    s += ", questions and answers";
  } else if (w.printedNumbers && p.num != null && d.key !== "appendix") {
    s += `, paragraph ${p.num}`;
  } else if (w.printedNumbers && p.num != null) {
    s += `, question ${p.num}`;
  }
  if (p.jd) s += `; Journal of Discourses ${p.jd}`;
  return s;
}

function attributionNote(w, p) {
  if (p.quoted) return "Talmage is quoting another author here: attribute these words to that author, not to Talmage.";
  if (w.id === "dby") return "Brigham Young's words, as selected and arranged by John A. Widtsoe.";
  if (w.id === "lof") return "Lectures on Faith: attributed to Joseph Smith and associates; part of the Doctrine and Covenants 1835–1921, not current scripture.";
  return null;
}

function footnotesFor(d, p) {
  if (!p.fn?.length) return undefined;
  const out = [];
  for (const m of p.fn) {
    const hit = d.paragraphs.find((x) => x.kind === "footnote" && x.marker === m);
    out.push({ marker: m, text: hit ? hit.text : null });
  }
  return out;
}

export function describePassage(w, d, p, { withFootnotes = true } = {}) {
  const r = {
    id: passageId(w, d, p),
    work: w.title,
    citation: citation(w, d, p),
    kind: p.kind,
    text: p.text,
  };
  if (p.section && p.section !== d.title?.toUpperCase()) r.section = p.section;
  if (p.topic) r.topic = p.topic;
  if (p.jd) r.journalOfDiscourses = p.jd;
  const note = attributionNote(w, p);
  if (note) r.attribution = note;
  if (withFootnotes) {
    const f = footnotesFor(d, p);
    if (f) r.footnotes = f;
  }
  return r;
}

// ---------- search ----------
function snippet(text, words, size = 320) {
  if (text.length <= size) return text;
  const lower = text.toLowerCase();
  let at = -1;
  for (const w of words) {
    const m = new RegExp(`\\b${w.replace(/[^a-z0-9]/g, "")}`, "i").exec(lower);
    if (m && (at < 0 || m.index < at)) at = m.index;
    if (at >= 0) break;
  }
  if (at < 0) at = 0;
  let start = Math.max(0, at - Math.floor(size / 3));
  let end = Math.min(text.length, start + size);
  start = Math.max(0, end - size);
  if (start > 0) start = text.indexOf(" ", start) + 1;
  if (end < text.length) end = text.lastIndexOf(" ", end);
  return (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
}

export function search({ query, work, exact = false, limit = 8 }) {
  const L = library();
  let q = query.trim();
  if (/^["“].*["”]$/.test(q)) {
    exact = true;
    q = q.slice(1, -1);
  }
  const qnorm = normalize(q);
  const qterms = [...new Set(terms(qnorm))];
  const pool = work ? L.passages.filter((x) => x.work.id === work) : L.passages;
  const scored = [];
  if (exact) {
    // Fragments split at ellipses must all appear, in order, in one passage.
    const frags = q.split(/\.{3,}|…|\* \* \*/).map(normalize).filter(Boolean);
    if (!frags.length) return { mode: "exact", total: 0, results: [] };
    for (const x of pool) {
      const hay = ` ${x.norm} `;
      let at = 0, ok = true;
      for (const f of frags) {
        const k = hay.indexOf(` ${f} `, at);
        if (k < 0) { ok = false; break; }
        at = k + f.length + 1;
      }
      if (ok) scored.push({ x, score: 1 });
    }
  } else {
    if (!qterms.length) return { mode: "ranked", total: 0, results: [] };
    const idf = new Map(qterms.map((t) => { const n = L.df.get(t) || 0; return [t, Math.log(1 + (L.N - n + 0.5) / (n + 0.5))]; }));
    const maxIdf = [...idf.values()].reduce((a, b) => a + b, 0);
    const phrase = qnorm.split(" ").length > 1 ? ` ${qnorm} ` : null;
    const K1 = 1.2, B = 0.75; // BM25
    for (const x of pool) {
      let s = 0, hit = 0;
      for (const t of qterms) {
        const tf = x.tf.get(t);
        if (!tf) continue;
        s += idf.get(t) * (tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * x.len) / L.avgLen));
        hit++;
      }
      if (!hit) continue;
      s *= (hit / qterms.length) ** 2; // favor passages that contain every term
      if (phrase && (` ${x.norm} `).includes(phrase)) s += maxIdf;
      if (x.p.kind !== "text") s *= 0.8;
      scored.push({ x, score: s });
    }
    scored.sort((a, b) => b.score - a.score);
  }
  const words = exact ? normalize(q.split(/\.{3,}|…/)[0]).split(" ") : qterms;
  const results = scored.slice(0, limit).map(({ x }) => {
    const r = describePassage(x.work, x.div, x.p, { withFootnotes: false });
    r.snippet = snippet(x.p.text, words);
    delete r.text;
    return r;
  });
  return { mode: exact ? "exact" : "ranked", total: scored.length, results };
}

// ---------- lookup ----------
export function getPassage({ id, before = 0, after = 0 }) {
  const L = library();
  const ref = parseId(id);
  if (!ref) return { error: `Not a passage ID: "${id}". IDs look like jtc.5.12 (work.chapter.paragraph); get them from search_library or list_library.` };
  const w = L.works[ref.work];
  if (!w) return { error: `Unknown work "${ref.work}". Works: ${WORK_IDS.join(", ")}.` };
  const d = w.divisions.find((x) => x.key === ref.div);
  if (!d) return { error: `${w.title} has no ${w.unit.toLowerCase()} "${ref.div}". Use list_library to see its ${w.unit.toLowerCase()}s.` };
  const last = d.paragraphs.length;
  if (ref.i < 1 || ref.i > last) return { error: `${unitPhrase(w, d)} of ${w.title} has passages 1–${last}; there is no ${ref.i}.` };
  const from = Math.max(1, ref.i - before), to = Math.min(last, ref.i + after);
  const passages = [];
  for (let i = from; i <= to; i++) passages.push(describePassage(w, d, d.byIndex.get(i)));
  return {
    requested: passageId(w, d, d.byIndex.get(ref.i)),
    passages,
    previous: from > 1 ? `${w.id}.${d.key}.${from - 1}` : null,
    next: to < last ? `${w.id}.${d.key}.${to + 1}` : null,
  };
}

export function listLibrary({ work } = {}) {
  const L = library();
  if (!work) {
    return {
      works: WORK_IDS.map((id) => {
        const w = L.works[id];
        return { id, title: w.title, author: w.author, edition: w.edition, sourceType: w.sourceType,
          units: `${w.divisions.length} ${w.unit.toLowerCase()}s${w.divisions.some((d) => d.key === "appendix") ? " and an appendix" : ""}`,
          printedParagraphNumbers: w.printedNumbers };
      }),
    };
  }
  const w = L.works[work];
  if (!w) return { error: `Unknown work "${work}". Works: ${WORK_IDS.join(", ")}.` };
  return {
    id: w.id, title: w.title, author: w.author, edition: w.edition, sourceType: w.sourceType,
    divisions: w.divisions.map((d) => ({
      label: d.key === "appendix" ? "Appendix" : `${w.unit} ${d.n}`,
      title: d.title ?? null,
      firstPassage: `${w.id}.${d.key}.1`,
      passages: d.paragraphs.length,
      headings: d.paragraphs.filter((p) => p.kind === "heading").slice(0, 40).map((p) => ({ id: passageId(w, d, p), text: p.text })),
    })),
  };
}

export const WORKS = WORK_IDS;
