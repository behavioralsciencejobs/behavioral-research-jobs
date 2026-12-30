// Reads every board in sources.json and writes site/jobs.json, site/words.json and site/posts/. No dependencies.
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { readBoard, dedupe, LIVE, readers, repostKey } from "../site/feeds.mjs";
import { listedTags } from "../site/industries.mjs";
import { siteReaders, pages } from "./sites.mjs";

const at = p => new URL("../" + p, import.meta.url), json = (p, d) => readFile(at(p), "utf8").then(JSON.parse).catch(() => d);
const KEEP_DAYS = 3; // how long to keep a source's last known jobs if its feed fails
const POOL = { greenhouse: 3, ashby: 3, lever: 1, amazon: 1, google: 1, himalayas: 1, stapply: 1, site: 14 }; // boards read at once, per provider

const list = JSON.parse(await readFile(at("sources.json"), "utf8")), old = await json("site/jobs.json", { jobs: [], sources: [] }), oldWords = await json("cache/words.json", {}), oldPosts = await json("cache/posts.json", {});
pages.cache = await json("cache/pages.json", {});
const all = { ...readers, ...siteReaders }, near = [], ledger = await json("data/ledger.json", {});
const now = new Date().toISOString(), seen = new Map(old.jobs.map(j => [j.id, j.firstSeen])), before = new Map(old.sources.map(s => [s.kind + ":" + s.slug, s]));
const bySource = Map.groupBy(old.jobs, j => j.source), jobs = [], sources = [];
await Promise.all(Object.entries(POOL).flatMap(([kind, n]) => {
  const queue = list.filter(s => s[0] === kind);
  return Array.from({ length: n }, async () => {
    for (let q; (q = queue.shift());) {
      const b = { kind, slug: q[1], company: q[2] }, key = kind + ":" + b.slug;
      try {
        const r = await readBoard(b, all);
        jobs.push(...r.jobs); near.push(...r.near); sources.push({ ...b, ok: true, read: r.read, matched: r.jobs.length, lastOk: now });
      } catch (e) {
        const lastOk = before.get(key)?.lastOk || null, kept = lastOk && Date.now() - Date.parse(lastOk) < KEEP_DAYS * 864e5 ? (bySource.get(key) || []).map(j => ({ ...j, stale: true, words: oldWords[j.id] || "", post: oldPosts[j.id] })) : [];
        jobs.push(...kept); sources.push({ ...b, ok: false, error: String(e.message).slice(0, 80), matched: kept.length, lastOk });
      }
      await new Promise(r => setTimeout(r, kind === "lever" ? 1000 : 300)); // Lever asks for one request a second
    }
  });
}));
// How well the industry rules do on their own, checked against the employers in the hand-checked list.
{ const t = new Map(), pts = new Map(), n = { right: 0, missed: 0, wrong: 0 }, lines = [];
  for (const j of jobs) { if (!j.ruled) continue; const m = t.get(j.company) || t.set(j.company, new Map()).get(j.company); m.set("#", (m.get("#") || 0) + 1); for (const i of j.ruled) m.set(i, (m.get(i) || 0) + 1); pts.set(j.company, j.rulePoints); delete j.ruled; delete j.rulePoints; }
  for (const [c, m] of [...t].sort()) { const got = [...m.keys()].filter(i => i !== "#" && i !== "Industry not identified" && m.get(i) >= m.get("#") / 2), want = listedTags(c), miss = want.filter(i => !got.includes(i)), bad = got.filter(i => !want.includes(i)); n.right += want.length - miss.length; n.missed += miss.length; n.wrong += bad.length; if (miss.length || bad.length) lines.push(`${c} | missed: ${miss.join(", ") || "none"} | extra: ${bad.join(", ") || "none"} | ${pts.get(c)}`); }
  console.log(`Industry rules without the list, ${t.size} employers:`, JSON.stringify(n) + "\n  " + lines.join("\n  "));
  const by = new Map(); for (const j of jobs) if (!listedTags(j.company)) by.set(j.company, j.industry.join(", ")); console.log("Industries from rules:\n  " + [...by].sort().map(x => x.join(": ")).join("\n  ")); }
sources.sort((a, b) => a.company.localeCompare(b.company) || (a.slug < b.slug ? -1 : 1));
for (const s of sources) if (!s.ok || s.kind === "site") console.log(s.ok ? "ok  " : "FAIL", s.kind, s.slug, s.ok ? `${s.matched} of ${s.read}` : s.error);
for (const k in POOL) { const l = sources.filter(s => s.kind === k); console.log(k, l.length, "boards,", l.filter(s => !s.ok).length, "failed,", l.reduce((n, s) => n + (s.read || 0), 0), "jobs read,", l.reduce((n, s) => n + s.matched, 0), "matched"); }
if (!sources.some(s => s.ok)) throw Error("No feed could be read; keeping the previous list.");
// Remember every opening by company and title, so a job that closes and comes back under a new number is recognised.
const today = now.slice(0, 10), openNow = new Set(jobs.map(j => j.id));
for (const j of jobs) {
  const e = ledger[repostKey(j)] ||= { first: j.posted && j.posted < today ? j.posted : today, ids: [], times: 0 };
  if (!e.ids.includes(j.id)) { if (e.ids.length && !e.ids.some(i => openNow.has(i))) { e.times++; e.back = today; } e.ids.push(j.id); e.ids = e.ids.slice(-12); }
  if (j.posted && j.posted < e.first) e.first = j.posted; e.last = today;
  if (e.times) j.repost = { times: e.times, first: e.first };
}
const words = {}, posts = {};
for (const j of jobs) { j.firstSeen = seen.get(j.id) || now; words[j.id] = j.words; delete j.words;
  // Postings a browser can't load from the employer directly are kept as small files, one per job. "text" names the file.
  delete j.text; if (j.post?.length) { posts[j.id] = j.post; j.text = createHash("sha1").update(j.id).digest("hex").slice(0, 14); } delete j.post; }
jobs.sort((a, b) => a.id < b.id ? -1 : 1);
await writeFile(at("site/jobs.json"), JSON.stringify({ updated: now, sources, jobs }));
await writeFile(at("site/words.json"), JSON.stringify(words));
await rm(at("site/posts"), { recursive: true, force: true }); await mkdir(at("site/posts"), { recursive: true });
for (const j of jobs) if (j.text) await writeFile(at(`site/posts/${j.text}.json`), JSON.stringify(posts[j.id]));
await mkdir(at("cache"), { recursive: true }); await writeFile(at("cache/words.json"), JSON.stringify(words)); await writeFile(at("cache/posts.json"), JSON.stringify(posts)); await mkdir(at("data"), { recursive: true });
for (const u in pages.cache) if (Date.now() - pages.cache[u].at > 30 * 864e5) delete pages.cache[u];
await writeFile(at("cache/pages.json"), JSON.stringify(pages.cache));
await writeFile(at("data/ledger.json"), JSON.stringify(ledger));
console.log("Near misses (" + near.length + "), for tuning the wording rule:\n  " + near.sort().slice(0, 150).join("\n  "));
const noText = jobs.filter(j => !j.text && !LIVE.includes(j.source.split(":")[0])); console.log(Object.keys(posts).length, "postings kept for reading,", noText.length, "without text", noText.slice(0, 10).map(j => j.id).join("; "));
console.log(jobs.length, "listings,", dedupe(jobs).length, "after combining duplicates");
