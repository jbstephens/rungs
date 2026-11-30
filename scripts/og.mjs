// Render scratch/og/*.html to dist-og/*.jpg at 1200x630 with one headless Chrome.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const PORT = 9390; const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'rungs-og-')); fs.mkdirSync('dist-og', { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--window-size=1200,630', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let wsUrl; for (let i = 0; i < 50 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl; } catch { await sleep(200); } }
const ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r); let id = 0; const pending = new Map(); const listeners = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } else { const l = listeners.get(m.sessionId + ':' + m.method); if (l) l(m.params); } };
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sid); await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false }, sid);
const files = fs.readdirSync('scratch/og').filter(f => f.endsWith('.html')); let n = 0;
for (const f of files) { const loaded = new Promise(r => listeners.set(sid + ':Page.loadEventFired', r)); await send('Page.navigate', { url: 'file://' + path.resolve('scratch/og', f) }, sid); await Promise.race([loaded, sleep(4000)]); await sleep(n === 0 ? 1500 : 350);
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 84 }, sid); fs.writeFileSync(path.join('dist-og', f.replace('.html', '.jpg')), Buffer.from(data, 'base64')); n++; }
console.log('og images', n);
try { await Promise.race([send('Browser.close'), sleep(3000)]); } catch {} chrome.kill(); await sleep(800); fs.rmSync(prof, { recursive: true, force: true }); process.exit(0);
