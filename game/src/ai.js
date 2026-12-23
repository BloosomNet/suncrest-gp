import { clamp, wrapZ } from './rng.js';
import { BASE_MAX_SPEED } from './kart.js';
export function computeAiInput(kart, player, karts, itemsState, track, dt, racingActive) {
if (!racingActive) {
return { gas: Math.sin(kart.index * 1.7) > -0.3, brake: false, steer: 0, drift: false, useItem: false };
}
const segNear = track.findSegment(kart.z + 1200);
const segFar = track.findSegment(kart.z + 3200);
const curveAhead = segNear.curve * 0.55 + segFar.curve * 0.45;
const gap = kart.totalProgress - player.totalProgress;
let rubberBand = 1.0;
if (gap > 16000) rubberBand = 0.90;
else if (gap > 8000) rubberBand = 0.94;
else if (gap < -18000) rubberBand = 1.09;
else if (gap < -8000) rubberBand = 1.05;
const targetSpeed = BASE_MAX_SPEED * kart.aiSkill * rubberBand;
const gas = kart.speed < targetSpeed || kart.boostTimer > 0;
let desiredX = kart.targetLane + (curveAhead > 0 ? 0.25 : curveAhead < 0 ? -0.25 : 0);
const segPad = track.findSegment(kart.z + 1600);
if (segPad.boostPad) {
desiredX = segPad.boostPad.x;
}
for (const h of itemsState.hazards) {
if (h.type !== 'banana') continue;
let dz = h.z - kart.z;
if (dz < -track.length * 0.5) dz += track.length;
if (dz > track.length * 0.5) dz -= track.length;
if (dz > 180 && dz < 2200 && Math.abs(h.x - kart.x) < 0.36) {
desiredX = h.x > 0 ? h.x - 0.58 : h.x + 0.58;
break;
}
}
for (const other of karts) {
if (other === kart) continue;
let dz = other.z - kart.z;
if (dz < -track.length * 0.5) dz += track.length;
if (dz > track.length * 0.5) dz -= track.length;
if (dz > -200 && dz < 1400 && Math.abs(other.x - desiredX) < 0.42) {
desiredX += kart.x >= other.x ? 0.35 : -0.35;
}
}
desiredX = clamp(desiredX, -0.82, 0.82);
const errX = desiredX - kart.x;
const steer = clamp(errX * 2.4 + curveAhead * 0.16, -1, 1);
const wantsDrift = Math.abs(curveAhead) > 2.2 && kart.speed > BASE_MAX_SPEED * 0.7 && Math.abs(kart.x) < 0.92;
const drift = wantsDrift || (kart.drifting && kart.driftTier < 1 && Math.abs(curveAhead) > 1.3);
let useItem = false;
if (kart.item && kart.itemRouletteTimer <= 0) {
kart.aiItemCooldown -= dt;
if (kart.aiItemCooldown <= 0) {
if (kart.item === 'boost' && Math.abs(curveAhead) < 1.8) {
useItem = true;
} else if (kart.item === 'shield') {
useItem = true;
} else if (kart.item === 'banana') {
useItem = true;
} else if (kart.item === 'shell') {
useItem = true;
}
if (useItem) kart.aiItemCooldown = 2.6 + (kart.index % 3) * 0.8;
}
}
if (Math.floor(wrapZ(kart.z, track.length) / 8000) % 2 === 0 && kart.index % 2 === 0) {
kart.targetLane = clamp((kart.index - 3.5) * 0.19, -0.68, 0.68);
}
return { gas, brake: false, steer, drift, useItem };
}
