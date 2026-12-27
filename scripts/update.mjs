// Reads employers' public job feeds and writes site/jobs.json. No dependencies.
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const OUT = new URL("../site/jobs.json", import.meta.url);
const KEEP_DAYS = 3; // how long to keep a company's last known jobs if its feed fails

export const text = (html = "") => {
  const un = s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/&[mn]dash;/g, "-").replace(/&amp;/g, "&");
  return un(un(html).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
};

export function category(title, body = "") {
  const t = title.toLowerCase(), b = body.toLowerCase();
  if (/behaviou?ral (scien|research|insight|econom|design)|behaviou?r scien/.test(t)) return "Behavioral science";
  if (/decision scien/.test(t)) return "Decision science";
  if (/\b(user|ux|design|experience|product|player|mixed[- ]methods|quant\w*) research(er)?\b|\buxr\b/.test(t) && !/engineer|recruit/.test(t)) return "User research";
  if (/survey|demograph|social scien|computational social|societal impact|people (scien|research|analytics)|human[- ](behavior|computer|ai)/.test(t) && !/engineer|recruit|land survey/.test(t)) return "Survey and social research";
  if (/(consumer|customer|market|audience) (insights?|research)|insights research/.test(t)) return "Consumer insights";
  if (/research scientist/.test(t) && /human behaviou?r|behaviou?ral scien|social scien|psycholog/.test(b)) return "Survey and social research";
  if (/(data|applied|research) scientist|causal/.test(t) && !/engineer/.test(t) && /causal inference|quasi-experiment/.test(b) && /experiment/.test(b)) return "Experimentation";
  return null;
}

const FOREIGN = /canada|toronto|vancouver|montreal|ontario|united kingdom|\buk\b|london|england|ireland|dublin|germany|berlin|munich|france|paris|spain|madrid|barcelona|portugal|lisbon|italy|milan|netherlands|amsterdam|poland|warsaw|sweden|stockholm|denmark|switzerland|zurich|austria|belgium|romania|czech|israel|tel aviv|india|bangalore|bengaluru|hyderabad|gurgaon|mumbai|singapore|japan|tokyo|korea|seoul|china|shanghai|beijing|hong kong|taiwan|australia|sydney|melbourne|new zealand|brazil|s[aã]o paulo|mexico(?! ?,? ?(nm|us))|argentina|colombia|chile|philippines|manila|vietnam|indonesia|thailand|malaysia|emea|apac|latam|europe|worldwide|dubai|uae|south africa|kenya|nigeria|turkey|serbia|ukraine/i;
const US = /united states|\bu\.?s\.?a?\b|,\s*(A[LRZ]|C[AOT]|D[CE]|FL|GA|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b|new york|san francisco|bay area|los angeles|seattle|chicago|boston|austin|denver|atlanta|san diego|san jose|san mateo|mountain view|palo alto|menlo park|sunnyvale|oakland|portland|philadelphia|pittsburgh|washington|dallas|houston|miami|phoenix|california|texas|colorado|massachusetts|\bnyc\b|\bsf\b/i;
export function usLocation(list) {
  const parts = list.filter(Boolean).flatMap(s => String(s).split(/\s*(?:[;|•\n]|\bor\b)\s*/)).filter(Boolean);
  const hit = [...new Set(parts.filter(p => /new mexico/i.test(p) || !FOREIGN.test(p) && (US.test(p) || /^\W*remote\W*$/i.test(p)))) ];
  return hit.length ? hit.join("; ") : null;
}

export function pay(body) {
  const n = s => { const k = /k$/i.test(s), v = parseFloat(s.replace(/[^\d.]/g, "")); return k ? v * 1000 : v; };
  const out = [];
  for (const m of body.matchAll(/\$\s?(\d[\d,.]*\s?[kK]?)(?:\s?(?:USD|\/ ?(?:yr|year)|per year|annually))?\s*(?:-|–|—|to)\s*(?:USD\s?)?\$?\s?(\d[\d,.]*\s?[kK]?)/g)) {
    const a = n(m[1].trim()), b = n(m[2].trim());
    if (a >= 30000 && b >= a && b <= 1500000) out.push([a, b]);
  }
  return out.length ? [Math.min(...out.map(x => x[0])), Math.max(...out.map(x => x[1]))] : null;
}

export function years(body) {
  const s = new Set();
  for (const m of body.matchAll(/(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?\s*)?(?:years|yrs)\b(?=(.{0,70}))/gi))
    if (+m[1] <= 20 && /experience|research|industry|relevant|related|working|work\b|role|post|in /i.test(m[2])) s.add(+m[1]);
  return [...s].sort((a, b) => a - b);
}

// One entry per company and title, with the locations combined.
export function merge(jobs) {
  const by = new Map();
  for (const j of [...jobs].sort((a, b) => a.id.localeCompare(b.id))) {
    const k = j.company + "|" + j.title.toLowerCase(), o = by.get(k);
    if (!o) { by.set(k, { ...j }); continue; }
    o.location = [...new Set([...o.location.split("; "), ...j.location.split("; ")])].join("; ");
    o.remote ||= j.remote;
    if (j.pay) o.pay = o.pay ? [Math.min(o.pay[0], j.pay[0]), Math.max(o.pay[1], j.pay[1])] : j.pay;
    if ((j.posted || "") > (o.posted || "")) o.posted = j.posted;
  }
  return [...by.values()];
}

const SENIOR = /\b(senior|sr\.?|staff|principal|lead|director|head|manager|vp|vice president)\b/i;
export function shape({ company, id, title, locations, body, posted, url, payText }) {
  const cat = category(title, body), location = usLocation(locations);
  if (!cat || !location || !/^https:\/\//.test(url || "")) return null;
  return {
    id: company + ":" + id, company, title: title.trim(), category: cat, location, url,
    remote: /remote/i.test(locations.join(" ")), pay: pay(payText || "") || pay(body), years: years(body),
    phd: /\bph\.? ?d\b|doctora/i.test(body), senior: SENIOR.test(title), intern: /\bintern(ship)?\b/i.test(title),
    posted: posted ? new Date(posted).toISOString().slice(0, 10) : null,
    words: [...new Set(body.toLowerCase().match(/[a-z][a-z-]{3,}/g) || [])].join(" ")
  };
}

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw Object.assign(Error("HTTP " + r.status), { stop: r.status < 500 && r.status !== 429 });
      return await r.json();
    } catch (e) { if (e.stop || i >= 2) throw e; await new Promise(r => setTimeout(r, 2000 * (i + 1))); }
  }
}

export const readers = {
  greenhouse: async (company, slug, g = get) => (await g(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`)).jobs.map(j => ({
    company, id: j.id, title: j.title, locations: [j.location?.name], body: text(j.content), posted: j.first_published || j.updated_at, url: j.absolute_url })),
  ashby: async (company, slug, g = get) => (await g(`https://api.ashbyhq.com/posting-api/job-board/${slug}?includeCompensation=true`)).jobs.filter(j => j.isListed !== false).map(j => ({
    company, id: j.id, title: j.title, locations: [j.location, j.address?.postalAddress?.addressCountry === "United States" ? "United States" : null, ...(j.secondaryLocations || []).map(l => l.location), ].filter(Boolean),
    body: text(j.descriptionPlain || j.descriptionHtml), posted: j.publishedAt, url: j.jobUrl, payText: j.compensation?.compensationTierSummary || "" })),
  lever: async (company, slug, g = get) => (await g(`https://api.lever.co/v0/postings/${slug}?mode=json`)).map(j => ({
    company, id: j.id, title: j.text, locations: j.categories?.allLocations?.length ? j.categories.allLocations : [j.categories?.location],
    body: text([j.descriptionPlain, ...(j.lists || []).map(l => l.text + " " + l.content), j.additionalPlain].join(" ")), posted: j.createdAt, url: j.hostedUrl,
    payText: j.salaryRange?.currency === "USD" && /year/.test(j.salaryRange.interval || "") ? `$${j.salaryRange.min} - $${j.salaryRange.max}` : "" }))
};

async function main() {
  const list = JSON.parse(await readFile(new URL("../companies.json", import.meta.url)));
  const old = await readFile(OUT, "utf8").then(JSON.parse).catch(() => ({ jobs: [], sources: [] }));
  const now = new Date().toISOString(), seen = new Map(old.jobs.map(j => [j.id, j.firstSeen]));
  const queue = Object.entries(list).flatMap(([k, m]) => Object.entries(m).map(([c, s]) => [k, c, s]));
  const jobs = [], sources = [];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let q; (q = queue.shift());) {
      const [kind, company, slug] = q;
      try {
        const raw = await readers[kind](company, slug), hit = merge(raw.map(shape).filter(Boolean));
        jobs.push(...hit); sources.push({ company, ok: true, read: raw.length, matched: hit.length, lastOk: now });
      } catch (e) {
        const lastOk = old.sources.find(s => s.company === company)?.lastOk || null;
        if (lastOk && Date.now() - Date.parse(lastOk) < KEEP_DAYS * 864e5) jobs.push(...old.jobs.filter(j => j.company === company).map(j => ({ ...j, stale: true })));
        sources.push({ company, ok: false, error: String(e.message).slice(0, 80), lastOk });
      }
    }
  }));
  for (const s of sources.sort((a, b) => a.company.localeCompare(b.company))) console.log(s.ok ? "ok  " : "FAIL", s.company, s.ok ? `${s.matched} of ${s.read}` : s.error);
  if (!sources.some(s => s.ok)) throw Error("No feed could be read; keeping the previous list.");
  for (const j of jobs) j.firstSeen = seen.get(j.id) || now;
  jobs.sort((a, b) => (b.posted || "").localeCompare(a.posted || "") || a.id.localeCompare(b.id));
  await writeFile(OUT, JSON.stringify({ updated: now, sources, jobs }));
  console.log(jobs.length, "jobs");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
