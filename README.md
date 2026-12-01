# Porter Assistant connector

A small, read-only [MCP](https://modelcontextprotocol.io) server for **Porter Assistant**, an unofficial Claude plugin for Latter-day Saint gospel study. It is not a product of The Church of Jesus Christ of Latter-day Saints.

- **Address:** `https://porter-assistant-mcp.vercel.app/mcp` (Streamable HTTP, no sign-in)
- **Stores nothing.** Every request is answered and forgotten. No accounts, cookies or logs of what people ask.
- **Privacy page:** `https://porter-assistant-mcp.vercel.app/privacy` (source: `public/privacy.html`)

## Tools

| Tool | What it does |
|---|---|
| `check_scripture_references` | Normalizes references ("1 Ne 3:7", "D&C 121:7-8", "Jude 3"), links each to ChurchofJesusChrist.org, and rejects books or chapters that don't exist. |
| `search_library` | Searches the library. Topic search returns ranked passages. A query in double quotes is a quote check: it finds the exact wording (case and punctuation ignored, `…` allows a gap) or says it isn't there and shows the closest passages. |
| `get_passage` | Full text of a passage, ready to quote, with its citation, resolved footnotes and any attribution note, plus neighbors for context. |
| `list_library` | The works, or one work's chapters and section headings. |
| `come_follow_me` | The Come, Follow Me reading, lesson and link for a date (default: today in Mountain Time), plus next week's. Built from the plugin's schedule file by `scripts/build_cfm.py`. |
| `current_facts` | Dated, sourced facts: current First Presidency and Quorum of the Twelve, the latest General Handbook update, and general conference dates. Each topic says when it was last verified and is marked STALE after 45 days. |

## The library

Five works, all in the US public domain:

| ID | Work | Citations go down to |
|---|---|---|
| `jtc` | James E. Talmage, *Jesus the Christ* (1915; BYU Open Learning Network text, CC0) | chapter (the book doesn't number paragraphs) |
| `aof` | James E. Talmage, *The Articles of Faith* (11th ed., 1919) | lecture and printed paragraph number |
| `ga` | James E. Talmage, *The Great Apostasy* (1909) | chapter and printed paragraph number |
| `dby` | *Discourses of Brigham Young*, sel. John A. Widtsoe (1925) | chapter, plus the Journal of Discourses reference |
| `lof` | *Lectures on Faith* (1835) | lecture and printed paragraph number |

Citation rules built in:

- Paragraph numbers appear in a citation only when the book prints them. Passage IDs such as `jtc.33.51` are lookup keys, never citations.
- Passages Talmage quotes from other authors (marked in *Jesus the Christ*) carry a note to attribute them to that author.
- Transcription markup, page markers and footnote markers are removed from quotable text. Footnotes come back separately.

### Rebuilding the data

`data/*.json` is generated from the plain-text works bundled in the Porter Assistant plugin (`skills/gospel-study/references/`):

```
python3 scripts/build_library.py <path-to-plugin>/skills/gospel-study/references data
```

Passage IDs are stable as long as the source texts don't change.

## Current facts and the weekly check

`data/current.json` holds the time-sensitive facts. Each topic has `verifiedOn` and `sources`. A weekly scheduled Claude task (the Porter facts check, Mondays at 12:15 PM Mountain) reads the official pages, updates this file, pushes to `main`, and messages Ken only when a fact changes. Vercel deploys every push to `main` automatically. Rules for any edit, by hand or by the check:

- Change a fact only from an official page (ChurchofJesusChrist.org, including Newsroom). Add that page to `sources`.
- Bump `verifiedOn` only for topics actually re-checked.
- If official sources disagree or a page can't be read, leave the topic as is and report it.

## Hosting

Vercel, Hobby plan, in its own account (team SkunkBots), separate from Ken's other projects so Porter's usage can't affect them. The project is connected to this repository: every push to `main` deploys to production at `porter-assistant-mcp.vercel.app`. Moved from the JustShareOils team on 2026-11-30. The repository is public, which lets Vercel's free plan deploy commits automatically.

## Development

```
npm install
node test/local-server.mjs 3939 &          # local server that mimics Vercel
node test/e2e.mjs http://localhost:3939/mcp # end-to-end tests with the official MCP client
node test/library.mjs                       # search and lookup spot checks
node test/parity.mjs "$(cat test/parity-cases.txt)" <path-to-plugin>/skills/gospel-study/scripts/refs.py
```

`lib/refs.js` is a port of the plugin's `refs.py`. The parity test must show zero differences after any change to either one.

## License

Code: MIT, © Ken Konecki. Library texts: public domain (*Jesus the Christ* source text released CC0 by BYU).
