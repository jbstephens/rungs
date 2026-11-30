/* Rungs figure engine: side-view stick figure driven by joint angles.
   Angles in degrees: 0 = right, 90 = down, -90 = up, 180 = left. Figure faces right.
   A pose may be anchored on 'hip' | 'ankle' | 'toe' | 'hand' | 'knee' | 'shoulder' | 'elbow'. */
(function (root) {
  const L = { torso: 34, neck: 5, head: 7, ua: 17, fa: 16, th: 22, sh: 22, ft: 9 };
  const FLOOR = 120;
  const rad = d => d * Math.PI / 180;
  const vec = (a, len) => [Math.cos(rad(a)) * len, Math.sin(rad(a)) * len];
  const add = (p, v) => [p[0] + v[0], p[1] + v[1]];
  const sub = (p, v) => [p[0] - v[0], p[1] - v[1]];
  const pair = v => Array.isArray(v) ? v : [v, v];

  // Resolve a pose into absolute joint positions.
  function resolve(p) {
    const ua = pair(p.ua ?? 90), fa = pair(p.fa ?? 90), th = pair(p.th ?? 90), sh = pair(p.sh ?? 90), ft = pair(p.ft ?? 0);
    const torso = p.torso ?? -90, head = p.head ?? torso;
    const side = p.side ?? 1; // which limb (0 near,1 far) is used for anchoring
    let hip;
    const anchor = p.anchor || 'hip';
    const at = p.at || p.hip || [100, 76];
    if (anchor === 'hip') hip = at;
    else if (anchor === 'ankle') hip = sub(sub(at, vec(sh[side], L.sh)), vec(th[side], L.th));
    else if (anchor === 'toe') hip = sub(sub(sub(at, vec(ft[side], L.ft)), vec(sh[side], L.sh)), vec(th[side], L.th));
    else if (anchor === 'knee') hip = sub(at, vec(th[side], L.th));
    else if (anchor === 'shoulder') hip = sub(at, vec(torso, L.torso));
    else if (anchor === 'elbow') hip = sub(sub(at, vec(ua[side], L.ua)), vec(torso, L.torso));
    else if (anchor === 'hand') hip = sub(sub(sub(at, vec(fa[side], L.fa)), vec(ua[side], L.ua)), vec(torso, L.torso));
    const shoulder = add(hip, vec(torso, L.torso));
    const neck = add(shoulder, vec(head, L.neck));
    const headC = add(neck, vec(head, L.head));
    const limbs = [0, 1].map(i => {
      const elbow = add(shoulder, vec(ua[i], L.ua)), wrist = add(elbow, vec(fa[i], L.fa));
      const knee = add(hip, vec(th[i], L.th)), ankle = add(knee, vec(sh[i], L.sh)), toe = add(ankle, vec(ft[i], L.ft));
      return { elbow, wrist, knee, ankle, toe };
    });
    return { hip, shoulder, neck, head: headC, limbs };
  }

  // Interpolate two poses (both resolved to hip anchors first so anchors can differ).
  function lerpAngle(a, b, t) { let d = ((b - a + 540) % 360) - 180; return a + d * t; }
  function toHipPose(p) { const r = resolve(p); return { ...p, anchor: 'hip', at: r.hip, hip: r.hip, ua: pair(p.ua ?? 90), fa: pair(p.fa ?? 90), th: pair(p.th ?? 90), sh: pair(p.sh ?? 90), ft: pair(p.ft ?? 0), torso: p.torso ?? -90, head: p.head ?? (p.torso ?? -90) }; }
  function mix(a, b, t) {
    const A = toHipPose(a), B = toHipPose(b);
    const m = (x, y) => lerpAngle(x, y, t);
    return { anchor: 'hip', at: [A.at[0] + (B.at[0] - A.at[0]) * t, A.at[1] + (B.at[1] - A.at[1]) * t],
      torso: m(A.torso, B.torso), head: m(A.head, B.head),
      ua: [m(A.ua[0], B.ua[0]), m(A.ua[1], B.ua[1])], fa: [m(A.fa[0], B.fa[0]), m(A.fa[1], B.fa[1])],
      th: [m(A.th[0], B.th[0]), m(A.th[1], B.th[1])], sh: [m(A.sh[0], B.sh[0]), m(A.sh[1], B.sh[1])], ft: [m(A.ft[0], B.ft[0]), m(A.ft[1], B.ft[1])] };
  }
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  const f1 = n => Math.round(n * 10) / 10;
  const path = pts => pts.map((p, i) => (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1])).join(' ');

  // Props: floor, wall {x, side:'left'|'right'}, box {x,w,h}, bar {y,x1,x2}, chair {x}, table {x,w,h}, band
  function drawProps(g, props) {
    if (!props) return;
    const c = 'var(--fig-prop, #9a90c8)';
    if (props.floor !== false) el('line', { x1: 8, y1: FLOOR, x2: 192, y2: FLOOR, stroke: c, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
    if (props.wall) el('line', { x1: props.wall.x, y1: 10, x2: props.wall.x, y2: FLOOR, stroke: c, 'stroke-width': 3 }, g);
    if (props.box) el('rect', { x: props.box.x, y: FLOOR - props.box.h, width: props.box.w, height: props.box.h, rx: 2, fill: 'none', stroke: c, 'stroke-width': 2 }, g);
    if (props.table) { const t = props.table; el('line', { x1: t.x, y1: FLOOR - t.h, x2: t.x + t.w, y2: FLOOR - t.h, stroke: c, 'stroke-width': 3 }, g); el('line', { x1: t.x + 4, y1: FLOOR - t.h, x2: t.x + 4, y2: FLOOR, stroke: c, 'stroke-width': 2 }, g); el('line', { x1: t.x + t.w - 4, y1: FLOOR - t.h, x2: t.x + t.w - 4, y2: FLOOR, stroke: c, 'stroke-width': 2 }, g); }
    if (props.bar) { const b = props.bar; el('line', { x1: b.x1 ?? 40, y1: b.y, x2: b.x2 ?? 160, y2: b.y, stroke: c, 'stroke-width': 3, 'stroke-linecap': 'round' }, g); if (b.posts !== false) { el('line', { x1: b.x1 ?? 40, y1: b.y, x2: b.x1 ?? 40, y2: 6, stroke: c, 'stroke-width': 2 }, g); el('line', { x1: b.x2 ?? 160, y1: b.y, x2: b.x2 ?? 160, y2: 6, stroke: c, 'stroke-width': 2 }, g); } }
    if (props.pbars) { const b = props.pbars; el('line', { x1: b.x1, y1: b.y, x2: b.x2, y2: b.y, stroke: c, 'stroke-width': 3 }, g); el('line', { x1: b.x1 + 6, y1: b.y, x2: b.x1 + 6, y2: FLOOR, stroke: c, 'stroke-width': 2 }, g); el('line', { x1: b.x2 - 6, y1: b.y, x2: b.x2 - 6, y2: FLOOR, stroke: c, 'stroke-width': 2 }, g); }
    if (props.chair) { const x = props.chair.x; el('path', { d: `M${x} ${FLOOR}V${FLOOR - 26}H${x + 22}V${FLOOR} M${x + 22} ${FLOOR - 26}V${FLOOR - 52}`, fill: 'none', stroke: c, 'stroke-width': 2 }, g); }
    if (props.mat) el('rect', { x: props.mat.x ?? 40, y: FLOOR - 2, width: props.mat.w ?? 120, height: 3, rx: 1.5, fill: c, opacity: .5 }, g);
  }

  function drawPose(g, pose, opts = {}) {
    const r = resolve(pose);
    const near = opts.color || 'var(--fig-ink, #f3eeff)', far = opts.far || 'var(--fig-far, rgba(243,238,255,.42))';
    const w = opts.width || 4.2;
    const limb = (i, col) => { const l = r.limbs[i]; el('path', { d: path([r.shoulder, l.elbow, l.wrist]), stroke: col, 'stroke-width': w, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); el('path', { d: path([r.hip, l.knee, l.ankle, l.toe]), stroke: col, 'stroke-width': w, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); };
    limb(1, far);
    el('path', { d: path([r.hip, r.shoulder, r.neck]), stroke: near, 'stroke-width': w + .6, fill: 'none', 'stroke-linecap': 'round' }, g);
    el('circle', { cx: f1(r.head[0]), cy: f1(r.head[1]), r: L.head, fill: near }, g);
    limb(0, near);
    if (pose.hl) { // highlight a joint or segment: 'hip','knee','shoulder','back'
      const pt = pose.hl === 'back' ? [(r.hip[0] + r.shoulder[0]) / 2, (r.hip[1] + r.shoulder[1]) / 2] : pose.hl === 'knee' ? r.limbs[0].knee : pose.hl === 'shoulder' ? r.shoulder : pose.hl === 'elbow' ? r.limbs[0].elbow : r.hip;
      el('circle', { cx: f1(pt[0]), cy: f1(pt[1]), r: 7, fill: 'none', stroke: 'var(--fig-acc, #ffd740)', 'stroke-width': 1.8, opacity: .9 }, g);
    }
    return r;
  }

  // Mount an animated figure. spec = { props, frames:[{pose, t(ms), hold(ms), label}], loop }
  function mount(container, spec, opts = {}) {
    container.innerHTML = '';
    const svg = el('svg', { viewBox: '0 0 200 140', class: 'fig', role: 'img', 'aria-label': opts.label || 'Exercise animation' }, container);
    const gp = el('g', {}, svg), gf = el('g', {}, svg);
    drawProps(gp, spec.props);
    const label = el('text', { x: 100, y: 134, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--fig-mut, #b8aee0)', 'font-family': 'inherit' }, svg);
    const frames = spec.frames;
    const segs = []; let total = 0;
    for (let i = 0; i < frames.length; i++) { const a = frames[i], b = frames[(i + 1) % frames.length]; const hold = a.hold ?? 500, move = b.t ?? 900; segs.push({ a, b, start: total, hold, move }); total += hold + move; }
    let raf = 0, t0 = performance.now(), paused = false, lastLabel = null;
    function frameAt(ms) { const m = ms % total; for (const s of segs) { if (m < s.start + s.hold) return { pose: s.a.pose, label: s.a.label }; if (m < s.start + s.hold + s.move) { const t = ease((m - s.start - s.hold) / s.move); return { pose: mix(s.a.pose, s.b.pose, t), label: s.a.label }; } } return { pose: frames[0].pose, label: frames[0].label }; }
    function draw(ms) { gf.innerHTML = ''; const f = frameAt(ms); drawPose(gf, f.pose); if (f.label !== lastLabel) { label.textContent = f.label || ''; lastLabel = f.label; } }
    const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || opts.still) { draw(opts.stillAt ?? 0); return { stop() {}, svg }; }
    function tick(now) { if (!paused) draw(now - t0); raf = requestAnimationFrame(tick); }
    raf = requestAnimationFrame(tick);
    const io = root.IntersectionObserver ? new IntersectionObserver(es => { paused = !es[0].isIntersecting; }) : null; if (io) io.observe(container);
    return { stop() { cancelAnimationFrame(raf); if (io) io.disconnect(); }, svg };
  }

  // Static strip: all keyframes side by side (for OG images and glance view)
  function strip(container, spec, opts = {}) {
    container.innerHTML = '';
    const n = spec.frames.length; const W = 200 * n;
    const svg = el('svg', { viewBox: `0 0 ${W} 140`, class: 'fig strip', role: 'img', 'aria-label': opts.label || 'Exercise key positions' }, container);
    spec.frames.forEach((f, i) => { const g = el('g', { transform: `translate(${i * 200} 0)` }, svg); drawProps(g, spec.props); drawPose(g, f.pose); el('text', { x: 100, y: 134, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--fig-mut, #b8aee0)', 'font-family': 'inherit' }, g).textContent = (i + 1) + '. ' + (f.label || ''); if (i) el('line', { x1: 0, y1: 20, x2: 0, y2: 120, stroke: 'var(--fig-prop, #9a90c8)', 'stroke-width': 1, opacity: .4 }, g); });
    return svg;
  }

  root.Figure = { resolve, mix, mount, strip, drawPose, drawProps, FLOOR, L };
})(typeof window !== 'undefined' ? window : globalThis);
