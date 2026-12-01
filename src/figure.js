/* Rungs figure engine: side-view mannequin driven by joint angles.
   Angles in degrees: 0 = right, 90 = down, -90 = up, 180 = left. Figure faces right.
   A pose may be anchored on 'hip' | 'ankle' | 'toe' | 'hand' | 'knee' | 'shoulder' | 'elbow'.
   Contact convention: a joint placed AT a surface's y rests on that surface (the renderer lifts the
   figure by half a stroke so nothing sinks into floors, boxes or bars). */
(function (root) {
  const L = { torso: 34, neck: 5, head: 7, ua: 17, fa: 16, th: 22, sh: 22, ft: 9 };
  const FLOOR = 120;
  const LW = 6;                       // limb stroke width; contact lift = LW/2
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
  const points = r => [r.hip, r.shoulder, r.neck, r.head, ...r.limbs.flatMap(l => [l.elbow, l.wrist, l.knee, l.ankle, l.toe])];

  // Interpolate two poses. When both share a non-hip anchor (e.g. hands on the floor, a planted foot)
  // the tween keeps that anchor so the contact never drifts; otherwise both are converted to hip anchors.
  function lerpAngle(a, b, t) { let d = ((b - a + 540) % 360) - 180; return a + d * t; }
  function norm(p) { return { ...p, ua: pair(p.ua ?? 90), fa: pair(p.fa ?? 90), th: pair(p.th ?? 90), sh: pair(p.sh ?? 90), ft: pair(p.ft ?? 0), torso: p.torso ?? -90, head: p.head ?? (p.torso ?? -90) }; }
  function toHipPose(p) { const r = resolve(p); return { ...norm(p), anchor: 'hip', at: r.hip, side: undefined }; }
  function mix(a, b, t) {
    const same = a.anchor && a.anchor === b.anchor && a.anchor !== 'hip' && (a.side ?? 1) === (b.side ?? 1);
    const A = same ? norm(a) : toHipPose(a), B = same ? norm(b) : toHipPose(b);
    const Aat = A.at || A.hip || [100, 76], Bat = B.at || B.hip || [100, 76];
    const m = (x, y) => lerpAngle(x, y, t);
    const out = { anchor: same ? a.anchor : 'hip', at: [Aat[0] + (Bat[0] - Aat[0]) * t, Aat[1] + (Bat[1] - Aat[1]) * t],
      torso: m(A.torso, B.torso), head: m(A.head, B.head),
      ua: [m(A.ua[0], B.ua[0]), m(A.ua[1], B.ua[1])], fa: [m(A.fa[0], B.fa[0]), m(A.fa[1], B.fa[1])],
      th: [m(A.th[0], B.th[0]), m(A.th[1], B.th[1])], sh: [m(A.sh[0], B.sh[0]), m(A.sh[1], B.sh[1])], ft: [m(A.ft[0], B.ft[0]), m(A.ft[1], B.ft[1])] };
    if (same && a.side !== undefined) out.side = a.side;
    if (t < .5 ? a.hl : b.hl) out.hl = t < .5 ? a.hl : b.hl;
    return out;
  }
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  const f1 = n => Math.round(n * 10) / 10;

  // Props: floor, wall {x}, box {x,w,h}, bar {y,x1,x2,posts}, pbars {x1,x2,y}, chair {x}, table {x,w,h}, mat
  function drawProps(g, props) {
    if (!props) return;
    const c = 'var(--fig-prop, #9a90c8)';
    const fill = 'var(--fig-prop-fill, rgba(154,144,200,.22))';
    if (props.floor !== false) { el('rect', { x: -400, y: FLOOR, width: 1000, height: 6, rx: 0, fill, stroke: 'none' }, g); el('line', { x1: -400, y1: FLOOR, x2: 600, y2: FLOOR, stroke: c, 'stroke-width': 2 }, g); }
    if (props.wall) { const side = props.wall.x > 100 ? 1 : -1; el('rect', { x: side > 0 ? props.wall.x : props.wall.x - 10, y: -300, width: 10, height: FLOOR + 300, fill, stroke: 'none' }, g); el('line', { x1: props.wall.x, y1: -300, x2: props.wall.x, y2: FLOOR, stroke: c, 'stroke-width': 3 }, g); }
    if (props.box) el('rect', { x: props.box.x, y: FLOOR - props.box.h, width: props.box.w, height: props.box.h, rx: 4, fill, stroke: c, 'stroke-width': 2 }, g);
    if (props.table) { const t = props.table; el('rect', { x: t.x, y: FLOOR - t.h - 3, width: t.w, height: 6, rx: 3, fill: c }, g); el('rect', { x: t.x + 4, y: FLOOR - t.h, width: 4, height: t.h, rx: 2, fill: c, opacity: .8 }, g); el('rect', { x: t.x + t.w - 8, y: FLOOR - t.h, width: 4, height: t.h, rx: 2, fill: c, opacity: .8 }, g); }
    if (props.bar) { const b = props.bar; const x1 = b.x1 ?? 40, x2 = b.x2 ?? 160; if (b.posts !== false) { el('rect', { x: x1 - 2, y: 6, width: 4, height: b.y - 6, rx: 2, fill: c, opacity: .8 }, g); el('rect', { x: x2 - 2, y: 6, width: 4, height: b.y - 6, rx: 2, fill: c, opacity: .8 }, g); } el('rect', { x: x1 - 2, y: b.y - 2.5, width: x2 - x1 + 4, height: 5, rx: 2.5, fill: c }, g); }
    if (props.pbars) { const b = props.pbars; el('rect', { x: b.x1, y: b.y - 2.5, width: b.x2 - b.x1, height: 5, rx: 2.5, fill: c }, g); el('rect', { x: b.x1 + 4, y: b.y, width: 4, height: FLOOR - b.y, rx: 2, fill: c, opacity: .8 }, g); el('rect', { x: b.x2 - 8, y: b.y, width: 4, height: FLOOR - b.y, rx: 2, fill: c, opacity: .8 }, g); }
    if (props.chair) { const x = props.chair.x; el('rect', { x: x, y: FLOOR - 28, width: 24, height: 5, rx: 2.5, fill: c }, g); el('rect', { x: x + 1, y: FLOOR - 26, width: 3, height: 26, rx: 1.5, fill: c, opacity: .8 }, g); el('rect', { x: x + 20, y: FLOOR - 26, width: 3, height: 26, rx: 1.5, fill: c, opacity: .8 }, g); el('rect', { x: x + 20, y: FLOOR - 54, width: 4, height: 28, rx: 2, fill: c }, g); }
    if (props.mat) el('rect', { x: props.mat.x ?? 40, y: FLOOR - 2, width: props.mat.w ?? 120, height: 3, rx: 1.5, fill: c, opacity: .5 }, g);
  }
  // Extent of the props worth keeping in view: [minX, minY, maxX, maxY]
  function propBounds(props) {
    const b = [];
    if (!props) return b;
    if (props.wall) b.push([props.wall.x - 12, 30, props.wall.x + 12, FLOOR]);
    if (props.box) b.push([props.box.x, FLOOR - props.box.h, props.box.x + props.box.w, FLOOR]);
    if (props.table) b.push([props.table.x, FLOOR - props.table.h - 3, props.table.x + props.table.w, FLOOR]);
    if (props.bar) { const x1 = props.bar.x1 ?? 40, x2 = props.bar.x2 ?? 160; b.push([x1 - 2, props.bar.y - 3, x2 + 2, props.bar.y + 3]); }
    if (props.pbars) b.push([props.pbars.x1, props.pbars.y - 3, props.pbars.x2, FLOOR]);
    if (props.chair) b.push([props.chair.x, FLOOR - 54, props.chair.x + 24, FLOOR]);
    return b;
  }

  // A "mannequin" figure: capsule limbs, a tapered torso, hands, feet and a contact shadow.
  function drawPose(g, pose, opts = {}) {
    const r = resolve(pose);
    const near = opts.color || 'var(--fig-ink, #f3eeff)', far = opts.far || 'var(--fig-far, rgba(243,238,255,.42))';
    const lw = opts.width || LW, tw = lw + 3.5;
    // lift by half a stroke so joints placed on a surface rest on it; clamp anything that still breaks the floor
    const pts = points(r);
    let lift = -lw / 2;
    if (!pose.props || (pose.props.floor !== false && !pose.props.bar && !pose.props.pbars)) { const low = Math.max(...pts.map(p => p[1])) + lift + lw / 2; if (low > FLOOR + .5) lift -= low - FLOOR - .5; }
    const body = el('g', { transform: `translate(0 ${f1(lift)})` }, g);
    const seg = (a, b, col, w) => el('line', { x1: f1(a[0]), y1: f1(a[1]), x2: f1(b[0]), y2: f1(b[1]), stroke: col, 'stroke-width': w, 'stroke-linecap': 'round' }, body);
    const dot = (p, rad, col) => el('circle', { cx: f1(p[0]), cy: f1(p[1]), r: rad, fill: col }, body);
    // contact shadow under whatever touches the floor
    const ground = pts.filter(p => Math.abs(p[1] - FLOOR) < 3.5);
    if (ground.length && (!pose.props || pose.props.floor !== false)) { const xs = ground.map(p => p[0]); const cx = (Math.min(...xs) + Math.max(...xs)) / 2; const rx = Math.max(14, (Math.max(...xs) - Math.min(...xs)) / 2 + 10); el('ellipse', { cx: f1(cx), cy: FLOOR + 2.5, rx: f1(rx), ry: 2.6, fill: 'var(--fig-shadow, rgba(0,0,0,.18))' }, g); }
    const limb = (i, col, w) => { const l = r.limbs[i];
      seg(r.hip, l.knee, col, w); seg(l.knee, l.ankle, col, w); seg(l.ankle, l.toe, col, w * .8); dot(l.knee, w / 2, col); dot(l.ankle, w / 2 - .5, col);
      seg(r.shoulder, l.elbow, col, w * .9); seg(l.elbow, l.wrist, col, w * .85); dot(l.elbow, w * .45, col); dot(l.wrist, w * .55, col); };
    limb(1, far, lw);
    // torso: tapered capsule from hip (narrower) to shoulders (wider)
    const tx = r.shoulder[0] - r.hip[0], ty = r.shoulder[1] - r.hip[1]; const tl = Math.hypot(tx, ty) || 1; const nx = -ty / tl, ny = tx / tl; const hw = tw * .42, sw = tw * .62;
    el('path', { d: `M${f1(r.hip[0] + nx * hw)} ${f1(r.hip[1] + ny * hw)} L${f1(r.shoulder[0] + nx * sw)} ${f1(r.shoulder[1] + ny * sw)} L${f1(r.shoulder[0] - nx * sw)} ${f1(r.shoulder[1] - ny * sw)} L${f1(r.hip[0] - nx * hw)} ${f1(r.hip[1] - ny * hw)} Z`, fill: near, stroke: near, 'stroke-width': 3, 'stroke-linejoin': 'round' }, body);
    dot(r.hip, hw + 1.5, near); dot(r.shoulder, sw + 1.2, near);
    seg(r.shoulder, r.neck, near, lw * .7);
    el('circle', { cx: f1(r.head[0]), cy: f1(r.head[1]), r: L.head + 1.2, fill: near }, body);
    limb(0, near, lw);
    if (pose.hl) {
      const pt = pose.hl === 'back' ? [(r.hip[0] + r.shoulder[0]) / 2, (r.hip[1] + r.shoulder[1]) / 2] : pose.hl === 'knee' ? r.limbs[0].knee : pose.hl === 'shoulder' ? r.shoulder : pose.hl === 'elbow' ? r.limbs[0].elbow : r.hip;
      el('circle', { cx: f1(pt[0]), cy: f1(pt[1]), r: 9, fill: 'none', stroke: 'var(--fig-acc, #ffd740)', 'stroke-width': 2, opacity: .9 }, body);
    }
    return r;
  }

  // Pick a viewBox that frames the action: the union of every keyframe (plus a little of the tween path)
  // and the props, expanded to 200:140, zoomed in up to 2.2x but never out beyond the default stage.
  function frameBox(spec, opts = {}) {
    const frames = spec.frames || [];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const take = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    const poses = []; frames.forEach((f, i) => { poses.push(f.pose); if (frames.length > 1) poses.push(mix(f.pose, frames[(i + 1) % frames.length].pose, .5)); });
    for (const p of poses) { const r = resolve(p); for (const q of points(r)) take(q[0], q[1]); take(r.head[0] - 9, r.head[1] - 9); take(r.head[0] + 9, r.head[1] + 9); }
    if (x0 > x1) return [0, 0, 200, 140];
    for (const b of propBounds(spec.props)) { take(b[0], b[1]); take(b[2], b[3]); }
    const showFloor = !spec.props || spec.props.floor !== false;
    if (showFloor && y1 > FLOOR - 40) take(x0, FLOOR + 7);
    const pad = opts.pad ?? 12, labelH = opts.label === false ? 0 : 14;
    x0 -= pad; x1 += pad; y0 -= pad; y1 += pad * .5 + labelH;
    let w = x1 - x0, h = y1 - y0;
    const minW = 200 / (opts.maxZoom ?? 2.2);
    if (w < minW) { x0 -= (minW - w) / 2; w = minW; }
    if (h < w * .7) { const d = w * .7 - h; y0 -= d / 2; h = w * .7; } else { const d = h / .7 - w; x0 -= d / 2; w = h / .7; }
    if (w > 260) return [0, 0, 200, 140];
    if (w > 200) { x0 -= 0; }
    if (showFloor && y0 + h < FLOOR + 7) y0 = FLOOR + 7 - h; // keep the floor line in frame when the figure is near it
    return [x0, y0, w, h].map(f1);
  }
  function labelEl(parent, vb) { const s = vb[2] / 200; return el('text', { x: f1(vb[0] + vb[2] / 2), y: f1(vb[1] + vb[3] - 6 * s), 'text-anchor': 'middle', 'font-size': f1(8 * s), fill: 'var(--fig-mut, #b8aee0)', 'font-family': 'inherit' }, parent); }

  // Mount an animated figure. spec = { props, frames:[{pose, t(ms), hold(ms), label}], loop }
  function mount(container, spec, opts = {}) {
    container.innerHTML = '';
    const vb = opts.viewBox || frameBox(spec, opts);
    const svg = el('svg', { viewBox: vb.join(' '), class: 'fig', role: 'img', 'aria-label': opts.label || 'Exercise animation' }, container);
    const gp = el('g', {}, svg), gf = el('g', {}, svg);
    drawProps(gp, spec.props);
    const label = labelEl(svg, vb);
    const frames = spec.frames;
    const segs = []; let total = 0;
    for (let i = 0; i < frames.length; i++) { const a = frames[i], b = frames[(i + 1) % frames.length]; const hold = a.hold ?? 500, move = b.t ?? 900; segs.push({ a, b, start: total, hold, move }); total += hold + move; }
    let raf = 0, t0 = performance.now(), paused = false, lastLabel = null;
    function frameAt(ms) { const m = ms % total; for (const s of segs) { if (m < s.start + s.hold) return { pose: s.a.pose, label: s.a.label }; if (m < s.start + s.hold + s.move) { const t = ease((m - s.start - s.hold) / s.move); return { pose: mix(s.a.pose, s.b.pose, t), label: s.a.label }; } } return { pose: frames[0].pose, label: frames[0].label }; }
    function draw(ms) { gf.innerHTML = ''; const f = frameAt(ms); drawPose(gf, { ...f.pose, props: spec.props }); if (f.label !== lastLabel) { label.textContent = f.label || ''; lastLabel = f.label; } }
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
    const n = spec.frames.length; const W = 200 * n; const vb = opts.viewBox || frameBox(spec, opts);
    const svg = el('svg', { viewBox: `0 0 ${W} 140`, class: 'fig strip', role: 'img', 'aria-label': opts.label || 'Exercise key positions' }, container);
    spec.frames.forEach((f, i) => {
      const cell = el('svg', { x: i * 200, y: 0, width: 200, height: 140, viewBox: vb.join(' ') }, svg);
      drawProps(el('g', {}, cell), spec.props); drawPose(el('g', {}, cell), { ...f.pose, props: spec.props });
      labelEl(cell, vb).textContent = (i + 1) + '. ' + (f.label || '');
      if (i) el('line', { x1: i * 200, y1: 20, x2: i * 200, y2: 120, stroke: 'var(--fig-prop, #9a90c8)', 'stroke-width': 1, opacity: .4 }, svg);
    });
    return svg;
  }

  root.Figure = { resolve, mix, mount, strip, drawPose, drawProps, frameBox, FLOOR, L };
})(typeof window !== 'undefined' ? window : globalThis);
