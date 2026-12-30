// Readers for career sites that publish their openings for search engines: sitemaps plus JobPosting data in each page.
// Each site's robots.txt is read first, and anything it disallows is skipped.
import { gunzipSync } from "node:zlib";
import { maybe, pieces, text, usLocation } from "../site/feeds.mjs";

const UA = "behavioral-research-jobs/1.0 (+https://github.com/behavioralsciencejobs/behavioral-research-jobs)";
export const wait = ms => new Promise(r => setTimeout(r, ms));
export async function fetchText(url, tries = 2) {
  for (let i = 1; ; i++) try {
    const r = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,application/xml,application/json" }, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw Object.assign(Error("The site returned error " + r.status), { status: r.status, stop: r.status < 500 });
    const b = Buffer.from(await r.arrayBuffer());
    return b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b).toString() : b.toString();
  } catch (e) { if (e.stop || i >= tries) throw e; await wait(2500 * i); }
}

// Rules for all robots: the longest matching rule wins, and Allow wins a tie.
export function robots(txt) {
  const rules = [], maps = []; let on = false, agents = false, delay = 0;
  if (!/<html/i.test(txt)) for (const raw of txt.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === "user-agent") { if (!agents) on = false; agents = true; if (v === "*") on = true; continue; }
    if (k === "sitemap") { maps.push(v); continue; }
    agents = false;
    if (on && (k === "allow" || k === "disallow") && v) rules.push([k === "allow", v.length, new RegExp("^" + v.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\?\$$/, "$"))]);
    if (on && k === "crawl-delay") delay = +v || 0;
  }
  return { maps, delay, ok: url => { const u = new URL(url), p = u.pathname + u.search, hit = rules.filter(r => r[2].test(p)).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]; return !hit || hit[0]; } };
}

const decode = s => s.replace(/&amp;/g, "&").trim(), slug = u => { try { return decodeURIComponent(new URL(u).pathname).replace(/[-_/+]+/g, " "); } catch { return ""; } };
const OTHER = /\/(?!en\b|us\b)([a-z]{2})[-_/](?!us\b)([a-z]{2})\/|\/(fr|de|es|it|pt|pl|ja|zh|ko|nl|tr|ru)(\/|$)|-(de|fr|es|it|pt|pl|ja|ko|zh|nl|tr|ru|es-\w+|fr-\w+|pt-\w+|zh-\w+)\.xml/i;
const JOB = /\/(jobs?|jobdetails?|job_details|position|positions|requisition|vacanc\w*|opening|careers?)\b/i;

export async function siteJobs(host, { maps = [], cap = 60, log = () => {} } = {}) {
  let rb; try { rb = robots(await fetchText(`https://${host}/robots.txt`)); } catch (e) { if (e.status === 404) rb = robots(""); else throw e; }
  if (rb.delay > 10) throw Error("The site asks for very slow reading");
  const gap = Math.max(rb.delay * 1000, 400), start = [...new Set([...maps, ...rb.maps])];
  let queue = start.length ? start : ["/sitemap.xml", "/sitemap_index.xml", "/jobsitemap", "/jobs_sitemap.xml"].map(p => `https://${host}${p}`);
  const seen = new Set(), pages = new Map(); let read = 0, last;
  const rate = u => (/job|position|career|vacanc/i.test(u) ? 0 : 1) + (/en[-_]?us|us[-_/]en/i.test(u) ? 0 : 1) + (OTHER.test(u) ? 5 : 0);
  while (queue.length && seen.size < 20) {
    queue.sort((a, b) => rate(a) - rate(b)); const m = queue.shift(); if (seen.has(m) || OTHER.test(m) || !rb.ok(m)) continue; seen.add(m);
    let x; try { x = await fetchText(m, 1); } catch (e) { last = e; continue; }
    const locs = [...x.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]+)/g)].map(a => decode(a[1]));
    if (/<sitemapindex/i.test(x)) queue.push(...locs.filter(u => !seen.has(u)));
    else for (const u of locs) if (JOB.test(u) && !OTHER.test(u) && !/\/(categor(y|ies)|c|location|business|blog|news|article)\//i.test(u) && /\d{4,}|[0-9a-f]{8}-/.test(u)) pages.set(u, (x.includes("<lastmod>") ? x.slice(x.indexOf(u)).match(/^[^]{0,400}?<lastmod>([^<]+)/)?.[1] : "") || "");
    await wait(gap);
  }
  if (!pages.size) throw last || Error("No job pages in the site's sitemap");
  read = pages.size; return { read, pages, rb, gap, titled: [...pages.keys()].filter(u => maybe(slug(u))) };
}

// The JobPosting block a page publishes for search engines.
export function posting(html) {
  const find = x => !x || typeof x !== "object" ? null : Array.isArray(x) ? x.map(find).find(Boolean) : [].concat(x["@type"]).includes("JobPosting") ? x : find(x["@graph"]);
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([^]*?)<\/script>/gi)) { let j; try { j = JSON.parse(m[1].trim()); } catch { try { j = JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, " ").trim()); } catch { continue; } } const p = find(j); if (p) return p; }
  return null;
}
// Older career sites mark the same details up inside the page instead.
export function microdata(html) {
  if (!/schema\.org\/JobPosting/i.test(html)) return null;
  const at = n => html.match(new RegExp(`itemprop=["']${n}["'][^>]*content=["']([^"']*)`, "i"))?.[1] ?? html.match(new RegExp(`content=["']([^"']*)["'][^>]*itemprop=["']${n}["']`, "i"))?.[1];
  const inner = n => html.match(new RegExp(`itemprop=["']${n}["'][^>]*>([^]*?)</(?:span|h1|h2|div)>`, "i"))?.[1], i = html.search(/itemprop=["']description["']/i);
  const title = inner("title") || at("title") || html.match(/<title>([^<|]+)/i)?.[1]; if (!title || i < 0) return null;
  const end = html.slice(i).search(/<footer|class="[^"]*(applylink|similar|footer)/i);
  return { title, description: html.slice(html.indexOf(">", i) + 1, end > 0 ? i + end : i + 30000), datePosted: at("datePosted"), jobLocation: { address: at("streetAddress") || { addressLocality: at("addressLocality") || text(inner("jobLocation") || ""), addressRegion: at("addressRegion"), addressCountry: at("addressCountry") } } };
}
// Two-letter country codes look like US states ("IN", "DE"), so spell countries out.
const regions = new Intl.DisplayNames(["en"], { type: "region" }), country = c => { c = String(c || "").trim(); if (/^(us|usa|united states.*)$/i.test(c)) return "United States"; if (/^[A-Z]{2}$/.test(c)) try { return regions.of(c); } catch {} return c; };
// "City, ST, US, 10036" is American; "City, CC, 81477" ends in a country code.
const plainAddress = s => /\b(US|USA|United States)\b/.test(s) ? s : s.replace(/,\s*([A-Z]{2})(,\s*[\w -]*)?$/, (m, c) => ", " + country(c));
export function fromPosting(p, url, company) {
  const locs = [].concat(p.jobLocation || []).map(l => { const a = l?.address || {}, c = typeof a.addressCountry === "object" ? a.addressCountry?.name : a.addressCountry; return typeof a === "string" ? plainAddress(a) : [a.addressLocality, a.addressRegion, country(c)].filter(Boolean).join(", "); }).filter(Boolean);
  if (/TELECOMMUTE/i.test(p.jobLocationType || "")) locs.push("Remote");
  const v = p.baseSalary?.value, min = +(v?.minValue ?? v?.value), max = +(v?.maxValue ?? v?.value);
  if (p.validThrough && Date.parse(p.validThrough) < Date.now() - 864e5) return null;
  const parts = [["", p.description], ["Responsibilities", p.responsibilities], ["Qualifications", p.qualifications]].filter(x => typeof x[1] === "string" && x[1].trim());
  return { company, post: parts.flatMap(([h, t]) => [...(h ? [["h", h]] : []), ...pieces(t)]), id: String(p.identifier?.value || url.match(/\d{5,}/)?.[0] || url), title: text(p.title || "").replace(/^[\s|]+|[\s|]+$/g, ""), locations: locs, body: text([p.description, p.responsibilities, p.qualifications, p.experienceRequirements?.description || (typeof p.experienceRequirements === "string" ? p.experienceRequirements : "")].filter(x => typeof x === "string").join(" | ")),
    posted: Date.parse(p.datePosted) || null, url, workType: p.employmentType, payText: min >= 30000 && max >= min ? `$${min} - $${max}` : "" };
}

const xml = (s, tag) => { const m = s.match(new RegExp(`<${tag}>([^]*?)</${tag}>`)); return m ? m[1] : ""; };
const PAGE_DAYS = 7, PER_SITE = 120; // how long a page is trusted, and how many new pages to open per site per run
export const pages = { cache: {} }; // url -> { at, item }

// Splits a CSV file into rows of { column: value }. Quoted values may hold commas, quotes and line breaks.
export function csv(t) {
  const rows = []; let row = [], v = "", q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c !== '"') v += c; else if (t[i + 1] === '"') { v += c; i++; } else q = false; }
    else if (c === '"') q = true; else if (c === ",") { row.push(v); v = ""; }
    else if (c === "\n") { row.push(v.replace(/\r$/, "")); rows.push(row); row = []; v = ""; } else v += c; }
  if (v || row.length) { row.push(v); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.replace(/^\ufeff/, ""));
  return rows.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

export const siteReaders = {
  // Stapply's open jobs dataset, one file per employer: https://www.stapply.ai/terms
  // Its fields are CC0 but the text of the postings isn't, so the text is used for sorting and never kept for reading here.
  stapply: async ({ company, slug }) => {
    const all = csv(await fetchText(`https://storage.stapply.ai/jobs/v1/${slug}/jobs.csv`)), num = x => Math.round(+x) || 0;
    if (!all.length || !("title" in all[0] && "url" in all[0])) throw Error("The file was empty or has changed");
    const newest = Math.max(...all.map(j => Date.parse(j.fetched_at) || 0)); if (newest && Date.now() - newest > 10 * 864e5) throw Error("The file hasn't been updated for over 10 days");
    const items = all.map(j => ({ company, id: j.ats_id, title: j.title, locations: [...(j.location || "").replace(/, ([A-Z]{2}), (?=\S)/g, ", $1; ").split(/\s*[;|]\s*/), /^true$/i.test(j.is_remote) && /US|United States/.test(j.country_iso + j.location) ? "Remote" : ""].filter(Boolean), body: text(j.description), posted: Date.parse(j.posted_at) || null, url: j.url, workType: j.employment_type,
      payText: j.salary_currency === "USD" && num(j.salary_max) && /^(year)?$/i.test(j.salary_period || "") ? `$${num(j.salary_min) || num(j.salary_max)} - $${num(j.salary_max)}` : "" }));
    return { read: items.length, us: null, items };
  },
  // Google publishes one feed with every opening.
  google: async ({ company }) => {
    const t = await fetchText("https://www.google.com/about/careers/applications/jobs/feed.xml"), items = [], all = t.split("<job>").slice(1);
    for (const j of all) {
      const locs = [...j.matchAll(/<location>([^]*?)<\/location>/g)].map(m => ["city", "state", "country"].map(k => text(xml(m[1], k))).filter(Boolean).join(", "));
      if (usLocation(locs)) items.push({ company: text(xml(j, "employer")) || company, id: xml(j, "jobid"), title: text(xml(j, "title")), locations: locs, body: text(xml(j, "description")), post: pieces(xml(j, "description").replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "")), posted: xml(j, "published"), url: text(xml(j, "url")).replace(/^http:/, "https:") });
    }
    if (!all.length) throw Error("The feed was empty");
    return { read: all.length, us: items.length, items };
  },
  // An employer's own career site, through its sitemap.
  site: async ({ company, slug }) => {
    const r = await siteJobs(slug), items = [], now = Date.now(); let opened = 0, bad = 0;
    const list = r.titled.filter(u => r.rb.ok(u)).sort((a, b) => (r.pages.get(b) || "").localeCompare(r.pages.get(a) || "") || (a < b ? -1 : 1));
    for (const u of list) {
      let c = pages.cache[u];
      if (!c || now - c.at > PAGE_DAYS * 864e5) {
        if (opened >= PER_SITE || bad >= 4) { if (c?.item) items.push(c.item); continue; }
        opened++; await wait(r.gap);
        try { const h = await fetchText(u, 1), p = posting(h) || microdata(h); c = pages.cache[u] = { at: now, item: p ? fromPosting(p, u, company) : null }; if (!p) bad++; else bad = 0; }
        catch (e) { if (e.status === 404 || e.status === 410) c = pages.cache[u] = { at: now, item: null }; else { bad++; if (e.status === 403 || e.status === 429) bad = 4; } }
      }
      if (c?.item) items.push({ ...c.item, company });
    }
    if (bad >= 4 && !items.length) throw Error("The site's job pages couldn't be read");
    return { read: r.read, us: null, items };
  },
  // Open job API for remote roles; every listing links back to Himalayas, as its terms ask.
  himalayas: async () => {
    const by = new Map();
    for (const q of ["behavioral scientist", "behavioral science", "user researcher", "UX researcher", "consumer insights", "survey research", "decision scientist", "research scientist human behavior"]) for (let p = 1; p <= 3; p++) {
      const d = JSON.parse(await fetchText(`https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}&country=US&page=${p}`)); for (const j of d.jobs || []) by.set(j.guid || j.applicationLink, j); await wait(1000); if ((d.jobs || []).length < 20) break; }
    const day = x => x ? new Date(x < 1e12 ? x * 1000 : x) : null, items = [...by.values()].filter(j => !/^(UX Woman|Lifelancer)$/i.test(j.companyName || "") && !(day(j.expiryDate) < Date.now())).map(j => ({ company: (j.companyName || "").replace(/ - Internal$/, ""), id: String(j.guid || j.applicationLink).split("/").slice(-1)[0] + "-" + (j.companySlug || ""), title: j.title, locations: [(j.locationRestrictions || []).some(x => /united states/i.test(x.name || x)) || !(j.locationRestrictions || []).length ? "United States" : "", "Remote"].filter(Boolean), body: text(j.description), post: pieces(j.description || ""), posted: day(j.pubDate), url: j.guid || j.applicationLink, workType: j.employmentType,
      payText: j.currency === "USD" && /annual|year/i.test(j.salaryPeriod || "annual") && j.maxSalary ? `$${j.minSalary || j.maxSalary} - $${j.maxSalary}` : "" }));
    return { read: items.length, us: null, items };
  }
};
