// Drives the app through a new-user flow in headless Chrome at phone size and screenshots each step.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const BASE = 'http://127.0.0.1:8090'; const PORT = 9380; const W = 390, H = 844;
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'rungs-qa-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--no-first-run', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let wsUrl; for (let i = 0; i < 50 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl; } catch { await sleep(200); } }
const ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r); let id = 0; const pending = new Map(); const errors = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' ')); };
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid); await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true }, sid);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: process.env.DARK ? 'dark' : 'light' }] }, sid);
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, sid); if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
let n = 0; const shot = async (name) => { const { data } = await send('Page.captureScreenshot', { format: 'png' }, sid); fs.writeFileSync(`scratch/qa/${String(++n).padStart(2, '0')}-${name}.png`, Buffer.from(data, 'base64')); };
const nav = async (u) => { await send('Page.navigate', { url: BASE + u }, sid); await sleep(1200); };
const click = async (sel) => { await ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) throw new Error('no '+${JSON.stringify(sel)}); el.click(); return true})()`); await sleep(350); };
const choose = async (val) => { await ev(`(()=>{const i=[...document.querySelectorAll('#q input')].find(x=>x.value===${JSON.stringify(val)}); if(!i) throw new Error('no option '+${JSON.stringify(val)}); i.click(); return true})()`); await sleep(420); };

await nav('/'); await shot('home');
await nav('/exercises/push-up/'); await sleep(600); await shot('exercise-page');
await nav('/ladders/pull/'); await sleep(600); await shot('ladder-page');
await nav('/app/'); await shot('welcome');
await ev(`document.getElementById('nm').value='John'`); await click('#go'); await shot('quiz-1');
for (const v of ['50s', 'shins', 'few', 'counter']) await choose(v);
await choose('table'); await choose('bar'); await click('#next');
for (const v of ['none', '20to45', 'wobbly']) await choose(v);
await choose('knees'); await click('#next');
await choose('3'); await choose('25'); await shot('quiz-last'); await click('#next'); await sleep(500); await shot('plan');
const levels = await ev('JSON.stringify(Rungs.state.levels)'); console.log('levels', levels);
await click('.btn.primary.block'); await sleep(500); await shot('today');
await click('#start'); await sleep(600); await shot('session');
// open first main exercise and log sets
await ev(`document.querySelector('#warm .exitem .head').click()`); await sleep(300);
await ev(`document.querySelector('#main .exitem .head').click()`); await sleep(600); await shot('session-open');
const nsets = await ev(`document.querySelectorAll('#main .exitem:first-child .set').length`);
for (let i = 0; i < nsets; i++) { await ev(`document.querySelectorAll('#main .exitem:first-child .set')[${i}].querySelector('.log').click()`); await sleep(250); }
await shot('session-logged');
// log every other main exercise too, one set short on the last one
const mains = await ev(`document.querySelectorAll('#main .exitem').length`);
for (let m = 1; m < mains; m++) { await ev(`document.querySelectorAll('#main .exitem')[${m}].querySelector('.head').click()`); await sleep(200); const ns = await ev(`document.querySelectorAll('#main .exitem')[${m}].querySelectorAll('.set').length`); for (let i = 0; i < ns; i++) await ev(`document.querySelectorAll('#main .exitem')[${m}].querySelectorAll('.set')[${i}].querySelector('.log').click()`); }
await ev(`window.scrollTo(0, document.body.scrollHeight)`); await sleep(300); await shot('session-bottom');
await click('#finish'); await sleep(900); await shot('summary');
await click('.btn.primary.block'); await sleep(400); await shot('today-done');
await ev(`location.hash='#progress'`); await sleep(500); await shot('progress');
await ev(`location.hash='#ladders'`); await sleep(500); await shot('ladders');
await ev(`location.hash='#ladder-push'`); await sleep(500); await shot('ladder-push');
await ev(`location.hash='#ex-knee-push-up'`); await sleep(900); await shot('exercise-app');
await ev(`location.hash='#settings'`); await sleep(500); await shot('settings');
// simulate a second successful session tomorrow to test progression: hack dates
const prog = await ev(`JSON.stringify(Rungs.state.prog)`); console.log('prog after 1', prog);
console.log('history', await ev(`JSON.stringify(Rungs.state.history.map(x=>({d:x.date,k:x.kind,hit:x.results?x.results.map(r=>r.hit):null})))`));
console.log('errors:', errors.length ? errors : 'none');
try { await Promise.race([send('Browser.close'), sleep(3000)]); } catch {} chrome.kill(); await sleep(800); fs.rmSync(prof, { recursive: true, force: true }); process.exit(0);
