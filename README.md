# Behavioral Research Jobs

A free board of US jobs in behavioral science, user research, survey and social research, consumer insights and experimentation. Listings come straight from employers' public job feeds and refresh daily.

- `companies.json`: the employers it reads (Greenhouse, Ashby and Lever boards)
- `scripts/update.mjs`: reads the feeds and writes `site/jobs.json`
- `site/feeds.mjs`: feed reading, sorting and duplicate handling
- `site/index.html`: the website

To refresh now, open **Actions**, choose **Update jobs**, then **Run workflow**. To add an employer to the daily check, add its name and board ID to `companies.json`. Sources added on the website are kept only in that visitor's browser.

Not affiliated with any employer listed.
