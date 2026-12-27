// Reads every board in companies.json and writes site/jobs.json. No dependencies.
import { readFile, writeFile } from "node:fs/promises";
import { readBoard, dedupe } from "../site/feeds.mjs";

const OUT = new URL("../site/jobs.json", import.meta.url);
const KEEP_DAYS = 3; // how long to keep a source's last known jobs if its feed fails

const list = JSON.parse(await readFile(new URL("../companies.json", import.meta.url)));
const old = await readFile(OUT, "utf8").then(JSON.parse).catch(() => ({ jobs: [], sources: [] }));
const now = new Date().toISOString(), seen = new Map(old.jobs.map(j => [j.id, j.firstSeen]));
const queue = Object.entries(list).flatMap(([kind, m]) => Object.entries(m).map(([company, slug]) => ({ kind, company, slug })));
const jobs = [], sources = [];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let b; (b = queue.shift());) {
    try {
      const r = await readBoard(b);
      jobs.push(...r.jobs); sources.push({ ...b, ok: true, read: r.read, matched: r.jobs.length, lastOk: now });
    } catch (e) {
      const lastOk = old.sources.find(s => s.company === b.company)?.lastOk || null;
      const kept = lastOk && Date.now() - Date.parse(lastOk) < KEEP_DAYS * 864e5 ? old.jobs.filter(j => j.source === b.kind + ":" + b.slug).map(j => ({ ...j, stale: true })) : [];
      jobs.push(...kept); sources.push({ ...b, ok: false, error: String(e.message).slice(0, 80), matched: kept.length, lastOk });
    }
  }
}));
sources.sort((a, b) => a.company.localeCompare(b.company));
for (const s of sources) console.log(s.ok ? "ok  " : "FAIL", s.company, s.ok ? `${s.matched} of ${s.read}` : s.error);
if (!sources.some(s => s.ok)) throw Error("No feed could be read; keeping the previous list.");
for (const j of jobs) j.firstSeen = seen.get(j.id) || now;
jobs.sort((a, b) => a.id < b.id ? -1 : 1);
await writeFile(OUT, JSON.stringify({ updated: now, sources, jobs }));
console.log(jobs.length, "listings,", dedupe(jobs).length, "after combining duplicates");
