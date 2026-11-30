// End-to-end: official MCP client against a server URL. Usage: node test/e2e.mjs <url>
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const client = new Client({ name: "porter-e2e", version: "0.0.1" });
await client.connect(new StreamableHTTPClientTransport(new URL(process.argv[2])));
let fails = 0;
const check = (name, cond, extra = "") => { console.log(cond ? "PASS" : "FAIL", name, extra); if (!cond) fails++; };
console.log("server:", JSON.stringify(client.getServerVersion()));
const { tools } = await client.listTools();
check("6 tools, all read-only", tools.length === 6 && tools.every(t => t.annotations?.readOnlyHint), tools.map(t => t.name).join(","));
const call = async (name, args) => { const t = Date.now(); const r = await client.callTool({ name, arguments: args }); return { r, ms: Date.now() - t }; };

let { r, ms } = await call("check_scripture_references", { references: "1 Ne 3:7, Alma 64:2, and Jude 3" });
check("refs: 2 ok + Alma 64 rejected", r.structuredContent.results.filter(x => x.ok).length === 2 && /Alma/.test(r.content[0].text), `${ms}ms`);

({ r, ms } = await call("search_library", { query: "Gethsemane agony", work: "jtc", limit: 3 }));
check("topic search returns jtc 33", r.structuredContent.results[0]?.citation.includes("chapter 33"), `${ms}ms`);
const id = r.structuredContent.results[0].id;

({ r, ms } = await call("search_library", { query: '"a religion that does not require the sacrifice of all things"' }));
check("quote check finds Lectures on Faith 6:7", r.structuredContent.totalMatches === 1 && r.structuredContent.results[0].citation.endsWith("Lecture 6, paragraph 7"), `${ms}ms`);

({ r, ms } = await call("search_library", { query: '"a religion that requires the sacrifice of all things"' }));
check("misquote: 0 exact + closest offered", r.structuredContent.totalMatches === 0 && r.structuredContent.closest?.[0]?.citation.includes("Lecture 6"), `${ms}ms`);

({ r, ms } = await call("get_passage", { id, after: 1 }));
check("get_passage full text + neighbors", r.structuredContent.passages.length === 2 && r.structuredContent.passages[0].text.length > 200, `${ms}ms`);

({ r } = await call("get_passage", { id: "dby.1.2" }));
const p = r.structuredContent.passages[0];
check("dby: JD ref + attribution + resolved footnote", p.journalOfDiscourses === "13:233" && p.attribution && p.footnotes?.[0]?.text?.includes("Journal of Discourses"));

({ r } = await call("get_passage", { id: "jtc.99.1" }));
check("bad id -> isError with guidance", r.isError === true && /list_library/.test(r.content[0].text));

({ r } = await call("list_library", {}));
check("list: 5 works", r.structuredContent.works.length === 5);
({ r } = await call("list_library", { work: "lof" }));
check("list lof: 7 lectures", r.structuredContent.divisions.length === 7);

const sizes = [];
({ r } = await call("get_passage", { id: "jtc.10.1", after: 10, before: 0 }));
sizes.push(r.content[0].text.length);
check("largest window well under 150k cap", Math.max(...sizes) < 150000, `${sizes[0]} chars`);
({ r } = await call("come_follow_me", { date: "2027-03-28" }));
check("CFM: Easter 2027 is lesson 14, next is 13", r.structuredContent.thisWeek.lesson === "14" && r.structuredContent.nextWeek.lesson === "13");
({ r } = await call("come_follow_me", {}));
check("CFM: today resolves to a week", !!r.structuredContent.thisWeek?.url, r.structuredContent.thisWeek?.weekOf);
({ r } = await call("current_facts", { topic: "leadership" }));
const lead = r.structuredContent.topics.leadership;
check("facts: 12 apostles, dated, sourced", lead.quorumOfTheTwelve.membersInSeniority.length === 12 && lead.verifiedOn && lead.sources.length > 0, lead.status);
({ r } = await call("current_facts", {}));
check("facts: all three topics", Object.keys(r.structuredContent.topics).length === 3);
await client.close();
console.log(fails ? `${fails} FAILED` : "ALL PASSED");
process.exit(fails ? 1 : 0);
