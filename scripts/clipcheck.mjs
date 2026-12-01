// Checks every exercise's keyframes and tweens for floor/wall/box penetration and for contacts that float.
import '../src/figure.js'; import { library as LIB } from '../data/library.mjs';
const F = globalThis.Figure, FLOOR = F.FLOOR;
const pts = r => ({ hip: r.hip, sh: r.shoulder, head: r.head, ...Object.fromEntries(r.limbs.flatMap((l, i) => Object.entries(l).map(([k, v]) => [k + i, v]))) });
const out = [];
for (const e of [...LIB.exercises, ...LIB.mobility]) {
  const fr = e.fig.frames, props = e.fig.props || {}; const issues = new Set();
  for (let s = 0; s < fr.length; s++) {
    const a = fr[s].pose, b = fr[(s + 1) % fr.length].pose;
    const ra = pts(F.resolve(a)), rb = pts(F.resolve(b));
    const contacts = Object.keys(ra).filter(k => Math.abs(ra[k][1] - FLOOR) < 1 && Math.abs(rb[k][1] - FLOOR) < 1 && k !== 'head');
    for (let t = 0; t <= 1.001; t += .1) {
      const p = t === 0 ? a : t >= 1 ? b : F.mix(a, b, t); const r = pts(F.resolve(p));
      for (const [k, q] of Object.entries(r)) {
        const rad = k === 'head' ? 8.2 : 3;
        if (props.floor !== false && q[1] - FLOOR > (k === 'head' ? -4 : 3.5)) issues.add(`floor ${k} +${(q[1] - FLOOR).toFixed(0)} s${s}t${t.toFixed(1)}`);
        if (props.wall && props.wall.x > 100 && q[0] + rad > props.wall.x + 1) issues.add(`wall ${k} +${(q[0] + rad - props.wall.x).toFixed(0)} s${s}t${t.toFixed(1)}`);
        if (props.wall && props.wall.x <= 100 && q[0] - rad < props.wall.x - 1) issues.add(`wall ${k} s${s}t${t.toFixed(1)}`);
        if (props.box && q[0] > props.box.x + 2 && q[0] < props.box.x + props.box.w - 2 && q[1] > FLOOR - props.box.h + 3.5) issues.add(`box ${k} s${s}t${t.toFixed(1)}`);
        if (props.table && q[0] > props.table.x + 2 && q[0] < props.table.x + props.table.w - 2 && q[1] > FLOOR - props.table.h + 3.5 && q[1] < FLOOR - 2) issues.add(`table ${k} s${s}t${t.toFixed(1)}`);
      }
      for (const k of contacts) if (FLOOR - r[k][1] > 4) issues.add(`float ${k} -${(FLOOR - r[k][1]).toFixed(0)} s${s}t${t.toFixed(1)}`);
    }
  }
  if (issues.size) out.push(e.id + ': ' + [...issues].slice(0, 6).join(', ') + (issues.size > 6 ? ` (+${issues.size - 6})` : ''));
}
console.log(out.length + ' exercises with issues'); console.log(out.join('\n'));
