"""Build the connector's library data from Porter's bundled texts.

Usage: python3 scripts/build_library.py <references-dir> <out-dir>

Reads the five public-domain works in Porter's references folder (the same
files the plugin bundles), using LINE-MAP.md for chapter boundaries and
INDEX.md for chapter titles, and writes one JSON file per work.

Paragraph model
- Every paragraph gets an internal index `i` (1-based within its chapter).
  It is a lookup key only. It is never shown to users as a citation, because
  Porter's rule is never to cite a paragraph number we counted ourselves.
- `num` is the paragraph number printed in the book, where the book prints
  one (The Articles of Faith, The Great Apostasy, Lectures on Faith). Blocks
  that continue a numbered paragraph (an indented quotation, say) inherit it.
- `kind`: text | heading | footnote | note | qa
- `jd`: Journal of Discourses reference (Discourses of Brigham Young).
- `quoted`: Jesus the Christ marks with "> " passages Talmage quotes from
  another author.
- `fn`: footnote markers removed from the text.
- `topic`: the italic topic label that opens many Brigham Young excerpts.
- `section`: the most recent heading inside the chapter.
"""
import json, os, re, sys

WORKS = {
    "aof": dict(dir="articles-of-faith", title="The Articles of Faith",
                author="James E. Talmage", edition="11th ed. (1919); first published 1899",
                year="1919", unit="Lecture", printedNumbers=True),
    "dby": dict(dir="discourses-of-brigham-young", title="Discourses of Brigham Young",
                author="Brigham Young; selected and arranged by John A. Widtsoe",
                edition="1st ed. (1925)", year="1925", unit="Chapter", printedNumbers=False),
    "ga":  dict(dir="the-great-apostasy", title="The Great Apostasy",
                author="James E. Talmage", edition="1st ed. (1909)", year="1909",
                unit="Chapter", printedNumbers=True),
    "jtc": dict(dir="jesus-the-christ", title="Jesus the Christ",
                author="James E. Talmage", edition="1915 (BYU Open Learning Network text, CC0)",
                year="1915", unit="Chapter", printedNumbers=False),
    "lof": dict(dir="lectures-on-faith", title="Lectures on Faith",
                author="Attributed to Joseph Smith and associates",
                edition="1835 text, as printed in the Doctrine and Covenants (1835)",
                year="1835", unit="Lecture", printedNumbers=True),
}
SOURCE_TYPE = "Historical Commentary"

R = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100}
WORDNUM = {'FIRST': 1, 'SECOND': 2, 'THIRD': 3, 'FOURTH': 4, 'FIFTH': 5, 'SIXTH': 6, 'SEVENTH': 7}


def roman(s):
    s = s.rstrip('.').upper()
    if s in WORDNUM:
        return WORDNUM[s]
    t = 0
    for i, c in enumerate(s):
        v = R[c]
        t += -v if i + 1 < len(s) and R[s[i + 1]] > v else v
    return t


def parse_linemap(path):
    """{dir: [(file, total_lines, [(label, numeral_or_None, start_line)])]}"""
    out, cur = {}, None
    titles = {w["title"]: w["dir"] for w in WORKS.values()}
    for line in open(path, encoding="utf-8"):
        line = line.rstrip("\n")
        if line.startswith("## "):
            cur = titles[line[3:].strip()]
            out[cur] = []
        m = re.match(r"- `([^`]+)` \((\d+) lines\): (.*)$", line)
        if m and cur:
            entries = []
            for e in m.group(3).split("; "):
                mm = re.match(r"(Chapter|Lecture|Appendix|Index)(?: (\S+))? L(\d+)$", e)
                assert mm, e
                entries.append((mm.group(1), mm.group(2), int(mm.group(3))))
            out[cur].append((m.group(1), int(m.group(2)), entries))
    return out


def parse_titles(path):
    """{(dir, unit_lower, n): title} from INDEX.md part lines."""
    out = {}
    for line in open(path, encoding="utf-8"):
        m = re.match(r"- `([a-z-]+)/[^`]+` — (.*)$", line.strip())
        if not m:
            continue
        d = m.group(1)
        for item in re.split(r"; (?=(?:Chapter|Lecture|Appendix|Topical) )", m.group(2)):
            mm = re.match(r"(Chapter|Lecture) ([IVXLC]+): (.*)$", item)
            if mm:
                out[(d, mm.group(1).lower(), roman(mm.group(2)))] = mm.group(3).strip()
            elif item.startswith("Appendix: "):
                out[(d, "appendix", 0)] = item[len("Appendix: "):].strip()
    return out


def join_lines(lines):
    s = ""
    for ln in lines:
        ln = ln.strip()
        if not s:
            s = ln
        elif s.endswith("--") or s.endswith("—"):
            s += ln
        else:
            s += " " + ln
    return s


MARKUP = [
    (re.compile(r"\*\*(.+?)\*\*"), r"\1"),
    (re.compile(r"=([^=\n]+?)="), r"\1"),
    (re.compile(r"(?<![A-Za-z0-9])_([^_\n]+?)_(?![A-Za-z0-9])"), r"\1"),
]
PAGE = re.compile(r"\s*\{\d+\}\s*")
FNMARK = re.compile(r"\[(\d+|[A-Z]|\*)\]")
JD = re.compile(r"\s(\d{1,2}:\d{1,3}(?:\s*[-–]\s*\d{1,3})?)\.?$")
TOPIC = re.compile(r"^_([^_]+)_\s*--\s*")
NUM = re.compile(r"^(\d{1,3})\.\s+")
HEADING_RE = re.compile(r"^(CHAPTER|LECTURE) ")


def strip_markup(s):
    for rx, rep in MARKUP:
        s = rx.sub(rep, s)
    return s


SMALL = {"of", "the", "and", "in", "to", "a", "an", "for", "on", "at", "by", "with", "from", "as", "or", "its", "his", "her", "their", "our", "unto"}


def is_heading_like(s):
    """A chapter subheading: all caps, or a short Title Case line. Never a
    numbered paragraph or an excerpt ending in a Journal of Discourses ref."""
    if NUM.match(s) or JD.search(s):
        return False
    words = re.findall(r"[A-Za-z][A-Za-z'’-]*", s)
    if not words:
        return False
    letters = "".join(words)
    if letters.isupper() and len(words) <= 16:
        return True
    if len(words) > 10 or re.search(r"[a-z][.;:!?] [a-z]", s):
        return False
    big = [w for w in words if w.lower() not in SMALL]
    return bool(big) and sum(w[0].isupper() for w in big) / len(big) >= 0.8


def blocks_of(lines, per_line):
    if per_line:
        return [[ln] for ln in lines if ln.strip()]
    out, cur = [], []
    for ln in lines:
        if ln.strip():
            cur.append(ln)
        elif cur:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def build_division(key, lines, meta):
    per_line = key == "jtc"
    paras, state, section, last_num = [], "text", None, None
    for blk in blocks_of(lines, per_line):
        raw = join_lines(blk)
        if raw.startswith(("[Illustration", "[IMAGE")) or re.fullmatch(r"[-–—*\s]+|\d{1,4}", raw.strip()):
            continue
        quoted = False
        orphan = re.fullmatch(r">\s*(\d{1,3})\s*", raw.strip()) if per_line else None
        if orphan:
            # A footnote marker split onto its own line: it belongs to the previous paragraph.
            for prev in reversed(paras):
                if prev["kind"] in ("text", "note"):
                    prev.setdefault("fn", []).append(orphan.group(1))
                    break
            continue
        if per_line and raw.startswith(">"):
            quoted = True
            raw = raw.lstrip(">").strip()
        up = raw.strip().rstrip(":.").upper()
        if up.startswith("TRANSCRIBER'S NOTE") or up.startswith("TRANSCRIBER’S NOTE"):
            break  # transcription notes, not the author's text
        if up == "FOOTNOTES":
            state = "footnote"
            continue
        if up.startswith("NOTES TO CHAPTER") or up == "NOTES":
            state = "note"
            last_num = None
            continue

        topic = None
        tm = TOPIC.match(raw)
        if tm and key == "dby":
            topic = tm.group(1).strip()
        text = strip_markup(raw)
        text = PAGE.sub(" ", text).strip() if key == "dby" else text
        text = re.sub(r"\s{2,}", " ", text).strip()

        kind = state
        if re.match(r"^\[Footnote [A-Z0-9]+:", text) or (state != "footnote" and re.match(r"^\[\d+\]\s", text) and key == "aof"):
            kind = "footnote"
        elif key == "lof" and re.match(r"^[QA]\.\s", text):
            kind = "qa"
        elif state == "text" and is_heading_like(text):
            kind = "heading"

        p = {"kind": kind, "text": text}
        fns = []
        if kind in ("text", "note", "qa", "heading"):
            fns = FNMARK.findall(text)
            text = FNMARK.sub("", text)
            text = re.sub(r"\s+([,.;:!?])", r"\1", text)
            text = re.sub(r"\s{2,}", " ", text).strip()
            p["text"] = text
        if kind == "footnote":
            m = re.match(r"^\[(?:Footnote )?([A-Z0-9*]+)\]?:?\s*", text)
            if m:
                p["marker"] = m.group(1)
        if fns:
            p["fn"] = fns
        if quoted:
            p["quoted"] = True
        if topic:
            p["topic"] = topic
        if key == "dby" and kind == "text":
            jm = JD.search(text)
            if jm:
                p["jd"] = re.sub(r"\s*[-–]\s*", "–", jm.group(1))
                p["text"] = text[: jm.start()].rstrip()
        if meta["printedNumbers"] and kind in ("text", "note"):
            nm = NUM.match(p["text"])
            if nm:
                last_num = int(nm.group(1))
            if last_num is not None:
                p["num"] = last_num
        if kind == "heading":
            section = text
        elif section and kind == "text":
            p["section"] = section
        if not p["text"]:
            continue
        paras.append(p)
    for i, p in enumerate(paras, 1):
        p["i"] = i
    return paras


def main(ref_dir, out_dir):
    lm = parse_linemap(os.path.join(ref_dir, "LINE-MAP.md"))
    titles = parse_titles(os.path.join(ref_dir, "INDEX.md"))
    os.makedirs(out_dir, exist_ok=True)
    catalog = []
    for key, meta in WORKS.items():
        d = meta["dir"]
        divisions = []
        for fname, total, entries in lm[d]:
            lines = open(os.path.join(ref_dir, fname), encoding="utf-8").read().splitlines()
            assert len(lines) == total, (fname, len(lines), total)
            for j, (kind, numeral, start) in enumerate(entries):
                end = entries[j + 1][2] - 1 if j + 1 < len(entries) else len(lines)
                if kind == "Index":
                    continue
                if kind == "Appendix":
                    n, label, dkey = 0, "Appendix", "appendix"
                    title = titles.get((d, "appendix", 0))
                else:
                    n = roman(numeral)
                    label, dkey = f"{kind} {n}", str(n)
                    title = titles.get((d, kind.lower(), n))
                body = lines[start:end]  # skip the heading line itself
                paras = build_division(key, body, meta)
                divisions.append({"key": dkey, "n": n, "label": label, "title": title, "paragraphs": paras})
        work = {k: meta[k] for k in ("title", "author", "edition", "year", "unit", "printedNumbers")}
        work.update(id=key, sourceType=SOURCE_TYPE, divisions=divisions)
        with open(os.path.join(out_dir, f"{key}.json"), "w", encoding="utf-8") as fh:
            json.dump(work, fh, ensure_ascii=False, separators=(",", ":"))
        counts = {}
        for dv in divisions:
            for p in dv["paragraphs"]:
                counts[p["kind"]] = counts.get(p["kind"], 0) + 1
        catalog.append((key, len(divisions), counts))
    for c in catalog:
        print(*c)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
