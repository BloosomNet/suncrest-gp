import { createRng, wrapZ } from './rng.js';
import { BASE_MAX_SPEED, updateRankings } from './kart.js';
import { TOTAL_LAPS } from './track.js';
function placeRelative(player, rival, track, deltaZ, x) {
rival.z = wrapZ(player.z + deltaZ, track.length);
rival.x = x;
rival.speed = BASE_MAX_SPEED * 0.98;
rival.started = true;
rival.lap = player.lap;
rival.totalProgress = (rival.lap - 1) * track.length + player.z + deltaZ;
}
export function applyShotPreset(shotName, seed, state, hud, renderer) {
const rng = createRng(seed * 9973 + 41);
const { track, karts, player, itemsState } = state;
const { width, height } = renderer.getSize();
state.particles.length = 0;
itemsState.hazards.length = 0;
itemsState.projectiles.length = 0;
for (const k of karts) {
k.started = true;
k.finished = false;
k.finishTime = null;
k.drifting = false;
k.driftTier = 0;
k.driftCharge = 0;
k.boostTimer = 0;
k.shieldTimer = 0;
k.spinTimer = 0;
k.item = null;
k.itemRouletteTimer = 0;
k.offRoad = false;
}
if (shotName === 'cover') {
const anchorZ = Math.floor(track.segmentCount * 0.225) * track.segmentLength;
player.z = anchorZ;
player.x = -0.06;
player.speed = BASE_MAX_SPEED * 1.06;
player.steer = 0.25;
player.visualLean = 0.22;
player.lap = 2;
player.bestLap = 32.48;
player.item = 'boost';
player.boostTimer = 0.5;
player.boostPower = 1.24;
player.totalProgress = track.length + player.z;
state.raceTime = 47.62;
state.time = 12.4;
placeRelative(player, karts[1], track, 2300, -0.34);
placeRelative(player, karts[2], track, 3900, 0.28);
karts[2].drifting = true; karts[2].driftDir = -1; karts[2].driftTier = 2;
placeRelative(player, karts[3], track, 5200, -0.18);
placeRelative(player, karts[4], track, 6800, 0.52);
placeRelative(player, karts[5], track, 8400, -0.48);
placeRelative(player, karts[6], track, -950, 0.42);
placeRelative(player, karts[7], track, -1900, -0.42);
for (let i = 0; i < 4; i++) {
itemsState.boxes[i].z = wrapZ(player.z + 3200, track.length);
itemsState.boxes[i].x = [-0.6, -0.2, 0.2, 0.6][i];
itemsState.boxes[i].respawn = 0;
itemsState.boxes[i].phase = 0.9 + i * 0.7;
}
for (let i = 0; i < 18; i++) {
state.particles.push({
x: width * 0.5 + rng.range(-55, 55),
y: height * 0.87 + rng.range(-18, 22),
vx: 0, vy: 0,
size: rng.range(2.5, 5.5),
color: rng.pick(['#ffe382', '#ff8b3d', '#2ad8f0']),
life: 0.7, maxLife: 1.0,
});
}
updateRankings(karts);
hud.setModeUI('coverShot');
hud.hideBanner();
hud.update(player, state.raceTime);
return;
}
if (shotName === 'race') {
const anchorZ = Math.floor(track.segmentCount * 0.4155) * track.segmentLength;
player.z = anchorZ;
player.x = -0.18;
player.speed = BASE_MAX_SPEED * 1.02;
player.steer = 0.38;
player.visualLean = 0.35;
player.lap = 2;
player.bestLap = 31.94;
player.item = 'shell';
player.shieldTimer = 4.2;
player.totalProgress = track.length + player.z;
state.raceTime = 56.18;
state.time = 19.2;
placeRelative(player, karts[1], track, 1900, 0.34);
placeRelative(player, karts[2], track, 3200, -0.36);
placeRelative(player, karts[3], track, 4700, 0.14);
placeRelative(player, karts[4], track, 6200, 0.48);
placeRelative(player, karts[5], track, 7800, -0.25);
placeRelative(player, karts[6], track, -700, 0.56);
placeRelative(player, karts[7], track, -1600, -0.5);
itemsState.projectiles.push({
type: 'shell',
x: 0.08,
z: wrapZ(player.z + 1500, track.length),
speed: 17500,
ownerId: player.id,
targetId: karts[1].id,
life: 4.0,
spin: 1.4,
});
itemsState.hazards.push({
type: 'banana',
x: -0.52,
z: wrapZ(player.z + 2500, track.length),
ownerId: karts[2].id,
armTimer: 0,
});
updateRankings(karts);
hud.setModeUI('race');
hud.showBanner('AEGIS SHIELD', 'info', 0);
hud.update(player, state.raceTime);
return;
}
if (shotName === 'drift') {
const anchorZ = Math.floor(track.segmentCount * 0.695) * track.segmentLength;
player.z = anchorZ;
player.x = -0.14;
player.speed = BASE_MAX_SPEED * 1.05;
player.steer = 0.92;
player.visualLean = 0.95;
player.drifting = true;
player.driftDir = 1;
player.driftCharge = 2.08;
player.driftTier = 2;
player.lap = TOTAL_LAPS;
player.bestLap = 30.86;
player.item = 'boost';
player.totalProgress = 2 * track.length + player.z;
state.raceTime = 84.35;
state.time = 27.6;
placeRelative(player, karts[1], track, 2500, 0.24);
karts[1].drifting = true; karts[1].driftDir = 1; karts[1].driftTier = 1;
placeRelative(player, karts[2], track, 4400, -0.28);
placeRelative(player, karts[3], track, -800, -0.45);
placeRelative(player, karts[4], track, -1700, 0.48);
placeRelative(player, karts[5], track, -2800, 0.12);
placeRelative(player, karts[6], track, -3700, -0.36);
placeRelative(player, karts[7], track, -4800, 0.34);
for (let i = 0; i < 34; i++) {
state.particles.push({
x: width * 0.43 + rng.range(-105, 18),
y: height * 0.87 + rng.range(-65, 18),
vx: 0, vy: 0,
size: rng.range(2.5, 6.2),
color: rng.pick(['#fff5c2', '#ffaa22', '#ff3de2', '#2ad8f0']),
life: 0.8, maxLife: 1.0,
});
}
updateRankings(karts);
hud.setModeUI('race');
hud.showBanner('FINAL LAP!', 'gold', 0);
hud.update(player, state.raceTime);
return;
}
player.z = 1100;
player.x = 0.0;
player.speed = BASE_MAX_SPEED * 0.52;
player.lap = TOTAL_LAPS;
player.finished = true;
player.finishTime = 95.42;
player.bestLap = 30.74;
player.totalProgress = TOTAL_LAPS * track.length + 100000;
state.raceTime = 95.42;
state.time = 32.0;
const gaps = [0, 1.38, 2.84, 4.15, 5.92, 7.64, 9.21, 11.48];
const order = [0, 1, 3, 2, 5, 4, 6, 7];
order.forEach((kIdx, rankIdx) => {
const k = karts[kIdx];
k.finished = true;
k.finishTime = 95.42 + gaps[rankIdx];
k.rank = rankIdx + 1;
k.totalProgress = TOTAL_LAPS * track.length + (100000 - rankIdx * 1000);
if (kIdx !== 0) {
k.z = wrapZ(player.z - rankIdx * 520, track.length);
k.x = (rankIdx % 2 === 0 ? -0.35 : 0.35);
}
});
const confettiColors = ['#ffbf3c', '#ff5a3c', '#2ad8f0', '#39d98a', '#f346c8', '#fff6e6'];
for (let i = 0; i < 95; i++) {
state.particles.push({
x: rng.range(0, width),
y: rng.range(0, height * 0.92),
vx: 0, vy: 0,
size: rng.range(6, 12),
rot: rng.range(0, Math.PI * 2),
color: rng.pick(confettiColors),
shape: 'confetti',
life: 1, maxLife: 1,
});
}
const sorted = updateRankings(karts);
hud.setModeUI('finish');
hud.hideBanner();
hud.update(player, state.raceTime);
hud.populateFinish(sorted, player);
}
