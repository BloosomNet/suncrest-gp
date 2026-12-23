import { clamp, wrapZ } from './rng.js';
import { triggerBoost, hitKart } from './kart.js';
export const ITEM_TYPES = ['boost', 'banana', 'shell', 'shield'];
export const ITEM_LABELS = {
boost: 'TURBO BOOST',
banana: 'BANANA PEEL',
shell: 'HOMING SHELL',
shield: 'AEGIS SHIELD',
};
export function createItemsState(track) {
const boxes = track.itemBoxAnchors.map((a, idx) => ({
id: idx,
z: a.z,
x: a.x,
respawn: 0,
phase: idx * 0.85,
}));
return {
boxes,
hazards: [],     // { type: 'banana', x, z, ownerId, armTimer }
projectiles: [], // { type: 'shell', x, z, speed, ownerId, targetId, life }
};
}
function rollItemForRank(rank, rng) {
const r = rng.next();
if (rank <= 2) {
if (r < 0.38) return 'banana';
if (r < 0.72) return 'shield';
if (r < 0.90) return 'boost';
return 'shell';
}
if (rank <= 5) {
if (r < 0.35) return 'boost';
if (r < 0.65) return 'shell';
if (r < 0.83) return 'shield';
return 'banana';
}
if (r < 0.50) return 'boost';
if (r < 0.82) return 'shell';
if (r < 0.94) return 'shield';
return 'banana';
}
export function useKartItem(kart, karts, itemsState, track, events) {
if (!kart.item || kart.itemRouletteTimer > 0) return false;
const item = kart.item;
kart.item = null;
if (item === 'boost') {
triggerBoost(kart, 1.35, 1.40, events, 3);
if (kart.isPlayer && events) events.push({ type: 'banner', text: 'TURBO BOOST!', tone: 'gold' });
return true;
}
if (item === 'shield') {
kart.shieldTimer = 6.5;
if (kart.isPlayer && events) {
events.push({ type: 'shieldOn' });
events.push({ type: 'banner', text: 'AEGIS SHIELD', tone: 'info' });
}
return true;
}
if (item === 'banana') {
itemsState.hazards.push({
type: 'banana',
x: kart.x,
z: wrapZ(kart.z - 420, track.length),
ownerId: kart.id,
armTimer: 0.45,
});
if (kart.isPlayer && events) events.push({ type: 'dropBanana' });
return true;
}
if (item === 'shell') {
let bestTarget = null;
let bestDist = Infinity;
for (const other of karts) {
if (other === kart) continue;
let dz = other.z - kart.z;
if (dz < 0) dz += track.length;
if (dz > 200 && dz < track.length * 0.45 && dz < bestDist) {
bestDist = dz;
bestTarget = other.id;
}
}
itemsState.projectiles.push({
type: 'shell',
x: kart.x,
z: wrapZ(kart.z + 380, track.length),
speed: Math.max(17200, kart.speed + 6800),
ownerId: kart.id,
targetId: bestTarget,
life: 6.5,
spin: 0,
});
if (kart.isPlayer && events) events.push({ type: 'fireShell' });
return true;
}
return false;
}
export function updateItems(itemsState, karts, track, dt, rng, events) {
for (const box of itemsState.boxes) {
box.phase += dt * 3.1;
if (box.respawn > 0) {
box.respawn = Math.max(0, box.respawn - dt);
continue;
}
for (const kart of karts) {
if (kart.finished) continue;
let dz = Math.abs(kart.z - box.z);
if (dz > track.length * 0.5) dz = track.length - dz;
if (dz < 320 && Math.abs(kart.x - box.x) < 0.34) {
box.respawn = 4.6;
if (events) events.push({ type: 'boxBreak', x: box.x, z: box.z, isPlayer: kart.isPlayer });
if (!kart.item && kart.itemRouletteTimer <= 0) {
const picked = rollItemForRank(kart.rank, rng);
if (kart.isPlayer) {
kart.itemRouletteTimer = 0.58;
kart.itemPending = picked;
} else {
kart.item = picked;
}
}
break;
}
}
}
for (const kart of karts) {
if (kart.itemRouletteTimer > 0) {
kart.itemRouletteTimer = Math.max(0, kart.itemRouletteTimer - dt);
if (kart.itemRouletteTimer === 0 && kart.itemPending) {
kart.item = kart.itemPending;
kart.itemPending = null;
if (kart.isPlayer && events) events.push({ type: 'itemReady', item: kart.item });
}
}
}
for (let i = itemsState.hazards.length - 1; i >= 0; i--) {
const h = itemsState.hazards[i];
if (h.armTimer > 0) h.armTimer = Math.max(0, h.armTimer - dt);
let consumed = false;
for (const kart of karts) {
if (h.armTimer > 0 && kart.id === h.ownerId) continue;
let dz = Math.abs(kart.z - h.z);
if (dz > track.length * 0.5) dz = track.length - dz;
if (dz < 260 && Math.abs(kart.x - h.x) < 0.28) {
if (kart.invulnTimer <= 0 && kart.spinTimer <= 0) {
hitKart(kart, events, 'banana');
consumed = true;
break;
}
}
}
if (consumed) itemsState.hazards.splice(i, 1);
}
for (let i = itemsState.projectiles.length - 1; i >= 0; i--) {
const p = itemsState.projectiles[i];
p.life -= dt;
p.spin += dt * 16;
p.z = wrapZ(p.z + p.speed * dt, track.length);
if (p.targetId) {
const target = karts.find((k) => k.id === p.targetId);
if (target) {
let dz = target.z - p.z;
if (dz < -track.length * 0.5) dz += track.length;
if (dz > 0 && dz < track.length * 0.4) {
const dx = target.x - p.x;
p.x += clamp(dx * 3.8, -1.7, 1.7) * dt;
}
}
}
let remove = p.life <= 0;
if (!remove) {
for (const kart of karts) {
if (kart.id === p.ownerId && p.life > 5.9) continue;
let dz = Math.abs(kart.z - p.z);
if (dz > track.length * 0.5) dz = track.length - dz;
if (dz < 300 && Math.abs(kart.x - p.x) < 0.32) {
hitKart(kart, events, 'shell');
remove = true;
break;
}
}
}
if (remove) itemsState.projectiles.splice(i, 1);
}
}
