// Reads and sorts public job feeds. Used by the daily check and by the website.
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

export const LEVELS = ["Intern", "Entry level, junior or associate", "No level in title", "Senior", "Lead", "Staff", "Principal", "Manager", "Director or above"];
// Read from the job title only. Years of experience are a separate field.
export function level(title) {
  const t = title.toLowerCase(), is = r => r.test(t);
  return LEVELS[is(/\bintern(ship)?\b/) ? 0 : is(/\b(director|head|vp|vice president|chief)\b/) ? 8 : is(/\b(manager|mgr)\b/) ? 7 : is(/\b(principal|distinguished)\b/) ? 6
    : is(/\bstaff\b/) ? 5 : is(/\blead\b/) ? 4 : is(/\b(senior|sr)\b/) ? 3 : is(/new grad|early career|entry[- ]level|\b(junior|jr|associate)\b|university grad/) ? 1 : 2];
}

const plain = s => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9+]+/g, " ").trim();
const companyKey = c => plain(c).replace(/\b(inc|llc|ltd|corp|corporation|company|co|usa|us)\b/g, "").replace(/ +/g, " ").trim();
const titleKey = t => plain(t.replace(/[([](remote|hybrid|us|usa|united states)[^)\]]*[)\]]/gi, "").replace(/\s[-–—]\s(remote|hybrid)\s*$/i, "")).replace(/\bsr\b/g, "senior").replace(/\bjr\b/g, "junior");
const urlKey = u => { try { const x = new URL(u), id = x.searchParams.get("gh_jid"); return id ? "gh" + id : (/greenhouse\.io$/.test(x.hostname) && x.pathname.match(/jobs\/(\d+)/)) ? "gh" + x.pathname.match(/jobs\/(\d+)/)[1] : x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/(apply|application)?\/?$/, ""); } catch { return u; } };

// Combines listings that share a link, or a company and title. Every original link and ID is kept.
export function dedupe(jobs) {
  const by = new Map(), out = [];
  for (const j of [...jobs].sort((a, b) => a.id < b.id ? -1 : 1)) {
    const keys = ["u" + urlKey(j.url), "t" + companyKey(j.company) + "|" + titleKey(j.title)], o = keys.map(k => by.get(k)).find(Boolean);
    if (!o) { const n = { ...j, ids: [j.id], links: [{ url: j.url, location: j.location }], sources: [j.source] }; out.push(n); keys.forEach(k => by.set(k, n)); continue; }
    keys.forEach(k => by.has(k) || by.set(k, o));
    if (!o.ids.includes(j.id)) o.ids.push(j.id);
    if (!o.sources.includes(j.source)) o.sources.push(j.source);
    if (!o.links.some(l => urlKey(l.url) === urlKey(j.url))) o.links.push({ url: j.url, location: j.location });
    o.location = [...new Set([...o.location.split("; "), ...j.location.split("; ")])].join("; ");
    o.remote ||= j.remote; o.phd ||= j.phd; o.stale &&= j.stale;
    if (j.pay) o.pay = o.pay ? [Math.min(o.pay[0], j.pay[0]), Math.max(o.pay[1], j.pay[1])] : j.pay;
    if ((j.posted || "") > (o.posted || "")) o.posted = j.posted;
    if (j.firstSeen && (!o.firstSeen || j.firstSeen < o.firstSeen)) o.firstSeen = j.firstSeen;
  }
  return out;
}

// Accepts a job board link and returns { kind, slug }.
export function boardFrom(link) {
  let u; try { u = new URL(/^https?:/i.test(link.trim()) ? link.trim() : "https://" + link.trim()); } catch { return null; }
  const p = u.pathname.split("/").filter(Boolean), h = u.hostname.toLowerCase(), ok = (kind, slug) => /^[\w.%-]+$/.test(slug || "") ? { kind, slug } : null;
  if (h === "boards-api.greenhouse.io") return ok("greenhouse", p[2]);
  if (/(^|\.)greenhouse\.io$/.test(h)) return ok("greenhouse", u.searchParams.get("for") || p[0]);
  if (h === "jobs.ashbyhq.com") return ok("ashby", p[0]);
  if (h === "api.ashbyhq.com") return ok("ashby", p[2]);
  if (h === "jobs.lever.co") return ok("lever", p[0]);
  if (h === "api.lever.co") return ok("lever", p[2]);
  return null;
}

export function shape({ company, id, title, locations, body, posted, url, payText }) {
  const cat = category(title, body), location = usLocation(locations);
  if (!cat || !location || !/^https:\/\//.test(url || "")) return null;
  return {
    id: company + ":" + id, company, title: title.trim(), level: level(title), category: cat, location, url,
    remote: /remote/i.test(locations.join(" ")), pay: pay(payText || "") || pay(body), years: years(body),
    phd: /\bph\.? ?d\b|doctora/i.test(body),
    posted: posted ? new Date(posted).toISOString().slice(0, 10) : null,
    words: [...new Set(body.toLowerCase().match(/[a-z][a-z-]{3,}/g) || [])].join(" ")
  };
}

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw Object.assign(Error(r.status === 404 ? "Job board not found" : "The job board returned error " + r.status), { stop: r.status < 500 && r.status !== 429 });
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

// Reads one board. Returns how many jobs it lists and the ones that match.
export async function readBoard({ kind, slug, company }) {
  const raw = await readers[kind](company, slug), source = kind + ":" + slug;
  return { read: raw.length, jobs: raw.map(shape).filter(Boolean).map(j => ({ ...j, source })) };
}
