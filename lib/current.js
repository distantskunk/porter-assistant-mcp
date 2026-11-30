// Time-sensitive data: this week's Come, Follow Me and dated "current facts".
// Every fact carries the date it was last verified and its official sources;
// facts older than staleAfterDays are flagged so Claude checks the live page.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
let CFM = null, FACTS = null;
const cfm = () => (CFM ??= JSON.parse(fs.readFileSync(path.join(DATA_DIR, "cfm.json"), "utf8")));
const facts = () => (FACTS ??= JSON.parse(fs.readFileSync(path.join(DATA_DIR, "current.json"), "utf8")));

export const TOPICS = ["leadership", "handbook", "generalConference"];

const DAY = 86400000;
const parseDay = (s) => new Date(`${s}T00:00:00Z`);

// Today in Mountain Time (Church headquarters) when no date is given.
export function todayDenver(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function comeFollowMe({ date } = {}) {
  const day = date || todayDenver();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(parseDay(day))) return { error: `Not a date: "${date}". Use YYYY-MM-DD.` };
  const data = cfm();
  const rows = data.years.flatMap((y) => y.weeks.map((w) => ({ ...w, year: y.year, course: y.course, manual: y.manual })));
  const i = rows.findIndex((w) => w.start <= day && day <= w.end);
  const first = rows[0].start, last = rows[rows.length - 1].end;
  if (i < 0) {
    return {
      date: day,
      error: `Porter's schedule covers ${first} to ${last}; ${day} is outside it. Check the current year's Come, Follow Me manual on ChurchofJesusChrist.org.`,
    };
  }
  const shape = (w) => w && ({ weekOf: w.label, start: w.start, end: w.end, reading: w.reading, lesson: w.lesson, url: w.url });
  const w = rows[i];
  const year = data.years.find((y) => y.year === w.year);
  return {
    date: day,
    dateAssumed: !date ? "No date given; used today's date in Mountain Time. Pass the user's local date if it differs." : undefined,
    course: `Come, Follow Me—For Home and Church: ${w.course} ${w.year}`,
    manual: w.manual,
    thisWeek: shape(w),
    sundayOfThisWeek: w.end,
    nextWeek: shape(rows[i + 1]) ?? null,
    notes: year.notes,
    reminder: "Dates and readings come from the manual's table of contents. For lesson content, open the link; if the live manual differs, it wins.",
  };
}

export function currentFacts({ topic, now = new Date() } = {}) {
  const f = facts();
  const pick = topic ? [topic] : TOPICS;
  const out = {};
  for (const t of pick) {
    const item = f.topics[t];
    if (!item) return { error: `Unknown topic "${topic}". Topics: ${TOPICS.join(", ")}.` };
    const age = Math.round((parseDay(todayDenver(now)) - parseDay(item.verifiedOn)) / DAY);
    out[t] = {
      ...item,
      daysSinceVerified: age,
      status: age > f.staleAfterDays
        ? `STALE: last verified ${age} days ago. Check the sources live before relying on this.`
        : `Verified against the sources ${age === 0 ? "today" : `${age} day${age === 1 ? "" : "s"} ago`}.`,
    };
  }
  return {
    topics: out,
    guidance:
      "Cite the official sources listed, not this tool. If a fact is stale, or the question is about something announced in the last few days, read the live page first; if it differs, the live page wins.",
  };
}
