// snap.mjs <url> <out.png|jpg> [w] [h] [waitMs] [hoverX,hoverY] [scale]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const [url, out, w = 1400, h = 900, waitMs = 2500, hover, scale = 1] = process.argv.slice(2); const PORT = 9336 + Math.floor(Math.random() * 50);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'rungs-snap-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, `--window-size=${w},${h}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let wsUrl; for (let i = 0; i < 50 && !wsUrl; i++) { try { wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl; } catch { await sleep(200); } }
const ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r); let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } };
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId); await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: +scale, mobile: false }, sessionId);
if (process.env.DARK) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, sessionId); await send('Page.navigate', { url }, sessionId); await sleep(+waitMs);
if (hover && hover !== '-') { const [x, y] = hover.split(',').map(Number); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }, sessionId); await sleep(600); }
const fmt = out.endsWith('.png') ? 'png' : 'jpeg'; const { data } = await send('Page.captureScreenshot', { format: fmt, quality: 85 }, sessionId);
fs.writeFileSync(out, Buffer.from(data, 'base64')); console.log('wrote', out);
try { await Promise.race([send('Browser.close'), sleep(3000)]); } catch {} chrome.kill(); await sleep(800); fs.rmSync(prof, { recursive: true, force: true }); process.exit(0);
