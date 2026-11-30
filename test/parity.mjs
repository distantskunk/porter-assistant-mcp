import { checkAll } from "../lib/refs.js";
import { execFileSync } from "node:child_process";
const cases = process.argv[2];
const js = checkAll(cases);
const py = JSON.parse(execFileSync("python3", ["-I", process.argv[3], "--json", cases]).toString());
let diffs = 0;
const norm = r => JSON.stringify({ input: r.input, ok: r.ok, reference: r.reference, url: r.url, error: r.error, note: r.note });
for (let i = 0; i < Math.max(js.length, py.length); i++) {
  if (norm(js[i] || {}) !== norm(py[i] || {})) { diffs++; console.log("DIFF", i, "\n  js:", norm(js[i]||{}), "\n  py:", norm(py[i]||{})); }
}
console.log(`compared ${js.length} references; differences: ${diffs}`);
