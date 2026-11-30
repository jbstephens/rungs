// Engine test: progression to the next rung after two sessions at goal, idle back-off, equipment gating. Plus dark-mode screenshots.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const BASE = 'http://127.0.0.1:8090'; const PORT = 9381; const W = 390, H = 844;
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'rungs-qa2-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--no-first-run', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let wsUrl; for (let i = 0; i < 50 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl; } catch { await sleep(200); } }
const ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r); let id = 0; const pending = new Map(); const errors = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid); await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true }, sid);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, sid);
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, sid); if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
const shot = async (name) => { const { data } = await send('Page.captureScreenshot', { format: 'png' }, sid); fs.writeFileSync(`scratch/qa/${name}.png`, Buffer.from(data, 'base64')); };
await send('Page.navigate', { url: BASE + '/app/' }, sid); await sleep(1200);
const ok = (c, m) => console.log((c ? 'PASS' : 'FAIL') + ' ' + m);
const base = { v: 1, name: 'Maria', created: '2026-11-01', quiz: { age: '40s' }, levels: { push: 3, pull: 1, squat: 2, hinge: 1, core: 2, side: 1, hams: 1, hips: 0, shoulders: 0, vert: 0, dip: 0, lsit: 0, lever: 0, planche: 0, muscleup: 0 }, quizLevels: { push: 3 }, prog: {}, settings: { days: 3, minutes: 25, equip: ['table'], pain: [] }, history: [{ type: 'session', date: '2026-11-27', kind: 'B', results: [] }], badges: [], session: null };
const load = (patch) => ev(`Rungs.load(${JSON.stringify({ ...base, ...patch })})`);
// 1. target creep never jumps volume
await load({});
const seq = JSON.parse(await ev(`JSON.stringify([0,1,2,3,4,5,6,7,8,9].map(st=>{Rungs.state.prog['push-up']={step:st,wins:0}; const t=Rungs.target(LIB.exercises.find(e=>e.id==='push-up')); return [t.sets,t.reps,t.atGoal]}))`));
console.log('push-up creep', JSON.stringify(seq)); let okCreep = true; for (let i = 1; i < seq.length; i++) { const v0 = seq[i - 1][0] * seq[i - 1][1], v1 = seq[i][0] * seq[i][1]; if (v1 > v0 * 1.6) okCreep = false; } ok(okCreep && seq.some(x => x[2]), 'volume never jumps more than 60% between steps and goal is reachable');
// 2. climb to push-up after two clean sessions at goal; vert still locked until push 5
await load({ prog: { 'knee-push-up': { step: 20, wins: 1 } } });
let ses = JSON.parse(await ev(`(()=>{const s=Rungs.buildSession('A'); Rungs.state.session=s; return JSON.stringify(s.main.map(m=>m.ex))})()`));
ok(ses[0] === 'knee-push-up' && !ses.includes('pike-push-up'), 'A session starts on knee push-up, vertical push locked: ' + ses);
await ev(`Rungs.state.session.main.forEach(m=>{m.sets=m.sets.map(()=>m.t.reps)})`);
let R = JSON.parse(await ev(`JSON.stringify(Rungs.completeSession())`)); ok(R.ups.some(u => u.to.id === 'push-up') && await ev(`Rungs.state.levels.push`) === 4, 'climbed to push-up');
ok(!!await ev(`Rungs.lockReason('vert')`), 'vert still locked at push 4: ' + await ev(`Rungs.lockReason('vert')`));
await ev(`Rungs.state.levels.push=5`); ok(!await ev(`Rungs.lockReason('vert')`), 'vert unlocks at push 5');
// 3. table-only user can climb from table row into inverted row (alt equipment)
await load({ levels: { ...base.levels, pull: 1 }, prog: { 'table-row-bent-knee': { step: 20, wins: 1 } } });
await ev(`Rungs.state.session=Rungs.buildSession('B'); Rungs.state.session.main.forEach(m=>{m.sets=m.sets.map(()=>m.t.reps)})`);
R = JSON.parse(await ev(`JSON.stringify(Rungs.completeSession())`)); ok(R.ups.some(u => u.to.id === 'inverted-row'), 'table-only user climbs into inverted row');
// 4. blocked climb into dead hang without a bar produces a note, no climb
await load({ levels: { ...base.levels, pull: 3 }, prog: { 'feet-elevated-row': { step: 20, wins: 1 } }, settings: { ...base.settings, equip: ['table', 'chair'] } });
await ev(`Rungs.state.session=Rungs.buildSession('B'); Rungs.state.session.main.forEach(m=>{m.sets=m.sets.map(()=>m.t.reps)})`);
R = JSON.parse(await ev(`JSON.stringify(Rungs.completeSession())`)); ok(!R.ups.length && R.notes.some(n => /pull-up bar/.test(n)) && await ev(`Rungs.state.levels.pull`) === 3, 'no climb without a bar, and the user is told: ' + (R.notes[0] || ''));
// 5. three weak sessions at step 0 drop a rung
await load({ levels: { ...base.levels, push: 4 }, prog: { 'push-up': { step: 0, wins: 0 } } });
for (let i = 0; i < 3; i++) { await ev(`Rungs.state.session=Rungs.buildSession('A'); Rungs.state.session.main.forEach(m=>{m.sets=m.sets.map(()=>1)})`); R = JSON.parse(await ev(`JSON.stringify(Rungs.completeSession())`)); }
ok(R.downs.some(d => d.to.id === 'knee-push-up') && await ev(`Rungs.state.levels.push`) === 3, 'three weak sessions step down to knee push-up');
// 6. pain locks and caps
await load({ settings: { ...base.settings, pain: ['shoulders', 'back', 'wrists'] }, levels: { ...base.levels, push: 6, pull: 9, core: 7 } });
ok(/shoulders/.test(await ev(`Rungs.lockReason('dip')||''`)) && /shoulders/.test(await ev(`Rungs.lockReason('vert')||''`)) && /wrists/.test(await ev(`Rungs.lockReason('planche')||''`)), 'shoulders lock dip and vert, wrists lock planche');
ok(await ev(`Rungs.capFor('core')`) === 7 && await ev(`Rungs.capFor('hams')`) === 4, 'back caps core at 7 and hams at 4');
// 7. muscle-up chain needs a free bar
await load({ settings: { ...base.settings, equip: ['bar'] } });
ok(/get on top of/.test(await ev(`Rungs.equipOk(LIB.exercises.find(e=>e.id==='muscle-up'))||''`)), 'muscle-up needs a bar you can get on top of, doorway bar is not enough');
ok(!await ev(`Rungs.equipOk(LIB.exercises.find(e=>e.id==='pull-up'))`), 'pull-up is fine on a doorway bar');
// 8. idle tiers
await load({ history: [{ type: 'session', date: '2026-10-01', kind: 'A', results: [] }, { type: 'rest', date: '2026-11-28' }], prog: { 'knee-push-up': { step: 3, wins: 1 } } });
await ev(`Rungs.render()`); ok(await ev(`Rungs.state.prog['knee-push-up'].step`) === 0, '59 days away (rest check-ins ignored) resets the step to 0');
// dark-mode screenshots
await ev(`location.hash='#today'; Rungs.render()`); await sleep(500); await shot('dark-today');
await ev(`location.hash='#ex-pull-up'`); await sleep(900); await shot('dark-exercise');
await send('Page.navigate', { url: BASE + '/exercises/pistol-squat/' }, sid); await sleep(1500); await shot('dark-site-exercise');
await send('Page.navigate', { url: BASE + '/' }, sid); await sleep(1200); await shot('dark-home');
console.log('errors:', errors.length ? errors : 'none');
try { await Promise.race([send('Browser.close'), sleep(3000)]); } catch {} chrome.kill(); await sleep(800); fs.rmSync(prof, { recursive: true, force: true }); process.exit(0);
