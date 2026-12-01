// Renders mid-tween frames (t=.25,.5,.75 of the first move of every exercise) to catch floor/wall clipping during animation.
import fs from 'node:fs'; import { library as LIB } from '../data/library.mjs';
const only = process.argv[2] ? process.argv[2].split(',') : null;
const items = []; for (const e of [...LIB.exercises, ...LIB.mobility]) { if (only && !only.includes(e.id)) continue; const f = e.fig.frames; const segs = Math.min(f.length, 2); for (let s = 0; s < segs; s++) { const a = f[s].pose, b = f[(s + 1) % f.length].pose; for (const t of [0, .33, .66, 1]) items.push([e.id + ' s' + s + ' t' + t, a, b, t, e.fig.props]); } }
const fig = fs.readFileSync('src/figure.js', 'utf8');
const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#120d26;color:#f3eeff;font:9px monospace}main{display:grid;grid-template-columns:repeat(8,1fr);gap:3px;padding:4px}div.c{background:#1d1640;border-radius:4px}svg{width:100%;display:block}p{margin:0;padding:1px 3px;color:#b8aee0;white-space:nowrap;overflow:hidden}</style>
<main>${items.map((it, i) => `<div class="c"><div id="f${i}"></div><p>${it[0]}</p></div>`).join('')}</main>
<script>${fig}</script><script>const items=${JSON.stringify(items)};items.forEach((it,i)=>{const c=document.getElementById('f'+i);Figure.mount(c,{props:it[4],frames:[{pose:Figure.mix(it[1],it[2],it[3])}]},{still:true});});</script>`;
fs.writeFileSync('scratch/tweensheet.html', html); console.log('tween items', items.length);
