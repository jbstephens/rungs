import fs from 'node:fs'; import * as P from '../data/poses.mjs';
const items = [
 ['stand', P.stand()], ['squat 1', P.squat(1)], ['seated', P.seated(), { chair: { x: 70 } }], ['lunge 1', P.lunge(1)], ['pistol 1', P.pistol(1)], ['stepup 0', P.stepUp(0, 30), { box: { x: 100, w: 36, h: 30 } }], ['stepup 1', P.stepUp(1, 30), { box: { x: 100, w: 36, h: 30 } }], ['jump', P.jumpSquat(1)],
 ['wall top', P.push(0, { hand: [152, 52], ankle: [100, 120], flatFeet: true }), { wall: { x: 156 } }], ['wall btm', P.push(1, { hand: [152, 52], ankle: [100, 120], flatFeet: true }), { wall: { x: 156 } }],
 ['counter top', P.push(0, { hand: [150, 78], ankle: [84, 120], flatFeet: true }), { box: { x: 150, w: 40, h: 42 } }], ['counter btm', P.push(1, { hand: [150, 78], ankle: [84, 120], flatFeet: true }), { box: { x: 150, w: 40, h: 42 } }],
 ['lowbox top', P.push(0, { hand: [148, 100], ankle: [60, 120] }), { box: { x: 146, w: 40, h: 20 } }], ['lowbox btm', P.push(1, { hand: [148, 100], ankle: [60, 120] }), { box: { x: 146, w: 40, h: 20 } }],
 ['floor top', P.push(0)], ['floor btm', P.push(1)], ['knee top', P.push(0, { knees: true })], ['knee btm', P.push(1, { knees: true })],
 ['decline top', P.push(0, { hand: [140, 120], ankle: [50, 100] }), { box: { x: 30, w: 30, h: 20 } }], ['decline btm', P.push(1, { hand: [140, 120], ankle: [50, 100] }), { box: { x: 30, w: 30, h: 20 } }],
 ['plank elbow', P.plankElbow()], ['plank knee', P.plankKnee()], ['side plank', P.sidePlank(false)], ['archer', P.archerPush(1)], ['one arm', P.oneArmPush(1)],
 ['pike 0', P.pike(0)], ['pike 1', P.pike(1)], ['pike box 0', P.pike(0, { ankle: [66, 96] }), { box: { x: 40, w: 36, h: 24 } }], ['pike box 1', P.pike(1, { ankle: [66, 96] }), { box: { x: 40, w: 36, h: 24 } }],
 ['hs 0', P.handstand(0), { wall: { x: 124 } }], ['hs 1', P.handstand(1), { wall: { x: 124 } }], ['wallwalk', P.wallWalk(1), { wall: { x: 124 } }],
 ['row 0', P.row(0), { bar: { y: 60, x1: 80, x2: 130, posts: false } }], ['row 1', P.row(1), { bar: { y: 60, x1: 80, x2: 130, posts: false } }],
 ['row bent 0', P.row(0, { bentKnees: true, bar: [104, 78] }), { table: { x: 84, w: 60, h: 42 } }], ['row bent 1', P.row(1, { bentKnees: true, bar: [104, 78] }), { table: { x: 84, w: 60, h: 42 } }],
 ['standrow 0', P.standingRow(0)], ['standrow 1', P.standingRow(1)],
 ['hang 0', P.hang(0), { bar: { y: 18 } }], ['hang .5', P.hang(.5), { bar: { y: 18 } }], ['hang 1', P.hang(1), { bar: { y: 18 } }], ['hang knees', P.hang(0, { knees: true }), { bar: { y: 18 } }], ['scap', P.hang(1, { scap: true }), { bar: { y: 18 } }],
 ['hinge 1', P.hinge(1)], ['hinge 1leg', P.hinge(1, { oneLeg: true })], ['bridge dn', P.bridge(false)], ['bridge up', P.bridge(true)], ['bridge 1leg', P.bridge(true, { oneLeg: true })], ['thrust up', P.hipThrust(true), { box: { x: 110, w: 40, h: 34 } }], ['nordic 0', P.nordic(0)], ['nordic 1', P.nordic(1)],
 ['deadbug', P.deadbug(true)], ['hollow', P.hollow(false)], ['legs up', P.lyingLegs(true)], ['hang raise', P.hangingRaise(true), { bar: { y: 18 } }], ['knee raise', P.hangingRaise(true, { knees: true }), { bar: { y: 18 } }], ['dragon 0', P.dragonFlag(0)], ['dragon 1', P.dragonFlag(1)], ['birddog', P.birdDog(true)],
 ['bench dip 0', P.benchDip(0), { box: { x: 60, w: 36, h: 26 } }], ['bench dip 1', P.benchDip(1), { box: { x: 60, w: 36, h: 26 } }], ['bar dip 0', P.barDip(0), { pbars: { x1: 70, x2: 130, y: 90 } }], ['bar dip 1', P.barDip(1), { pbars: { x1: 70, x2: 130, y: 90 } }],
 ['lsit 1', P.lsit(1), { pbars: { x1: 70, x2: 130, y: 96 } }], ['lsit 3', P.lsit(3), { pbars: { x1: 70, x2: 130, y: 96 } }],
 ['lever 0', P.frontLever(0), { bar: { y: 18 } }], ['lever 1', P.frontLever(1), { bar: { y: 18 } }], ['lever 2', P.frontLever(2), { bar: { y: 18 } }], ['lever 3', P.frontLever(3), { bar: { y: 18 } }], ['lever 4', P.frontLever(4), { bar: { y: 18 } }],
 ['planche 0', P.planche(0)], ['planche 1', P.planche(1)], ['planche 2', P.planche(2)], ['planche 3', P.planche(3)], ['planche 4', P.planche(4)], ['muscleup', P.muscleUpTop(), { bar: { y: 60 } }],
 ['toe knees', P.toeReach('knees')], ['toe shins', P.toeReach('shins')], ['toe toes', P.toeReach('toes')], ['toe floor', P.toeReach('floor')], ['toe bent', P.toeReach('toes', { kneesBent: true })], ['seated fold', P.seatedFold(1)],
 ['hip flexor', P.hipFlexorLunge()], ['couch', P.couchStretch(), { wall: { x: 44 } }], ['pigeon', P.pigeon()], ['90/90', P.ninety()], ['catcow a', P.catCow(false)], ['catcow b', P.catCow(true)], ['child', P.childPose()],
 ['wall slide up', P.wallSlide(true), { wall: { x: 118 } }], ['towel 0', P.towelDislocate(0)], ['towel 1', P.towelDislocate(1)], ['towel 2', P.towelDislocate(2)], ['arm circ', P.armCircles(.3)], ['leg swing', P.legSwing(true)], ['ankle rock', P.ankleRock(true)], ['thoracic', P.thoracicRot(true)], ['wrist', P.wristPrep(1)], ['calf', P.calfRaise(true)], ['sq2stand 0', P.squatToStand(0)], ['bretzel', P.bretzel()],
];
const fig = fs.readFileSync('src/figure.js', 'utf8');
const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#120d26;color:#f3eeff;font:10px monospace}main{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;padding:6px}div.c{background:#1d1640;border-radius:6px}svg{width:100%;display:block}p{margin:0;padding:2px 4px;color:#b8aee0}</style>
<main>${items.map((it, i) => `<div class="c"><div id="f${i}"></div><p>${i} ${it[0]}</p></div>`).join('')}</main>
<script>${fig}</script><script>const items=${JSON.stringify(items)};items.forEach((it,i)=>{const c=document.getElementById('f'+i);const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 200 140');c.appendChild(svg);const g=document.createElementNS('http://www.w3.org/2000/svg','g');svg.appendChild(g);Figure.drawProps(g,Object.assign({floor:true},it[2]||{}));Figure.drawPose(g,it[1]);});</script>`;
fs.mkdirSync('scratch', { recursive: true }); fs.writeFileSync('scratch/posesheet.html', html); console.log('items', items.length);
