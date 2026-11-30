import fs from 'node:fs'; import { library as LIB } from '../data/library.mjs';
const ids = new Set(); const errs = [];
for (const e of LIB.exercises) { if (ids.has(e.id)) errs.push('dup ' + e.id); ids.add(e.id); if (!LIB.chains.find(c => c.id === e.chain)) errs.push('bad chain ' + e.id); if (!e.fig || !e.fig.frames || e.fig.frames.length < 2) errs.push('frames ' + e.id); for (const k of ['setup', 'steps', 'mistakes', 'builds', 'tempo', 'breathe', 'easier', 'level', 'equip']) if (e[k] === undefined) errs.push(k + ' missing ' + e.id); }
const mob = new Set(LIB.mobility.map(m => m.id));
for (const w of LIB.workouts) for (const id of [...w.warm, ...w.main, ...w.cool]) if (!ids.has(id) && !mob.has(id)) errs.push('workout ref ' + w.slug + ' ' + id);
const byChain = {}; for (const e of LIB.exercises) (byChain[e.chain] ||= []).push(e.id);
console.log('exercises', LIB.exercises.length, 'mobility', LIB.mobility.length, 'workouts', LIB.workouts.length); console.log(Object.entries(byChain).map(([c, l]) => c + ':' + l.length).join(' '));
console.log(errs.length ? errs : 'no errors');
const items = []; for (const e of [...LIB.exercises, ...LIB.mobility]) { const f = e.fig.frames; items.push([e.id + ' A', f[0].pose, e.fig.props]); items.push([e.id + ' B', f[f.length - 1].pose, e.fig.props]); }
const fig = fs.readFileSync('src/figure.js', 'utf8');
const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#120d26;color:#f3eeff;font:9px monospace}main{display:grid;grid-template-columns:repeat(10,1fr);gap:3px;padding:4px}div.c{background:#1d1640;border-radius:4px}svg{width:100%;display:block}p{margin:0;padding:1px 3px;color:#b8aee0;white-space:nowrap;overflow:hidden}</style>
<main>${items.map((it, i) => `<div class="c"><div id="f${i}"></div><p>${it[0]}</p></div>`).join('')}</main>
<script>${fig}</script><script>const items=${JSON.stringify(items)};items.forEach((it,i)=>{const c=document.getElementById('f'+i);const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 200 140');c.appendChild(svg);const g=document.createElementNS('http://www.w3.org/2000/svg','g');svg.appendChild(g);Figure.drawProps(g,Object.assign({floor:true},it[2]||{}));Figure.drawPose(g,it[1]);});</script>`;
fs.writeFileSync('scratch/exsheet.html', html); console.log('sheet items', items.length);
