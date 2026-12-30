import { industries, listedTags, profile } from "./industries.mjs";
// Reads and sorts public job feeds. Used by the daily check and by the website.
export const text = (html = "") => {
  const un = s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/&[mn]dash;/g, "-").replace(/&amp;/g, "&");
  const raw = un(html), block = /<(p|li|br|div|h\d)\b/i.test(raw) ? raw.replace(/<\/(p|li|div|h\d|ul)>|<br\s*\/?>/gi, " | ") : raw.replace(/\n+/g, " | "); // "|" marks the end of a line or bullet
  return un(block.replace(/<[^>]+>/g, " ")).replace(/(\|\s*)+/g, "| ").replace(/\s+/g, " ").trim();
};

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", bull: "•", middot: "·", hellip: "…", reg: "®", trade: "™", copy: "©", eacute: "é", deg: "°", euro: "€", pound: "£", zwnj: "", zwj: "", shy: "" };
const entities = s => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, x, n) => { const c = d ? +d : x ? parseInt(x, 16) : 0; return c ? (c < 0x110000 ? String.fromCodePoint(c) : "") : NAMED[n?.toLowerCase()] ?? m; });
// Turns a posting into plain pieces for reading: [["h" | "p" | "li", text]]. No markup from the posting is kept.
export function pieces(html = "") {
  if (!/<[a-z]/i.test(html) && /&lt;[a-z]/i.test(html)) html = entities(html); // some feeds escape the whole posting
  html = html.replace(/<(script|style)\b[^]*?<\/\1>|<!--[^]*?-->/gi, "");
  if (!/<(p|li|br|div|h\d)\b/i.test(html)) html = html.replace(/\r?\n/g, "<br>");
  const out = []; let buf = "", bold = 0, li = 0, head = 0, plain = false;
  const flush = () => {
    let t = entities(buf).replace(/[\u200b\ufeff]/g, "").replace(/\s+/g, " ").trim(); const dot = /^[•●▪◦·*-]\s+/.test(t); if (dot) t = t.replace(/^\S+\s+/, "");
    if (/[\p{L}\p{N}]/u.test(t)) out.push([dot || li ? "li" : (head || !plain || /^[^.!?]{3,60}:$/.test(t)) && t.length < 110 ? "h" : "p", t]);
    buf = ""; plain = false;
  };
  for (const [, close, tag, chars] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>|([^<]+|<)/gi)) {
    if (chars) { buf += chars; if (!bold && entities(chars).trim()) plain = true; continue; }
    const t = tag.toLowerCase(), n = close ? -1 : 1;
    if (t === "b" || t === "strong") { bold = Math.max(0, bold + n); continue; }
    if (!/^(p|div|li|ul|ol|br|h[1-6]|tr|table|section|article|hr|blockquote|dt|dd|dl)$/.test(t)) { if (t === "td" || t === "th") buf += " "; continue; }
    flush();
    if (t === "li") li = Math.max(0, li + n); else if (/^h\d/.test(t)) head = Math.max(0, head + n);
  }
  flush(); return out;
}

export function category(title, body = "") {
  const t = title.toLowerCase(), b = body.toLowerCase();
  if (/technician|nurse|recruiter|sourcer|teacher|developer|\btrad(er|ing)\b|expression of interest|research participants?|sales|account (executive|manager)|physician|therapist|professor|postdoc/.test(t)) return null;
  if (/behaviou?ral (scien|research|insight|econom|design)|behaviou?r scien/.test(t)) return "Behavioral science";
  if (/decision scien/.test(t) && !/engineer/.test(t)) return "Decision science";
  if (/\bquant\w* research/.test(t) && (/market making|options|securities/.test(t) || !/user|ux|market|consumer|survey/.test(t) && !/user research|ux research|usability|mixed[- ]methods|survey (design|research|method)/.test(b))) return null;
  if (/\b(user|ux|design|experience|product|player|consumer|mixed[- ]methods|quant\w*) research(er)?\b|\buxr\b/.test(t) && !/engineer|recruit/.test(t)) return "User research";
  if (/survey (scien|method|research|statistic|design)|(research|scientist|statistic|methodolog)\w*\b.*\bsurvey|demograph|social scien|computational social|societal impact|people (scien|research|analytics)|human[- ](behavior|computer|ai)/.test(t) && !/engineer|recruit|land survey/.test(t)) return "Survey and social research";
  if (/(consumer|customer|market|audience) (insights?|research)|insights research/.test(t)) return "Consumer insights";
  if (/research scientist/.test(t) && !/machine learning|\bml\b|robot/.test(t) && /human behaviou?r|behaviou?ral scien|social scien|psycholog/.test(b)) return "Survey and social research";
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
    if (+m[1] <= 15 && /experience|research|industry|relevant|related|working|work\b|role|post|in /i.test(m[2])) s.add(+m[1]);
  return [...s].sort((a, b) => a - b);
}

export const LEVELS = ["Intern", "Entry level or junior", "Associate", "No level in title", "Senior", "Lead", "Staff", "Principal", "Manager", "Director or above"];
const LEVEL_RULES = [["Intern", /\bintern(ship)?\b/], ["Director or above", /\b(director|head|vp|vice president|chief)\b/], ["Manager", /\b(manager|mgr)\b/], ["Principal", /\b(principal|distinguished)\b/], ["Staff", /\bstaff\b/], ["Lead", /\blead\b/], ["Senior", /\b(senior|sr)\b/], ["Associate", /\bassociate\b/], ["Entry level or junior", /new grad|early career|entry[- ]level|\b(junior|jr)\b|university grad/]];
// Read from the job title only. Years of experience are a separate field.
export const level = title => LEVEL_RULES.find(([, r]) => r.test(title.toLowerCase()))?.[0] || "No level in title";

export const EMPLOYMENT = ["Full-time", "Part-time", "Contract or temporary", "Internship", "Not stated"];
// Full-time, contract and so on: the title first, then what the job board says, then plain statements in the posting. A job can be two, such as a full-time contract.
export function employment(title, body = "", stated = "") {
  const t = title.toLowerCase(), b = body.toLowerCase(), s = [].concat(stated || []).join(" ").toLowerCase().replace(/[_-]+/g, " "), out = new Set();
  if (/\bintern(ship)?\b|\bco-?op\b/.test(t) || /\bintern(ship)?\b/.test(s)) out.add(EMPLOYMENT[3]);
  if (/part[- ]time/.test(t) || /part ?time/.test(s)) out.add(EMPLOYMENT[1]);
  if (/\b(contract(or)?|temporary|temp|fixed[- ]term|freelance|1099)\b(?! (management|manager|analyst|specialist|negotiat))/.test(t) || /\bcontract|temporary|fixed term|freelance|per diem/.test(s)) out.add(EMPLOYMENT[2]);
  if (/full[- ]time/.test(t) || /full ?time|\bpermanent|\bregular\b/.test(s)) out.add(EMPLOYMENT[0]);
  const said = w => new RegExp(`(this is an? |(role|position|opportunity) is (an? )?|(employment|job|position|time|worker) (type|status)\\W{1,4})([\\w$-]+ ){0,3}?(${w})`).test(b);
  if (!out.size || out.size === 1 && out.has(EMPLOYMENT[0]) && !s) {
    if (said("contract(?!ual)|temporary|fixed[- ]term|freelance") || /\b\d{1,2}[- ]months? (contract|assignment|fixed[- ]term|temporary)|\b(w-?2|1099) contract\b/.test(b)) out.add(EMPLOYMENT[2]);
    if (said("part[- ]time")) out.add(EMPLOYMENT[1]);
    if (said("full[- ]time|permanent") || !out.size && /full[- ]time[ ,]+(permanent |exempt |salaried |regular |on-?site |remote |hybrid )*(role|position|opportunity|job|hire)\b|regular,? full[- ]time/.test(b)) out.add(EMPLOYMENT[0]);
  }
  return out.size ? EMPLOYMENT.filter(x => out.has(x)) : [EMPLOYMENT[4]];
}

export const SECTORS = ["Consulting, agency or staffing", "Government contractor or agency", "Nonprofit", "Other companies"];
// What kind of organization it is, guessed from its name and the wording of the posting. Industry is separate.
export function sector(company, body = "") {
  const c = company.toLowerCase(), b = body.toLowerCase(), n = r => (b.match(r) || []).length;
  if (/consult|agency|staffing|recruit(?!er)|advisory/.test(c) || /\b(consulting firm|consultancy|staffing (firm|agency)|(advertising|marketing|media|creative|research) agency|our client is|on behalf of our client|client engagements)\b/.test(b)) return SECTORS[0];
  if (/defen[cs]e|federal|department of|county|city of/.test(c) || n(/\b(warfighters?|department of defense|\bdod\b|national security|intelligence community|security clearance|federal agenc(y|ies))\b/g) >= 3) return SECTORS[1];
  if (/foundation\b/.test(c) || /\b(we are|we're|is|as) an? (\S+ ){0,4}(nonprofit|non-profit|not-for-profit|501\(c\))/.test(b)) return SECTORS[2];
  return SECTORS[3];
}

export const ROLES = ["Researcher", "Research scientist", "Data scientist", "Applied or machine learning scientist", "Behavioral, decision or other scientist", "Economist", "Analyst", "Strategist or consultant", "Manager or director", "Other"];
// The kind of role, read from the job title only. The first match wins.
const ROLE_RULES = [["Economist", /\beconomist\b/], ["Researcher", /\bresearchers?\b/], ["Research scientist", /\bresearch scientist\b/], ["Data scientist", /\bdata scientist\b/], ["Applied or machine learning scientist", /\b(applied|machine learning|ml) scientist\b/], ["Behavioral, decision or other scientist", /\bscientist\b/],
  ["Analyst", /\banalyst\b/], ["Strategist or consultant", /\b(strategist|consultant)\b/], ["Manager or director", /\b(manager|director|head|vp|vice president|chief)\b/], ["Researcher", /\bresearch\b/], ["Analyst", /\banalytics\b/]];
export const role = title => ROLE_RULES.find(([, r]) => r.test(title.toLowerCase()))?.[0] || "Other";

export const LEANS = ["Economics", "Psychology", "Both", "Neither"];
// [label, points, pattern]. Each term counts once however often it appears.
const ECON = [["economist", 3, /\beconomists?\b/], ["econometrics", 3, /\beconometric/], ["behavioral economics", 2, /behaviou?ral econom/], ["microeconomics", 3, /\bmicroeconom/], ["economics", 2, /(?<!behaviou?ral )\beconomics\b/], ["quasi-experiments", 1, /quasi[- ]experiment|natural experiment/],
  ["difference-in-differences", 2, /diff(erence)?s?[- ]in[- ]diff/], ["instrumental variables", 2, /instrumental variable|regression discontinuity|synthetic control/], ["pricing or elasticity", 1, /elasticit|\bpricing\b/], ["incentives or market design", 1, /incentive (design|structure)|market design|mechanism design|auction/], ["game theory", 2, /game theor/]];
const PSYCH = [["psychology", 3, /\bpsycholog(y|ists?)\b/], ["cognitive science", 2, /cognitive (science|scientist|psycholog)/], ["behavioral science", 2, /behaviou?ral (science|scientist|research)/], ["behavioral economics", 2, /behaviou?ral econom/], ["human behavior", 2, /(human|user|consumer|people'?s) behaviou?rs?\b/], ["psychometrics", 3, /psychometric/],
  ["human-computer interaction", 2, /human[- ]computer interaction|\bhci\b|human factors/], ["social science", 1, /social sciences?\b|sociolog|anthropolog/], ["user research", 1, /user research|ux research|usability/], ["surveys", 1, /\bsurveys?\b/], ["interviews or qualitative", 1, /qualitative|in-depth interview|focus group|ethnograph|diary stud/], ["attitudes, emotion or motivation", 1, /\b(attitudes and|emotions?|emotional response|human motivations?|user motivations?)\b/]];
// Which field the wording of a posting leans toward, with the terms behind it.
export function lean(title, body = "") {
  const t = (title + ". " + body).toLowerCase(), score = l => l.filter(x => x[2].test(t)), sum = l => l.reduce((n, x) => n + x[1], 0);
  const e = score(ECON), p = score(PSYCH), a = sum(e), b = sum(p), on = 3;
  const lean = a >= on && b >= on && Math.max(a, b) < 2 * Math.min(a, b) ? "Both" : a >= on && a > b ? "Economics" : b >= on && b > a ? "Psychology" : "Neither";
  const names = l => l.sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]);
  return { lean, why: lean === "Neither" ? [] : [...new Set(lean === "Economics" ? names(e) : lean === "Psychology" ? names(p) : [...names(e).slice(0, 2), ...names(p).slice(0, 2)])] };
}

const plain = s => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9+]+/g, " ").trim();
const companyKey = c => plain(c).replace(/\b(inc|llc|ltd|corp|corporation|company|co|usa|us)\b/g, "").replace(/ +/g, " ").trim();
const titleKey = t => plain(t.replace(/[([](remote|hybrid|us|usa|united states)[^)\]]*[)\]]/gi, "").replace(/\s[-–—]\s(remote|hybrid)\s*$/i, "")).replace(/\bsr\b/g, "senior").replace(/\bjr\b/g, "junior");
const urlKey = u => { try { const x = new URL(u), id = x.searchParams.get("gh_jid"); return id ? "gh" + id : (/greenhouse\.io$/.test(x.hostname) && x.pathname.match(/jobs\/(\d+)/)) ? "gh" + x.pathname.match(/jobs\/(\d+)/)[1] : x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/(apply|application)?\/?$/, ""); } catch { return u; } };

export const repostKey = j => companyKey(j.company) + "|" + titleKey(j.title) + "|" + (j.location || "").split("; ")[0].toLowerCase().slice(0, 40);

// Combines listings that share a link, or a company and title. Every original link and ID is kept.
export function dedupe(jobs) {
  const by = new Map(), out = [];
  const agg = j => /^(workable|himalayas|stapply):/.test(j.source || "") ? 1 : 0; // prefer the employer's own listing. Big employers in Stapply's files reuse one title for several levels, so those only combine if they ask for the same experience.
  for (const j of [...jobs].sort((a, b) => agg(a) - agg(b) || (a.id < b.id ? -1 : 1))) {
    const keys = ["u" + urlKey(j.url), "t" + companyKey(j.company) + "|" + titleKey(j.title) + (/^stapply:/.test(j.source || "") ? "|" + JSON.stringify(j.exp || []) : "")], o = keys.map(k => by.get(k)).find(Boolean);
    if (!o) { const n = { ...j, ids: [j.id], links: [{ url: j.url, location: j.location }], sources: [j.source] }; out.push(n); keys.forEach(k => by.set(k, n)); continue; }
    keys.forEach(k => by.has(k) || by.set(k, o));
    if (!o.ids.includes(j.id)) o.ids.push(j.id);
    if (!o.sources.includes(j.source)) o.sources.push(j.source);
    if (!o.links.some(l => urlKey(l.url) === urlKey(j.url))) o.links.push({ url: j.url, location: j.location });
    o.location = [...new Set([...o.location.split("; "), ...j.location.split("; ")])].join("; ");
    o.industry = [...new Set([...(o.industry || []), ...(j.industry || [])])].filter((x, i, l) => l.length === 1 || x !== "Industry not identified"); o.work = [...new Set([...(o.work || []), ...(j.work || [])])].filter((x, i, l) => l.length === 1 || x !== "Not stated"); o.remote ||= j.remote; o.phd ||= j.phd; o.stale &&= j.stale; o.repost ||= j.repost; if (!o.visa?.length) o.visa = j.visa;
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

export const OTHER_ROLES = "Other roles using behavioral science";
const WORDING = [["behavioral science", 2, /behaviou?ral (sciences?|scientists?)\b/], ["behavioral economics", 2, /behaviou?ral econom/], ["behavioral insights or design", 2, /behaviou?ral (insights?|design|research)\b/], ["choice architecture", 2, /choice architecture|nudge (theory|unit)|behaviou?ral nudg/], ["decision-making research", 2, /judge?ment and decision[- ]making (research|science|literature)|decision[- ]making (research|science|psychology)|human decision[- ]making/],
  ["behavior change", 1, /behaviou?r(al)?[- ]change|chang(e|ing) (user |customer |consumer |human |people's )?behaviou?r/], ["habit formation", 1, /habit[- ](formation|forming|building)/], ["social or cognitive psychology", 1, /\b(social|cognitive|consumer|experimental|behaviou?ral) psycholog/], ["human behavior", 1, /human behaviou?r/], ["field or behavioral experiments", 1, /field experiments?|behaviou?ral experiments?|randomi[sz]ed (controlled )?trials?/]];
const NOT_THESE = /engineer|developer|technician|nurse|physician|therapist|counsel|clinical|behavior(al)? (health|analyst|therap|technician|interventionist|specialist)|\bbcba\b|teacher|professor|postdoc|recruiter|sourcer|sales|account (executive|manager)|customer (support|success)|\bintern(ship)?\b.*(software|legal)|trader|driver|ai train|tutor|apprentice|expression of interest|talent (pool|community|network)/i;
// Lists of accepted degrees are left out: "a degree in psychology, behavioral science or similar" says little about the work.
const DEGREE = /\bdegrees?\b|bachelor|master'?s|\bph\.?\s?d|\bmajor(s|ing)?\b|\bb\.?[as]\.?\b|\bm\.?[as]\.?\b|doctora/i;
const RESEARCHY = /research|insight|strateg|scien|evaluat|experiment|\bimpact\b|user intelligence/i;
export const wording = body => { const b = body.split(/\||(?<=[a-z)])\.\s/).filter(x => !DEGREE.test(x)).join(" . ").toLowerCase(); return WORDING.filter(w => w[2].test(b)); };
// Phrases that appear in a large share of one employer's postings are company boilerplate, not part of the job.
export function boilerplate(bodies) {
  const n = new Map(); if (bodies.length < 5) return new Set();
  for (const b of bodies) for (const w of wording(b)) n.set(w[0], (n.get(w[0]) || 0) + 1);
  return new Set([...n].filter(x => x[1] >= 3 && x[1] / bodies.length > 0.25).map(x => x[0]));
}
export function byWording(title, body, ignore = new Set()) {
  if (NOT_THESE.test(title) || /applied behaviou?r analysis|\bbcba\b/i.test(body)) return { points: 0, found: [] };
  const f = wording(body).filter(w => !ignore.has(w[0])); return { points: f.reduce((a, w) => a + w[1], 0), found: f.map(w => w[0]) };
}

// What the posting itself says about visas, sponsorship or work eligibility, word for word. Equal-opportunity boilerplate is skipped.
export function eligibility(body) {
  const out = [];
  for (const raw of body.split(/\||(?<![A-Z])\.\s+(?=[A-Z])|;\s/)) {
    const x = raw.trim().replace(/^[-•*\s]+/, ""), l = x.toLowerCase();
    if (x.length < 12 || !/\bvisas?\b|h-?1b|work authori[sz]ation|(legally )?authori[sz]ed to work|right to work|immigration|u\.?s\.? (citizen|person)|citizenship|security clearance|export control|\bitar\b|sponsor(ship|ed|ing)?\b/.test(l)) continue;
    if (/without regard|regardless of|discriminat|equal[- ](opportunity|employment)|protected (class|status|veteran|characteristic)|national origin|sexual orientation|e-verify participant|right to work poster/.test(l)) continue;
    if (/sponsor/.test(l) && !/visa|immigration|work authori|employment|h-?1b|candidate|applicant|sponsorship (is|will|now|at)/.test(l)) continue;
    if (/\bvisa\b/.test(l) && /mastercard|visa inc|visa card/.test(l)) continue;
    out.push(x.length > 230 ? x.slice(0, 227).replace(/\s\S*$/, "") + "…" : x); if (out.length === 2) break;
  }
  return out;
}

export const EXPERIENCE = ["User or UX research", "Market research or consumer insights", "Data science or analytics", "Machine learning or engineering", "People analytics or HR", "Behavioral or social science", "Research in general", "Managing people or projects", "Another field", "Not specified", "Statistics or quantitative methods"];
// The order to show them in. Positions in the list above are saved in browsers, so new ones go at its end.
export const EXPERIENCE_ORDER = [0, 1, 2, 10, 3, 4, 5, 6, 7, 8, 9];
const EXP_RULES = [[0, /\bux\b|\buxr\b|user[- ](experience|research|centered)|usability|(product|design|human factors|mixed[- ]methods?) research|\bhci\b/], [1, /market(ing)? research|(consumer|customer|audience|market|shopper) (insights?|research)|brand (tracking|strategy)/], [2, /data scien|analytics|data anal|analytical|(?<!statistical |quantitative )analysis|\bsql\b|python|(data|predictive) model/], [10, /statistic|quantitative|causal inference|experimentation|experimental design|a\/b test|econometric|economi/], [3, /machine learning|\bml\b|\bai\b|software|engineer|programming|algorithm|java\b|deep learning/], [4, /people (analytics|science|research)|human resources|\bhr\b|talent|industrial[- ]organi/], [5, /behaviou?ral (scien|research|econ)|social scien|psycholog|cognitive/], [7, /manag(ing|ement|er)|leading|leadership|supervis|mentoring/]];
// Each request for years of experience, with the kinds of experience named beside it: [{ n, t: [index in EXPERIENCE] }].
export function experience(body) {
  const by = new Map();
  for (const m of body.matchAll(/(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?\s*)?(?:years|yrs)\b/gi)) {
    const n = +m[1], end = m.index + m[0].length, after = body.slice(end, end + 170).split(/\||;|\.\s|\bor (?:a )?(?:phd|ph\.d|master|bachelor)|\d{1,2}\s*\+?\s*(?:years|yrs)\b/i)[0].toLowerCase();
    if (!n || n > 15 || !/experience|research|industry|relevant|related|working|work\b|role|post|in |manag|leading/i.test(after.slice(0, 80)) || /^\s*(of age|or older|old\b)/.test(after)) continue;
    const before = body.slice(Math.max(0, m.index - 90), m.index).split(/\||;|\.\s/).pop().toLowerCase(), kinds = x => EXP_RULES.filter(([, r]) => r.test(x)).map(([i]) => i);
    let t = kinds(after); if (!t.length && /experience/.test(before)) t = kinds(before);
    if (t.some(i => [0, 1, 4, 5].includes(i))) t = t.filter(i => ![2, 3, 7, 10].includes(i)); // a specific field outranks a general one
    else if (t.length > 1) t = t.filter(i => i !== 7);
    if (!t.length || t.length === 1 && t[0] === 7) { if (/\bresearch/.test(after)) t = [6, ...t]; }
    if (!t.length) t = [/experience\s*(in|with|as|within|at)\b|\bin (a|an|the)?\s*\w+/.test(after) && !/(related|relevant|similar|professional|industry|equivalent) (field|role|experience|work)/.test(after) ? 8 : 9];
    const k = t.join(); if (!by.has(k) || by.get(k).n > n) by.set(k, { n, t });
  }
  return [...by.values()].sort((a, b) => b.n - a.n);
}

export function shape({ company, id, title, locations, body, posted, url, payText, workType }, ignore, group) {
  const w = category(title, body) ? null : byWording(title, body, ignore), cat = w ? (w.points >= 3 || w.points === 2 && RESEARCHY.test(title) ? OTHER_ROLES : null) : category(title, body), location = usLocation(locations);
  if (!cat || !location || !/^https:\/\//.test(url || "")) return null;
  return {
    id: company + ":" + id, company, title: title.trim(), level: level(title), work: employment(title, body, workType), category: cat, sector: sector(company, body), industry: industries(company, title, body, group), role: role(title), ...lean(title, body), location, url,
    remote: /remote/i.test(locations.join(" ")), pay: pay(payText || "") || pay(body), years: years(body), exp: experience(body),
    visa: eligibility(body), ...(w ? { uses: w.found } : {}), phd: /\bph\.? ?d\b|doctora/i.test(body),
    posted: posted ? new Date(posted).toISOString().slice(0, 10) : null,
    words: [...new Set(body.toLowerCase().match(/[a-z][a-z-]{3,}/g) || [])].join(" ")
  };
}

async function get(url, tries = 2) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw Object.assign(Error(r.status === 404 ? "Job board not found" : "The job board returned error " + r.status), { stop: r.status < 500 && r.status !== 429, wait: r.status === 429 ? Math.min(+r.headers.get("retry-after") || 20 * (i + 1), 90) * 1000 : 0 });
      return await r.json();
    } catch (e) { if (e.stop || i >= (e.wait && tries > 1 ? 4 : tries)) throw e; await new Promise(r => setTimeout(r, e.wait || 2500 * (i + 1))); }
  }
}

// Titles worth opening when a site has to be read one page at a time.
export const maybe = t => /scien|research|insight|behavio|survey|demograph|causal|people analytics|\bux|psycholog|experiment/i.test(t);
const SEARCHES = ["behavioral science", "user researcher", "UX researcher", "research scientist", "consumer insights", "survey research", "causal inference"];

// Each reader returns how many jobs the board lists, how many look US-based, and the possible matches in full.
export const readers = {
  greenhouse: async ({ company, slug }, g = get) => {
    const list = (await g(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`)).jobs || [], us = list.filter(j => usLocation([j.location?.name]));
    return { name: list[0]?.company_name, read: list.length, us: us.length, items: us.map(j => ({
      company, id: j.id, title: j.title, locations: [j.location?.name], body: text(j.content), posted: j.first_published || j.updated_at, url: j.absolute_url })) };
  },
  ashby: async ({ company, slug }, g = get) => {
    const list = ((await g(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(decodeURIComponent(slug))}?includeCompensation=true`)).jobs || []).filter(j => j.isListed !== false);
    const loc = j => [j.location, j.address?.postalAddress?.addressCountry === "United States" ? "United States" : null, ...(j.secondaryLocations || []).map(l => l.location)].filter(Boolean);
    return { read: list.length, us: list.filter(j => usLocation(loc(j))).length, items: list.filter(j => usLocation(loc(j))).map(j => ({
      company, id: j.id, title: j.title, locations: loc(j), body: text(j.descriptionPlain || j.descriptionHtml), posted: j.publishedAt, url: j.jobUrl, workType: j.employmentType, payText: j.compensation?.compensationTierSummary || "" })) };
  },
  lever: async ({ company, slug }, g = get) => {
    const list = await g(`https://api.lever.co/v0/postings/${slug}?mode=json`), loc = j => [...(j.categories?.allLocations?.length ? j.categories.allLocations : [j.categories?.location]), j.country === "US" ? "United States" : null].filter(Boolean);
    return { read: list.length, us: list.filter(j => usLocation(loc(j))).length, items: list.filter(j => usLocation(loc(j))).map(j => ({
      company, id: j.id, title: j.text, locations: loc(j), body: text([j.descriptionPlain, ...(j.lists || []).map(l => l.text + " " + l.content), j.additionalPlain].join(" ")), posted: j.createdAt, url: j.hostedUrl, workType: j.categories?.commitment,
      payText: j.salaryRange?.currency === "USD" && /year/.test(j.salaryRange.interval || "") ? `$${j.salaryRange.min} - $${j.salaryRange.max}` : "" })) };
  },
  amazon: async ({ company }, g = get) => {
    const by = new Map(), page = q => g(`https://www.amazon.jobs/en/search.json?base_query=${encodeURIComponent(q)}&normalized_country_code%5B%5D=USA&result_limit=100&sort=recent`);
    const total = (await page("")).hits || 0;
    for (const q of SEARCHES) for (const j of (await page(q)).jobs || []) if (maybe(j.title)) by.set(j.id_icims, j);
    return { read: total, us: total, items: [...by.values()].map(j => ({ company, id: j.id_icims, title: j.title, locations: [j.normalized_location, "United States"].filter(Boolean),
      body: text([j.description, j.basic_qualifications, j.preferred_qualifications].join(" ")), post: pieces([j.description, "<h3>Basic qualifications</h3>", j.basic_qualifications, "<h3>Preferred qualifications</h3>", j.preferred_qualifications].join("<br>")), posted: Date.parse(j.posted_date) || null, url: "https://www.amazon.jobs" + j.job_path })) };
  }
};
// Boards a visitor's browser can read directly. The others are read only by the daily check.
export const LIVE = ["greenhouse", "ashby", "lever"];

// Loads one posting straight from the employer's job board, as pieces. Returns null if it is no longer there.
const boards = new Map();
export async function livePost(j, g = u => get(u, 1)) {
  const [kind, ...r] = j.source.split(":"), slug = r.join(":"), id = j.id.slice(j.company.length + 1);
  const one = u => g(u).catch(e => { if (e.message === "Job board not found") return null; throw e; });
  if (kind === "greenhouse") { const p = await one(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs/${id}`); return p && pieces(p.content); }
  if (kind === "lever") { const p = await one(`https://api.lever.co/v0/postings/${slug}/${id}`); return p && [...pieces(p.description || p.descriptionPlain), ...(p.lists || []).flatMap(l => [["h", text(l.text)], ...pieces(l.content)]), ...pieces(p.additional || p.additionalPlain)]; }
  if (kind !== "ashby") return null;
  if (!boards.has(slug)) { const b = one(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(decodeURIComponent(slug))}`); boards.set(slug, b); b.catch(() => boards.delete(slug)); }
  const p = (await boards.get(slug))?.jobs?.find(x => x.id === id && x.isListed !== false); return p ? pieces(p.descriptionHtml || p.descriptionPlain) : null;
}

// Reads one source. Returns how many jobs it lists and the ones that match.
export async function readBoard(src, use = readers) {
  const r = await use[src.kind](src), source = src.kind + ":" + src.slug, skip = boilerplate(r.items.map(x => x.body));
  // What an employer does is judged from its postings together, worked out only if one of them matches.
  const groups = new Map(), about = c => { if (!groups.has(c)) { const l = r.items.filter(x => x.company === c && x.body); groups.set(c, l.length > 1 ? profile(c, l) : null); } return groups.get(c); };
  const near = []; const jobs = r.items.map(x => { let j = shape(x, skip); if (j && !listedTags(x.company)) j = shape(x, skip, about(x.company)); else if (j && typeof window === "undefined") { j.ruled = industries(x.company, x.title, x.body, about(x.company), false); const n = r.items.filter(y => y.company === x.company && y.body), p = profile(x.company, n.length ? n : [x], true); j.rulePoints = `${n.length} posts, ${(x.body || "").length} chars, ` + Object.entries(p).sort((a, b) => b[1] - a[1]).slice(0, 5).map(y => y[0].split(/[ ,]/)[0] + " " + y[1].toFixed(1)).join(", "); } if (!j && x.body) { const w = byWording(x.title, x.body, skip); if (w.points >= 1 && usLocation(x.locations) && !category(x.title, x.body)) near.push(`${x.company} | ${x.title} | ${w.found.join(", ")}`); } return j && x.post?.length ? { ...j, post: x.post } : j; }).filter(Boolean).map(j => ({ ...j, source }));
  return { name: r.name, read: r.read, us: r.us, jobs, near };
}
