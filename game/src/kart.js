import { clamp, wrapZ } from './rng.js';
import { TOTAL_LAPS } from './track.js';
export const RACER_ROSTER = [
{ id: 'player', name: 'YOU', num: '01', body: '#e63946', accent: '#fff4de', helmet: '#ffbf3c', visor: '#1c2b45', stats: { max: 1.0, accel: 1.02, grip: 1.02 } },
{ id: 'vega',   name: 'VEGA', num: '07', body: '#12a8b8', accent: '#f0fcff', helmet: '#ff6b57', visor: '#132436', stats: { max: 1.01, accel: 0.99, grip: 1.0 } },
{ id: 'bram',   name: 'BRAM', num: '14', body: '#f0a518', accent: '#242b38', helmet: '#202634', visor: '#40d9ff', stats: { max: 1.02, accel: 0.97, grip: 0.98 } },
{ id: 'sora',   name: 'SORA', num: '22', body: '#2f65d8', accent: '#ff7b5c', helmet: '#fff6e8', visor: '#17223a', stats: { max: 0.99, accel: 1.03, grip: 1.03 } },
{ id: 'kira',   name: 'KIRA', num: '09', body: '#2abf7e', accent: '#12263a', helmet: '#ffe26a', visor: '#16293d', stats: { max: 0.98, accel: 1.04, grip: 1.02 } },
{ id: 'nico',   name: 'NICO', num: '33', body: '#7c4dcc', accent: '#ffd166', helmet: '#f6f0ff', visor: '#20183a', stats: { max: 1.01, accel: 0.98, grip: 0.99 } },
{ id: 'lina',   name: 'LINA', num: '18', body: '#f26a2e', accent: '#fff5e4', helmet: '#25334a', visor: '#ffca55', stats: { max: 1.0, accel: 1.0, grip: 1.01 } },
{ id: 'taro',   name: 'TARO', num: '44', body: '#c8d0dc', accent: '#d93d3d', helmet: '#1d273b', visor: '#ff5f40', stats: { max: 1.0, accel: 0.99, grip: 1.0 } },
];
export const BASE_MAX_SPEED = 11800; // units/sec (~212 KM/H scaled display)
export const DRIFT_TIERS = [0.55, 1.35, 2.25];
export const DRIFT_BOOST_DURATIONS = [0.65, 1.15, 1.65];
export function createKarts(track) {
const gridOffsets = [
{ z: track.length - 1250, x: -0.34 }, // player starts P6-ish visually? Wait: player starts P5 so rivals ahead right away!
{ z: track.length - 360,  x: -0.34 },
{ z: track.length - 540,  x: 0.34 },
{ z: track.length - 740,  x: -0.34 },
{ z: track.length - 920,  x: 0.34 },
{ z: track.length - 1100, x: -0.34 },
{ z: track.length - 1420, x: 0.34 },
{ z: track.length - 1600, x: 0.0 },
];
const slots = [gridOffsets[0], gridOffsets[1], gridOffsets[2], gridOffsets[3], gridOffsets[4], gridOffsets[5], gridOffsets[6], gridOffsets[7]];
return RACER_ROSTER.map((r, i) => ({
...r,
isPlayer: i === 0,
index: i,
z: slots[i].z,
x: slots[i].x,
speed: 0,
steer: 0,
visualLean: 0,
hopY: 0,
hopVel: 0,
drifting: false,
driftDir: 0,
driftCharge: 0,
driftTier: 0,
boostTimer: 0,
boostPower: 1.0,
shieldTimer: 0,
spinTimer: 0,
invulnTimer: 0,
offRoad: false,
item: null,
itemRouletteTimer: 0,
itemPending: null,
lap: 1,
sectorMask: 0, // bits 1,2,4 for 25%,50%,75%
lapStartTime: 0,
bestLap: null,
lastLap: null,
finished: false,
finishTime: null,
totalProgress: - (track.length - slots[i].z), // negative until crossing start line!
started: false,
rank: i + 1,
targetLane: slots[i].x,
aiSkill: 0.90 + (i === 1 ? 0.08 : i === 2 ? 0.065 : i === 3 ? 0.05 : i === 4 ? 0.035 : i === 5 ? 0.02 : i === 6 ? 0.005 : -0.015),
aiItemCooldown: 2.0 + i * 0.4,
aiDriftIntent: 0,
bumpTimer: 0,
revCharge: 0,
}));
}
export function speedToKmh(speed) {
return Math.max(0, Math.round((speed / BASE_MAX_SPEED) * 212));
}
export function updateKartPhysics(kart, input, dt, track, raceTime, racingActive, events) {
const seg = track.findSegment(kart.z);
const maxBase = BASE_MAX_SPEED * kart.stats.max;
if (!racingActive && !kart.finished) {
if (input.gas) {
kart.revCharge = clamp(kart.revCharge + dt * 0.95, 0, 1.4);
} else {
kart.revCharge = Math.max(0, kart.revCharge - dt * 1.4);
}
kart.steer = input.steer;
kart.visualLean += (input.steer * 0.25 - kart.visualLean) * Math.min(1, dt * 8);
return;
}
if (kart.boostTimer > 0) kart.boostTimer = Math.max(0, kart.boostTimer - dt);
if (kart.shieldTimer > 0) kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
if (kart.bumpTimer > 0) kart.bumpTimer = Math.max(0, kart.bumpTimer - dt);
if (kart.hopY > 0 || kart.hopVel !== 0) {
kart.hopY += kart.hopVel * dt;
kart.hopVel -= 620 * dt;
if (kart.hopY <= 0) {
kart.hopY = 0;
kart.hopVel = 0;
}
}
kart.offRoad = Math.abs(kart.x) > 1.04;
if (kart.spinTimer > 0) {
kart.spinTimer = Math.max(0, kart.spinTimer - dt);
kart.speed *= Math.pow(0.28, dt);
kart.drifting = false;
kart.driftCharge = 0;
kart.driftTier = 0;
kart.z = wrapZ(kart.z + kart.speed * dt, track.length);
return;
}
let speedMult = 1.0;
if (kart.offRoad) speedMult *= kart.boostTimer > 0 ? 0.92 : 0.62;
if (kart.drifting) speedMult *= 0.96;
if (kart.boostTimer > 0) speedMult *= kart.boostPower;
const maxSpeed = maxBase * speedMult;
const accelRate = 6800 * kart.stats.accel * (kart.boostTimer > 0 ? 1.85 : 1.0);
if (kart.boostTimer > 0) {
kart.speed = Math.min(maxSpeed, Math.max(kart.speed + accelRate * dt, maxBase * 1.18));
} else if (input.gas) {
kart.speed += accelRate * dt;
} else if (input.brake) {
kart.speed -= 9600 * dt;
} else {
kart.speed -= 3400 * dt;
}
kart.speed = clamp(kart.speed, -2600, maxSpeed);
if (kart.speed > maxSpeed) {
kart.speed -= (kart.speed - maxSpeed) * Math.min(1, dt * 4.5);
}
const speedRatio = clamp(kart.speed / maxBase, 0, 1.4);
const canDrift = input.drift && speedRatio > 0.42 && !kart.offRoad;
if (canDrift && !kart.drifting && Math.abs(input.steer) > 0.15) {
kart.drifting = true;
kart.driftDir = input.steer > 0 ? 1 : -1;
kart.driftCharge = 0;
kart.driftTier = 0;
if (kart.hopY <= 0) kart.hopVel = 125;
} else if (kart.drifting && (!input.drift || speedRatio < 0.28)) {
if (kart.driftTier > 0) {
const idx = kart.driftTier - 1;
triggerBoost(kart, DRIFT_BOOST_DURATIONS[idx], 1.24 + idx * 0.08, events, idx + 1);
}
kart.drifting = false;
kart.driftDir = 0;
kart.driftCharge = 0;
kart.driftTier = 0;
}
if (kart.drifting) {
const intoTurn = (input.steer * kart.driftDir) > 0 ? 1.32 : 0.72;
kart.driftCharge += dt * intoTurn;
let newTier = 0;
if (kart.driftCharge >= DRIFT_TIERS[2]) newTier = 3;
else if (kart.driftCharge >= DRIFT_TIERS[1]) newTier = 2;
else if (kart.driftCharge >= DRIFT_TIERS[0]) newTier = 1;
if (newTier > kart.driftTier) {
kart.driftTier = newTier;
if (kart.isPlayer && events) events.push({ type: 'driftTier', tier: newTier });
}
}
kart.steer = input.steer;
const steerPower = 2.05 * kart.stats.grip * clamp(speedRatio, 0.25, 1.15);
let latVel = 0;
if (kart.drifting) {
const driftSteer = kart.driftDir * 0.78 + input.steer * 0.58;
latVel = driftSteer * steerPower * 1.05;
} else {
latVel = input.steer * steerPower;
}
const centrifugal = seg.curve * 0.265 * speedRatio * speedRatio * (kart.drifting ? 0.58 : 1.0);
kart.x += (latVel - centrifugal) * dt;
kart.x = clamp(kart.x, -1.92, 1.92);
const targetLean = kart.drifting
? kart.driftDir * 0.85 + input.steer * 0.28
: input.steer * 0.52;
kart.visualLean += (targetLean - kart.visualLean) * Math.min(1, dt * 10);
const prevZ = kart.z;
const deltaZ = kart.speed * dt;
let newZ = prevZ + deltaZ;
const frac = wrapZ(newZ, track.length) / track.length;
if (kart.started) {
if (frac >= 0.22 && frac <= 0.45) kart.sectorMask |= 1;
if (frac >= 0.45 && frac <= 0.72) kart.sectorMask |= 2;
if (frac >= 0.72 && frac <= 0.96) kart.sectorMask |= 4;
}
if (newZ >= track.length && deltaZ > 0) {
newZ -= track.length;
if (!kart.started) {
kart.started = true;
kart.lapStartTime = raceTime;
kart.sectorMask = 0;
} else if (kart.sectorMask === 7 && !kart.finished) {
const lapDuration = raceTime - kart.lapStartTime;
kart.lastLap = lapDuration;
if (kart.bestLap === null || lapDuration < kart.bestLap) {
kart.bestLap = lapDuration;
if (kart.isPlayer && events) events.push({ type: 'bestLap', time: lapDuration });
}
kart.lapStartTime = raceTime;
kart.sectorMask = 0;
if (kart.lap >= TOTAL_LAPS) {
kart.finished = true;
kart.finishTime = raceTime;
if (events) events.push({ type: 'finish', kart });
} else {
kart.lap += 1;
if (kart.isPlayer && events) {
events.push({ type: 'lap', lap: kart.lap, final: kart.lap === TOTAL_LAPS });
}
}
}
} else if (newZ < 0) {
newZ += track.length;
}
kart.z = newZ;
if (seg.boostPad && kart.boostTimer < 0.75) {
if (Math.abs(kart.x - seg.boostPad.x) < seg.boostPad.width * 0.65) {
triggerBoost(kart, 0.95, 1.36, events, 2, true);
}
}
if (!kart.started) {
kart.totalProgress = -(track.length - kart.z);
} else if (kart.finished) {
kart.totalProgress = TOTAL_LAPS * track.length + (1000000 - kart.finishTime * 100);
} else {
kart.totalProgress = (kart.lap - 1) * track.length + kart.z;
}
}
export function triggerBoost(kart, duration, power, events, tier = 1, isPad = false) {
kart.boostTimer = Math.max(kart.boostTimer, duration);
kart.boostPower = Math.max(kart.boostPower, power);
if (kart.isPlayer && events) {
events.push({ type: 'boost', tier, isPad });
}
}
export function hitKart(kart, events, source = 'hazard') {
if (kart.invulnTimer > 0 || kart.spinTimer > 0) return false;
if (kart.shieldTimer > 0) {
kart.shieldTimer = 0;
kart.invulnTimer = 0.9;
if (kart.isPlayer && events) events.push({ type: 'shieldBlock' });
return false;
}
kart.spinTimer = source === 'shell' ? 1.15 : 0.95;
kart.invulnTimer = 1.9;
kart.speed *= 0.45;
kart.boostTimer = 0;
kart.drifting = false;
kart.driftCharge = 0;
kart.driftTier = 0;
if (events) events.push({ type: 'hit', kart, source });
return true;
}
export function resolveKartCollisions(karts, track, events) {
for (let i = 0; i < karts.length; i++) {
const a = karts[i];
for (let j = i + 1; j < karts.length; j++) {
const b = karts[j];
let dz = Math.abs(a.z - b.z);
if (dz > track.length * 0.5) dz = track.length - dz;
if (dz > 280) continue;
const dx = a.x - b.x;
if (Math.abs(dx) < 0.36) {
const push = (0.36 - Math.abs(dx)) * 0.52;
const dir = dx >= 0 ? 1 : -1;
a.x = clamp(a.x + dir * push, -1.9, 1.9);
b.x = clamp(b.x - dir * push, -1.9, 1.9);
if (a.bumpTimer <= 0 && b.bumpTimer <= 0) {
a.bumpTimer = 0.25;
b.bumpTimer = 0.25;
if ((a.isPlayer || b.isPlayer) && events) {
events.push({ type: 'bump', x: (a.x + b.x) * 0.5, z: a.z });
}
}
}
}
}
}
export function updateRankings(karts) {
const sorted = [...karts].sort((a, b) => b.totalProgress - a.totalProgress);
sorted.forEach((k, idx) => {
k.rank = idx + 1;
});
return sorted;
}
