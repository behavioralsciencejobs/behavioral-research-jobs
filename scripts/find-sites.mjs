// Tries the usual career-site addresses for each name in data/brands.txt and adds the ones that publish readable job pages.
import { readFile, writeFile } from "node:fs/promises";
import { siteJobs, fetchText, posting, microdata, fromPosting, wait } from "./sites.mjs";
const at = p => new URL("../" + p, import.meta.url), list = JSON.parse(await readFile(at("sources.json"), "utf8")), have = new Set(list.map(s => s[0] + ":" + s[1]));
const names = (await readFile(at("data/brands.txt"), "utf8")).split(/\s+/).filter(Boolean), pretty = s => s.replace(/-/g, " ").replace(/\b[a-z]/g, c => c.toUpperCase());
const MORE = ["explore.jobs.netflix.net", "www.disneycareers.com", "www.schwabjobs.com", "www.pgcareers.com", "www.capitalonecareers.com", "corporate.target.com", "www.careers.ford.com", "mycareer.verizon.com"];
const hosts = [...MORE, ...names.flatMap(n => [`careers.${n}.com`, `jobs.${n}.com`, `www.${n}careers.com`])].filter((h, i, l) => l.indexOf(h) === i && !have.has("site:" + h) && !skip.has(h)), found = [], why = {}, skip = new Set(JSON.parse(await readFile(at("data/skip-sites.json"), "utf8"))), key = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
// Use the employer name a page gives only when it matches the address; some name a subsidiary instead.
const label = (org, brand) => { const o = org.replace(/,?\s+(inc|llc|corp|corporation|co|company|n\.a)\.?$/i, "").replace(/\s+/g, " ").trim(); return o && o.length < 40 && o !== o.toUpperCase() && (key(o).includes(key(brand)) || key(brand).includes(key(o))) ? o : pretty(brand); };
await Promise.all(Array.from({ length: 24 }, async () => { for (let h; (h = hosts.shift());) try {
  const r = await Promise.race([siteJobs(h), wait(120000).then(() => { throw Error("too slow"); })]), us = [...r.pages.keys()].filter(u => r.rb.ok(u)), tries = [...r.titled.filter(u => r.rb.ok(u)).slice(0, 2), ...us.slice(0, 1), ...us.slice(-1)]; let ok = null, name = "";
  for (const u of tries) { await wait(r.gap); const t = await fetchText(u, 1), p = posting(t) || microdata(t), f = p && fromPosting(p, u, h); if (f?.body.length > 400 && f.title) { ok = f; name = p.hiringOrganization?.name || ""; break; } }
  if (!ok) throw Error("no job details in its pages");
  const b = h.split("."), brand = MORE.includes(h) ? b.find(x => !/^(www|careers?|jobs|explore|corporate|mycareer|com|net)$/.test(x)).replace(/(careers|jobs)$/, "") : b[1].replace(/careers$/, "");
  found.push([h, label(name, brand), r.read, r.titled.length, r.titled.map(u => u.length)]); } catch (e) { const k = String(e.cause?.code || e.message).slice(0, 50); why[k] = (why[k] || 0) + 1; } }));
const taken = new Set(list.filter(s => s[0] === "site").map(s => key(s[2])));
found.sort((a, b) => a[0] < b[0] ? -1 : 1);
for (const [h, n, read, t] of found) { if (taken.has(key(n))) { console.log("already covered", h, n); continue; } taken.add(key(n)); console.log("added", h, "|", n, "|", read, "jobs,", t, "worth opening"); list.push(["site", h, n]); }
console.log(found.length, "career sites added. Not added:", JSON.stringify(why));
for (const s of [["google", "google", "Google"], ["workable", "search", "Workable job search"], ["himalayas", "search", "Himalayas remote jobs"]]) if (!have.has(s[0] + ":" + s[1])) list.push(s);
await writeFile(at("sources.json"), "[\n" + list.map(s => "  " + JSON.stringify(s)).join(",\n") + "\n]\n");
