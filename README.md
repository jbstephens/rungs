# Rungs

Free calisthenics ladder app: a physical onboarding quiz, 104 animated exercises in 15 progressions, daily A/B sessions with set logging, rest timers and earned progression. Static site, no backend, progress in localStorage.

## Build
```
node build.mjs          # writes dist/ (deploy this) and dist-artifact/ (preview)
SITE_URL=https://your.domain node build.mjs   # sets canonical/OG/sitemap URLs
```
Optional: `node --experimental-websocket scripts/og.mjs` renders the Open Graph images into `dist-og/` (needs Chrome on macOS); the next `node build.mjs` copies them into `dist/og/`.

## Deploy on Cloudflare Pages
Build command `node build.mjs`, output directory `dist`, Node 20. Set `SITE_URL` as a build environment variable to the production URL. `_headers`, `robots.txt`, `sitemap.xml` and `manifest.webmanifest` are generated.

## Layout
- `data/library.mjs` exercises, chains, mobility moves, named workouts (edit here)
- `data/poses.mjs` stick-figure pose factories (2-link IK for arms/legs)
- `src/figure.js` figure renderer and animator
- `src/app.js`, `src/app.css` the app and shared styles
- `build.mjs` page templates, SEO (JSON-LD HowTo/Breadcrumb/ItemList), sitemap
- `scripts/` QA: `qa.mjs` new-user walkthrough at phone width, `qa2.mjs` engine tests, `exsheet.mjs` renders every rung's keyframes
