// Reads every board in sources.json and writes site/jobs.json and site/words.json. No dependencies.
import { readFile, writeFile } from "node:fs/promises";
import { readBoard, dedupe } from "../site/feeds.mjs";

const at = p => new URL("../" + p, import.meta.url), json = (p, d) => readFile(at(p), "utf8").then(JSON.parse).catch(() => d);
const KEEP_DAYS = 3; // how long to keep a source's last known jobs if its feed fails
const POOL = { greenhouse: 3, ashby: 3, lever: 1, amazon: 1 }; // boards read at once, per provider

const list = JSON.parse(await readFile(at("sources.json"), "utf8")), old = await json("site/jobs.json", { jobs: [], sources: [] }), oldWords = await json("site/words.json", {});
const now = new Date().toISOString(), seen = new Map(old.jobs.map(j => [j.id, j.firstSeen])), before = new Map(old.sources.map(s => [s.kind + ":" + s.slug, s]));
const bySource = Map.groupBy(old.jobs, j => j.source), jobs = [], sources = [];
await Promise.all(Object.entries(POOL).flatMap(([kind, n]) => {
  const queue = list.filter(s => s[0] === kind);
  return Array.from({ length: n }, async () => {
    for (let q; (q = queue.shift());) {
      const b = { kind, slug: q[1], company: q[2] }, key = kind + ":" + b.slug;
      try {
        const r = await readBoard(b);
        jobs.push(...r.jobs); sources.push({ ...b, ok: true, read: r.read, matched: r.jobs.length, lastOk: now });
      } catch (e) {
        const lastOk = before.get(key)?.lastOk || null, kept = lastOk && Date.now() - Date.parse(lastOk) < KEEP_DAYS * 864e5 ? (bySource.get(key) || []).map(j => ({ ...j, stale: true, words: oldWords[j.id] || "" })) : [];
        jobs.push(...kept); sources.push({ ...b, ok: false, error: String(e.message).slice(0, 80), matched: kept.length, lastOk });
      }
      await new Promise(r => setTimeout(r, kind === "lever" ? 1000 : 300)); // Lever asks for one request a second
    }
  });
}));
sources.sort((a, b) => a.company.localeCompare(b.company) || (a.slug < b.slug ? -1 : 1));
for (const k in POOL) { const l = sources.filter(s => s.kind === k); console.log(k, l.length, "boards,", l.filter(s => !s.ok).length, "failed,", l.reduce((n, s) => n + (s.read || 0), 0), "jobs read,", l.reduce((n, s) => n + s.matched, 0), "matched"); }
if (!sources.some(s => s.ok)) throw Error("No feed could be read; keeping the previous list.");
const words = {};
for (const j of jobs) { j.firstSeen = seen.get(j.id) || now; words[j.id] = j.words; delete j.words; }
jobs.sort((a, b) => a.id < b.id ? -1 : 1);
await writeFile(at("site/jobs.json"), JSON.stringify({ updated: now, sources, jobs }));
await writeFile(at("site/words.json"), JSON.stringify(words));
console.log(jobs.length, "listings,", dedupe(jobs).length, "after combining duplicates");
