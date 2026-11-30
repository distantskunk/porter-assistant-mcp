"""Build data/cfm.json (Come, Follow Me weeks) from Porter's come-follow-me-schedule.md.

Usage: python3 scripts/build_cfm.py <references-dir> data/cfm.json

Checks that weeks run Monday to Sunday with no gaps or overlaps.
"""
import datetime as dt, json, re, sys

MONTHS = {m: i for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), 1)}


def parse_start(label, year):
    # "Nov 23–29", "Nov 30–Dec 6", "Dec 28, 2026–Jan 3"
    m = re.match(r"([A-Z][a-z]{2}) (\d{1,2})(?:, (\d{4}))?–", label)
    assert m, label
    y = int(m.group(3)) if m.group(3) else year
    return dt.date(y, MONTHS[m.group(1)], int(m.group(2)))


def main(ref_dir, out):
    text = open(f"{ref_dir}/come-follow-me-schedule.md", encoding="utf-8").read()
    years = []
    for sec in re.split(r"\n## ", text)[1:]:
        h = re.match(r"(\d{4}): (.+?)(?: \(|\n)", sec)
        if not h:
            continue
        year, title = int(h.group(1)), h.group(2).strip()
        manual = re.search(r"Manual: (\S+)", sec).group(1)
        base = re.search(r"Base for links below: `([^`]+)`", sec)
        weeks = []
        for row in re.finditer(r"^\| ([A-Z][^|]+?) \| ([^|]+?) \| ([^|]+?) \|$", sec, re.M):
            label, block, cell = (c.strip() for c in row.groups())
            if label == "Week":
                continue
            link = re.match(r"\[(\w+)\]\((\S+)\)", cell)
            if link:
                lesson, url = link.group(1), link.group(2)
            else:
                lesson = cell
                url = base.group(1).replace("{lesson}", lesson)
            start = parse_start(label, year)
            weeks.append({"start": start.isoformat(), "end": (start + dt.timedelta(days=6)).isoformat(),
                          "label": label, "reading": block, "lesson": lesson, "url": url})
        notes = []
        for line in sec.splitlines():
            if line.startswith(("Primary", "Note:", "Guidance pages:")):
                notes.append(re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1 (\2)", line))
        years.append({"year": year, "course": title, "manual": manual, "weeks": weeks, "notes": notes})

    all_weeks = [w for y in years for w in y["weeks"]]
    for a, b in zip(all_weeks, all_weeks[1:]):
        assert dt.date.fromisoformat(a["start"]).weekday() == 0, a
        assert dt.date.fromisoformat(b["start"]) == dt.date.fromisoformat(a["end"]) + dt.timedelta(days=1), (a, b)
    out_obj = {"source": "Porter Assistant come-follow-me-schedule.md (copied from ChurchofJesusChrist.org tables of contents)",
               "years": years}
    json.dump(out_obj, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(all_weeks)} weeks, {all_weeks[0]['start']} to {all_weeks[-1]['end']}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
