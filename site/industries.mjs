// Tags a posting with one or more industries. Rules only: an employer lookup, then words in the posting.
export const INDUSTRIES = ["Advertising and marketing", "AI", "Business software and cloud", "Climate and energy", "Consumer products", "Cybersecurity", "Education", "Finance and insurance", "Fitness and wellness", "Food and grocery", "Games", "Government and defense", "Hardware, robotics and manufacturing", "Healthcare and life sciences", "HR and hiring", "Legal", "Media and entertainment", "Real estate and home", "Retail and marketplaces", "Social and communities", "Space and aviation", "Sports and outdoors", "Transportation and delivery", "Travel and events", "Industry not identified"];
const A = "Advertising and marketing", AI = "AI", B = "Business software and cloud", C = "Climate and energy", P = "Consumer products", Y = "Cybersecurity", E = "Education", F = "Finance and insurance", W = "Fitness and wellness", O = "Food and grocery", G = "Games", D = "Government and defense", H = "Hardware, robotics and manufacturing", M = "Healthcare and life sciences", R = "HR and hiring", L = "Legal", T = "Media and entertainment", Q = "Real estate and home", S = "Retail and marketplaces", U = "Social and communities", X = "Space and aviation", K = "Sports and outdoors", V = "Transportation and delivery", Z = "Travel and events";

// Employers whose postings often don't say what they do. Names are lowercase, without punctuation.
const KNOWN = {
  "agentio": [A], "air": [B], "american institutes for research": [E], "maincode": [AI], "nice": [B], "odysseyml": [AI], "airbnb": [Z, S], "airwallex": [F], "alphasense": [B, F, AI], "amazon": [S], "anduril industries": [D, H], "anthropic": [AI], "arc institute": [M], "asana": [B], "affirm": [F], "astranis": [X, H], "axon": [D, H], "betterment": [F], "braze": [A, B], "calendly": [B], "calm": [W], "chime": [F], "citizen": [U], "claylabs": [A, B, AI], "coalition": [F, Y], "codepath": [E], "coder": [B], "coinbase": [F], "coupang": [S], "crusoe": [AI, C, B],
  "demandbase": [A, B], "discord": [U, G], "doordash": [V, O, S], "dropbox": [B], "duolingo": [E], "epic games": [G], "extend": [F, S], "faire": [S], "fanduel": [K, G], "fictiv": [H], "figma": [B], "fireworks": [AI, B], "formlabs": [H], "glean": [B, AI], "gofundme": [U, F], "gremlin": [B], "gusto": [R, F, B], "harvey": [L, AI], "hasbro": [P, G], "hellofresh": [O], "hims and hers": [M, S], "ibotta": [A, S], "inmarket": [A], "instacart": [O, V, S], "justworks": [R, B], "klaviyo": [A, B], "legora": [L, AI], "life360": [U], "liveramp": [A, B], "lyft": [V],
  "matchgroup": [U], "mediaalpha": [A, F], "mercury": [F], "moloco": [A, AI], "mozilla": [B], "mudflap": [V, F], "netease games": [G], "netlify": [B], "newton research": [A, AI], "nextdoor": [U], "northbeam": [A], "notion": [B, AI], "octopus energy": [C], "ondo finance": [F], "onx": [K], "openai": [AI], "openart": [AI, T], "patreon": [T, U], "peloton": [W, P], "phantom": [F], "pinterest": [U, A], "plaid": [F, B], "playstation global": [G], "qualtrics": [B], "quora": [U], "ramp": [F, B], "reddit": [U, A], "render": [B], "rent the runway": [S], "riot games": [G], "robinhood": [F], "roblox": [G, U], "roku": [T, H], "scopely": [G], "self financial": [F],
  "sharkninja": [P, H], "snorkel ai": [AI], "snowflake": [B], "sofi": [F], "squarespace": [B], "stackadapt": [A], "strava": [K, W, U], "stripe": [F, B], "stubhub": [Z, S], "taskrabbit": [S, Q], "textnow": [B], "allen institute for artificial intelligence": [AI], "new york times": [T], "nuclear company": [C], "pokémon company international": [G, T], "trade desk": [A], "thumbtack": [S, Q], "true anomaly": [X, D], "tubi": [T], "twitch": [T, G], "uber freight": [V], "udio": [T, AI], "upstart": [F, AI], "upwork": [R, S], "vast": [X], "veeva": [B, M], "voleon": [F], "watershed": [C, B], "waymo": [V, AI], "wayve": [V, AI], "zeta global": [A, B], "ziprecruiter": [R], "zoox": [V, H]
};

// [industry, words in the employer's name, phrases in the posting]
const RULES = [
  [A, /\badvertis|marketing/, /ad[- ]tech|adtech|advertising (platform|technology|company)|programmatic|marketing (platform|technology|automation)|media agency|demand[- ]side platform/g],
  [AI, /\bai\b|artificial intelligence/, /foundation models?|frontier (ai|models?)|ai (safety|research (company|lab)|company|infrastructure|platform|agents?)|generative ai|artificial general intelligence/g],
  [B, /software|cloud/, /\bsaas\b|enterprise software|software (company|platform)|developer (tools?|platform)|cloud (platform|computing|infrastructure)|data cloud/g],
  [C, /energy|climate|solar|carbon|nuclear|electric/, /renewable energy|clean energy|climate (change|tech|solutions)|decarboni[sz]|solar (energy|power)|energy (company|storage|transition|efficiency|consumption)|nuclear (energy|power|reactor)|electric grid|power grid|net[- ]zero|carbon (emissions|removal|footprint)|utilities/g],
  [P, /\btoys?\b|beauty|cosmetic|apparel/, /consumer (products|goods|electronics) (company|brand|industry)|\bcpg\b|consumer packaged goods|household (products|brands)|toys|beauty (brand|products)|small appliances/g],
  [Y, /security|cyber/, /cyber ?security|threat (detection|intelligence)|information security (company|platform)|security (platform|products)/g],
  [E, /universit|college|school|academy|learning|education/, /ed[- ]?tech|\bk-12\b|classrooms?|higher education|school districts?|students? (outcomes|success|learning)|educators?|language learning|curriculum/g],
  [F, /bank|capital|trading|insur|financ|securities|invest|credit|\bpay/, /fintech|financial (services|technology|institutions|products)|\bbanking\b|insurance (company|industry|products?|carriers?)|hedge fund|\blending\b|\bloans?\b|wealth management|underwriting|credit cards?|payments (platform|company|industry)|crypto\w*|blockchain/g],
  [W, /fitness|wellness|yoga/, /fitness (app|equipment|company)|connected fitness|mindfulness|meditation|wellness (company|brand|app|platform)|workouts?/g],
  [O, /food|grocer|restaurant|kitchen/, /grocer(y|ies)|meal kits?|restaurants?|food (delivery|industry|and beverage|products)/g],
  [G, /\bgames?\b|gaming/, /video games?|game (studio|developers?|development|publisher)|gaming (company|industry|platform)|\bgamers\b|players? (experience|behavior|community)/g],
  [D, /defen[cs]e|federal|department of|county|city of/, /warfighters?|department of defense|\bdod\b|national security|intelligence community|federal (agenc(y|ies)|government|customers)|armed forces|government agencies|public safety/g],
  [H, /robot|manufactur|semiconductor|devices/, /robotics?|3d print|manufacturing (company|facility|platform)|semiconductors?|hardware (company|products|devices)|consumer electronics|smart home devices|humanoid/g],
  [M, /health|medic|clinic|hospital|pharma|therap|bio(?!graph)|genom|oncolog|surgical|dental|psychiat|nutrition/, /\bpatients?\b|clinical (trials?|care|outcomes)|clinicians?|healthcare|health care|pharmaceuticals?|biotech\w*|therapeutics?|telehealth|payers?|health plans?/g],
  [R, /recruit|payroll|staffing|\bhr\b/, /hr (platform|software|tech)|human capital management|payroll|job seekers|hiring platform|talent marketplace|recruiting platform/g],
  [L, /\blaw\b|legal/, /legal (tech|ai|services|professionals|industry)|law firms?|lawyers/g],
  [T, /media|studio|music|news|film|entertainment|\btv\b/, /streaming (service|platform|video)|movies|television|\bprime video\b|\bfilms?\b|journalis|newsroom|music (streaming|industry|creation)|entertainment (company|brand|industry)|original content/g],
  [Q, /real estate|realty|\bhomes?\b|housing|property/, /real estate|proptech|home (services|buyers|ownership|improvement)|property management|mortgages?|short-term rental/g],
  [S, /retail|\bshop|commerce|marketplace/, /e-?commerce|online (retail|marketplace|shopping)|retail (company|industry|stores)|two-sided marketplace|marketplace (platform|connecting)|merchants|shoppers/g],
  [U, /social|dating|community/, /social (media platform|network|platform)|dating (app|platform|products)|online communit|community platform|messaging app/g],
  [X, /space|satellite|aero|aviation|orbit/, /spacecraft|satellites?|space (station|company|industry|exploration)|low earth orbit|aerospace|aircraft|airlines?|drone delivery/g],
  [K, /sports?|outdoor/, /sports (betting|fans|league|media|company)|sportsbook|athletes|outdoor (recreation|enthusiasts|adventure)|hunters|hiking/g],
  [V, /freight|logistics|mobility|motors|transport/, /ride[- ]?shar|autonomous (vehicles?|driving)|self-driving|robotaxi|freight|last[- ]mile|logistics (company|platform|industry|network)|delivery (platform|network|drivers)|supply chain|trucking|fulfillment (centers?|network)/g],
  [Z, /travel|hotel|tour|tickets?|hospitality|air(lines|ways)/, /travel (company|platform|industry|and)|\btravelers\b|hotels?|hospitality|live events|ticketing|vacation/g]
];
// Divisions of very large employers, read from the job title.
const DIVISIONS = { "amazon": [[A, /\bads?\b|advertis|sponsored/], [B, /\baws\b|cloud/], [T, /prime video|theatrical|film|twitch|music/], [H, /devices|alexa|fauna|robotics/], [X, /\bleo\b|kuiper|prime air/], [V, /supply chain|delivery|\baft\b|scot|fulfillment|inbound/], [O, /grocery|fresh|whole foods/]] };
const nameKey = c => c.toLowerCase().replace(/[.,'’]/g, "").replace(/^the /, "").replace(/ (inc|llc|ltd|corp|corporation|co)$/, "").trim();

export function industries(company, title = "", body = "") {
  const c = nameKey(company), t = (title + ". " + body).toLowerCase(), known = KNOWN[c] || [], out = new Map(known.map(k => [k, 99]));
  for (const [tag, r] of DIVISIONS[c] || []) if (r.test(title.toLowerCase())) out.set(tag, 98);
  for (const [tag, name, words] of RULES) {
    if (out.has(tag)) continue;
    const hits = t.match(words) || [], kinds = new Set(hits).size;
    // Different phrases count for more than one phrase repeated.
    const score = kinds * 2 + Math.min(hits.length - kinds, 3) + (name.test(c) ? 6 : 0) + (words.test(title.toLowerCase()) ? 3 : 0); words.lastIndex = 0;
    if (score >= (known.length ? 9 : 6)) out.set(tag, score);
  }
  const top = [...out].sort((a, b) => b[1] - a[1]).slice(0, Math.max(3, known.length + 1)).map(x => x[0]);
  return top.length ? top : ["Industry not identified"];
}
