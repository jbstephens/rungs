// Rungs static site builder. `node build.mjs` writes dist/ (clean URLs, for Cloudflare) and dist-artifact/ (relative file links, for the artifact preview).
import fs from 'node:fs'; import path from 'node:path';
import { library as LIB } from './data/library.mjs';

const SITE = process.env.SITE_URL || 'https://rungs.fit';
const NAME = 'Rungs';
const css = fs.readFileSync('src/app.css', 'utf8');
const figJs = fs.readFileSync('src/figure.js', 'utf8');
const appJs = fs.readFileSync('src/app.js', 'utf8');
const iconSvg = fs.readFileSync('assets/icon.svg', 'utf8');
const LIBJSON = JSON.stringify(LIB);
const h = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const EX = Object.fromEntries(LIB.exercises.map(e => [e.id, e]));
const MOB = Object.fromEntries(LIB.mobility.map(m => [m.id, m]));
const CH = Object.fromEntries(LIB.chains.map(c => [c.id, c]));
const chainEx = id => LIB.exercises.filter(e => e.chain === id);
const unit = e => (e.kind === 'hold' || e.kind === 'sidehold') ? ' seconds' : ' reps';
const EQN = { table: 'table', bar: 'pull-up bar', freebar: 'free-standing bar', bars: 'dip bars', rings: 'rings', chair: 'chair', box: 'step or box', wall: 'wall', couch: 'couch', doorframe: 'door frame', counter: 'counter', towel: 'towel' };
const eqText = e => e.equip.length ? e.equip.map(k => k.split('|').map(x => EQN[x] || x).join(' or ')).join(', ') : 'no equipment';
const perSide = e => e.kind === 'side' || e.kind === 'sidehold';
const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap">';
const LOGO = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M9 4v24M23 4v24M9 10h14M9 17h14M9 24h14"/></svg>';
const hasOg = fs.existsSync('dist-og');

// ---------- two output modes ----------
function makeMode(mode) {
  const out = mode === 'clean' ? 'dist' : 'dist-artifact';
  const link = (from, to) => { // `to` is a site path like 'exercises/push-up/' or '' for home
    if (mode === 'clean') return '/' + to;
    const depth = from.split('/').filter(Boolean).length; const up = '../'.repeat(depth);
    return up + (to === '' ? 'index.html' : to.endsWith('/') ? to + 'index.html' : to);
  };
  return { mode, out, link };
}

// ---------- shared chrome ----------
function head({ title, desc, pathname, M, jsonld, ogImage, noindex, extraHead = '' }) {
  const canonical = SITE + '/' + pathname;
  const og = ogImage ? SITE + '/' + ogImage : SITE + '/icons/og-default.jpg';
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${h(title)}</title><meta name="description" content="${h(desc)}">
<link rel="canonical" href="${canonical}">${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="${NAME}"><meta property="og:title" content="${h(title)}"><meta property="og:description" content="${h(desc)}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${h(title)}"><meta name="twitter:description" content="${h(desc)}"><meta name="twitter:image" content="${og}">
<meta name="theme-color" content="#f6f3ec" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#12111c" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${M.link(pathname, 'icons/icon.svg')}" type="image/svg+xml"><link rel="apple-touch-icon" href="${M.link(pathname, 'icons/icon-180.png')}"><link rel="manifest" href="${M.link(pathname, 'manifest.webmanifest')}">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="${NAME}"><meta name="apple-mobile-web-app-status-bar-style" content="default">
${FONTS}<style>${css}</style>${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}${extraHead}`;
}
function siteHeader(M, pathname) {
  const L = to => M.link(pathname, to);
  return `<header class="top"><div class="wrap"><a class="brand" href="${L('')}">${LOGO} ${NAME}</a><nav class="main" aria-label="Main"><a href="${L('ladders/')}">Ladders</a><a href="${L('workouts/')}">Workouts</a><a href="${L('method/')}">Method</a><a href="${L('app/')}" class="btn primary small">Open the app</a></nav></div></header>`;
}
function siteFooter(M, pathname) { const L = to => M.link(pathname, to); return `<footer><div class="wrap"><p><b>${NAME}</b> is a free bodyweight training ladder: ${LIB.exercises.length} exercises in ${LIB.chains.length} progressions, with animated form guides. It runs on your phone with no account.</p><p><a href="${L('')}">Home</a> · <a href="${L('app/')}">App</a> · <a href="${L('ladders/')}">Ladders</a> · <a href="${L('workouts/')}">Workouts</a> · <a href="${L('method/')}">Method</a> · <a href="${L('nutrition/')}">Getting lean</a> · <a href="${L('about/')}">About and sources</a></p><p>Not medical advice. If you have a health condition or an injury, talk to a professional before starting. Stop any movement that causes sharp pain.</p></div></footer>`; }
function page(M, pathname, opts, body, scripts = '') {
  const html = `<!doctype html><html lang="en"><head>${head({ ...opts, pathname, M })}</head><body class="site">${siteHeader(M, pathname)}${body}${siteFooter(M, pathname)}<script>${figJs}</script><script>${scripts}</script></body></html>`;
  write(M, pathname, html); return html;
}
function write(M, pathname, content) { const p = path.join(M.out, pathname, pathname.endsWith('/') || pathname === '' ? 'index.html' : ''); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); }
function figScript(sel, fig, label) { return `Figure.mount(document.querySelector('${sel}'), ${JSON.stringify(fig)}, {label: ${JSON.stringify(label)}});`; }
function stripScript(sel, fig, label) { return `Figure.strip(document.querySelector('${sel}'), ${JSON.stringify(fig)}, {label: ${JSON.stringify(label)}});`; }

// ---------- pages ----------
function buildHome(M) {
  const pn = ''; const L = to => M.link(pn, to);
  const body = `<main class="wrap"><section class="hero"><h1>Climb from toe touches to pull-ups, one rung at a time.</h1><p class="lead">${NAME} is a free calisthenics program that starts where you actually are. A two-minute quiz places you on ${LIB.chains.filter(c => !c.unlock).length} ladders. Every exercise is shown with an animated figure. You move up a rung only when you have earned it.</p>
    <div class="row"><a class="btn primary" href="${L('app/')}">Start the quiz</a><a class="btn" href="${L('ladders/')}">Browse the ladders</a></div><p class="tiny" style="margin-top:10px">No account. No subscription. Your progress stays on your phone.</p></section>
    <section><h2>Built for people who are not 25 any more</h2><div class="grid2"><div class="card"><h3>Start embarrassingly easy</h3><p class="small mut">Wall push-ups, sit-to-stands and dead bugs are real rungs here, not a warm-up you skip. The first month is about learning the patterns and not getting hurt.</p></div><div class="card"><h3>Progress that is earned</h3><p class="small mut">Hit the full target in two sessions and the app moves you up. Miss badly and it eases the numbers. Two weeks away and it drops a step on its own.</p></div><div class="card"><h3>See every move</h3><p class="small mut">${LIB.exercises.length} animated form guides, with the key positions, the cues and the mistakes that matter. No video, no buffering, works offline.</p></div><div class="card"><h3>All the way up</h3><p class="small mut">The same ladders run to pistol squats, handstand push-ups, L-sits, front levers and the muscle-up. Nobody is capping you.</p></div></div></section>
    <section style="margin-top:28px"><h2>The ladders</h2><div class="ladders-list">${LIB.chains.map(c => `<a href="${L('ladders/' + c.id + '/')}"><span><b style="font-family:var(--font-display)">${h(c.name)}</b><br><span class="small mut">${h(c.blurb)}</span></span><span class="pill">${chainEx(c.id).length} rungs</span></a>`).join('')}</div></section>
    <section style="margin-top:28px"><h2>Ready-made workouts</h2><div class="stack">${LIB.workouts.map(w => `<a class="card" href="${L('workouts/' + w.slug + '/')}" style="text-decoration:none;color:inherit"><b style="font-family:var(--font-display)">${h(w.name)}</b> <span class="pill">${w.minutes} min</span><br><span class="small mut">${h(w.blurb)}</span></a>`).join('')}</div></section>
    <section style="margin-top:28px"><h2>How it works</h2><p>Three full-body sessions a week, alternating between an A day (push, squat, core) and a B day (pull, hinge, side core), with flexibility work at the end. Each exercise has a start target and a goal target. The numbers creep up between them as you succeed, and when you hit the goal twice in a row you climb to the next rung. <a href="${L('method/')}">Read the method</a>, including where the standards come from.</p></section></main>`;
  page(M, pn, { title: `${NAME}: free calisthenics ladder from beginner to advanced`, desc: `A free bodyweight training program with ${LIB.exercises.length} animated exercises in ${LIB.chains.length} progressions. Start at wall push-ups and sit-to-stands, climb to pull-ups, pistols and the muscle-up.`, jsonld: { '@context': 'https://schema.org', '@type': 'WebApplication', name: NAME, applicationCategory: 'HealthApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, description: 'Free bodyweight strength and flexibility ladder with animated form guides.', url: SITE + '/' } }, body);
}

function buildApp(M) {
  const pn = 'app/'; const linkFn = M.mode === 'clean' ? `p => '/' + p` : `p => '../' + (p.endsWith('/') ? p + 'index.html' : p)`;
  const html = `<!doctype html><html lang="en"><head>${head({ title: `${NAME} app`, desc: 'Your daily bodyweight session, progress and every ladder.', pathname: pn, M, noindex: false })}</head><body><div id="app" class="app" aria-live="polite"></div>
<script>${figJs}</script><script>const LIB=${LIBJSON};const LINK=${linkFn};</script><script>${appJs}</script></body></html>`;
  write(M, pn, html);
}

function exerciseJsonLd(e, pn) {
  return { '@context': 'https://schema.org', '@type': 'HowTo', name: `How to do the ${e.name}`, description: e.builds, totalTime: 'PT2M', tool: e.equip.length ? e.equip.map(x => ({ '@type': 'HowToTool', name: x.split('|').map(k => EQN[k] || k).join(' or ') })) : undefined, supply: [], step: e.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })), image: SITE + '/og/' + e.id + '.jpg', url: SITE + '/' + pn };
}
function buildExercise(M, e) {
  const pn = `exercises/${e.id}/`; const L = to => M.link(pn, to); const list = chainEx(e.chain); const i = list.indexOf(e); const prev = list[i - 1], next = list[i + 1]; const c = CH[e.chain];
  const title = `${e.name}: how to do it, form cues and progression`;
  const desc = `${e.builds} Start at ${e.start.sets}×${e.start.reps}${unit(e)}, move up at ${e.goal.sets}×${e.goal.reps}${unit(e)}. Rung ${i + 1} of ${list.length} on the ${c.name} ladder.`;
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Ladders', item: SITE + '/ladders/' }, { '@type': 'ListItem', position: 2, name: c.name, item: SITE + '/ladders/' + c.id + '/' }, { '@type': 'ListItem', position: 3, name: e.name, item: SITE + '/' + pn }] };
  const body = `<main class="wrap"><div class="crumbs"><a href="${L('ladders/')}">Ladders</a> › <a href="${L('ladders/' + c.id + '/')}">${h(c.name)}</a> › rung ${i + 1} of ${list.length}</div>
    <h1>${h(e.name)}</h1><div class="row" style="margin-bottom:12px"><span class="pill">${h(c.short)}</span><span class="pill">${e.level}</span><span class="pill">${h(eqText(e))}</span></div>
    <div class="grid2" style="align-items:start"><div><div class="figbox" id="fig"></div><div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn ghost small" id="toggle" type="button">Show key positions</button></div></div>
    <div><p style="font-size:17px">${h(e.builds)}</p>${e.warn ? `<div class="notice" style="margin-bottom:10px">⚠️ ${h(e.warn)}</div>` : ''}<div class="std"><div><b>${e.start.sets} × ${e.start.reps}${unit(e)}</b><span>start here${perSide(e) ? ', each side' : ''}</span></div><div><b>${e.goal.sets} × ${e.goal.reps}${unit(e)}</b><span>hit this twice to move up</span></div></div><p class="small mut" style="margin-top:8px">${h(e.tempo)} ${h(e.breathe)}</p><a class="btn primary" href="${L('app/')}">Track this in the app</a></div></div>
    <h2 style="margin-top:24px">Setup</h2><p>${h(e.setup)}</p><h2>How to do the ${h(e.name.toLowerCase())}</h2><ol class="steps">${e.steps.map(s => `<li>${h(s)}</li>`).join('')}</ol>
    <h2>Common mistakes</h2><ul class="cue">${e.mistakes.map(s => `<li>${h(s)}</li>`).join('')}</ul>
    <h2>Too hard, or too easy?</h2><p><b>Easier:</b> ${h(e.easier)}</p><div class="prevnext">${prev ? `<a href="${L('exercises/' + prev.id + '/')}"><span>Previous rung</span><b>${h(prev.name)}</b></a>` : `<a href="${L('ladders/' + c.id + '/')}"><span>This is the first rung of</span><b>${h(c.name)}</b></a>`}${next ? `<a href="${L('exercises/' + next.id + '/')}"><span>Next rung</span><b>${h(next.name)}</b></a>` : `<a href="${L('ladders/' + c.id + '/')}"><span>Top of the ladder</span><b>${h(c.name)}</b></a>`}</div>
    <h2 style="margin-top:24px">Where it sits on the ${h(c.name)} ladder</h2><div class="ladder">${list.map((x, k) => `<a class="rung ${k === i ? 'cur' : ''}" href="${L('exercises/' + x.id + '/')}"><span class="n">${k + 1}</span><span class="name">${h(x.name)}</span><span class="tiny">${x.level}</span></a>`).join('')}</div>
    <h2 style="margin-top:24px">Frequently asked</h2><h3>How many ${h(e.name.toLowerCase())}s should I do?</h3><p>Start with ${e.start.sets} sets of ${e.start.reps}${unit(e)}${perSide(e) ? ' per side' : ''}, two or three times a week with a day between. Add a rep or two each session you hit every set. When you can do ${e.goal.sets} sets of ${e.goal.reps}${unit(e)} with good form twice in a row, move to the ${next ? h(next.name.toLowerCase()) : 'next challenge'}.</p><h3>What does it work?</h3><p>${h(e.builds)}</p><h3>What if it hurts?</h3><p>Muscle burn is fine. Sharp, pinching or joint pain is not. Go back a rung (${prev ? h(prev.name.toLowerCase()) : 'or reduce the range'}), shorten the range, and if it keeps happening get it looked at.</p></main>`;
  page(M, pn, { title, desc, jsonld: [exerciseJsonLd(e, pn), crumbs], ogImage: 'og/' + e.id + '.jpg' }, body, `${figScript('#fig', e.fig, e.name)}let strip=false;document.getElementById('toggle').onclick=()=>{strip=!strip;const fb=document.getElementById('fig');fb.classList.toggle('strip',strip);if(strip){Figure.strip(fb,${JSON.stringify(e.fig)},{label:${JSON.stringify(e.name)}});}else{${figScript('#fig', e.fig, e.name)}}document.getElementById('toggle').textContent=strip?'Show animation':'Show key positions';};`);
}

function buildLadderIndex(M) {
  const pn = 'ladders/'; const L = to => M.link(pn, to);
  const groups = [['strength', 'Strength ladders', 'Each one runs from a rung almost anyone can do today to a rung very few people ever reach.'], ['flex', 'Flexibility ladders', 'Measured in where your hands get to and how long you can sit in a position, not in how it feels.'], ['skill', 'Skill ladders', 'These unlock when the strength ladders they depend on reach a certain rung.']];
  const body = `<main class="wrap"><h1>The ladders</h1><p class="lead mut">${LIB.chains.length} progressions, ${LIB.exercises.length} rungs. Pick a ladder to see every step and how to do it.</p>${groups.map(([g, t, d]) => `<h2 style="margin-top:24px">${t}</h2><p class="small mut">${d}</p><div class="ladders-list">${LIB.chains.filter(c => c.group === g).map(c => { const l = chainEx(c.id); return `<a href="${L('ladders/' + c.id + '/')}"><span><b style="font-family:var(--font-display)">${h(c.name)}</b><br><span class="small mut">${h(l[0].name)} → ${h(l[l.length - 1].name)}</span></span><span class="pill">${l.length} rungs</span></a>`; }).join('')}</div>`).join('')}</main>`;
  page(M, pn, { title: `All ${LIB.chains.length} calisthenics progression ladders`, desc: `Push, pull, squat, hinge, core, flexibility and skill progressions from absolute beginner to advanced, with every rung explained.` }, body);
}
function buildLadder(M, c) {
  const pn = `ladders/${c.id}/`; const L = to => M.link(pn, to); const list = chainEx(c.id);
  const body = `<main class="wrap"><div class="crumbs"><a href="${L('ladders/')}">Ladders</a> › ${h(c.name)}</div><h1>${h(c.name)} progression</h1><p class="lead mut">${h(c.blurb)}</p>${c.unlock ? `<div class="notice">In the app this ladder opens when ${Object.entries(c.unlock).map(([k, v]) => `${CH[k].name} reaches rung ${v + 1} (${h(chainEx(k)[v].name)})`).join(' and ')}.</div>` : ''}
    <div class="stack" style="margin-top:16px">${list.map((e, i) => `<a class="card" href="${L('exercises/' + e.id + '/')}" style="text-decoration:none;color:inherit"><div class="row" style="align-items:flex-start"><div class="figbox" style="width:150px;flex:none" id="f${i}"></div><div class="grow"><span class="tiny">Rung ${i + 1} · ${e.level}</span><h3 style="margin:2px 0 4px">${h(e.name)}</h3><p class="small mut" style="margin:0">${h(e.builds)}</p><span class="tiny tnum">${e.start.sets}×${e.start.reps}${unit(e)} → ${e.goal.sets}×${e.goal.reps}${unit(e)}</span></div></div></a>`).join('')}</div>
    <h2 style="margin-top:24px">How to use this ladder</h2><p>Find the hardest rung you can do for the start target with clean form and begin there. Work it two or three times a week. When you hit the goal target in two sessions running, move up. If you cannot hit the start target for two sessions, move down; there is no shame in it and the rung below is where the strength gets built.</p></main>`;
  page(M, pn, { title: `${c.name} progression: ${list.length} rungs from ${list[0].name.toLowerCase()} to ${list[list.length - 1].name.toLowerCase()}`, desc: `${c.blurb} Every step of the ${c.name.toLowerCase()} ladder with targets and form guides.`, jsonld: { '@context': 'https://schema.org', '@type': 'ItemList', name: c.name + ' progression', itemListElement: list.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: e.name, url: SITE + '/exercises/' + e.id + '/' })) } }, body, list.map((e, i) => `Figure.mount(document.getElementById('f${i}'), ${JSON.stringify(e.fig)}, {still:true, label:${JSON.stringify(e.name)}});`).join(''));
}

function buildWorkoutIndex(M) {
  const pn = 'workouts/'; const L = to => M.link(pn, to);
  const body = `<main class="wrap"><h1>Bodyweight workouts</h1><p class="lead mut">Ready-made sessions built from the ladders. Each one is a real session: warm-up, main work, cool-down.</p><div class="stack">${LIB.workouts.map(w => `<a class="card" href="${L('workouts/' + w.slug + '/')}" style="text-decoration:none;color:inherit"><div class="row"><span class="pill">${w.level}</span><span class="pill">${w.minutes} min</span><span class="pill">${h(w.equipment)}</span></div><h3 style="margin:8px 0 4px">${h(w.name)}</h3><p class="small mut" style="margin:0">${h(w.blurb)}</p></a>`).join('')}</div></main>`;
  page(M, pn, { title: 'Free bodyweight workouts for beginners to advanced', desc: 'Complete calisthenics sessions with warm-up, main work and cool-down, from a 20-minute beginner routine to an advanced skill session.' }, body);
}
function buildWorkout(M, w) {
  const pn = `workouts/${w.slug}/`; const L = to => M.link(pn, to);
  const item = (id, k) => { const e = EX[id]; if (e) return `<div class="card"><div class="row" style="align-items:flex-start"><div class="figbox" style="width:150px;flex:none" id="w${k}"></div><div class="grow"><h3 style="margin:0 0 2px"><a href="${L('exercises/' + e.id + '/')}">${h(e.name)}</a></h3><span class="tiny tnum">${e.start.sets} × ${e.start.reps}${unit(e)}${perSide(e) ? ' each side' : ''} · ${h(e.tempo)}</span><p class="small mut" style="margin:4px 0 0">${h(e.setup)}</p></div></div></div>`; const m = MOB[id]; return `<div class="card"><div class="row" style="align-items:flex-start"><div class="figbox" style="width:150px;flex:none" id="w${k}"></div><div class="grow"><h3 style="margin:0 0 2px">${h(m.name)}</h3><span class="tiny">${h(m.dose)}</span><p class="small mut" style="margin:4px 0 0">${h(m.setup)}</p></div></div></div>`; };
  let k = 0; const all = [];
  const sec = (title, ids) => ids.length ? `<h2 style="margin-top:20px">${title}</h2><div class="stack">${ids.map(id => { all.push(id); return item(id, k++); }).join('')}</div>` : '';
  const body = `<main class="wrap"><div class="crumbs"><a href="${L('workouts/')}">Workouts</a> › ${h(w.name)}</div><h1>${h(w.name)}</h1><div class="row"><span class="pill">${w.level}</span><span class="pill">${w.minutes} minutes</span><span class="pill">${h(w.equipment)}</span></div><p class="lead mut" style="margin-top:10px">${h(w.blurb)}</p><a class="btn primary" href="${L('app/')}">Get a plan that adapts to you</a>
    ${sec('Warm-up', w.warm)}${sec('Main work', w.main)}${sec('Cool-down', w.cool)}<h2 style="margin-top:24px">How to run it</h2><p>Do the warm-up moves once each. For the main work, do all sets of one exercise before moving to the next, resting 60 to 90 seconds between sets. Stop a set when your form breaks, not when you hit the number. Finish with the cool-down, breathing slowly. Two or three times a week with a rest day in between is plenty.</p></main>`;
  page(M, pn, { title: `${w.name} (${w.minutes} min, ${w.equipment.toLowerCase()})`, desc: `${w.blurb} ${w.main.length} exercises with animated form guides.`, jsonld: { '@context': 'https://schema.org', '@type': 'HowTo', name: w.name, totalTime: `PT${w.minutes}M`, description: w.blurb, step: [...w.warm, ...w.main, ...w.cool].map((id, i) => ({ '@type': 'HowToStep', position: i + 1, name: (EX[id] || MOB[id]).name, text: (EX[id] || MOB[id]).setup })) } }, body, all.map((id, i) => `Figure.mount(document.getElementById('w${i}'), ${JSON.stringify((EX[id] || MOB[id]).fig)}, {still:true});`).join(''));
}

function buildMethod(M) {
  const pn = 'method/'; const L = to => M.link(pn, to);
  const body = `<main class="wrap"><h1>The method</h1><p class="lead mut">What the app does, why, and where the numbers come from.</p>
  <h2>Ladders, not workouts</h2><p>Every movement pattern is a ladder of exercises ordered by difficulty. Push runs from the wall push-up to the one-arm push-up. Pull runs from a door-frame row to a one-arm pull-up negative. You are always on exactly one rung of each ladder, and the session you do today is built from those rungs. This is the structure used by the best-known bodyweight programs, and it is the reason they work for beginners and advanced people alike: the exercise changes, the method does not.</p>
  <h2>Targets that creep</h2><p>Each rung has a start target and a goal target, for example 2 sets of 8 up to 3 sets of 12. Every session where you hit all your sets, the target goes up a step: reps climb first on the starting number of sets, then a set is added and the reps climb again, so volume never jumps. When you reach the goal target and hit it two sessions in a row, you climb to the next rung and start again at its start target. If you miss every set badly, the target steps back; three such sessions at the starting target and you step down a rung. Two weeks away eases every target a step, six weeks resets them, three months drops a rung. You never have to decide when to progress; you just log what you did.</p>
  <h2>Sessions</h2><p>Three full-body sessions a week with a day between is the default, because that is what the research and the big bodyweight communities converge on for beginners and intermediates. Two is fine to start. An A day is push, squat and core; a B day is pull, hinge and side core. Longer sessions add overhead pressing, dips, skills and more flexibility work as those ladders unlock. Rest between sets is 60 to 90 seconds, 45 for holds. Every session has a short warm-up and a short cool-down, and rest days offer a five-minute mobility flow.</p>
  <h2>Starting easy on purpose</h2><p>The quiz is physical: how far you reach, whether you can stand from a chair without hands, the hardest push-up you can do five of, how long you can plank. It places you one rung below the hardest thing you reported, so the first weeks are for learning positions and letting tendons catch up with muscles, which adapt faster. If you are over 60 the placement is more conservative still. If you flag a sore knee, back, shoulder or wrist, the placement drops further, the ladders that load that joint most stay locked (overhead and dips for shoulders, planche for wrists), and a few advanced rungs are capped (loaded spinal flexion for backs, the shrimp squat for knees) until you unflag it in Settings.</p>
  <h2>Rep ranges</h2><p>Beginner rungs run 8 to 15 reps, which is the range recommended for new lifters by the major guidelines. Harder rungs run 5 to 8, the range most bodyweight strength programs use. Most holds top out at 30 to 60 seconds and then convert into the next rung rather than longer holds, because a three-minute plank builds endurance, not the strength that the hollow body needs.</p>
  <h2>Skills</h2><p>L-sit, front lever, planche and muscle-up ladders follow the standard tuck, advanced tuck, one leg, straddle, full sequence. They unlock from the strength ladders: the lever needs pull-ups, the planche needs the advanced push rungs and overhead pressing. Expect the lever and planche to take a year or more. That is normal.</p>
  <h2>What it will not do</h2><p>It will not get you visibly lean on its own. Muscle and strength come from training; visible abs mostly come from the kitchen. <a href="${L('nutrition/')}">There is a short, honest page about that.</a> It is also not a substitute for a coach or a physio if something hurts.</p>
  <p><a href="${L('about/')}">Sources and about</a></p></main>`;
  page(M, pn, { title: 'How the Rungs method works: ladders, targets and progression rules', desc: 'How the app places you, how targets creep, when you climb a rung, and where the rep ranges and session structure come from.' }, body);
}
function buildNutrition(M) {
  const pn = 'nutrition/';
  const body = `<main class="wrap"><h1>Getting lean</h1><p class="lead mut">The short version, because the long version is mostly noise.</p>
  <h2>Training builds the engine. Food decides whether you can see it.</h2><p>Calisthenics will make you stronger, build muscle and improve how you move. Whether that muscle is visible depends on body fat, and body fat is governed by how much you eat relative to what you burn. There is no exercise that changes that arithmetic. A 25-minute beginner session burns roughly what a banana with peanut butter contains.</p>
  <h2>Four things that actually move the needle</h2><ol class="steps"><li><b>Protein at every meal.</b> Aim for roughly 1.6 grams per kilogram of bodyweight per day, spread across three or four meals. It keeps you full, protects muscle while you lose fat, and is the single most useful change most people can make.</li><li><b>Mostly food that looks like food.</b> Vegetables, fruit, meat, fish, eggs, beans, yoghurt, oats, rice, potatoes. Ultra-processed food is engineered to be overeaten, and that is not a willpower problem.</li><li><b>A small, boring deficit.</b> If you want to lose fat, eat about 300 to 500 fewer calories than you burn, which works out to roughly a quarter to half a kilo a week. Faster deficits raise the risk of losing muscle and strength along with the fat.</li><li><b>Sleep.</b> Seven hours or more. Short sleep raises hunger hormones and lowers the effort you can give a session. It is a training variable, not a lifestyle one.</li></ol>
  <h2>Things that do not matter much</h2><p>Meal timing, eating late at night, carbs versus fat, cleanses, most supplements. Creatine (3 to 5 grams a day) has good evidence for strength and is cheap; everything else is optional.</p>
  <h2>Measuring</h2><p>Weigh yourself a few mornings a week and look at the weekly average, not the daily number. Take a photo monthly in the same light. Strength going up while the average weight drifts down slowly means it is working.</p>
  <p class="tiny">This is general information, not personal advice. If you have a medical condition, especially kidney disease (which changes the protein and creatine advice), a history of disordered eating, or are pregnant, talk to a professional before changing how you eat.</p></main>`;
  page(M, pn, { title: 'Getting lean with calisthenics: the honest nutrition page', desc: 'Bodyweight training builds muscle; food decides whether you can see it. Four things that matter and a few that do not.' }, body);
}
function buildAbout(M) {
  const pn = 'about/';
  const body = `<main class="wrap"><h1>About ${NAME}</h1><p class="lead mut">A free calisthenics ladder app built by two people in their late forties who wanted to get strong without paying for a program or a gym.</p>
  <h2>What it is</h2><p>${LIB.exercises.length} exercises across ${LIB.chains.length} progressions, each with an animated stick-figure form guide, standards for starting and moving up, and a daily session that adapts to what you log. It runs in your phone's browser, can be added to your home screen, and keeps everything on the device. There is no account and nothing is sent anywhere.</p>
  <h2>Sources the method draws on</h2><ul class="plain"><li>The r/bodyweightfitness Recommended Routine and its progression ladders (3×5–8 strength work, move up at 3×8, full body three times a week).</li><li>Antranik's progression guides for static holds (tuck, advanced tuck, one leg, straddle, full).</li><li>Harvard Health and the NHS guidance on starting strength training as an adult (2 sessions a week to begin, 8–12 reps, two sets growing to three, 48 hours between sessions, chair-based starting exercises).</li><li>The NSCA position stand on resistance training for beginners (10–15 reps, gradual load increases).</li><li>Commonly published progressions for pistol squats, handstand push-ups, pull-ups and the muscle-up from coaching sites such as GMB, Breaking Muscle and BarBend.</li></ul><p>The progressions here are our own arrangement informed by those sources. Nothing was copied from a paid program.</p>
  <h2>Disclaimer</h2><p>${NAME} is not medical advice and does not know your history. If you have a health condition, are pregnant, or are recovering from an injury, check with a professional before starting. Sharp pain, joint pain, dizziness or chest discomfort are reasons to stop, not push through.</p>
  <h2>Privacy</h2><p>No tracking, no analytics, no cookies beyond the browser storage that holds your own progress. Export a backup from Settings if you change phones.</p></main>`;
  page(M, pn, { title: `About ${NAME} and the sources behind it`, desc: 'Who built Rungs, what the method draws on, and the disclaimer you should read.' }, body);
}

function buildStatic(M) {
  fs.mkdirSync(path.join(M.out, 'icons'), { recursive: true });
  fs.writeFileSync(path.join(M.out, 'icons/icon.svg'), iconSvg);
  for (const f of ['icon-180.png', 'icon-192.png', 'icon-512.png', 'og-default.jpg']) if (fs.existsSync('assets/' + f)) fs.copyFileSync('assets/' + f, path.join(M.out, 'icons', f));
  const base = M.mode === 'clean' ? '/' : './';
  fs.writeFileSync(path.join(M.out, 'manifest.webmanifest'), JSON.stringify({ name: NAME, short_name: NAME, description: 'Free calisthenics ladder with animated form guides.', start_url: M.mode === 'clean' ? '/app/' : 'app/index.html', scope: base, display: 'standalone', background_color: '#f6f3ec', theme_color: '#ff6a2b', icons: [{ src: base + 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: base + 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }, null, 1));
  if (M.mode === 'clean') {
    const urls = ['', 'app/', 'ladders/', 'workouts/', 'method/', 'nutrition/', 'about/', ...LIB.chains.map(c => 'ladders/' + c.id + '/'), ...LIB.exercises.map(e => 'exercises/' + e.id + '/'), ...LIB.workouts.map(w => 'workouts/' + w.slug + '/')];
    fs.writeFileSync(path.join(M.out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
    fs.writeFileSync(path.join(M.out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
    fs.writeFileSync(path.join(M.out, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n/icons/*\n  Cache-Control: public, max-age=31536000, immutable\n/og/*\n  Cache-Control: public, max-age=604800\n`);
  }
  if (hasOg) { fs.mkdirSync(path.join(M.out, 'og'), { recursive: true }); for (const f of fs.readdirSync('dist-og')) fs.copyFileSync(path.join('dist-og', f), path.join(M.out, 'og', f)); }
}

// ---------- OG image source pages (rendered by scripts/og.mjs) ----------
function buildOgSources() {
  fs.mkdirSync('scratch/og', { recursive: true });
  const tpl = (title, sub, fig, label) => `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${css}</style><style>html,body{width:1200px;height:630px;overflow:hidden;background:#12111c;color:#f1eef8}body{display:grid;grid-template-columns:1fr 520px;gap:30px;padding:48px;--fig-ink:#f1eef8;--fig-far:rgba(241,238,248,.38);--fig-prop:#6f6a8c;--fig-mut:#a39fb8}h1{font-size:60px;margin:0 0 12px;line-height:1.05}p{font-size:26px;color:#a39fb8;margin:0}.b{display:flex;align-items:center;gap:12px;font:700 28px var(--font-display);margin-bottom:28px}.b svg{width:34px;height:34px}.figbox{background:#1b1a2a;border-radius:24px;padding:10px;align-self:center}</style></head><body><div><div class="b">${LOGO} ${NAME}</div><h1>${h(title)}</h1><p>${h(sub)}</p></div><div class="figbox" id="f"></div><script>${figJs}</script><script>Figure.mount(document.getElementById('f'), ${JSON.stringify(fig)}, {still:true, stillAt: 1400, label:${JSON.stringify(label)}});</script></body></html>`;
  for (const e of LIB.exercises) fs.writeFileSync(`scratch/og/${e.id}.html`, tpl(e.name, `Rung ${chainEx(e.chain).indexOf(e) + 1} of ${chainEx(e.chain).length} · ${CH[e.chain].name} ladder`, e.fig, e.name));
  fs.writeFileSync('scratch/og/og-default.html', tpl('Climb from toe touches to pull-ups.', `${LIB.exercises.length} animated exercises, ${LIB.chains.length} ladders, free.`, EX['pull-up'].fig, 'Pull-up'));
}

// ---------- run ----------
for (const mode of ['clean', 'file']) {
  const M = makeMode(mode); fs.rmSync(M.out, { recursive: true, force: true }); fs.mkdirSync(M.out, { recursive: true });
  buildHome(M); buildApp(M); buildLadderIndex(M); for (const c of LIB.chains) buildLadder(M, c); for (const e of LIB.exercises) buildExercise(M, e); buildWorkoutIndex(M); for (const w of LIB.workouts) buildWorkout(M, w); buildMethod(M); buildNutrition(M); buildAbout(M); buildStatic(M);
}
buildOgSources();
// Artifact preview page: the landing page without the document skeleton, named plainly
{ const src = fs.readFileSync('dist-artifact/index.html', 'utf8'); let hd = src.match(/<head>([\s\S]*?)<\/head>/)[1].replace(/<meta charset="utf-8">|<meta name="viewport"[^>]*>/g, '').replace(/<title>.*?<\/title>/, '<title>Rungs</title>'); const bd = src.match(/<body[^>]*>([\s\S]*)<\/body>/)[1]; fs.writeFileSync('dist-artifact/_page.html', hd + '\n<meta name="claude:viewport-fit-sides" content="cover">\n<div class="site">' + bd + '</div>'); }
const count = (d) => fs.readdirSync(d, { recursive: true }).filter(f => f.endsWith('.html')).length;
console.log('built dist/', count('dist'), 'pages; dist-artifact/', count('dist-artifact'), 'pages; og sources', fs.readdirSync('scratch/og').length);
