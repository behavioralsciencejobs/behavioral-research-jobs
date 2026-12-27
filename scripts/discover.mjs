// Finds public job boards in the Common Crawl web index, tests each one, and adds those with US jobs to sources.json.
import { readFile, writeFile } from "node:fs/promises";
import { readBoard } from "../site/feeds.mjs";
const MINUTES = 60, SKIP = /^(jobgether|embed|api|v1|robots\.txt|favicon\.ico)$|^[0-9a-f]{8}-[0-9a-f-]{27}$|test|demo|sandbox|sample/i;
const wait = ms => new Promise(r => setTimeout(r, ms)), end = Date.now() + MINUTES * 6e4;
async function get(u) {
  let why = "";
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(u, { headers: { "user-agent": "behavioral-research-jobs (github.com/behavioralsciencejobs/behavioral-research-jobs)" }, signal: AbortSignal.timeout(100000) });
      if (r.ok) { const t = await r.text(); await wait(1000); return t; }
      if (r.status === 404) return "";
      why = "HTTP " + r.status;
    } catch (e) { why = e.cause?.code || e.message; }
    await wait(6000 * (i + 1));
  }
  console.log("no answer:", u.slice(30, 170), why);
  return "";
}
const file = new URL("../sources.json", import.meta.url), list = JSON.parse(await readFile(file, "utf8")), known = new Set(list.map(s => (s[0] + ":" + s[1]).toLowerCase()));
const found = new Map(), add = (k, s) => { if (s && s.length < 70 && /^[\w.%\- ]+$/.test(s) && !SKIP.test(s) && !known.has((k + ":" + s).toLowerCase())) found.set((k + ":" + s).toLowerCase(), [k, s]); };
const first = u => { try { return decodeURIComponent(u.pathname.split("/")[1] || ""); } catch { return ""; } };
const hosts = [["jobs.ashbyhq.com/*", "ashby"], ["job-boards.greenhouse.io/*", "greenhouse"], ["boards.greenhouse.io/*", "greenhouse"], ["jobs.lever.co/*", "lever"]];
let crawls = JSON.parse(await get("https://index.commoncrawl.org/collinfo.json") || "[]").slice(0, 3);
if (!crawls.length) crawls = ["CC-MAIN-2026-51", "CC-MAIN-2026-47", "CC-MAIN-2026-43"].map(id => ({ id, "cdx-api": `https://index.commoncrawl.org/${id}-index` }));
for (const c of crawls) for (const [q, kind] of hosts) {
  const base = `${c["cdx-api"]}?url=${encodeURIComponent(q)}&output=json&fl=url`; let pages = 1, missed = 0;
  if (Date.now() > end) break;
  try { pages = JSON.parse(await get(base + "&showNumPages=true")).pages; } catch {}
  for (let p = 0; p < pages && Date.now() < end; p++) { const t = await get(base + "&page=" + p); if (!t) missed++; for (const l of t.split("\n")) try { const u = new URL(JSON.parse(l).url); add(kind, u.searchParams.get("for") || first(u)); } catch {} }
  console.log(c.id, q, pages, "pages,", missed, "missed;", found.size, "new boards so far");
}
for (const s of "spotify whoop veeva palantir kraken plaid outreach zoox mistral ro hims mindbody anchorage lyrahealth rover shieldai matchgroup wealthfront arcadia voltus tala nerdwallet attentive highspot includedhealth welocalize neighbor gopuff olo weride brilliant coupa sonder aircall pattern swordhealth ion nava jumpcloud logrocket houzz nielsen thumbtack quizlet angi zillow yelp ibotta fetchrewards kinsa acorns stash digit even earnin propel greenlight".split(" ")) add("lever", s);
const queue = [...found.values()], pretty = s => s.replace(/[-_.]+/g, " ").replace(/\b[a-z]/g, c => c.toUpperCase()).trim(), stat = {}, POOL = { greenhouse: 3, ashby: 3, lever: 1 };
await Promise.all(Object.entries(POOL).flatMap(([kind, n]) => { const q = queue.filter(s => s[0] === kind); return Array.from({ length: n }, async () => { for (let s; (s = q.shift());) {
  const t = stat[kind] ||= { tested: 0, gone: 0, noUS: 0, added: 0, matches: 0, errors: {} }; t.tested++;
  try { const r = await readBoard({ kind, slug: s[1], company: pretty(s[1]) }); if (!r.us) t.noUS++; else if (!SKIP.test(r.name || "")) { list.push([kind, s[1], (r.name || pretty(s[1])).replace(/\s+/g, " ").trim()]); t.added++; t.matches += r.jobs.length; } }
  catch (e) { t.gone++; t.errors[e.message] = (t.errors[e.message] || 0) + 1; }
  await wait(kind === "lever" ? 1000 : 300);
} }); }));
console.log(JSON.stringify(stat, null, 1));
if (!list.some(s => s[0] === "amazon")) try { const r = await readBoard({ kind: "amazon", slug: "amazon", company: "Amazon" }); console.log("amazon", r.read, r.jobs.length); if (r.read) list.push(["amazon", "amazon", "Amazon"]); } catch (e) { console.log("amazon failed", e.message); }
await writeFile(file, "[\n" + list.map(s => "  " + JSON.stringify(s)).join(",\n") + "\n]\n");
console.log(list.length, "sources");
