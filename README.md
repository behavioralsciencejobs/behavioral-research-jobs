# Behavioral Research Jobs

A free board of US jobs in behavioral science, user research, survey and social research, consumer insights and experimentation. Listings come straight from employers' public job feeds and refresh daily.

- `scripts/sites.mjs`: reads career sites through their sitemaps, following each site's robots.txt
- Meta listings come from [Stapply's open dataset](https://data.stapply.ai) (CC0, except the text of postings, which isn't republished here)
- `scripts/find-sites.mjs` and `data/brands.txt`: looks for more career sites each month
- `data/ledger.json`: past openings, used to spot reposts
- `sources.json`: the job boards it reads, as provider, board ID and name
- `scripts/update.mjs`: reads the feeds and writes `site/jobs.json`
- `site/feeds.mjs`: feed reading, sorting and duplicate handling
- `site/industries.mjs`: industry tags
- `site/rank.mjs`: orders jobs by the visitor's own activity, inside their browser. Reading a posting on the site is neutral; opening it at the employer afterwards counts double
- `site/index.html`: the website

To refresh now, open **Actions**, choose **Update jobs**, then **Run workflow**. To add an employer to the daily check, add a line to `sources.json`. Sources added on the website are kept only in that visitor's browser.

Not affiliated with any employer listed.
