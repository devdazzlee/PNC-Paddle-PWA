# PNC Padel (Next.js)

Homepage and public pages for the PNC Padel tournament hub. Built to the "SEO and AI crawling guide": all facts are server-rendered HTML first, and the 3D court, intro and live updates sit on top.

## Run

```bash
npm install
npm run dev       # http://localhost:3000
npm run build && npm start
```

Node 18.18 or newer.

## Environment (see .env.example)

| Variable | Staging | Production |
| --- | --- | --- |
| NEXT_PUBLIC_SITE_URL | staging URL | real domain, e.g. https://www.pncpadel.com |
| NEXT_PUBLIC_SITE_ENV | leave unset | production |
| NEXT_PUBLIC_LIVE_DEMO | 1 (simulated scores) | 0 |

Unless NEXT_PUBLIC_SITE_ENV=production, the site sends `X-Robots-Tag: noindex, nofollow`, adds a noindex meta tag and `robots.txt` disallows everything. Production switches all three to index, follow.

## Pages (real URLs, all in sitemap.xml)

`/` `/live` `/matches/[id]` `/events` `/events/[slug]` `/events/[slug]/register` `/tournaments` `/tournaments/[year]/[slug]` `/highlights` `/winners` `/about`

## What follows the guide

- Homepage has seven blocks in the guide's order. One H1, one H2 per block, H3 on cards. Every card is a link with descriptive text.
- Title, meta description, canonical, `lang="en"`, Open Graph, Twitter card (1200 x 630 image generated in `app/opengraph-image.jsx`).
- JSON-LD rendered on the server: SportsOrganization + WebSite, SportsEvent (with Offer) for events, SportsEvent for matches, ItemList for past tournaments and winners. VideoObject is output only for highlights that have a real `embedUrl`.
- Dates shown as people text and wrapped in `<time datetime>`. Winners are a real HTML table.
- Live scores: server-rendered snapshot, then updated in the browser. Empty state shows "No matches are live right now" and the next three scheduled matches. Page revalidates every 15 to 30 seconds. Scores are never in the title or description.
- 3D court loads in its own lazy chunk after first paint. Skipped for bots, reduced motion, save-data and slow connections. The intro overlay is never shown to crawlers or no-JS visitors, so it cannot hide text. Homepage first load JS is about 112 kB.
- `sitemap.xml`, `robots.txt`, self-referencing canonicals, `/api/` blocked.
- No placeholder zeros in the HTML.

## Before launch

1. Set the real domain and `NEXT_PUBLIC_SITE_ENV=production`.
2. Replace sample data. Everything with `sample: true` in `lib/data.js` and `lib/matchData.js` is a placeholder (past tournaments, winners, highlights, matches). Only the Ramzan League plan (10 to 15 February 2027, Maidan KMC, PKR 2,500, close 20 January 2027) comes from the guide.
3. Add: prize money (`prize` in `lib/data.js`), Instagram and other profiles (`SITE.social` in `lib/site.js`), real videos (`embedUrl`) with thumbnails in `public/media/[slug].webp`, real event photos with descriptive file names and alt text, the "who runs it" sentence in `components/blocks.jsx` (AboutBlock) and `app/about/page.jsx`.
4. Move data to your database or CMS and keep `lastModified` in `app/sitemap.js` tied to its updated date.
5. Accounts, login and password reset go through the backend (`BACKEND_URL`, default `http://localhost:4000`). For reset emails, set the SMTP variables and `FRONTEND_ORIGIN` in `backend/.env` (see `backend/README.md`).
6. Submit sitemap.xml in Google Search Console and Bing Webmaster Tools. Check pages with the Rich Results Test and the Schema Markup Validator.
7. Check mobile LCP, INP and CLS against the guide's targets on a mid-range phone.

## Notes

- three is pinned to 0.128.0 so the lighting matches the design.
- Check the page as a crawler sees it: `curl -A Googlebot https://[domain]/` and confirm every heading, event and winner is in the output.
