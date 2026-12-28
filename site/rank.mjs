// Orders jobs by how closely they resemble the ones a visitor opened, saved or applied to, and differ from the ones they hid.
// Everything runs in the visitor's browser. The same history and the same jobs always give the same order: no randomness, no clock, no AI.

export const SIGNAL = { applied: 5, saved: 3, opened: 1, openedAfterReading: 2, hidden: 3 }; // how much each action counts
// Reading a posting on this site counts for nothing by itself: it may only mean the summary was unclear. What the visitor does next is what counts.
export const REASONS = { // a reason given for hiding points the lesson at the right details
  "Not enough experience": ["exp"], "Too senior or junior": ["level", "exp"], "Wrong kind of work": ["type", "role", "lean", "title", "words"], "Wrong industry": ["industry"], "Not this company": ["company"], "Location or pay": ["place", "pay"], "Not about fit": []
};
const WEIGHT = { type: 1, role: 1, level: 1.4, exp: 1.1, title: 1.2, words: 1.2, industry: 0.8, lean: 0.7, company: 0.5, pay: 0.4, place: 0.4, phd: 0.3, sector: 0.3 };
const PRIOR = 10;      // higher means more actions are needed before a preference counts fully
const FLOOR = 0.04;    // stops rare details from counting too much after one action
const SPREAD = 0.3;    // cost of each earlier job from the same company, so one employer can't fill the top
const OPEN_ENDED = new Set(["company", "title", "words", "place"]); // not having met one of these yet says nothing about it
const STOP = new Set("and the for with from new our its via all job role senior staff lead principal manager director associate junior intern remote hybrid united states usa".split(" "));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const years = n => n <= 2 ? "up to 2 years" : n <= 4 ? "3 to 4 years" : n <= 6 ? "5 to 6 years" : "7 or more years";
const pay = p => p[1] < 1e5 ? "Pay under $100K" : p[1] < 15e4 ? "Pay up to $100K-$150K" : p[1] < 2e5 ? "Pay up to $150K-$200K" : "Pay up to $200K or more";

const BANDS = [1, 3, 5, 7].map(years), band = n => BANDS.indexOf(years(n));
// "Not enough experience" is about the longest requirement, so it also counts against longer ones of the same kind.
function tooMuch(j, expNames) {
  const top = Math.max(...(j.exp || []).map(x => band(x.n)));
  return [...new Set((j.exp || []).filter(x => band(x.n) === top).flatMap(x => x.t.flatMap(t => BANDS.slice(top).map(b => `${expNames[t] || t}: ${b}`))))].map(v => ["exp", v]);
}

// The details of a job that can be learned from: [group, value].
export function details(j, expNames = []) {
  const f = [["type", j.category], ["role", j.role], ["level", j.level], ["lean", "Leans " + (j.lean || "neither").toLowerCase()], ["company", j.company], ["sector", j.sector], ["phd", j.phd ? "Mentions a PhD" : "No PhD mentioned"]].filter(x => x[1]);
  for (const i of j.industry || []) if (i !== "Industry not identified") f.push(["industry", i]);
  for (const x of j.exp || []) for (const t of x.t) f.push(["exp", `${expNames[t] || t}: ${years(x.n)}`]);
  if (!(j.exp || []).length) f.push(["exp", "No years stated"]);
  if (j.pay) f.push(["pay", pay(j.pay)]);
  if (j.remote) f.push(["place", "Remote"]);
  for (const m of new Set([...(j.location || "").matchAll(/,\s*([A-Z]{2})\b/g)].map(m => m[1]))) if (m !== "US") f.push(["place", "Location: " + m]);
  for (const w of new Set((j.title || "").toLowerCase().match(/[a-z][a-z-]{2,}/g) || [])) if (!STOP.has(w) && !(j.company || "").toLowerCase().includes(w)) f.push(["title", `"${w}" in the title`]);
  return f;
}

// history: [{ ids, job, action: "applied" | "saved" | "opened" | "hidden", times, read, reason, words }]
// wordsOf(job) returns the words of a posting as one string, or "".
export function learn(history, jobs, { expNames = [], wordsOf = () => "", ignore = [] } = {}) {
  const skip = new Set(ignore), share = new Map(), df = new Map(), split = s => s ? [...new Set(s.split(" "))] : [];
  const add = (m, k, n) => m.set(k, (m.get(k) || 0) + n), jobWords = new Map(jobs.map(j => [j, split(wordsOf(j))]));
  for (const j of jobs) { for (const [g, v] of details(j, expNames)) add(share, g + "|" + v, 1); for (const w of jobWords.get(j)) add(df, w, 1); }
  const N = Math.max(jobs.length, 1), useful = w => { const n = df.get(w) || 0; return n >= Math.max(3, N * 0.015) && n <= N * 0.3 && !STOP.has(w); };
  const feats = (j, ws) => [...details(j, expNames), ...ws.filter(useful).map(w => ["words", w])];
  const q = (g, v) => Math.max(FLOOR, (g === "words" ? df.get(v) || 0 : share.get(g + "|" + v) || 0) / N);

  const like = new Map(), hide = new Map(), totals = { like: {}, hide: {} }, own = new Map(), items = [];
  for (const h of [...history].sort((a, b) => a.ids[0] < b.ids[0] ? -1 : 1)) {
    const bad = h.action === "hidden", base = h.action === "opened" ? (h.read ? SIGNAL.openedAfterReading : SIGNAL.opened) + Math.min(h.read ? 0.5 : 1, 0.5 * ((h.times || 1) - 1)) : SIGNAL[h.action], why = REASONS[h.reason];
    if (!base || why && !why.length) continue;
    const live = jobs.find(j => j.ids?.some(i => h.ids.includes(i))), short = bad && h.reason === "Not enough experience", long = short ? tooMuch(live || h.job, expNames) : [];
    const about = short && !long.length ? ["level"] : why; // no years stated: the title's level is the best clue
    const e = { bad, w: g => base * (!bad || !why ? 1 : about.includes(g) ? 2 : 0.15), f: feats(live || h.job, live && jobWords.get(live).length ? jobWords.get(live) : h.words || []) };
    if (short) e.f = [...e.f.filter(x => x[0] !== "exp"), ...long];
    for (const g in WEIGHT) totals[bad ? "hide" : "like"][g] = (totals[bad ? "hide" : "like"][g] || 0) + e.w(g);
    for (const [g, v] of e.f) add(bad ? hide : like, g + "|" + v, e.w(g));
    h.ids.forEach(i => own.set(i, e)); items.push(e);
  }
  // How much more (or less) often a detail appears among the jobs acted on than among all jobs, on a log scale.
  const lift = (n, total, share) => Math.log((n + PRIOR * share) / ((total + PRIOR) * share));
  const pull = (g, v, me) => {
    const k = g + "|" + v, mine = me?.f.some(x => x[0] === g && x[1] === v) ? me.w(g) : 0, less = (bad, x) => me && me.bad === bad ? x : 0, s = q(g, v);
    const L = lift((like.get(k) || 0) - less(false, mine), (totals.like[g] || 0) - less(false, me?.w(g) || 0), s), H = lift((hide.get(k) || 0) - less(true, mine), (totals.hide[g] || 0) - less(true, me?.w(g) || 0), s);
    return clamp(L, OPEN_ENDED.has(g) ? 0 : g === "industry" ? -0.3 : -0.7, 1.5) - clamp(H, OPEN_ENDED.has(g) ? 0 : -0.2, 1.5);
  };
  // A job's own history is left out of its score, so opening a job doesn't push that same job up.
  function score(j) {
    const me = (j.ids || [j.id]).map(i => own.get(i)).find(Boolean), groups = {};
    for (const [g, v] of feats(j, jobWords.get(j) || split(wordsOf(j)))) if (!skip.has(g + "|" + v)) (groups[g] ||= []).push([v, pull(g, v, me)]);
    let total = 0; const parts = [];
    for (const g in groups) {
      let l = groups[g];
      if (g === "words") l = l.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || (a[0] < b[0] ? -1 : 1)).slice(0, 25);
      const w = WEIGHT[g] / (g === "words" ? Math.max(l.length, 10) : l.length);
      for (const [v, x] of l) { total += w * x; if (g !== "words") parts.push([v, w * x]); }
      if (g === "words" && l.length) parts.push(["wording of the posting", l.reduce((n, x) => n + w * x[1], 0)]);
    }
    parts.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    return { score: total, match: Math.round(100 / (1 + Math.exp(-0.6 * total))), good: parts.filter(x => x[1] > 0.12).slice(0, 3).map(x => x[0]), bad: parts.filter(x => x[1] < -0.12).slice(-2).reverse().map(x => x[0]) };
  }
  // Every learned preference, strongest first, for showing to the visitor.
  const seen = new Set([...like.keys(), ...hide.keys()]), prefs = [...seen].filter(k => !k.startsWith("words|")).map(k => { const i = k.indexOf("|"), g = k.slice(0, i), v = k.slice(i + 1); return { key: k, group: g, label: v, pull: WEIGHT[g] * pull(g, v), ignored: skip.has(k) }; })
    .sort((a, b) => b.pull - a.pull || (a.key < b.key ? -1 : 1));
  return { score, prefs, actions: items.length };
}

// Returns the jobs in order, with a small cost for repeating a company. Ties go to the newer posting, then the ID.
export function rank(jobs, model) {
  const left = jobs.map(j => ({ j, ...model.score(j) })).sort((a, b) => b.score - a.score || (b.j.posted || "").localeCompare(a.j.posted || "") || (a.j.id < b.j.id ? -1 : 1)), used = new Map(), out = [];
  while (left.length) {
    let best = 0, top = -Infinity;
    for (let i = 0; i < left.length; i++) { const s = left[i].score - SPREAD * (used.get(left[i].j.company) || 0); if (s > top) { top = s; best = i; } if (left[i].score <= top) break; }
    const [x] = left.splice(best, 1); used.set(x.j.company, (used.get(x.j.company) || 0) + 1); out.push(x);
  }
  return out;
}
