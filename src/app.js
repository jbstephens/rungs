/* Rungs app. Globals expected: LIB (library), Figure, LINK(path) -> href for site pages. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const h = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const EX = Object.fromEntries(LIB.exercises.map(e => [e.id, e]));
  const MOB = Object.fromEntries(LIB.mobility.map(m => [m.id, m]));
  const CH = Object.fromEntries(LIB.chains.map(c => [c.id, c]));
  const chainEx = id => LIB.exercises.filter(e => e.chain === id);
  const KEY = 'rungs.v1';
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);

  // ---------------- state ----------------
  let S = load();
  function load() { try { const j = localStorage.getItem(KEY); if (j) return JSON.parse(j); } catch (e) { } return null; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save. Is private browsing on?'); } }
  function fresh(name) { return { v: 1, name, created: today(), quiz: null, levels: {}, prog: {}, settings: { days: 3, minutes: 25, equip: [], pain: [] }, history: [], notes: {}, badges: [], session: null, restDays: [], overrides: {} }; }

  // ---------------- quiz ----------------
  const QUIZ = [
    { id: 'name', type: 'text', q: 'What should we call you?', hint: 'Just a first name. It stays on this phone.' },
    { id: 'age', type: 'one', q: 'How old are you?', opts: [['u40', 'Under 40'], ['40s', '40 to 49'], ['50s', '50 to 59'], ['60p', '60 or over']] },
    { id: 'toes', type: 'one', q: 'Stand up, keep your legs straight, and reach down. How far do you get?', opts: [['knees', 'Knees', '🦵'], ['shins', 'Shins', '🦵'], ['toes', 'Toes', '🦶'], ['floor', 'Palms on the floor', '🖐️']] },
    { id: 'sitstand', type: 'one', q: 'Standing up from a chair without using your hands:', opts: [['hands', 'I need my hands', '🪑'], ['few', 'I can do a few', '🙂'], ['ten', 'Ten in a row is fine', '💪'], ['twenty', 'Twenty would be easy', '🔥']] },
    { id: 'push', type: 'one', q: 'The hardest push-up you can do five of, with good form:', opts: [['wall', 'Hands on a wall', '🧱'], ['counter', 'Hands on a counter', '🍳'], ['knee', 'On my knees', '🧎'], ['full5', 'Full push-ups, about 5', '✅'], ['full15', 'Full push-ups, 15 or more', '🔥']] },
    { id: 'equip', type: 'many', q: 'What do you have at home? Pick all that apply.', opts: [['table', 'A sturdy table to row under', '🪑'], ['bar', 'A doorway pull-up bar', '🚪'], ['freebar', 'An outdoor bar or rack you can get on top of', '🏗️'], ['bars', 'Dip bars, or a kitchen counter corner', '🏋️'], ['rings', 'Gymnastic rings', '⭕'], ['none', 'None of these yet', '🤷']] },
    { id: 'pull', type: 'one', q: 'Pulling strength right now:', opts: [['none', 'Not sure, never tried', '🤷'], ['row', 'I can row my chest to a table edge', '🙂'], ['hang', 'I can hang from a bar for 20 seconds', '💪'], ['pullup', 'I can do a strict pull-up', '🔥']] },
    { id: 'plank', type: 'one', q: 'How long can you hold a forearm plank with a straight body?', opts: [['lt20', 'Under 20 seconds', '😅'], ['20to45', '20 to 45 seconds', '🙂'], ['45to90', '45 to 90 seconds', '💪'], ['90p', 'More than 90 seconds', '🔥']] },
    { id: 'balance', type: 'one', q: 'Stand on one leg for 10 seconds, eyes open:', opts: [['no', 'Nope', '🫨'], ['wobbly', 'Wobbly but yes', '🫤'], ['yes', 'Easy', '🧘']] },
    { id: 'pain', type: 'many', q: 'Anything that hurts or is being careful? We will adjust.', opts: [['knees', 'Knees', '🦵'], ['back', 'Lower back', '🧍'], ['shoulders', 'Shoulders', '💪'], ['wrists', 'Wrists', '🖐️'], ['none', 'Nothing in particular', '✅']] },
    { id: 'days', type: 'one', q: 'How many days a week, honestly?', opts: [['2', '2 days'], ['3', '3 days (recommended)'], ['4', '4 days']] },
    { id: 'minutes', type: 'one', q: 'How long per session?', opts: [['15', 'About 15 minutes'], ['25', 'About 25 minutes'], ['40', 'About 40 minutes']] },
  ];

  function placeLevels(a) {
    const L = {}; const equip = a.equip || [];
    L.push = { wall: 0, counter: 0, knee: 2, full5: 3, full15: 4 }[a.push] ?? 0; // one rung below the hardest thing you can do five of
    const hasTable = equip.includes('table'), hasBar = equip.includes('bar') || equip.includes('rings') || equip.includes('freebar');
    L.pull = a.pull === 'pullup' && hasBar ? 7 : a.pull === 'hang' && hasBar ? 4 : a.pull === 'row' && hasTable ? 1 : hasTable ? 1 : 0;
    L.squat = { hands: 0, few: 1, ten: 2, twenty: 3 }[a.sitstand] ?? 0;
    if (a.balance === 'no') L.squat = Math.min(L.squat, 2);
    L.hinge = L.squat >= 3 ? 2 : (a.sitstand === 'hands' ? 0 : 1);
    L.core = { lt20: 0, '20to45': 2, '45to90': 3, '90p': 4 }[a.plank] ?? 0;
    L.side = L.core >= 3 ? 2 : (L.core >= 2 ? 1 : 0);
    L.hams = { knees: 0, shins: 1, toes: 3, floor: 4 }[a.toes] ?? 0;
    L.hips = 0; L.shoulders = 0;
    L.vert = 0; L.dip = 0; L.lsit = 0; L.lever = 0; L.planche = 0; L.muscleup = 0;
    const pain = a.pain || [];
    if (pain.includes('knees')) { L.squat = Math.min(L.squat, 1); L.hinge = Math.min(L.hinge, 1); }
    if (pain.includes('back')) { L.hinge = 0; L.core = Math.min(L.core, 1); }
    if (pain.includes('shoulders')) { L.push = Math.min(L.push, 1); L.pull = Math.min(L.pull, 1); }
    if (a.age === '60p') { L.push = Math.min(L.push, 3); L.core = Math.min(L.core, 2); }
    return L;
  }

  // ---------------- progression engine ----------------
  const CAPS = { back: { hams: 4, core: 7 }, knees: { squat: 9 } };
  function capFor(chain) { let cap = Infinity; for (const p of S.settings.pain || []) if (CAPS[p] && CAPS[p][chain] != null) cap = Math.min(cap, CAPS[p][chain]); return cap; }
  function lockReason(chain) { const c = CH[chain]; if (c.painLock) { const hit = c.painLock.filter(p => (S.settings.pain || []).includes(p)); if (hit.length) return `locked while ${hit.join(' and ')} are flagged in Settings`; } if (c.unlock) { const miss = Object.entries(c.unlock).filter(([k, v]) => (S.levels[k] ?? 0) < v); if (miss.length) return 'opens when ' + miss.map(([k, v]) => `${CH[k].name} reaches ${chainEx(k)[v].name}`).join(' and '); } return null; }
  function curEx(chain) { const list = chainEx(chain); const i = Math.min(S.levels[chain] ?? 0, list.length - 1); return list[i]; }
  function unlocked(chain) { return !lockReason(chain); }
  const EQ_NAME = { table: 'a sturdy table', bar: 'a pull-up bar', freebar: 'a bar you can get on top of', bars: 'dip bars or a counter corner', rings: 'gymnastic rings' };
  const has = (eq, k) => eq.includes(k) || (k === 'bar' && (eq.includes('rings') || eq.includes('freebar'))) || (k === 'bars' && eq.includes('rings')) || (k === 'freebar' && eq.includes('rings'));
  function equipOk(ex) { const eq = S.settings.equip || [];
    for (const need of ex.equip || []) { const alts = need.split('|').filter(k => EQ_NAME[k]); if (!alts.length) continue; if (!alts.some(k => has(eq, k))) return alts.map(k => EQ_NAME[k]).join(' or '); }
    return null; }
  // target for this session: steps of success move reps from start toward goal
  function target(ex) { const p = S.prog[ex.id] || { step: 0, wins: 0 }; const st = ex.start, g = ex.goal;
    const inc = Math.max(1, Math.ceil((g.reps - st.reps) / 4)); const k1 = Math.max(1, Math.ceil((g.reps - st.reps) / inc)); // steps to reach goal reps on one set count
    const seg = Math.min(g.sets - st.sets, Math.floor(p.step / (k1 + 1))); const within = Math.min(k1, p.step - seg * (k1 + 1));
    const sets = st.sets + seg; const reps = Math.min(g.reps, st.reps + within * inc);
    return { sets, reps, atGoal: reps >= g.reps && sets >= g.sets, wins: p.wins, step: p.step }; }
  function unitOf(ex) { return ex.kind === 'hold' || ex.kind === 'sidehold' ? 's' : ''; }
  function perSide(ex) { return ex.kind === 'side' || ex.kind === 'sidehold'; }
  function fmtTarget(ex, t) { return `${t.sets} × ${t.reps}${unitOf(ex)}${perSide(ex) ? ' each side' : ''}`; }

  // Session templates
  function buildSession(kind) {
    const m = +S.settings.minutes; const main = [];
    const add = (chain) => { if (!unlocked(chain)) return; const ex = curEx(chain); main.push({ ex: ex.id, chain }); };
    if (kind === 'A') { add('push'); add('squat'); add('core'); if (m >= 25) add('vert'); if (m >= 40) { add('lsit'); add('planche'); } if (m >= 25) add('hams'); if (m >= 40) add('shoulders'); }
    else { add('pull'); add('hinge'); add('side'); if (m >= 25) add('dip'); if (m >= 40) { add('lever'); add('muscleup'); } if (m >= 25) add('hips'); if (m >= 40) add('hams'); }
    const warmA = ['arm-circles', 'squat-to-stand', 'wrist-prep-warm', 'glute-bridge-warm'], warmB = ['arm-circles', 'leg-swings', 'cat-cow-warm', 'scap-push-up', 'dead-bug-warm'];
    const warm = (kind === 'A' ? warmA : warmB).slice(0, m >= 25 ? 4 : 3);
    const cool = kind === 'A' ? ['hamstring-cool', 'hip-flexor-cool'] : ['child-cool', 'figure-four-cool'];
    return { kind, date: today(), warm: warm.map(id => ({ id, done: false })), main: main.map(x => { const ex = EX[x.ex]; const t = target(ex); return { ...x, t, sets: Array.from({ length: t.sets }, () => null), done: false }; }), cool: cool.map(id => ({ id, done: false })), startedAt: Date.now() };
  }
  function nextKind() { const last = [...S.history].reverse().find(x => x.type === 'session'); return last && last.kind === 'A' ? 'B' : 'A'; }
  function scheduledToday() { // simple: workouts on Mon/Wed/Fri for 3, Mon/Thu for 2, Mon/Tue/Thu/Fri for 4
    const d = new Date().getDay(); const days = +S.settings.days; const map = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5] }[days] || [1, 3, 5]; return map.includes(d); }
  function doneToday() { return S.history.some(x => x.date === today() && x.type === 'session'); }
  function streak() { // consecutive days ending today or yesterday with any activity (session or rest check-in)
    const days = new Set(S.history.map(x => x.date)); let n = 0; let d = today(); if (!days.has(d)) { const y = new Date(Date.now() - 864e5); d = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0'); if (!days.has(d)) return 0; }
    while (days.has(d)) { n++; const p = new Date(new Date(d + 'T12:00') - 864e5); d = p.getFullYear() + '-' + String(p.getMonth() + 1).padStart(2, '0') + '-' + String(p.getDate()).padStart(2, '0'); } return n; }
  function weekDots() { const now = new Date(); const dow = (now.getDay() + 6) % 7; const out = []; const days = +S.settings.days; const plan = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4] }[days] || [0, 2, 4];
    for (let i = 0; i < 7; i++) { const d = new Date(now); d.setDate(now.getDate() - dow + i); const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); out.push({ l: 'MTWTFSS'[i], done: S.history.some(x => x.date === key && x.type === 'session'), today: i === dow, plan: plan.includes(i) }); } return out; }

  function completeSession() {
    const ses = S.session; const results = []; const ups = []; const notes = []; const downs = [];
    for (const it of ses.main) { const ex = EX[it.ex]; const t = it.t; const logged = it.sets.filter(v => v !== null); if (!logged.length) continue;
      const p = S.prog[ex.id] || { step: 0, wins: 0 }; const hit = logged.length >= t.sets && logged.every(v => v >= t.reps);
      results.push({ ex: ex.id, sets: it.sets.slice(), t, hit });
      if (hit) { p.fails = 0; if (t.atGoal) { p.wins++; if (p.wins >= 2) { const list = chainEx(ex.chain); const i = list.indexOf(ex); const nxt = list[i + 1]; const need = nxt && equipOk(nxt); const capped = i + 1 > capFor(ex.chain);
            if (nxt && !need && !capped) { S.levels[ex.chain] = i + 1; ups.push({ from: ex, to: nxt }); delete S.prog[ex.id]; S.prog[nxt.id] = { step: 0, wins: 0 }; continue; }
            p.wins = 2; if (!nxt) notes.push(`${ex.name}: top of the ladder. Keep building reps, or add a slow tempo.`); else if (capped) notes.push(`${ex.name}: you are ready for ${nxt.name}, but it is held back while ${(S.settings.pain || []).join(' and ')} are flagged in Settings. Keep building here.`); else notes.push(`${ex.name}: you are ready for ${nxt.name}, which needs ${need}. Add it in Settings when you have it, or keep building volume here.`); } }
        else { p.step++; p.wins = 0; } }
      else { const weak = logged.every(v => v < Math.max(1, Math.round(t.reps * 0.6))); p.wins = 0;
        if (weak) { if (p.step > 0) { p.step--; p.fails = 0; } else { p.fails = (p.fails || 0) + 1; const list = chainEx(ex.chain); const i = list.indexOf(ex);
            if (p.fails >= 3 && i > 0) { S.levels[ex.chain] = i - 1; downs.push({ from: ex, to: list[i - 1] }); delete S.prog[ex.id]; S.prog[list[i - 1].id] = { step: 0, wins: 0 }; continue; } } } }
      S.prog[ex.id] = p; }
    const entry = { type: 'session', date: today(), kind: ses.kind, results, minutes: Math.round((Date.now() - ses.startedAt) / 60000) };
    S.history.push(entry); S.session = null; const newBadges = checkBadges(); save();
    return { entry, ups, downs, notes, newBadges };
  }
  function idleAdjust() { // ease off after time away, measured from the last real session
    const sessions = S.history.filter(x => x.type === 'session'); if (!sessions.length) return; const last = sessions[sessions.length - 1].date; const gap = daysBetween(last, today());
    if (gap < 14) { delete S.idleAdjusted; return; } if (S.idleAdjusted) return;
    for (const k in S.prog) { const p = S.prog[k]; p.wins = 0; p.step = gap >= 42 ? 0 : Math.max(0, p.step - 1); }
    let msg = `Welcome back. After ${gap} days off we eased every target ${gap >= 42 ? 'back to its starting point' : 'down a step'}.`;
    if (gap >= 90) { for (const c of LIB.chains) { if ((S.levels[c.id] ?? 0) > 0) { S.levels[c.id]--; } } S.prog = {}; msg = `Welcome back. After ${gap} days off everything starts one rung lower, at its starting target. It will come back fast.`; }
    S.idleAdjusted = today(); save(); toast(msg); }

  const BADGES = [
    { id: 'first', e: '🌱', n: 'First rung', d: 'Finished your first session', t: () => S.history.filter(x => x.type === 'session').length >= 1 },
    { id: 'three', e: '🔥', n: 'Three in a row', d: '3-day streak', t: () => streak() >= 3 },
    { id: 'week', e: '📅', n: 'A full week', d: '7-day streak', t: () => streak() >= 7 },
    { id: 'ten', e: '🔟', n: 'Ten sessions', d: '10 sessions done', t: () => S.history.filter(x => x.type === 'session').length >= 10 },
    { id: 'thirty', e: '🏅', n: 'Thirty sessions', d: '30 sessions done', t: () => S.history.filter(x => x.type === 'session').length >= 30 },
    { id: 'climb', e: '🪜', n: 'Climber', d: 'Moved up a rung', t: () => Object.values(S.levels).some((v, i) => v > (S.quizLevels ? Object.values(S.quizLevels)[i] : 0)) },
    { id: 'pushup', e: '💪', n: 'Real push-up', d: 'Reached the full push-up', t: () => (S.levels.push ?? 0) >= 4 },
    { id: 'pullup', e: '🦍', n: 'Pull-up', d: 'Reached the strict pull-up', t: () => (S.levels.pull ?? 0) >= 8 },
    { id: 'toes', e: '🦶', n: 'Toe toucher', d: 'Reached the standing toe touch', t: () => (S.levels.hams ?? 0) >= 2 },
    { id: 'pistol', e: '🔫', n: 'Pistol', d: 'Reached the pistol squat', t: () => (S.levels.squat ?? 0) >= 9 },
    { id: 'skill', e: '✨', n: 'Skill work', d: 'Unlocked a skill ladder', t: () => ['lsit', 'lever', 'planche', 'muscleup'].some(unlocked) },
    { id: 'hundred', e: '💯', n: 'Hundred', d: '100 sessions', t: () => S.history.filter(x => x.type === 'session').length >= 100 },
  ];
  function checkBadges() { const got = []; for (const b of BADGES) if (!S.badges.includes(b.id) && b.t()) { S.badges.push(b.id); got.push(b); } return got; }

  // ---------------- UI helpers ----------------
  const root = $('#app');
  const figs = [];
  function mountFig(el, spec, opts) { const m = Figure.mount(el, spec, opts); figs.push(m); return m; }
  function killFigs() { while (figs.length) figs.pop().stop(); }
  let toastT; function toast(msg) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2800); }
  const ICON = { today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18M8 15l3 3 5-6"/></svg>', ladders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10"/></svg>', progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V9M10 19V4M16 19v-8M22 19H2"/></svg>', settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>' };
  const LOGO = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M9 4v24M23 4v24M9 10h14M9 17h14M9 24h14"/></svg>';
  function tabs(on) { return `<nav class="tabs">${[['today', 'Today'], ['ladders', 'Ladders'], ['progress', 'Progress'], ['settings', 'Settings']].map(([id, l]) => `<a href="#${id}" class="${on === id ? 'on' : ''}">${ICON[id]}${l}</a>`).join('')}</nav>`; }
  function top(title) { return `<div class="topbar"><a class="brand" href="#today">${LOGO} Rungs</a><span class="mut small">${h(title || '')}</span></div>`; }
  const exLink = id => (typeof LINK === 'function' ? LINK('exercises/' + id + '/') : '#');

  // ---------------- confetti ----------------
  function confetti(big) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c); const ctx = c.getContext('2d'); const W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio;
    const cols = ['#ff6a2b', '#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#ffffff']; const N = big ? 220 : 120;
    const ps = Array.from({ length: N }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 18 * devicePixelRatio, vy: (-10 - Math.random() * 12) * devicePixelRatio, g: .45 * devicePixelRatio, r: (4 + Math.random() * 6) * devicePixelRatio, c: cols[Math.random() * cols.length | 0], a: Math.random() * 6.3, va: (Math.random() - .5) * .3, life: 1 }));
    let t0 = performance.now(); (function tick(now) { const dt = Math.min(2, (now - t0) / 16.7); t0 = now; ctx.clearRect(0, 0, W, H); let alive = 0;
      for (const p of ps) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .99; p.a += p.va; p.life -= .004 * dt; if (p.life <= 0 || p.y > H + 20) continue; alive++; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); }
      if (alive) requestAnimationFrame(tick); else c.remove(); })(t0);
  }

  // ---------------- rest timer ----------------
  let timer = null;
  function startTimer(sec) { stopTimer(); const el = document.createElement('div'); el.className = 'timer'; el.innerHTML = `<span>Rest <b class="tnum" id="tv">${sec}</b>s</span><button type="button" id="tskip">Skip</button>`; document.body.appendChild(el); let left = sec;
    const iv = setInterval(() => { left--; const v = $('#tv'); if (v) v.textContent = left; if (left <= 0) { stopTimer(); try { navigator.vibrate && navigator.vibrate([80, 60, 80]); } catch (e) { } beep(); toast('Go.'); } }, 1000); timer = { el, iv }; $('#tskip').onclick = stopTimer; }
  function stopTimer() { if (timer) { clearInterval(timer.iv); timer.el.remove(); timer = null; } }
  let actx; function beep() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; g.gain.value = .0001; o.connect(g); g.connect(actx.destination); o.start(); g.gain.exponentialRampToValueAtTime(.2, actx.currentTime + .02); g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + .35); o.stop(actx.currentTime + .4); } catch (e) { } }

  // ---------------- screens ----------------
  function render() {
    killFigs(); stopTimer(); const hash = (location.hash || '#today').slice(1);
    if (!S) return renderWelcome();
    if (!S.quiz) return renderQuiz();
    idleAdjust();
    if (hash.startsWith('ex-')) return renderExercise(hash.slice(3));
    if (hash === 'ladders') return renderLadders();
    if (hash === 'progress') return renderProgress();
    if (hash === 'settings') return renderSettings();
    if (hash === 'quiz') return renderQuiz(true);
    if (hash === 'plan') return renderPlan();
    if (hash.startsWith('ladder-')) return renderLadder(hash.slice(7));
    return renderToday();
  }

  function renderWelcome() {
    root.innerHTML = `<div class="screen"><div class="topbar"><span class="brand">${LOGO} Rungs</span></div>
      <h1>Climb from toe touches to pull-ups, one rung at a time.</h1>
      <p class="mut">A bodyweight program that starts where you actually are, shows you every move, and only gets harder when you have earned it. Free, no account, lives on this phone.</p>
      <div class="card stack"><label for="nm">What should we call you?</label><input type="text" id="nm" placeholder="First name" autocomplete="given-name" maxlength="24">
        <button class="btn primary block" id="go">Start the 2-minute quiz</button></div>
      <p class="tiny" style="margin-top:14px">Not medical advice. If you have a condition or an injury, check with someone who knows your body before you start. Stop anything that causes sharp pain.</p></div>`;
    const go = () => { const n = $('#nm').value.trim(); if (!n) { $('#nm').focus(); return; } S = fresh(n); save(); location.hash = '#quiz'; render(); };
    $('#go').onclick = go; $('#nm').onkeydown = e => { if (e.key === 'Enter') go(); };
  }

  function renderQuiz(retake) {
    const qs = QUIZ.filter(q => q.id !== 'name'); let i = 0; const a = Object.assign({}, S.quiz || {});
    root.innerHTML = `<div class="screen quiz"><div class="topbar"><span class="brand">${LOGO} Rungs</span><span class="mut small" id="qn"></span></div><div class="progressbar"><i id="pb" style="width:0"></i></div><div id="q" style="margin-top:16px"></div></div>`;
    function show() { const q = qs[i]; $('#qn').textContent = `${i + 1} of ${qs.length}`; $('#pb').style.width = ((i) / qs.length * 100) + '%';
      const many = q.type === 'many'; const cur = a[q.id] ?? (many ? [] : null);
      $('#q').innerHTML = `<h2>${h(q.q)}</h2>${q.hint ? `<p class="mut small">${h(q.hint)}</p>` : ''}<div class="choices">${q.opts.map(([v, l, ico]) => `<label class="choice ${many ? cur.includes(v) : cur === v ? 'on' : ''}"><input type="${many ? 'checkbox' : 'radio'}" name="q" value="${v}" ${many ? cur.includes(v) : cur === v ? 'checked' : ''}>${ico ? `<span class="ico">${ico}</span>` : ''}<span>${h(l)}</span></label>`).join('')}</div>
        <div class="row" style="margin-top:16px"><button class="btn ghost" id="back" ${i === 0 ? 'disabled' : ''}>Back</button><span class="grow"></span><button class="btn primary" id="next">${i === qs.length - 1 ? 'Build my plan' : 'Next'}</button></div>`;
      $('#q').querySelectorAll('input').forEach(inp => inp.addEventListener('change', () => { if (many) { let v = [...$('#q').querySelectorAll('input:checked')].map(x => x.value); if (inp.value === 'none' && inp.checked) v = ['none']; else v = v.filter(x => x !== 'none'); a[q.id] = v; $('#q').querySelectorAll('.choice').forEach(c => c.classList.toggle('on', v.includes(c.querySelector('input').value))); $('#q').querySelectorAll('input').forEach(x => x.checked = v.includes(x.value)); } else { a[q.id] = inp.value; $('#q').querySelectorAll('.choice').forEach(c => c.classList.toggle('on', c.querySelector('input').checked)); if (i < qs.length - 1) setTimeout(() => { i++; show(); }, 180); } }));
      $('#back').onclick = () => { i--; show(); }; $('#next').onclick = () => { if (a[q.id] == null || (many && !a[q.id].length)) { toast('Pick one to continue.'); return; } if (i < qs.length - 1) { i++; show(); } else finish(); }; window.scrollTo(0, 0); }
    function finish() { S.quiz = a; S.settings.days = +a.days; S.settings.minutes = +a.minutes; S.settings.equip = (a.equip || []).filter(x => x !== 'none'); S.settings.pain = (a.pain || []).filter(x => x !== 'none');
      const L = placeLevels(a); if (!retake) { S.levels = L; S.quizLevels = Object.assign({}, L); S.prog = {}; } else { for (const k in L) { if (!(k in S.levels)) S.levels[k] = L[k]; const cap = capFor(k); if (S.levels[k] > cap) { S.levels[k] = cap; } } const painChains = { knees: ['squat', 'hinge'], back: ['hinge', 'core'], shoulders: ['push', 'pull'] }; for (const p of S.settings.pain) for (const k of painChains[p] || []) if (S.levels[k] > L[k]) { S.levels[k] = L[k]; delete S.prog[curEx(k).id]; } S.session = null; }
      save(); location.hash = '#plan'; render(); }
    show();
  }

  function renderPlan() {
    const strength = ['push', 'pull', 'squat', 'hinge', 'core', 'side'];
    root.innerHTML = `<div class="screen">${top('Your plan')}<h1>Here is where you start, ${h(S.name)}.</h1>
      <p class="mut">Each ladder has a rung you begin on. Hit the target twice and you move up. Miss badly and we ease off. Nothing moves without you earning it.</p>
      <div class="stack">${strength.map(c => { const ex = curEx(c); const t = target(ex); return `<a class="rung cur" href="#ex-${ex.id}"><span class="n">${chainEx(c).indexOf(ex) + 1}</span><span class="grow"><span class="tiny">${h(CH[c].name)} · rung ${chainEx(c).indexOf(ex) + 1} of ${chainEx(c).length}</span><br><span class="name">${h(ex.name)}</span></span><span class="tiny tnum">${fmtTarget(ex, t)}</span></a>`; }).join('')}</div>
      <div class="card" style="margin-top:14px"><h3>Your week</h3><p class="small mut">${S.settings.days} sessions of about ${S.settings.minutes} minutes, alternating between an A day (push, squat, core) and a B day (pull, hinge, side core). Flexibility rides along at the end. Rest days get a five-minute mobility flow if you want it.</p>
      ${S.settings.pain.length ? `<div class="notice">Because you mentioned ${S.settings.pain.join(' and ')}: ${painNote(S.settings.pain)}</div>` : ''}</div>
      <button class="btn primary block" style="margin-top:16px" id="plango">Let's go</button></div>`;
    $('#plango').onclick = () => { location.hash = '#today'; render(); };
  }
  function painNote(p) { const n = []; if (p.includes('knees')) n.push('you start at the box squat and only go as deep as is pain-free; the shrimp squat stays capped while knees are flagged'); if (p.includes('back')) n.push('the hinge and core ladders start at the very bottom to teach a flat back first, and the loaded-flexion rungs (Jefferson curl, dragon flag) stay capped while back is flagged'); if (p.includes('shoulders')) n.push('push and pull start light, and the overhead and dip ladders stay locked while shoulders are flagged'); if (p.includes('wrists')) n.push('do push-ups on your fists or on push-up handles, keep wrist rocks in every warm-up, and the planche ladder stays locked while wrists are flagged'); return n.join('; ') + '.'; }

  function renderToday() {
    const ses = S.session && S.session.date === today() ? S.session : null;
    const st = streak(); const dots = weekDots();
    let body = '';
    if (ses) body = sessionHTML(ses);
    else if (doneToday()) body = `<div class="card acc"><h2 style="margin:0">Done for today. 🎉</h2><p class="mut" style="margin:6px 0 0">Rest, eat, sleep. Tomorrow is ${scheduledTomorrow() ? 'a session day' : 'a rest day'}.</p></div>${restFlowHTML(true)}`;
    else { const kind = nextKind(); const first = !S.history.some(x => x.type === 'session'); const sched = scheduledToday() || first;
      body = `<div class="card"><h2 style="margin:0 0 4px">${first ? 'Ready for your first session?' : sched ? 'Today is a session day.' : 'Today is a rest day.'}</h2><p class="mut small">${first ? `It is an <b>A day</b>: push, squat, core, and a stretch. About ${S.settings.minutes} minutes. Go easy; the point today is learning the moves.` : sched ? `Next up is a <b>${kind} day</b>: ${kind === 'A' ? 'push, squat, core' : 'pull, hinge, side core'}. About ${S.settings.minutes} minutes.` : `You can train anyway if you feel good, or do the five-minute mobility flow. Consistency beats intensity.`}</p>
        <div class="row"><button class="btn primary grow" id="start">Start today's ${kind} session</button></div></div>${sched ? '' : restFlowHTML(false)}`; }
    root.innerHTML = `<div class="screen">${top('')}<div class="row" style="justify-content:space-between;margin-bottom:10px"><div><h1 style="margin:0">${greeting()}, ${h(S.name)}.</h1><span class="mut small">${st ? `🔥 ${st}-day streak` : 'Start a streak today'}</span></div><div class="weekdots">${dots.map(d => `<span class="${d.done ? 'done' : ''} ${d.today ? 'today' : ''} ${d.plan && !d.done ? 'plan' : ''}">${d.done ? '✓' : d.l}</span>`).join('')}</div></div>${body}</div>${tabs('today')}`;
    if ($('#start')) $('#start').onclick = () => { S.session = buildSession(nextKind()); save(); render(); window.scrollTo(0, 0); };
    if (ses) bindSession(ses);
    bindRest();
  }
  function greeting() { const hr = new Date().getHours(); return hr < 12 ? 'Morning' : hr < 18 ? 'Afternoon' : 'Evening'; }
  function scheduledTomorrow() { const d = (new Date().getDay() + 1) % 7; const map = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5] }[+S.settings.days] || [1, 3, 5]; return map.includes(d); }
  const REST_FLOW = ['cat-cow-warm', 'hip-flexor-cool', 'open-book-cool', 'hamstring-cool', 'child-cool'];
  function restFlowHTML(after) { const done = S.history.some(x => x.date === today() && x.type === 'rest'); return `<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Five-minute mobility flow</h3>${done ? '<span class="pill ok">done</span>' : ''}</div><p class="small mut">${after ? 'Optional. Loosens what you just worked.' : 'Keeps the streak alive on a rest day and makes tomorrow\'s session better.'}</p>
    <div class="stack" id="rest">${REST_FLOW.map(id => { const m = MOB[id]; return `<div class="exitem" data-m="${id}"><div class="head"><div class="check"></div><div class="t"><b>${h(m.name)}</b><span>${h(m.dose)}</span></div></div><div class="body"><div class="figbox" data-fig="${id}"></div><p class="small">${h(m.setup)}</p></div></div>`; }).join('')}</div>
    ${done ? '' : `<button class="btn block" id="restdone" style="margin-top:10px">Mark the flow done</button>`}</div>`; }
  function bindRest() { const r = $('#rest'); if (!r) return; r.querySelectorAll('.exitem').forEach(it => { it.querySelector('.head').onclick = () => { const open = it.classList.toggle('open'); it.classList.toggle('done', open || it.classList.contains('done')); const fb = it.querySelector('[data-fig]'); if (open && !fb.dataset.on) { fb.dataset.on = 1; mountFig(fb, MOB[fb.dataset.fig].fig); } }; });
    const b = $('#restdone'); if (b) b.onclick = () => { S.history.push({ type: 'rest', date: today() }); const nb = checkBadges(); save(); confetti(false); toast('Flow done. Streak kept.'); nb.forEach(x => setTimeout(() => toast(x.e + ' Badge: ' + x.n), 1200)); render(); }; }

  function sessionHTML(ses) {
    const item = (id, i, group) => { const m = MOB[id]; return `<div class="exitem ${ses[group][i].done ? 'done' : ''}" data-g="${group}" data-i="${i}"><div class="head"><div class="check">${ses[group][i].done ? '✓' : ''}</div><div class="t"><b>${h(m.name)}</b><span>${h(m.dose)}</span></div></div><div class="body"><div class="figbox" data-fig="${id}"></div><p class="small">${h(m.setup)}</p></div></div>`; };
    const main = ses.main.map((it, i) => { const ex = EX[it.ex]; const t = it.t; const need = equipOk(ex);
      return `<div class="exitem ${it.done ? 'done' : ''}" data-g="main" data-i="${i}"><div class="head"><div class="check">${it.done ? '✓' : ''}</div><div class="t"><b>${h(ex.name)}</b><span>${h(CH[ex.chain].name)} · rung ${chainEx(ex.chain).indexOf(ex) + 1} · target ${fmtTarget(ex, t)}</span></div></div>
        <div class="body"><div class="figbox" data-ex="${ex.id}"></div>${ex.warn ? `<div class="notice" style="margin-top:8px">⚠️ ${h(ex.warn)}</div>` : ''}${need ? `<div class="notice">This rung needs ${need}. Log what you can, or open Settings to update your equipment.</div>` : ''}
        <ol class="cards" style="margin-top:10px">${ex.steps.slice(0, 3).map(s => `<li>${h(s)}</li>`).join('')}</ol><details class="sec" style="margin:8px 0"><summary style="font-size:14px;min-height:40px;padding:8px 12px">Setup, tempo and mistakes</summary><div class="in" style="padding:0 12px 10px"><p class="small">${h(ex.setup)}</p><ul class="cue">${ex.mistakes.map(s => `<li>${h(s)}</li>`).join('')}</ul><p class="tiny" style="margin:8px 0 0">${h(ex.tempo)} ${h(ex.breathe)}</p></div></details>
        <h4>Log your sets</h4><div class="sets">${it.sets.map((v, si) => `<div class="set ${v !== null && v >= t.reps ? 'ok' : ''}" data-s="${si}"><span class="lab">Set ${si + 1}</span><button type="button" data-d="-1" aria-label="fewer">−</button><span class="v tnum">${v === null ? t.reps : v}${unitOf(ex)}</span><button type="button" data-d="1" aria-label="more">+</button><button type="button" class="log" aria-label="log set" style="background:${v !== null ? 'var(--ok)' : 'var(--acc)'};color:#fff">${v !== null ? '✓' : '✓'}</button></div>`).join('')}</div>
        <p class="tiny">${perSide(ex) ? 'Count per side. ' : ''}Tap ✓ after each set to start the rest timer. Adjust the number first if you got more or fewer. <a href="#ex-${ex.id}">Full instructions</a></p></div></div>`; }).join('');
    return `<h4>Warm-up</h4><div class="stack" id="warm">${ses.warm.map((w, i) => item(w.id, i, 'warm')).join('')}</div>
      <h4 style="margin-top:16px">Main set · ${ses.kind} day</h4><div class="stack" id="main">${main}</div>
      <h4 style="margin-top:16px">Cool-down</h4><div class="stack" id="cool">${ses.cool.map((w, i) => item(w.id, i, 'cool')).join('')}</div>
      <div class="row" style="margin-top:18px"><button class="btn ghost small" id="abandon">Discard session</button><span class="grow"></span><button class="btn primary" id="finish">Finish session</button></div>`;
  }
  function bindSession(ses) {
    root.querySelectorAll('.exitem[data-g]').forEach(el => { const g = el.dataset.g, i = +el.dataset.i; const head = el.querySelector('.head');
      head.onclick = (e) => { if (g !== 'main') { ses[g][i].done = !ses[g][i].done; el.classList.toggle('done', ses[g][i].done); el.querySelector('.check').textContent = ses[g][i].done ? '✓' : ''; if (ses[g][i].done && !el.classList.contains('open')) { } save(); }
        const open = el.classList.toggle('open'); const fb = el.querySelector('[data-fig],[data-ex]'); if (open && fb && !fb.dataset.on) { fb.dataset.on = 1; mountFig(fb, fb.dataset.ex ? EX[fb.dataset.ex].fig : MOB[fb.dataset.fig].fig); } };
      if (g === 'main') { const it = ses.main[i]; const ex = EX[it.ex]; el.querySelectorAll('.set').forEach(sd => { const si = +sd.dataset.s; const v = sd.querySelector('.v'); const cur = () => parseInt(v.textContent, 10);
        sd.querySelectorAll('button[data-d]').forEach(b => b.onclick = () => { const n = Math.max(0, cur() + +b.dataset.d); v.textContent = n + unitOf(ex); if (it.sets[si] !== null) { it.sets[si] = n; sd.classList.toggle('ok', n >= it.t.reps); save(); } });
        sd.querySelector('.log').onclick = () => { it.sets[si] = cur(); sd.classList.toggle('ok', it.sets[si] >= it.t.reps); sd.querySelector('.log').style.background = 'var(--ok)'; it.done = it.sets.every(x => x !== null); el.classList.toggle('done', it.done); el.querySelector('.check').textContent = it.done ? '✓' : ''; save();
          const last = si === it.sets.length - 1; if (!last || true) startTimer(ex.kind === 'hold' || ex.kind === 'sidehold' ? 45 : (ex.level === 'beginner' ? 60 : 90)); if (it.done) { stopTimer(); toast('Nice. ' + ex.name + ' done.'); } }; }); } });
    $('#finish').onclick = () => { const logged = ses.main.filter(it => it.sets.some(v => v !== null)).length; if (!logged) { toast('Log at least one set first.'); return; } finish(); };
    $('#abandon').onclick = (e) => armConfirm(e.currentTarget, 'Tap again to discard', () => { S.session = null; save(); render(); });
    function finish() { const { entry, ups, downs, notes, newBadges } = completeSession(); confetti(true); renderSummary(entry, ups, newBadges, downs, notes); }
  }
  // Two-tap confirmation (the viewer may block window.confirm): first tap arms the button for 4 s.
  function armConfirm(btn, label, fn) { if (btn.dataset.armed) { delete btn.dataset.armed; fn(); return; } const old = btn.textContent; btn.dataset.armed = '1'; btn.textContent = label; btn.style.color = 'var(--bad)'; setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = old; btn.style.color = ''; } }, 4000); }
  function renderSummary(entry, ups, badges, downs = [], notes = []) {
    const n = S.history.filter(x => x.type === 'session').length; const st = streak();
    root.innerHTML = `<div class="screen">${top('')}<div class="card acc"><div class="hero-n">${n}</div><div>sessions done${st > 1 ? ` · ${st}-day streak` : ''}</div></div>
      <div class="stack" style="margin-top:12px">${entry.results.map(r => { const ex = EX[r.ex]; return `<div class="card row"><div class="grow"><b style="font-family:var(--font-display)">${h(ex.name)}</b><br><span class="small mut tnum">${r.sets.map(v => v === null ? '–' : v + unitOf(ex)).join(' · ')} vs target ${r.t.reps}${unitOf(ex)}</span></div><span class="pill ${r.hit ? 'ok' : ''}">${r.hit ? 'hit' : 'logged'}</span></div>`; }).join('')}
      ${ups.map(u => `<div class="card" style="border-color:var(--acc)"><span class="pill acc">New rung</span><h3 style="margin:8px 0 2px">${h(u.from.name)} → ${h(u.to.name)}</h3><p class="small mut" style="margin:0">You hit the full target twice. Next ${CH[u.to.chain].name} session starts on the new rung. <a href="#ex-${u.to.id}">See how to do it</a>.</p></div>`).join('')}
      ${downs.map(u => `<div class="card"><span class="pill">Stepping back</span><h3 style="margin:8px 0 2px">${h(u.from.name)} → ${h(u.to.name)}</h3><p class="small mut" style="margin:0">Three sessions below the starting target. The rung below is where this strength gets built; you will be back.</p></div>`).join('')}
      ${notes.map(n => `<div class="notice">${h(n)}</div>`).join('')}
      ${badges.map(b => `<div class="card row"><span style="font-size:30px">${b.e}</span><div><b>Badge: ${h(b.n)}</b><br><span class="small mut">${h(b.d)}</span></div></div>`).join('')}
      <p class="small mut">${entry.results.every(r => r.hit) ? 'Every target hit. Same again next time means a step up.' : 'Not every target hit, and that is fine. Same rung next time; the numbers creep up when they are ready.'}</p>
      <button class="btn primary block" id="sumdone">Done</button></div></div>${tabs('today')}`;
    $('#sumdone').onclick = () => { location.hash = '#today'; render(); };
    window.scrollTo(0, 0);
  }

  function renderLadders() {
    const groups = [['strength', 'Strength ladders'], ['flex', 'Flexibility ladders'], ['skill', 'Skill ladders']];
    root.innerHTML = `<div class="screen">${top('Ladders')}<h1>Every ladder, every rung.</h1><p class="mut small">Tap a ladder to see all its rungs and where you are. Locked ladders open when the ladders they depend on reach a certain rung.</p>
      ${groups.map(([g, title]) => `<h4 style="margin-top:14px">${title}</h4><div class="stack">${LIB.chains.filter(c => c.group === g).map(c => { const list = chainEx(c.id); const lv = Math.min(S.levels[c.id] ?? 0, list.length - 1); const un = unlocked(c.id); const ex = list[lv];
        return `<a class="card" href="#ladder-${c.id}" style="text-decoration:none;color:inherit;display:block"><div class="row" style="justify-content:space-between"><b style="font-family:var(--font-display);font-size:17px">${h(c.name)}</b>${un ? `<span class="tiny">rung ${lv + 1} of ${list.length}</span>` : `<span class="pill lock">🔒 locked</span>`}</div>
          <div class="chainbar" style="margin:8px 0">${list.map((e, i) => `<i class="${i < lv && un ? 'done' : i === lv && un ? 'cur' : ''}"></i>`).join('')}</div><span class="small mut">${un ? 'Now: ' + h(ex.name) : 'Locked: ' + h(lockReason(c.id))}</span></a>`; }).join('')}</div>`).join('')}</div>${tabs('ladders')}`;
  }
  function renderLadder(cid) {
    const c = CH[cid]; if (!c) { location.hash = '#ladders'; return; } const list = chainEx(cid); const lv = Math.min(S.levels[cid] ?? 0, list.length - 1); const un = unlocked(cid);
    root.innerHTML = `<div class="screen">${top('')}<a href="#ladders" class="small mut">← Ladders</a><h1>${h(c.name)}</h1><p class="mut">${h(c.blurb)}</p>${un ? '' : `<div class="notice">Locked: ${h(lockReason(cid))}.</div>`}${c.equipNote ? `<div class="notice" style="margin-top:8px">${h(c.equipNote)}</div>` : ''}
      <div class="ladder" style="margin-top:12px">${list.map((e, i) => { const need = equipOk(e); return `<a class="rung ${un && i < lv ? 'done' : ''} ${un && i === lv ? 'cur' : ''} ${!un ? 'locked' : ''}" href="#ex-${e.id}"><span class="n">${i + 1}</span><span class="name">${h(e.name)}</span><span class="tiny">${e.level}${need ? ' · needs ' + need.split(' ')[0] + ' ' + need.split(' ')[1] : ''}</span></a>`; }).join('')}</div></div>${tabs('ladders')}`;
  }

  function renderExercise(id) {
    const ex = EX[id]; if (!ex) { location.hash = '#ladders'; return; } const list = chainEx(ex.chain); const i = list.indexOf(ex); const lv = Math.min(S.levels[ex.chain] ?? 0, list.length - 1); const isCur = i === lv; const prev = list[i - 1], next = list[i + 1]; const t = target(ex); const p = S.prog[ex.id];
    root.innerHTML = `<div class="screen">${top('')}<a href="#ladder-${ex.chain}" class="small mut">← ${h(CH[ex.chain].name)} ladder</a><h1 style="margin-top:6px">${h(ex.name)}</h1>
      <div class="row" style="margin-bottom:10px"><span class="pill">${h(CH[ex.chain].short)} · rung ${i + 1} of ${list.length}</span><span class="pill">${ex.level}</span>${isCur ? '<span class="pill acc">your rung</span>' : i < lv ? '<span class="pill ok">climbed</span>' : ''}</div>
      <div class="figbox big" id="fig"></div><div class="row" style="justify-content:space-between;margin-top:6px"><span class="small mut">${h(ex.builds)}</span><button class="btn ghost small" id="toggle">Key positions</button></div>${ex.warn ? `<div class="notice" style="margin-bottom:10px">⚠️ ${h(ex.warn)}</div>` : ''}
      <div class="std"><div><b class="tnum">${ex.start.sets} × ${ex.start.reps}${unitOf(ex)}</b><span>start here${perSide(ex) ? ', each side' : ''}</span></div><div><b class="tnum">${ex.goal.sets} × ${ex.goal.reps}${unitOf(ex)}</b><span>hit this twice to move up</span></div></div>
      ${isCur ? `<p class="small mut" style="margin-top:8px">Your next target: <b class="tnum">${fmtTarget(ex, t)}</b>${t.atGoal ? ` · at goal, ${2 - t.wins} more clean session${2 - t.wins === 1 ? '' : 's'} to climb` : ''}.</p>` : ''}
      <details class="sec" open><summary>How to do it</summary><div class="in"><p class="small mut">${h(ex.setup)}</p><ol class="cards">${ex.steps.map(s => `<li>${h(s)}</li>`).join('')}</ol><p class="tiny" style="margin-top:10px">${h(ex.tempo)} ${h(ex.breathe)}</p></div></details>
      <details class="sec"><summary>Watch out for</summary><div class="in"><ul class="cue">${ex.mistakes.map(s => `<li>${h(s)}</li>`).join('')}</ul><p class="small" style="margin-top:10px"><b>Too hard?</b> ${h(ex.easier)}</p></div></details>
      <div class="prevnext" style="margin-top:14px">${prev ? `<a href="#ex-${prev.id}"><span>Easier rung</span><b>${h(prev.name)}</b></a>` : '<span></span>'}${next ? `<a href="#ex-${next.id}"><span>Next rung</span><b>${h(next.name)}</b></a>` : ''}</div>
      ${!isCur && unlocked(ex.chain) && i <= capFor(ex.chain) ? `<button class="btn block" style="margin-top:14px" id="setcur">Make this my current ${h(CH[ex.chain].short)} rung</button>` : ''}
      <p class="tiny" style="margin-top:14px"><a href="${exLink(ex.id)}">Open the full page for this exercise</a></p></div>${tabs('ladders')}`;
    let strip = false; const fb = $('#fig'); mountFig(fb, ex.fig, { label: ex.name });
    $('#toggle').onclick = () => { strip = !strip; killFigs(); fb.classList.toggle('strip', strip); if (strip) Figure.strip(fb, ex.fig, { label: ex.name }); else mountFig(fb, ex.fig, { label: ex.name }); $('#toggle').textContent = strip ? 'Animation' : 'Key positions'; };
    if ($('#setcur')) $('#setcur').onclick = () => { S.levels[ex.chain] = i; delete S.prog[ex.id]; if (S.session) S.session = null; save(); toast('Set. Next session uses ' + ex.name + '.'); render(); };
    window.scrollTo(0, 0);
  }

  function renderProgress() {
    const sessions = S.history.filter(x => x.type === 'session'); const st = streak(); const mins = sessions.reduce((a, x) => a + (x.minutes || 0), 0);
    const climbed = LIB.chains.reduce((a, c) => a + Math.max(0, (S.levels[c.id] ?? 0) - (S.quizLevels?.[c.id] ?? 0)), 0);
    const last = sessions.slice(-8).reverse();
    root.innerHTML = `<div class="screen">${top('Progress')}<h1>Progress</h1>
      <div class="card row" style="justify-content:space-around"><div class="stat"><b class="tnum">${sessions.length}</b><span>sessions</span></div><div class="stat"><b class="tnum">${st}</b><span>day streak</span></div><div class="stat"><b class="tnum">${climbed}</b><span>rungs climbed</span></div><div class="stat"><b class="tnum">${Math.round(mins / 60 * 10) / 10}</b><span>hours</span></div></div>
      <h4 style="margin-top:16px">Where you are</h4><div class="stack">${LIB.chains.filter(c => unlocked(c.id)).map(c => { const list = chainEx(c.id); const lv = Math.min(S.levels[c.id] ?? 0, list.length - 1); return `<a class="card" href="#ladder-${c.id}" style="text-decoration:none;color:inherit;display:block;padding:12px 14px"><div class="row" style="justify-content:space-between"><b style="font-family:var(--font-display)">${h(c.name)}</b><span class="tiny">${lv + 1}/${list.length}</span></div><div class="chainbar" style="margin:6px 0 4px">${list.map((e, i) => `<i class="${i < lv ? 'done' : i === lv ? 'cur' : ''}"></i>`).join('')}</div><span class="small mut">${h(list[lv].name)}</span></a>`; }).join('')}</div>
      <h4 style="margin-top:16px">Badges</h4><div class="badges">${BADGES.map(b => `<div class="badge ${S.badges.includes(b.id) ? '' : 'off'}"><div class="e">${b.e}</div><b>${h(b.n)}</b><br><span class="tiny">${h(b.d)}</span></div>`).join('')}</div>
      <h4 style="margin-top:16px">Recent sessions</h4><div class="stack">${last.length ? last.map(s => `<div class="card" style="padding:10px 14px"><div class="row" style="justify-content:space-between"><b class="tnum">${s.date}</b><span class="tiny">${s.kind} day · ${s.minutes || 0} min</span></div><span class="small mut">${s.results.map(r => `${EX[r.ex]?.name || r.ex} ${r.sets.filter(v => v !== null).join('/')}${r.hit ? ' ✓' : ''}`).join(' · ')}</span></div>`).join('') : '<p class="mut small">No sessions yet. Today is a good day.</p>'}</div></div>${tabs('progress')}`;
  }

  function renderSettings() {
    const s = S.settings; const eq = ['table', 'bar', 'freebar', 'bars', 'rings']; const eqL = { table: 'Sturdy table', bar: 'Doorway pull-up bar', freebar: 'Bar you can get on top of', bars: 'Dip bars / counter corner', rings: 'Rings' };
    root.innerHTML = `<div class="screen">${top('Settings')}<h1>Settings</h1><div class="stack">
      <div class="card stack"><label for="nm">Name</label><input type="text" id="nm" value="${h(S.name)}" maxlength="24">
        <label>Days per week</label><div class="choices cols2">${[2, 3, 4].map(d => `<label class="choice ${s.days == d ? 'on' : ''}"><input type="radio" name="days" value="${d}" ${s.days == d ? 'checked' : ''}><span>${d} days</span></label>`).join('')}</div>
        <label>Minutes per session</label><div class="choices cols2">${[15, 25, 40].map(d => `<label class="choice ${s.minutes == d ? 'on' : ''}"><input type="radio" name="minutes" value="${d}" ${s.minutes == d ? 'checked' : ''}><span>${d} min</span></label>`).join('')}</div>
        <label>Equipment</label><div class="choices cols2">${eq.map(e => `<label class="choice ${s.equip.includes(e) ? 'on' : ''}"><input type="checkbox" name="equip" value="${e}" ${s.equip.includes(e) ? 'checked' : ''}><span>${eqL[e]}</span></label>`).join('')}</div>
        <label>Being careful with</label><div class="choices cols2">${['knees', 'back', 'shoulders', 'wrists'].map(e => `<label class="choice ${s.pain.includes(e) ? 'on' : ''}"><input type="checkbox" name="pain" value="${e}" ${s.pain.includes(e) ? 'checked' : ''}><span>${e[0].toUpperCase() + e.slice(1)}</span></label>`).join('')}</div><p class="tiny" style="margin:0">Flagging a joint locks the ladders that load it most and caps a few advanced rungs. Unflag it when it has settled.</p>
        <button class="btn primary" id="savebtn">Save</button></div>
      <div class="card stack"><h3 style="margin:0">Theme</h3><div class="choices cols2">${[['', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<label class="choice ${(localStorage.getItem('rungs.theme') || '') === v ? 'on' : ''}"><input type="radio" name="theme" value="${v}" ${(localStorage.getItem('rungs.theme') || '') === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
      <div class="card stack"><h3 style="margin:0">Your data</h3><p class="small mut" style="margin:0">Everything lives in this browser. Export a backup before switching phones.</p><div class="row"><button class="btn small" id="exp">Export backup</button><button class="btn small" id="imp">Import backup</button><input type="file" id="impf" accept="application/json" hidden></div>
        <a class="btn small ghost" href="#quiz">Retake the quiz</a><button class="btn small ghost" id="reset" style="color:var(--bad)">Erase everything</button></div>
      <p class="tiny">Rungs is not medical advice. Progressions are conservative by design, but you know your body. Sharp pain means stop. <a href="${typeof LINK === 'function' ? LINK('method/') : '#'}">How the method works</a> · <a href="${typeof LINK === 'function' ? LINK('about/') : '#'}">About</a></p></div></div>${tabs('settings')}`;
    root.querySelectorAll('.choice input').forEach(inp => inp.addEventListener('change', () => { const grp = inp.name; root.querySelectorAll(`input[name=${grp}]`).forEach(x => x.closest('.choice').classList.toggle('on', x.checked)); if (grp === 'theme') { try { localStorage.setItem('rungs.theme', inp.value); } catch (e) { } applyTheme(); } }));
    $('#savebtn').onclick = () => { S.name = $('#nm').value.trim() || S.name; s.days = +root.querySelector('input[name=days]:checked').value; s.minutes = +root.querySelector('input[name=minutes]:checked').value; s.equip = [...root.querySelectorAll('input[name=equip]:checked')].map(x => x.value); s.pain = [...root.querySelectorAll('input[name=pain]:checked')].map(x => x.value); for (const c of LIB.chains) { const cap = capFor(c.id); if ((S.levels[c.id] ?? 0) > cap) S.levels[c.id] = cap; } if (S.session) S.session = null; save(); toast('Saved.'); };
    $('#exp').onclick = () => { const blob = new Blob([JSON.stringify(S)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rungs-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => { try { navigator.clipboard && navigator.clipboard.writeText(JSON.stringify(S)); toast('Downloaded, and copied to the clipboard as a fallback.'); } catch (e) { } }, 300); };
    $('#imp').onclick = () => $('#impf').click(); $('#impf').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const j = JSON.parse(r.result); if (!j || j.v !== 1 || !j.name) throw 0; S = j; save(); toast('Imported.'); location.hash = '#today'; render(); } catch (err) { toast('That file does not look like a Rungs backup.'); } }; r.readAsText(f); };
    $('#reset').onclick = (e) => armConfirm(e.currentTarget, 'Tap again to erase everything', () => { try { localStorage.removeItem(KEY); } catch (e) { } S = null; location.hash = ''; render(); });
  }
  function applyTheme() { let t = ''; try { t = localStorage.getItem('rungs.theme') || ''; } catch (e) { } if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme'); }

  applyTheme(); window.addEventListener('hashchange', render); render();
  window.Rungs = { get state() { return S; }, render, placeLevels, buildSession, target, completeSession, equipOk, lockReason, capFor, reset() { S = null; try { localStorage.removeItem(KEY); } catch (e) { } render(); }, load(j) { S = j; save(); render(); } };
})();
