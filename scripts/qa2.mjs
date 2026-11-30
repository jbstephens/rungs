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
// seed a user whose push exercise is already at goal with one win
const state = { v: 1, name: 'Maria', created: '2026-11-01', quiz: { age: '40s' }, levels: { push: 3, pull: 1, squat: 2, hinge: 1, core: 2, side: 1, hams: 1, hips: 0, shoulders: 0, vert: 0, dip: 0, lsit: 0, lever: 0, planche: 0, muscleup: 0 }, quizLevels: { push: 3 }, prog: { 'knee-push-up': { step: 9, wins: 1 } }, settings: { days: 3, minutes: 25, equip: ['table'], pain: [] }, history: [{ type: 'session', date: '2026-11-27', kind: 'B', results: [] }], badges: [], session: null };
await ev(`Rungs.load(${JSON.stringify(state)})`); await sleep(400);
const t = await ev(`JSON.stringify(Rungs.target(LIB.exercises.find(e=>e.id==='knee-push-up')))`); console.log('target', t); ok(JSON.parse(t).atGoal, 'knee push-up target is at goal (3x12)');
let ses = await ev(`(()=>{const s=Rungs.buildSession('A'); Rungs.state.session=s; return JSON.stringify(s.main.map(m=>m.ex))})()`); console.log('A session', ses);
ok(JSON.parse(ses)[0] === 'knee-push-up' && !JSON.parse(ses).includes('pike-push-up'), 'A session starts with knee push-up and vertical push is locked at push level 3');
await ev(`Rungs.state.session.main.forEach(m=>{m.sets=m.sets.map(()=>m.t.reps)})`);
const res = await ev(`JSON.stringify(Rungs.completeSession())`); const R = JSON.parse(res); console.log('ups', JSON.stringify(R.ups.map(u => u.from.id + '>' + u.to.id)), 'badges', R.newBadges.map(b => b.id));
ok(R.ups.some(u => u.to.id === 'push-up'), 'second clean session at goal climbs to the push-up');
ok(await ev(`Rungs.state.levels.push`) === 4, 'levels.push is now 4');
// vertical push unlocks at push 3; now push is 4 so an A session should include pike push-up
ses = await ev(`JSON.stringify(Rungs.buildSession('A').main.map(m=>m.ex))`); ok(JSON.parse(ses).includes('pike-push-up'), 'vertical push now appears in A sessions: ' + ses);
// equipment gating: pull chain at inverted-row goal without a bar should not climb into dead hang
await ev(`Rungs.state.levels.pull=3; Rungs.state.prog['feet-elevated-row']={step:9,wins:1}; Rungs.state.session=Rungs.buildSession('B'); Rungs.state.session.main.forEach(m=>{m.sets=m.sets.map(()=>m.t.reps)})`);
const r2 = JSON.parse(await ev(`JSON.stringify(Rungs.completeSession())`)); ok(!r2.ups.length && await ev(`Rungs.state.levels.pull`) === 3, 'no climb into dead hang without a pull-up bar');
// weak session steps back
await ev(`Rungs.state.prog['push-up']={step:2,wins:0}; Rungs.state.session=Rungs.buildSession('A'); Rungs.state.session.main.forEach(m=>{m.sets=m.sets.map(()=>1)})`);
await ev(`Rungs.completeSession()`); ok(await ev(`Rungs.state.prog['push-up'].step`) === 1, 'a very weak session steps the target back one');
// dark-mode screenshots
await ev(`location.hash='#today'; Rungs.render()`); await sleep(500); await shot('dark-today');
await ev(`location.hash='#ex-pull-up'`); await sleep(900); await shot('dark-exercise');
await send('Page.navigate', { url: BASE + '/exercises/pistol-squat/' }, sid); await sleep(1500); await shot('dark-site-exercise');
await send('Page.navigate', { url: BASE + '/' }, sid); await sleep(1200); await shot('dark-home');
console.log('errors:', errors.length ? errors : 'none');
try { await Promise.race([send('Browser.close'), sleep(3000)]); } catch {} chrome.kill(); await sleep(800); fs.rmSync(prof, { recursive: true, force: true }); process.exit(0);
