import { createRng, easeInOut, wrapZ } from './rng.js';
export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 2000;
export const RUMBLE_LENGTH = 3;
export const TOTAL_LAPS = 3;
const PALETTE = {
light: {
road: '#464d5e',
grass: '#598d4c',
sand: '#d8bc82',
rumble: '#e24c38',
lane: 'rgba(255, 246, 224, 0.52)',
},
dark: {
road: '#3b4150',
grass: '#4a7a40',
sand: '#c9ab72',
rumble: '#f7efe0',
lane: 'rgba(255, 246, 224, 0.0)',
},
start: {
road: '#232938',
grass: '#4a7a40',
sand: '#d8bc82',
rumble: '#ffbf3c',
lane: 'rgba(255, 255, 255, 0.0)',
},
finish: {
road: '#f8f2e4',
grass: '#598d4c',
sand: '#c9ab72',
rumble: '#1e2738',
lane: 'rgba(255, 255, 255, 0.0)',
},
};
const BILLBOARD_LABELS = ['SOLAR', 'TURBO', 'CREST', 'APEX', 'BRISA', 'VELO'];
function buildMinimap(segments) {
const pts = [];
let x = 0;
let y = 0;
let angle = -Math.PI / 2;
const step = 4;
for (let i = 0; i < segments.length; i += step) {
const seg = segments[i];
angle += seg.curve * 0.0086 * step;
x += Math.cos(angle) * 2.2;
y += Math.sin(angle) * 2.2;
pts.push({ x, y, i });
}
const endX = x;
const endY = y;
const n = pts.length;
let minX = Infinity;
let maxX = -Infinity;
let minY = Infinity;
let maxY = -Infinity;
for (let k = 0; k < n; k++) {
const t = k / (n - 1);
pts[k].x -= endX * t;
pts[k].y -= endY * t;
if (pts[k].x < minX) minX = pts[k].x;
if (pts[k].x > maxX) maxX = pts[k].x;
if (pts[k].y < minY) minY = pts[k].y;
if (pts[k].y > maxY) maxY = pts[k].y;
}
const w = Math.max(1, maxX - minX);
const h = Math.max(1, maxY - minY);
const scale = 1 / Math.max(w, h);
const ox = (1 - w * scale) * 0.5;
const oy = (1 - h * scale) * 0.5;
return pts.map((p) => ({
x: ox + (p.x - minX) * scale,
y: oy + (p.y - minY) * scale,
segIdx: p.i,
}));
}
export function createTrack(seed = 1) {
const rng = createRng((seed * 7919) + 131);
const segments = [];
function lastY() {
return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}
function addSegment(curve, y, coastal = 0) {
const n = segments.length;
const isAlt = Math.floor(n / RUMBLE_LENGTH) % 2 === 0;
segments.push({
index: n,
p1: { world: { y: lastY(), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
p2: { world: { y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
curve,
coastal,
color: isAlt ? PALETTE.light : PALETTE.dark,
sprites: [],
cars: [],
boostPad: null,
isStartLine: false,
});
}
function addRoad(enter, hold, leave, curve, yDelta, coastal = 0) {
const startY = lastY();
const endY = startY + yDelta * SEGMENT_LENGTH;
const total = enter + hold + leave;
for (let n = 0; n < enter; n++) {
addSegment(easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total), coastal);
}
for (let n = 0; n < hold; n++) {
addSegment(curve, easeInOut(startY, endY, (enter + n) / total), coastal);
}
for (let n = 0; n < leave; n++) {
addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total), coastal);
}
}
addRoad(0, 72, 0, 0, 0, 0.25);             // Start/Finish straight
addRoad(24, 58, 22, 2.7, 16, 0.65);       // Turn 1: Sweeping uphill right
addRoad(18, 28, 18, 0.8, 10, 0.9);        // Upper terrace approach
addRoad(26, 62, 24, -3.4, -18, 1.0);      // Coastal Ridge downhill left hairpin
addRoad(16, 36, 16, 0, -10, 1.0);         // Oceanfront blast
addRoad(20, 42, 18, 2.9, 6, 0.85);        // Palm S-curve right
addRoad(18, 44, 20, -3.1, 14, 0.7);       // Palm S-curve left climb
addRoad(18, 32, 18, 0, 0, 0.4);           // Cypress straight (item stretch)
addRoad(28, 70, 26, 3.6, -20, 0.55);      // Sunset double-apex drift bend
addRoad(18, 30, 18, -1.8, -6, 0.4);       // Final chicane kink left
addRoad(22, 46, 22, 2.2, 8, 0.35);        // Final sweeping right onto straight
addRoad(0, 76, 0, 0, -lastY() / SEGMENT_LENGTH, 0.25); // Smooth close to start line
for (let i = 0; i < 6; i++) {
segments[i].isStartLine = true;
if (i < 2) segments[i].color = PALETTE.start;
else if (i < 4) segments[i].color = PALETTE.finish;
else segments[i].color = PALETTE.start;
}
segments[4].sprites.push({ type: 'arch', x: 0, label: 'SUNCREST GP', isFinish: true });
segments[Math.floor(segments.length * 0.33)].sprites.push({ type: 'arch', x: 0, label: 'COASTAL RIDGE' });
segments[Math.floor(segments.length * 0.68)].sprites.push({ type: 'arch', x: 0, label: 'SUNSET BEND' });
for (let i = 8; i < 56; i += 16) {
segments[i].sprites.push({ type: 'grandstand', x: -2.55 });
segments[i].sprites.push({ type: 'flagpole', x: 1.75 });
}
for (let i = 10; i < 70; i += 20) {
segments[i].sprites.push({ type: 'lamp', x: -1.48 });
segments[i].sprites.push({ type: 'lamp', x: 1.48 });
}
for (let i = segments.length - 68; i < segments.length - 6; i += 20) {
segments[i].sprites.push({ type: 'lamp', x: -1.48 });
segments[i].sprites.push({ type: 'lamp', x: 1.48 });
}
for (let i = 12; i < segments.length - 10; i++) {
const seg = segments[i];
const absCurve = Math.abs(seg.curve);
if (absCurve > 2.0 && i % 7 === 0) {
const outside = seg.curve > 0 ? -1.42 : 1.42;
seg.sprites.push({ type: 'chevron', x: outside, dir: seg.curve > 0 ? 1 : -1 });
}
if (absCurve > 2.6 && i % 11 === 0) {
const inside = seg.curve > 0 ? 1.38 : -1.38;
seg.sprites.push({ type: 'tires', x: inside });
}
if (i > 58 && i % 43 === 0) {
const side = rng.next() > 0.5 ? -1.95 : 1.95;
seg.sprites.push({
type: 'billboard',
x: side,
label: BILLBOARD_LABELS[(i + rng.int(0, 5)) % BILLBOARD_LABELS.length],
tone: i % 3,
});
}
if (i % 4 === 0 && (i < 6 || i > 58)) {
const treeLeft = seg.coastal > 0.65 && rng.next() > 0.35
? 'palm'
: rng.next() > 0.45 ? 'pine' : 'cypress';
const treeRight = seg.coastal > 0.65 && rng.next() > 0.35
? 'palm'
: rng.next() > 0.5 ? 'cypress' : 'pine';
seg.sprites.push({ type: treeLeft, x: -rng.range(1.65, 3.6), scale: rng.range(0.85, 1.3) });
seg.sprites.push({ type: treeRight, x: rng.range(1.65, 3.6), scale: rng.range(0.85, 1.3) });
}
if (i % 9 === 0) {
seg.sprites.push({ type: 'bush', x: -rng.range(1.5, 2.3), scale: rng.range(0.7, 1.1) });
seg.sprites.push({ type: 'bush', x: rng.range(1.5, 2.3), scale: rng.range(0.7, 1.1) });
}
}
const boostIndices = [
92,
255,
430,
605,
780,
segments.length - 125,
];
const boostPads = [];
for (let b = 0; b < boostIndices.length; b++) {
const idx = boostIndices[b] % segments.length;
const laneX = b % 2 === 0 ? -0.35 : 0.35;
const pad = { segIdx: idx, x: laneX, width: 0.42, z: idx * SEGMENT_LENGTH };
boostPads.push(pad);
for (let k = 0; k < 4; k++) {
const s = segments[(idx + k) % segments.length];
s.boostPad = { x: laneX, width: 0.42, stripe: k };
}
}
const itemRowFractions = [0.075, 0.24, 0.46, 0.67, 0.85];
const itemBoxAnchors = [];
for (const frac of itemRowFractions) {
const segIdx = Math.floor(segments.length * frac);
const z = segIdx * SEGMENT_LENGTH;
const lanes = [-0.62, -0.21, 0.21, 0.62];
for (const x of lanes) {
itemBoxAnchors.push({ z, x });
}
}
const length = segments.length * SEGMENT_LENGTH;
const minimap = buildMinimap(segments);
function findSegment(z) {
const wrapped = wrapZ(z, length);
const idx = Math.floor(wrapped / SEGMENT_LENGTH) % segments.length;
return segments[idx];
}
return {
name: 'Suncrest Circuit',
segments,
segmentCount: segments.length,
segmentLength: SEGMENT_LENGTH,
roadWidth: ROAD_WIDTH,
length,
boostPads,
itemBoxAnchors,
minimap,
findSegment,
};
}
