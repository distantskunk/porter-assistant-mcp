// Porter Assistant connector: a stateless MCP server over Streamable HTTP.
// Each request builds a fresh server; nothing about users is stored.
// The library index is built once per warm instance (see lib/library.js).
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { checkAll } from "../lib/refs.js";
import { search, getPassage, listLibrary, WORKS } from "../lib/library.js";
import { comeFollowMe, currentFacts, TOPICS } from "../lib/current.js";

const VERSION = "0.3.1";
const READ_ONLY = { readOnlyHint: true, openWorldHint: false, idempotentHint: true };
const workParam = z
  .enum(WORKS)
  .optional()
  .describe("Limit to one work: jtc (Jesus the Christ), aof (The Articles of Faith), ga (The Great Apostasy), dby (Discourses of Brigham Young), lof (Lectures on Faith)");

const INSTRUCTIONS = [
  "Porter Assistant's tools for Latter-day Saint gospel study. Unofficial; not a Church product.",
  "check_scripture_references: use before linking scripture. It normalizes references, returns links to the verse on ChurchofJesusChrist.org, and rejects books or chapters that don't exist.",
  "search_library, get_passage, list_library: Porter's library of five public-domain works (Jesus the Christ, The Articles of Faith, The Great Apostasy, Discourses of Brigham Young, Lectures on Faith). Source type: Historical Commentary, not official doctrine.",
  "Quoting: quote only text returned by get_passage, exactly as returned, and give its citation string. Search snippets are excerpts for finding passages; fetch the passage before quoting.",
  "To check whether a quotation is real, call search_library with the quotation in double quotes. Zero exact matches means the wording is not in these works; say so and show the closest passage instead.",
  "Never show passage IDs (like jtc.33.51) to the user; they are lookup keys. Cite paragraph numbers only when the citation string includes one (they are printed in the book).",
  "When a passage has an attribution note, follow it (for example, Talmage quoting another author).",
  "come_follow_me: this week's (or any date's) Come, Follow Me reading and lesson link. Pass the user's local date when you know it.",
  "current_facts: use it first, before any web search, for questions like who the prophet or President of the Church is, who is in the First Presidency, who the President or acting President of the Quorum of the Twelve is, who the apostles are or their seniority, when the General Handbook was last updated, or when general conference is. It gives dated facts about current Church leadership, the latest General Handbook update and general conference dates, each with its official sources and the date it was last verified. Cite the sources, not the tool. If a fact is marked STALE, or the question is about news from the last few days, read the live source before answering.",
].join("\n");

function asText(obj) {
  return JSON.stringify(obj, null, 1);
}

function buildServer() {
  const server = new McpServer({ name: "porter-assistant", version: VERSION }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "check_scripture_references",
    {
      title: "Check scripture references",
      description:
        "Check one or more scripture references from the Bible, Book of Mormon, Doctrine and Covenants " +
        "or Pearl of Great Price, and get a link to each on ChurchofJesusChrist.org. Accepts common forms " +
        "such as '1 Ne. 3:7', 'D&C 121:7-8', 'JS—H 1:17' and 'Jude 3'; separate references with semicolons, " +
        "commas or new lines. Rejects unknown books and chapters that don't exist. Checks books and chapters, " +
        "not verse wording.",
      inputSchema: {
        references: z
          .string()
          .min(1)
          .max(2000)
          .describe("References separated by semicolons, commas or new lines, e.g. 'Alma 32:21; Moroni 10:4-5'"),
      },
      annotations: READ_ONLY,
    },
    async ({ references }) => {
      const results = checkAll(references).slice(0, 100);
      const lines = results.map((r) =>
        r.ok ? `OK    ${r.reference}  ${r.url}` : `ERROR ${r.input}: ${r.error}`
      );
      return {
        content: [{ type: "text", text: lines.join("\n") || "No references found." }],
        structuredContent: { results },
      };
    }
  );

  server.registerTool(
    "search_library",
    {
      title: "Search Porter's library",
      description:
        "Search five public-domain Latter-day Saint works: Jesus the Christ (Talmage, 1915), The Articles of Faith " +
        "(Talmage, 1919 ed.), The Great Apostasy (Talmage, 1909), Discourses of Brigham Young (Widtsoe, 1925) and " +
        "Lectures on Faith (1835). Two modes. Topic search (default): ranked passages for words or a topic, e.g. " +
        "'Gethsemane agony' or 'Word of Wisdom'. Quote check: put the quotation in double quotes, or set exact, to " +
        "find passages containing that exact wording (case and punctuation ignored; '…' or '...' allows a gap). " +
        "If a quote check finds nothing, the closest passages are returned instead, clearly marked. Results are " +
        "snippets with citations and IDs; call get_passage with an ID for the full text before quoting.",
      inputSchema: {
        query: z.string().min(2).max(500).describe("Words or a topic, or a quotation wrapped in double quotes"),
        work: workParam,
        exact: z.boolean().optional().describe("Treat the query as an exact quotation (same as wrapping it in double quotes)"),
        limit: z.number().int().min(1).max(20).optional().describe("Number of results, default 8"),
      },
      annotations: READ_ONLY,
    },
    async ({ query, work, exact, limit }) => {
      const r = search({ query, work, exact: !!exact, limit: limit ?? 8 });
      let closest;
      if (r.mode === "exact" && r.total === 0) {
        closest = search({ query: query.replace(/^["“]|["”]$/g, ""), work, limit: 3 }).results;
      }
      const out = {
        mode: r.mode,
        totalMatches: r.total,
        results: r.results,
        ...(closest
          ? {
              noExactMatch:
                "This exact wording does not appear in Porter's library. Do not present it as a quotation from these works. Closest passages follow; fetch one with get_passage to compare the real wording.",
              closest,
            }
          : {}),
      };
      return { content: [{ type: "text", text: asText(out) }], structuredContent: out };
    }
  );

  server.registerTool(
    "get_passage",
    {
      title: "Get a passage",
      description:
        "Get the full text of a passage from Porter's library by its ID (from search_library or list_library), " +
        "ready to quote exactly, with its citation, footnotes and any attribution note. Use before and after to " +
        "include neighboring passages for context (up to 10 each); previous and next IDs let you keep reading.",
      inputSchema: {
        id: z.string().min(3).max(40).describe("Passage ID, e.g. jtc.33.51"),
        before: z.number().int().min(0).max(10).optional().describe("Passages to include before it"),
        after: z.number().int().min(0).max(10).optional().describe("Passages to include after it"),
      },
      annotations: READ_ONLY,
    },
    async ({ id, before, after }) => {
      const r = getPassage({ id, before: before ?? 0, after: after ?? 0 });
      if (r.error) return { content: [{ type: "text", text: r.error }], isError: true };
      return { content: [{ type: "text", text: asText(r) }], structuredContent: r };
    }
  );

  server.registerTool(
    "list_library",
    {
      title: "List Porter's library",
      description:
        "List the five works in Porter's library with author, edition and source type. Give a work to list its " +
        "chapters or lectures with titles, section headings and the first passage ID of each, to browse or to " +
        "start reading a chapter with get_passage.",
      inputSchema: { work: workParam },
      annotations: READ_ONLY,
    },
    async ({ work }) => {
      const r = listLibrary({ work });
      if (r.error) return { content: [{ type: "text", text: r.error }], isError: true };
      return { content: [{ type: "text", text: asText(r) }], structuredContent: r };
    }
  );

  server.registerTool(
    "come_follow_me",
    {
      title: "Come, Follow Me for a date",
      description:
        "Use this for \"what's this week's Come, Follow Me\" and similar questions, before searching the web. " +
        "Get the Come, Follow Me—For Home and Church reading for a date (default: today in Mountain Time): " +
        "the week, scripture block, lesson number and link to the lesson on ChurchofJesusChrist.org, plus next " +
        "week's reading and notes such as Primary fifth-Sunday or fast-Sunday lessons. Covers late 2026 (Old " +
        "Testament) and 2027 (New Testament). Pass the user's local date when you know it.",
      inputSchema: {
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Date as YYYY-MM-DD; defaults to today in Mountain Time"),
      },
      annotations: READ_ONLY,
    },
    async ({ date }) => {
      const r = comeFollowMe({ date });
      if (r.error && !r.thisWeek) return { content: [{ type: "text", text: asText(r) }], structuredContent: r, isError: !r.date };
      return { content: [{ type: "text", text: asText(r) }], structuredContent: r };
    }
  );

  server.registerTool(
    "current_facts",
    {
      title: "Current Church facts",
      description:
        "Use this first, before searching the web, for who currently leads The Church of Jesus Christ of Latter-day " +
        "Saints: the prophet and President of the Church, the First Presidency, the President and acting President " +
        "of the Quorum of the Twelve, and the apostles in seniority order; also the latest General Handbook update " +
        "and general conference dates. Dated, sourced facts that change over time: leadership (First Presidency and Quorum of the Twelve in " +
        "seniority order), handbook (latest General Handbook update and highlights), generalConference (latest " +
        "and next conference dates). Each topic gives the date it was last verified against official sources, the " +
        "sources themselves, and a STALE flag when it is too old to rely on without checking the live page. " +
        "Omit topic to get all three.",
      inputSchema: {
        topic: z.enum(TOPICS).optional().describe("leadership, handbook or generalConference; omit for all"),
      },
      annotations: READ_ONLY,
    },
    async ({ topic }) => {
      const r = currentFacts({ topic });
      if (r.error) return { content: [{ type: "text", text: r.error }], isError: true };
      return { content: [{ type: "text", text: asText(r) }], structuredContent: r };
    }
  );

  return server;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    // Stateless server: no server-initiated streams or sessions to resume.
    res.statusCode = 405;
    res.setHeader("Allow", "POST");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed." }, id: null }));
    return;
  }
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless
    enableJsonResponse: true,
  });
  res.on("close", () => {
    transport.close();
    server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("MCP request failed:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null }));
    }
  }
}
