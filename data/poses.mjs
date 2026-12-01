// Pose factories for the Rungs figure engine. Angles: 0 right, 90 down, -90 up, 180 left. Floor y = 120.
// Segment lengths must match src/figure.js
export const FLOOR = 120;
const L = { torso: 34, neck: 5, head: 7, ua: 17, fa: 16, th: 22, sh: 22, ft: 9 };
import '../src/figure.js';
const Fig = globalThis.Figure;
const D = Math.PI / 180;
const deg = (x, y) => Math.atan2(y, x) / D;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Two-link inverse kinematics. From point S reach W with links l1,l2; bend = +1 puts the middle joint on the
// clockwise side of S->W (screen coords), -1 on the other side. Returns [angle1, angle2] in degrees.
export function ik(S, W, l1, l2, bend = 1) {
  let d = dist(S, W); const max = l1 + l2 - 0.2, min = Math.abs(l1 - l2) + 0.2; d = Math.min(max, Math.max(min, d));
  const base = Math.atan2(W[1] - S[1], W[0] - S[0]);
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d); const A = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const a1 = base - bend * A; const E = [S[0] + l1 * Math.cos(a1), S[1] + l1 * Math.sin(a1)];
  const a2 = Math.atan2(W[1] - E[1], W[0] - E[0]);
  return [a1 / D, a2 / D];
}
const ikArm = (S, W, bend) => ik(S, W, L.ua, L.fa, bend);
const ikLeg = (H, A, bend) => ik(H, A, L.th, L.sh, bend);
const pt = (p, ang, len) => [p[0] + Math.cos(ang * D) * len, p[1] + Math.sin(ang * D) * len];

// Find the body angle a (deg above horizontal, measured from pivot toward shoulder) such that |S - target| = want.
function solveBodyAngle(pivot, len, target, want, lo, hi) {
  let best = lo, bestErr = 1e9;
  for (let a = lo; a <= hi; a += 0.5) { const S = [pivot[0] + len * Math.cos(a * D), pivot[1] - len * Math.sin(a * D)]; const e = Math.abs(dist(S, target) - want); if (e < bestErr) { bestErr = e; best = a; } }
  return best;
}

// ---------- standing / squat family ----------
export const stand = (x = 100, extra = {}) => ({ anchor: 'ankle', at: [x, FLOOR], th: 90, sh: 90, ft: 0, torso: -90, ua: [96, 84], fa: [92, 88], ...extra });

// depth 0..1 (0 = standing, 1 = deep squat)
export function squat(depth, { x = 104, lean = 25, arms = 'front' } = {}) {
  const th = 90 - 105 * depth, sh = 90 + 12 * depth, torso = -90 + lean * depth;
  const ua = arms === 'front' ? 90 - 90 * depth : arms === 'hips' ? 150 : [96, 84];
  const fa = arms === 'front' ? 90 - 90 * depth : arms === 'hips' ? -30 : [92, 88];
  return { anchor: 'ankle', at: [x, FLOOR], th, sh, ft: 0, torso, ua, fa };
}
export const seated = (x = 104) => ({ anchor: 'ankle', at: [x, FLOOR], th: 0, sh: 100, ft: 0, torso: -78, ua: 0, fa: 0 });
export function lunge(depth, { x = 108, rearFoot = null } = {}) {
  // front foot planted at x; back toe planted 46 behind (or the rear foot resting on a box at rearFoot); hip sinks with depth
  const hip = [x - 8 - 6 * depth, FLOOR - 44 + 25 * depth];
  const [fth, fsh] = ikLeg(hip, [x, FLOOR], 1);
  const ft1 = rearFoot ? 180 : 20 + 65 * depth;
  const ankle = rearFoot ? rearFoot : [x - 46 - Math.cos(ft1 * D) * L.ft, FLOOR - Math.sin(ft1 * D) * L.ft];
  const [bth, bsh] = ikLeg(hip, ankle, -1);
  return { anchor: 'ankle', at: [x, FLOOR], side: 0, th: [fth, bth], sh: [fsh, bsh], ft: [0, ft1], torso: -90 + 6 * depth, ua: [96, 84], fa: [92, 88] };
}
export function pistol(depth, { x = 104 } = {}) {
  const th = 90 - 115 * depth, sh = 90 + 22 * depth, torso = -90 + 40 * depth;
  const fth = depth ? 90 - 85 * depth - 5 : 70, fsh = depth ? fth + 5 : 70;
  return { anchor: 'ankle', at: [x, FLOOR], side: 0, th: [th, fth], sh: [sh, fsh], ft: [0, depth ? 10 : 0], torso, ua: -20 * depth, fa: -20 * depth };
}
export const stepUp = (phase, box) => {
  const front = [112, FLOOR - box], arms = { ua: [96, 84], fa: [92, 88] };
  if (phase === 1) return { anchor: 'ankle', at: front, side: 0, th: [90, 90], sh: [90, 90], ft: [0, 0], torso: -90, ...arms };
  if (phase === 0.5) { const hip = [front[0] - 4, front[1] - 42]; const [th0, sh0] = ikLeg(hip, front, 1); const [th1, sh1] = ikLeg(hip, [90, FLOOR - box - 10], 1); return { anchor: 'ankle', at: front, side: 0, th: [th0, th1], sh: [sh0, sh1], ft: [0, 10], torso: -88, ...arms }; }
  const hip = [92, FLOOR - 44]; const [th0, sh0] = ikLeg(hip, front, 1);
  return { anchor: 'ankle', at: [92, FLOOR], side: 1, th: [th0, 90], sh: [sh0, 90], ft: [0, 0], torso: -85, ...arms };
};

// ---------- push family (hands fixed, body pivots on toes, heels or knees) ----------
// Geometry is built from the hand (wrist) position: at the top the arm meets the body at `perp` degrees,
// which fixes where the pivot sits on the floor; the shoulder then descends along the arc the rigid body
// sweeps around that pivot until it is `bottom` units from the hand. `wall` (x of a wall to the right)
// keeps the head clear of it. ankle = toe position when toes are down, heel position when flatFeet.
function circleHit(P, rp, H, rh, prefer) { // intersection of two circles, pick the point with max dot(S-H, prefer)
  const d = dist(P, H); const a = (rp * rp - rh * rh + d * d) / (2 * d); const hh = Math.sqrt(Math.max(0, rp * rp - a * a));
  const ux = (H[0] - P[0]) / d, uy = (H[1] - P[1]) / d; const M = [P[0] + a * ux, P[1] + a * uy];
  const c = [[M[0] - hh * uy, M[1] + hh * ux], [M[0] + hh * uy, M[1] - hh * ux]];
  const dot = S => (S[0] - H[0]) * prefer[0] + (S[1] - H[1]) * prefer[1];
  return dot(c[0]) >= dot(c[1]) ? c[0] : c[1];
}
export function push(depth, { hand = [126, FLOOR], ankle = [50, FLOOR], knees = false, kneeAt, flatFeet = false, perp = 82, bottom, wall, elbow = -1 } = {}) {
  const n = wall ? [-1, 0] : [0, -1];
  const pivotY = knees ? (kneeAt ? kneeAt[1] : FLOOR) : flatFeet ? ankle[1] : ankle[1] - L.ft;
  const len = knees ? L.th + L.torso : L.sh + L.th + L.torso;
  const arm = L.ua + L.fa - 1.5;
  const PH = Math.sqrt(len * len + arm * arm - 2 * len * arm * Math.cos(perp * D));
  const dy = Math.min(Math.abs(pivotY - hand[1]), PH - 4);
  const P = [hand[0] - Math.sqrt(PH * PH - dy * dy), pivotY];
  const S0 = circleHit(P, len, hand, arm, n);
  const dir0 = [(S0[0] - hand[0]) / arm, (S0[1] - hand[1]) / arm];
  let want1 = Math.max(bottom ?? (knees ? 19 : 13), PH - len + .5);
  let S, torso, head;
  for (let i = 0; i < 40; i++) {
    const want = arm + (want1 - arm) * depth;
    S = circleHit(P, len, hand, want, dir0);
    torso = deg(S[0] - P[0], S[1] - P[1]);
    head = wall ? torso - 12 : torso + 8 * depth;
    if (!wall) { const lim = (FLOOR - 9.5 - S[1]) / (L.neck + L.head); if (lim < 1 && Math.sin(head * D) > lim) head = deg(Math.cos(head * D), lim); }
    if (!wall) break;
    const hx = S[0] + Math.cos(head * D) * (L.neck + L.head) + L.head + 1.5;
    if (hx <= wall - 1.5 || want1 >= arm) break; want1 += 1;
  }
  const [ua, fa] = ikArm(S, hand, elbow); // elbow toward the feet by default
  const leg = torso + 180;
  if (knees) return { anchor: 'hand', at: hand, torso, th: leg, sh: 180, ft: -90, ua, fa, head };
  return { anchor: 'hand', at: hand, torso, th: leg, sh: leg, ft: flatFeet ? 0 : 90, ua, fa, head };
}
export const plankHigh = () => push(0);
// Elbow planks: forearm flat, upper arm near vertical, body a straight line from the shoulder to the feet/knees.
function lineBody(S, foot, len) { const d = dist(S, foot); const a = deg(S[0] - foot[0], S[1] - foot[1]); return { a, d, over: d - len }; }
export const plankElbow = () => { const elbow = [132, FLOOR]; const S = pt(elbow, 96 + 180, L.ua); const ankle = [56, FLOOR - L.ft]; const { a } = lineBody(S, ankle, 78); return { anchor: 'elbow', at: elbow, ua: 96, fa: 0, torso: a, th: a + 180, sh: a + 180, ft: 90, head: a - 8 }; };
export const plankKnee = () => { const elbow = [128, FLOOR]; const S = pt(elbow, 100 + 180, L.ua); const knee = [78, FLOOR]; const { a } = lineBody(S, knee, 56); return { anchor: 'elbow', at: elbow, ua: 100, fa: 0, torso: a, th: a + 180, sh: 180, ft: -90, head: a - 8 }; };
// Side plank: supporting (near) arm on the elbow, top arm up. knees: knee plank. legUp raises the top leg.
// foot / knee: rest the top leg on a box at that point (Copenhagen plank), bottom leg hangs just under it.
export function sidePlank(knees, { legUp = false, foot = null, knee = null } = {}) {
  const elbow = foot || knee ? [112, FLOOR] : knees ? [122, FLOOR] : [124, FLOOR];
  const S = pt(elbow, 96 + 180, L.ua);
  const base = { anchor: 'elbow', at: elbow, side: 0, ua: [96, -90], fa: [0, -90], head: null };
  if (foot) { const { a } = lineBody(S, foot, 78); return { ...base, torso: a, head: a - 10, th: [a + 180 + 9, a + 180], sh: [a + 180 + 9, a + 180], ft: [180, 180] }; }
  if (knee) { const { a } = lineBody(S, knee, 56); return { ...base, torso: a, head: a - 10, th: [a + 180 + 10, a + 180], sh: [a + 180 + 70, 180], ft: [180, 180] }; }
  if (knees) { const kn = [70, FLOOR]; const { a } = lineBody(S, kn, 56); return { ...base, torso: a, head: a - 10, th: [a + 180, a + 180], sh: [180, 180], ft: [180, 180] }; }
  const ankle = [50, FLOOR]; const { a } = lineBody(S, ankle, 78); const leg = a + 180;
  return { ...base, torso: a, head: a - 10, th: [leg, legUp ? leg + 30 : leg], sh: [leg, legUp ? leg + 30 : leg], ft: [180, 180] };
}

// pike push-up: feet fixed, hands fixed, shoulder drops toward hands. footY lets feet sit on a box.
export function pike(depth, { hand = [128, FLOOR], ankle = [66, FLOOR] } = {}) {
  const top = [hand[0] - 25.3, hand[1] - 21.2];           // straight arm/torso line at 40 degrees
  const bot = [hand[0] - 7, hand[1] - 13];
  const S = [top[0] + (bot[0] - top[0]) * depth, top[1] + (bot[1] - top[1]) * depth];
  const dir = depth ? 215 : 220; const hip = pt(S, dir, L.torso);
  const [ua, fa] = ikArm(S, hand, -1);
  const [th, sh] = ikLeg(hip, ankle, 1);
  return { anchor: 'hand', at: hand, torso: dir - 180, th, sh, ft: 0, ua, fa, head: dir - 180 + 10 };
}

// handstand against a wall: hands fixed, shoulder lowers for HSPU. bend 0..1
export function handstand(bend = 0, { hand = [116, FLOOR] } = {}) {
  const S = [hand[0] - 3 * bend, hand[1] - (L.ua + L.fa - 1) + 13 * bend];
  const [ua, fa] = ikArm(S, hand, -1); // elbows bend away from the wall
  return { anchor: 'hand', at: hand, torso: 90, th: -90, sh: -90, ft: -60, ua, fa, head: 100 };
}
// wall walk: wall at x=70 on the left behind the feet; phase 0 push-up with toes at the wall, phase 1 walked up it
// re-anchor a pose on another joint (so a tween keeps that joint planted)
export function reanchor(p, anchor, side = 1) { const r = Fig.resolve(p); const at = anchor === 'toe' ? r.limbs[side].toe : anchor === 'ankle' ? r.limbs[side].ankle : anchor === 'hand' ? r.limbs[side].wrist : r.hip; return { ...p, anchor, at, side }; }
export const wallWalk = (phase) => reanchor(wallWalkRaw(phase), 'toe');
const wallWalkRaw = (phase) => {
  if (phase === 0) return { ...push(0, { hand: [155.6, FLOOR] }), ft: 96 };
  if (phase === 0.5) { const hand = [128, FLOOR], S = [122, 89]; const [ua, fa] = ikArm(S, hand, -1); const hip = pt(S, 25 + 180, L.torso); const [th, sh] = ikLeg(hip, [76, 56], -1); return { anchor: 'hand', at: hand, torso: 25, th, sh, ft: -96, ua, fa, head: 40 }; }
  return { anchor: 'hand', at: [100, FLOOR], torso: 60, th: -110, sh: -90, ft: -120, ua: 95, fa: 95, head: 75 };
};

// ---------- pull family ----------
// Inverted row: heels fixed on floor, hands on bar. depth 0 arms straight, 1 chest to bar.
export function row(depth, { bar = [104, 60], heel = [38, FLOOR], bentKnees = false, range = [0, 85], flatFeet = false } = {}) {
  const len = L.sh + L.th + L.torso; const want = L.ua + L.fa - 1 - (L.ua + L.fa - 14) * depth;
  if (bentKnees) {
    // knees bent 90, pivot at the heel: thigh and torso form the lever; shin vertical-ish
    const knee = [heel[0] + 6, heel[1] - L.sh + 1]; const len2 = L.th + L.torso;
    const a = solveBodyAngle(knee, len2, bar, want, 0, 85); const S = [knee[0] + len2 * Math.cos(a * D), knee[1] - len2 * Math.sin(a * D)];
    const [ua, fa] = ikArm(S, bar, 1);
    return { anchor: 'hand', at: bar, torso: -a, th: 180 - a, sh: 95, ft: 0, ua, fa, head: -a };
  }
  const a = solveBodyAngle(heel, len, bar, want, range[0], range[1]);
  const S = [heel[0] + len * Math.cos(a * D), heel[1] - len * Math.sin(a * D)];
  const [ua, fa] = ikArm(S, bar, 1); // elbows behind the body
  return { anchor: 'hand', at: bar, torso: -a, th: 180 - a, sh: 180 - a, ft: flatFeet ? 0 : -35, ua, fa, head: -a };
}
// Hang from a bar at bar=[x,y]. pulled 0 = dead hang, 1 = chin over bar. knees tucks the legs
export function hang(pulled, { bar = [100, 18], knees = false, scap = false } = {}) {
  const drop = scap ? L.ua + L.fa - 1 - 6 * pulled : (L.ua + L.fa - 1) - (L.ua + L.fa - 1 - 9) * pulled;
  const S = [bar[0] + 4 * pulled, bar[1] + drop];
  const [ua, fa] = ikArm(S, bar, -1); // elbows forward/down
  return { anchor: 'hand', at: bar, torso: -90, th: knees ? 10 : 93, sh: knees ? 100 : 93, ft: knees ? 90 : 70, ua, fa, head: -90 };
}
export const negativeTop = () => hang(1);
export const standingRow = (depth) => row(depth, { bar: [118, 50], heel: [112, FLOOR], range: [88, 130], flatFeet: true }); // door-frame row: lean back, pull chest to hands

// ---------- hinge family ----------
export function hinge(depth, { x = 104, oneLeg = false } = {}) {
  const t = -90 + 80 * depth;
  if (oneLeg) return { anchor: 'ankle', at: [x, FLOOR], side: 0, th: [95 + 6 * depth, 90 + 90 * depth + 60 * depth], sh: [88, 180 - 10], ft: [0, 100], torso: t, ua: 90 + 20 * depth, fa: 90 + 20 * depth, head: t + 10 };
  return { anchor: 'ankle', at: [x, FLOOR], th: 95 + 10 * depth, sh: 88, ft: 0, torso: t, ua: 90 + 15 * depth, fa: 90 + 15 * depth, head: t + 10 };
}
export const bridge = (up, { oneLeg = false } = {}) => ({ anchor: 'hip', at: [96, up ? 94 : 112], torso: up ? 158 : 178, th: oneLeg ? [-55, -110] : -55, sh: oneLeg ? [88, -110] : 88, ft: 0, ua: 170, fa: 175, head: up ? 158 : 178 });
export function hipThrust(up, { oneLeg = false } = {}) {
  const S = [52, FLOOR - 26]; const hip = up ? [84, 96] : [78, 110]; const torso = deg(S[0] - hip[0], S[1] - hip[1]);
  const [th, sh] = ikLeg(hip, [102, FLOOR], 1);
  const ua = [-60, -60], fa = [60, 60];
  if (oneLeg) return { anchor: 'shoulder', at: S, torso, head: torso + (up ? 0 : -8), th: [th, -15], sh: [sh, -15], ft: [0, -20], ua, fa };
  return { anchor: 'shoulder', at: S, torso, head: torso + (up ? 0 : -8), th, sh, ft: 0, ua, fa };
}
export const nordic = (phase) => phase === 0 ? { anchor: 'knee', at: [96, FLOOR], torso: -90, th: 90, sh: 180, ft: -90, ua: [96, 84], fa: [92, 88] } : { anchor: 'knee', at: [96, FLOOR], torso: -40, th: 40, sh: 180, ft: -90, ua: 20, fa: 50, head: -30 };

// ---------- core ----------
export const deadbug = (ext) => ext ? { anchor: 'hip', at: [100, 112], torso: 180, th: [-90, -8], sh: [0, -8], ft: 0, ua: [-90, 175], fa: [-90, 175], head: 180 } : { anchor: 'hip', at: [100, 112], torso: 180, th: -90, sh: 0, ft: 0, ua: -90, fa: -90, head: 180 };
export const hollow = (tuck) => ({ anchor: 'hip', at: [100, 112], torso: -168, th: tuck ? -60 : -15, sh: tuck ? 50 : -15, ft: tuck ? 0 : -20, ua: -172, fa: -172, head: -150 });
export const lyingLegs = (up) => ({ anchor: 'hip', at: [100, 112], torso: 180, th: up ? -80 : -8, sh: up ? -80 : -8, ft: 0, ua: 180, fa: 180, head: 180 });
export const hangingRaise = (up, { knees = false } = {}) => ({ anchor: 'hand', at: [100, 18], torso: -92, th: up ? (knees ? -20 : 0) : 92, sh: up ? (knees ? 90 : 0) : 92, ft: up ? 20 : 70, ua: -88, fa: -88, head: -92 });
export const dragonFlag = (phase) => { const a = phase === 0 ? 70 : 28; return { anchor: 'shoulder', at: [60, 108], torso: 180 - a, th: -a, sh: -a, ft: -a, ua: -170, fa: 120, head: 180 }; };
export function quad({ torso = -10, hand = [143, FLOOR], knee = [92, FLOOR], head = null } = {}) {
  const hip = [knee[0], knee[1] - L.th]; const S = pt(hip, torso, L.torso); const [ua, fa] = ikArm(S, hand, -1);
  return { anchor: 'knee', at: knee, side: 0, torso, th: 90, sh: 180, ft: -90, ua, fa, head: head ?? torso };
}
export const birdDog = (ext) => { const q = quad(); return ext ? { ...q, th: [90, 180], sh: [180, 180], ft: [-90, 180], ua: [q.ua, -4], fa: [q.fa, -4] } : q; };

// ---------- dips ----------
export const benchDip = (depth, { straight = false } = {}) => { const hand = [96, 98]; const S = [96 + 2 * depth, 66 + 18 * depth]; const [ua, fa] = ikArm(S, hand, -1); const hip = pt(S, 100, L.torso); const [th, sh] = straight ? [-8, 20] : ikLeg(hip, [130, FLOOR], 1); return { anchor: 'hand', at: hand, torso: -100, th, sh, ft: straight ? 10 : 0, ua, fa, head: -100 }; };
export const barDip = (depth) => { const hand = [100, 56]; const S = [100 + 4 * depth, 56 - 32 + 20 * depth]; const [ua, fa] = ikArm(S, hand, -1); return { anchor: 'hand', at: hand, torso: -95 + 10 * depth, th: 100, sh: 160, ft: 120, ua, fa, head: -95 }; };
export const supportHold = () => barDip(0);

// ---------- holds ----------
export const lsit = (level) => {
  const base = { anchor: 'hand', at: [100, 96], torso: -90, ua: 92, fa: 92 };
  if (level === 0) { const S = [99, 63], hip = [99, 97]; const [th, sh] = ikLeg(hip, [122, FLOOR], 1); return { ...base, th, sh, ft: 0 }; }
  if (level === 1) return { ...base, th: -40, sh: 60, ft: 10 };
  if (level === 2) return { ...base, th: [0, -40], sh: [0, 60], ft: 10 };
  return { ...base, th: 0, sh: 0, ft: 10 };
};
export const frontLever = (level) => { // hanging under a bar, body horizontal, head to the right
  const base = { anchor: 'hand', at: [100, 18], ua: -90, fa: -90, head: 0 };
  if (level === 0) return { ...base, torso: -22, th: -45, sh: 135, ft: 180 };      // tuck, hips below shoulders
  if (level === 1) return { ...base, torso: -8, th: -20, sh: 150, ft: 180 };       // advanced tuck, flat back
  if (level === 2) return { ...base, torso: 2, th: [-15, 180], sh: [150, 180], ft: 180 }; // one leg
  if (level === 3) return { ...base, torso: 0, th: [172, 188], sh: [172, 188], ft: 180 }; // straddle
  return { ...base, torso: 0, th: 180, sh: 180, ft: 180 };
};
export const planche = (level) => {
  if (level === 0) return { anchor: 'hand', at: [114, FLOOR], ua: 100, fa: 100, torso: -25, th: 155, sh: 155, ft: 180, head: -15 }; // lean
  const base = { anchor: 'hand', at: [112, FLOOR], ua: 100, fa: 100, torso: 0, head: 0 };
  if (level === 1) return { ...base, th: -35, sh: 125, ft: 150 };            // tuck
  if (level === 2) return { ...base, th: -5, sh: 160, ft: 120 };             // advanced tuck
  if (level === 3) return { ...base, th: [175, 186], sh: [175, 186], ft: 180 }; // straddle
  return { ...base, th: 180, sh: 180, ft: 180 };
};
export const muscleUpTop = () => { const bar = [100, 60]; const S = [104, 32]; const [ua, fa] = ikArm(S, bar, -1); return { anchor: 'hand', at: bar, torso: -95, th: 100, sh: 120, ft: 90, ua, fa, head: -95 }; };

// ---------- flexibility ----------
// reach: 'knees' | 'shins' | 'toes' | 'floor'
export function toeReach(reach, { x = 104, kneesBent = false } = {}) {
  const t = { stand: -90, knees: -20, shins: 10, toes: 45, floor: 65 }[reach];
  const hip = [x, FLOOR - (kneesBent ? 40 : 44)]; const S = pt(hip, t, L.torso);
  const target = { stand: null, knees: [x + 26, FLOOR - 22], shins: [x + 24, FLOOR - 7], toes: [x + 11, FLOOR], floor: [x + 6, FLOOR] }[reach];
  const [ua, fa] = target ? ikArm(S, target, 1) : [[96, 84], [92, 88]];
  return { anchor: 'ankle', at: [x, FLOOR], th: kneesBent ? 100 : 90, sh: kneesBent ? 80 : 90, ft: 0, torso: t, ua, fa, head: reach === 'stand' ? t : Math.min(t + 20, 12) };
}
export const seatedFold = (depth) => ({ anchor: 'hip', at: [92, 112], torso: -90 + 55 * depth, th: 0, sh: 0, ft: -20, ua: 20 + 20 * depth, fa: 10 + 20 * depth, head: -90 + 55 * depth + 20 });
export const hipFlexorLunge = () => ({ anchor: 'ankle', at: [116, FLOOR], side: 0, th: [0, 150], sh: [90, 180], ft: [0, -90], torso: -92, ua: [96, 84], fa: [92, 88] });
export const deepSquatHold = () => squat(1, { x: 104, lean: 15, arms: 'front' });
export const catCow = (cow) => quad({ torso: cow ? -4 : -14, head: cow ? -45 : 40 });
export const wallSlide = (up) => ({ anchor: 'ankle', at: [103, FLOOR], th: 90, sh: 90, ft: 0, torso: -90, ua: up ? -95 : -110, fa: up ? -90 : -75, head: -90 });
export const towelDislocate = (phase) => ({ anchor: 'ankle', at: [100, FLOOR], th: 90, sh: 90, ft: 0, torso: -90, ua: phase === 0 ? 60 : phase === 1 ? -95 : 240, fa: phase === 0 ? 60 : phase === 1 ? -95 : 240, head: -90 });
export const armCircles = (phase) => ({ anchor: 'ankle', at: [100, FLOOR], th: 90, sh: 90, ft: 0, torso: -90, ua: [-90 + 120 * phase, -90 + 120 * phase + 180], fa: [-90 + 120 * phase, -90 + 120 * phase + 180], head: -90 });
export const legSwing = (fwd) => ({ anchor: 'ankle', at: [100, FLOOR], side: 1, th: [fwd ? 30 : 140, 90], sh: [fwd ? 40 : 120, 90], ft: [0, 0], torso: -90, ua: [-10, 84], fa: [-10, 88], head: -90 });
export const ankleRock = (fwd) => ({ anchor: 'ankle', at: [112, FLOOR], side: 0, th: [fwd ? 10 : -10, 150], sh: [fwd ? 110 : 100, 180], ft: [0, -90], torso: -80, ua: 30, fa: 30, head: -80 });
export const pigeon = () => ({ anchor: 'hip', at: [96, 106], torso: -60, th: [20, 170], sh: [170, 170], ft: [180, 180], ua: 40, fa: 60, head: -40 });
export const ninety = () => ({ anchor: 'hip', at: [100, 112], torso: -88, th: [0, 180], sh: [21, 159], ft: [0, 180], ua: 50, fa: 90, head: -88 });
export const couchStretch = () => ({ anchor: 'knee', at: [54, FLOOR], side: 0, th: [90, 0], sh: [-100, 90], ft: [-100, 0], torso: -92, ua: [96, 84], fa: [92, 88] });
export const thoracicRot = (open) => ({ anchor: 'hip', at: [100, 112], torso: open ? -60 : -120, th: 0, sh: 20, ft: 0, ua: open ? [-20, 160] : [160, 160], fa: open ? [-20, 160] : [160, 160], head: open ? -60 : -120 });
export const wristPrep = (phase) => quad({ torso: phase ? -4 : -14, hand: [140, FLOOR], head: -10 });
export const childPose = () => ({ anchor: 'knee', at: [92, FLOOR], torso: 5, th: 45, sh: 180, ft: 180, ua: 25, fa: 10, head: 0 });

// ---------- misc ----------
export const scapPushup = (protract) => push(protract ? 0 : 0.1);
export const archerPush = (depth) => { const p = push(depth, { hand: [148, FLOOR] }); const S = Fig.resolve(p).shoulder; const a = deg(Math.sqrt(Math.max(1, 33 * 33 - (FLOOR - S[1]) ** 2)), FLOOR - S[1]); return { ...p, side: 0, ua: [p.ua, a], fa: [p.fa, a] }; };
export const oneArmPush = (depth) => { const p = push(depth, { hand: [134, FLOOR] }); return { ...p, side: 0, ua: [p.ua, 150], fa: [p.fa, -150] }; };
export const pseudoPlanche = (depth) => push(depth, { hand: [118, FLOOR], perp: 118, bottom: 18, elbow: 1 });
export const jumpSquat = (phase) => phase === 0 ? squat(.7, { x: 104, arms: 'front' }) : { anchor: 'ankle', at: [104, FLOOR - 16], th: 95, sh: 85, ft: 20, torso: -90, ua: -70, fa: -70 };
export const calfRaise = (up) => ({ anchor: 'ankle', at: [104, up ? FLOOR - 6 : FLOOR], th: 90, sh: 90, ft: up ? 40 : 0, torso: -90, ua: [20, 84], fa: [20, 88], head: -90 });
export const squatToStand = (phase) => phase === 0 ? toeReach('toes', { x: 104, kneesBent: true }) : squat(1, { x: 104, lean: 10, arms: 'front' });
