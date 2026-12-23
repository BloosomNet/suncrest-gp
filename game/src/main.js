import { createRng, clamp } from './rng.js';
import { createTrack, TOTAL_LAPS } from './track.js';
import {
BASE_MAX_SPEED,
createKarts,
updateKartPhysics,
resolveKartCollisions,
updateRankings,
triggerBoost,
} from './kart.js';
import { computeAiInput } from './ai.js';
import { createItemsState, updateItems, useKartItem, ITEM_LABELS } from './items.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { applyShotPreset } from './shots.js';
const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot'); // cover | race | drift | finish
const seedParam = parseInt(params.get('seed') || '1', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 1;
const canvas = document.getElementById('game-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');
const renderer = createRenderer(canvas, minimapCanvas);
const hud = createHud();
const audio = createAudio();
const keys = new Set();
const touch = { left: false, right: false, gas: false, drift: false, item: false };
let itemJustPressed = false;
let rafId = null;
let lastTs = 0;
let mode = 'title'; // title | countdown | race | pause | finish | shot
let rng = createRng(seed);
let track = createTrack(seed);
let karts = createKarts(track);
let player = karts[0];
let itemsState = createItemsState(track);
let particles = [];
let raceTime = 0;
let time = 0;
let countdownTimer = 3.2;
let lastCountdownBucket = 4;
let shake = 0;
function getState() {
return { track, karts, player, itemsState, particles, raceTime, time, shake };
}
function resetRace(startImmediately = false) {
rng = createRng(shotParam ? seed : (Date.now() & 0xfffffff));
track = createTrack(seed);
karts = createKarts(track);
player = karts[0];
itemsState = createItemsState(track);
particles = [];
raceTime = 0;
shake = 0;
countdownTimer = 3.2;
lastCountdownBucket = 4;
hud.hideBanner();
if (startImmediately) {
mode = 'countdown';
hud.setModeUI('countdown');
hud.updateCountdown('3', false);
audio.unlock();
} else {
setupAttractPose();
mode = 'title';
hud.setModeUI('title');
}
hud.update(player, raceTime);
}
function setupAttractPose() {
const anchorZ = Math.floor(track.segmentCount * 0.21) * track.segmentLength;
for (let i = 0; i < karts.length; i++) {
const k = karts[i];
k.started = true;
k.lap = 1;
k.z = (anchorZ + (i === 0 ? 0 : (i - 1) * 950)) % track.length;
k.x = i === 0 ? 0.0 : ((i % 2 === 0 ? 0.32 : -0.34));
k.speed = BASE_MAX_SPEED * 0.88;
k.totalProgress = k.z;
}
updateRankings(karts);
}
function startRace() {
audio.unlock();
resetRace(true);
}
function togglePause() {
if (mode === 'race' || mode === 'countdown') {
mode = 'pause';
hud.setModeUI('pause');
audio.updateEngine(0, false, false, false, 0);
} else if (mode === 'pause') {
mode = countdownTimer > 0 && raceTime === 0 ? 'countdown' : 'race';
hud.setModeUI(mode);
lastTs = performance.now();
}
}
function spawnBurst(x, y, count, colors, speed = 160, shape = 'dot') {
for (let i = 0; i < count; i++) {
const ang = rng.range(0, Math.PI * 2);
const spd = rng.range(speed * 0.35, speed);
particles.push({
x,
y,
vx: Math.cos(ang) * spd,
vy: Math.sin(ang) * spd - (shape === 'confetti' ? 80 : 30),
size: shape === 'confetti' ? rng.range(6, 11) : rng.range(2.5, 5.5),
rot: rng.range(0, Math.PI * 2),
vrot: rng.range(-7, 7),
color: rng.pick(colors),
shape,
life: rng.range(0.45, shape === 'confetti' ? 2.4 : 0.85),
maxLife: shape === 'confetti' ? 2.4 : 0.85,
});
}
}
function processEvents(events) {
const { width, height } = renderer.getSize();
for (const ev of events) {
if (ev.type === 'boost') {
audio.playBoost(ev.tier || 1);
shake = Math.max(shake, ev.isPad ? 0.55 : 0.4);
spawnBurst(width * 0.5, height * 0.88, 12, ['#ffe072', '#ff7b29', '#2ad8f0'], 180);
if (ev.isPad) hud.showBanner('BOOST PAD!', 'gold', 1.1);
else if (ev.tier >= 3) hud.showBanner('ULTRA BOOST!', 'gold', 1.2);
else if (ev.tier === 2) hud.showBanner('SUPER BOOST!', 'info', 1.0);
} else if (ev.type === 'driftTier') {
audio.playDriftTier(ev.tier);
} else if (ev.type === 'boxBreak' && ev.isPlayer) {
audio.playPickup();
spawnBurst(width * 0.5, height * 0.72, 14, ['#ffdf5e', '#ff73d0', '#30e5ff'], 210);
} else if (ev.type === 'itemReady') {
hud.showBanner(ITEM_LABELS[ev.item] || 'ITEM READY', 'info', 1.2);
} else if (ev.type === 'shieldOn') {
audio.playShield(true);
} else if (ev.type === 'shieldBlock') {
audio.playShield(false);
shake = Math.max(shake, 0.5);
hud.showBanner('SHIELD BLOCK!', 'info', 1.4);
} else if (ev.type === 'fireShell') {
audio.playShell();
} else if (ev.type === 'dropBanana') {
audio.playBanana();
} else if (ev.type === 'hit' && ev.kart.isPlayer) {
audio.playHit();
shake = Math.max(shake, 0.85);
hud.showBanner(ev.source === 'shell' ? 'HIT BY SHELL!' : 'SLIPPED!', '', 1.3);
spawnBurst(width * 0.5, height * 0.76, 16, ['#ffe066', '#ff5a3c', '#ffffff'], 220);
} else if (ev.type === 'bump') {
audio.playBump();
shake = Math.max(shake, 0.25);
} else if (ev.type === 'lap') {
audio.playLap(ev.final);
hud.showBanner(ev.final ? 'FINAL LAP!' : `LAP ${ev.lap}/${TOTAL_LAPS}`, ev.final ? 'gold' : 'info', 2.0);
} else if (ev.type === 'bestLap') {
hud.showBanner('BEST LAP!', 'gold', 1.5);
} else if (ev.type === 'banner') {
hud.showBanner(ev.text, ev.tone || '', 1.3);
} else if (ev.type === 'finish' && ev.kart.isPlayer) {
mode = 'finish';
audio.playFinish(player.rank);
const sorted = updateRankings(karts);
hud.populateFinish(sorted, player);
hud.setModeUI('finish');
hud.hideBanner();
spawnBurst(width * 0.5, height * 0.22, 65, ['#ffbf3c', '#ff5a3c', '#2ad8f0', '#39d98a', '#f346c8'], 320, 'confetti');
}
}
}
function readPlayerInput() {
const left = keys.has('ArrowLeft') || keys.has('KeyA') || touch.left;
const right = keys.has('ArrowRight') || keys.has('KeyD') || touch.right;
const gas = keys.has('ArrowUp') || keys.has('KeyW') || touch.gas;
const brake = keys.has('ArrowDown') || keys.has('KeyS');
const drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyZ') || keys.has('KeyJ') || touch.drift;
const steer = (right ? 1 : 0) - (left ? 1 : 0);
const useItem = itemJustPressed || touch.item;
itemJustPressed = false;
return { gas, brake, steer, drift, useItem };
}
function updateParticles(dt) {
const { width, height } = renderer.getSize();
if (mode === 'race' && player.speed > 2600) {
if (player.offRoad && Math.random() < 0.65) {
particles.push({
x: width * 0.5 + rng.range(-56, 56),
y: height * 0.89,
vx: rng.range(-45, 45),
vy: rng.range(-40, -10),
size: rng.range(5, 11),
color: '#d8bc82',
shape: 'dot',
life: 0.45,
maxLife: 0.45,
});
}
}
for (let i = particles.length - 1; i >= 0; i--) {
const p = particles[i];
p.life -= dt;
if (p.life <= 0) {
particles.splice(i, 1);
continue;
}
p.x += p.vx * dt;
p.y += p.vy * dt;
if (p.shape === 'confetti') {
p.vy += 190 * dt;
p.rot += (p.vrot || 3) * dt;
}
}
}
function tick(dt) {
time += dt;
shake = Math.max(0, shake - dt * 2.2);
const events = [];
if (mode === 'title') {
for (const k of karts) {
const inp = computeAiInput(k, player, karts, itemsState, track, dt, true);
updateKartPhysics(k, inp, dt, track, raceTime, true, null);
}
resolveKartCollisions(karts, track, null);
updateItems(itemsState, karts, track, dt, rng, null);
updateRankings(karts);
audio.updateEngine(0, false, false, false, 0);
return;
}
if (mode === 'countdown') {
countdownTimer -= dt;
const bucket = Math.ceil(countdownTimer);
if (bucket !== lastCountdownBucket && bucket >= 1 && bucket <= 3) {
lastCountdownBucket = bucket;
hud.updateCountdown(String(bucket), false);
audio.playCountdown(false);
}
const pInput = readPlayerInput();
updateKartPhysics(player, pInput, dt, track, raceTime, false, events);
for (let i = 1; i < karts.length; i++) {
const aiInp = computeAiInput(karts[i], player, karts, itemsState, track, dt, false);
updateKartPhysics(karts[i], aiInp, dt, track, raceTime, false, events);
}
audio.updateEngine(0, false, false, true, player.revCharge);
if (countdownTimer <= 0) {
mode = 'race';
hud.setModeUI('race');
hud.updateCountdown('GO!', true);
audio.playCountdown(true);
if (player.revCharge > 0.35 && player.revCharge < 1.25) {
triggerBoost(player, 0.9, 1.32, events, 2);
hud.showBanner('ROCKET START!', 'gold', 1.3);
}
setTimeout(() => {
if (mode === 'race') hud.updateCountdown('', false);
}, 650);
}
processEvents(events);
hud.update(player, raceTime);
return;
}
if (mode === 'race') {
raceTime += dt;
const pInput = readPlayerInput();
if (pInput.useItem) useKartItem(player, karts, itemsState, track, events);
updateKartPhysics(player, pInput, dt, track, raceTime, true, events);
for (let i = 1; i < karts.length; i++) {
const aiInp = computeAiInput(karts[i], player, karts, itemsState, track, dt, true);
if (aiInp.useItem) useKartItem(karts[i], karts, itemsState, track, events);
updateKartPhysics(karts[i], aiInp, dt, track, raceTime, true, events);
}
resolveKartCollisions(karts, track, events);
updateItems(itemsState, karts, track, dt, rng, events);
updateRankings(karts);
updateParticles(dt);
processEvents(events);
audio.updateEngine(
clamp(player.speed / BASE_MAX_SPEED, 0, 1.4),
player.drifting,
player.boostTimer > 0,
true,
0
);
hud.update(player, raceTime);
return;
}
if (mode === 'finish') {
for (const k of karts) {
const inp = computeAiInput(k, player, karts, itemsState, track, dt, true);
inp.gas = k.speed < BASE_MAX_SPEED * 0.48;
updateKartPhysics(k, inp, dt, track, raceTime, true, null);
}
updateParticles(dt);
audio.updateEngine(0.25, false, false, false, 0);
}
}
function loop(ts) {
const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000 || 0.016));
lastTs = ts;
if (mode !== 'pause' && mode !== 'shot') {
tick(dt);
renderer.renderFrame(getState());
}
if (mode !== 'shot') {
rafId = requestAnimationFrame(loop);
}
}
function bindControls() {
window.addEventListener('resize', () => {
renderer.resize();
if (mode === 'shot') {
applyShotPreset(shotParam, seed, getState(), hud, renderer);
renderer.renderFrame(getState());
}
});
window.addEventListener('keydown', (e) => {
if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
e.preventDefault();
}
audio.unlock();
keys.add(e.code);
if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'KeyX' || e.code === 'KeyK') {
if (mode === 'title') startRace();
else if (mode === 'race') itemJustPressed = true;
} else if (e.code === 'Enter') {
if (mode === 'title' || mode === 'finish') startRace();
else if (mode === 'pause') togglePause();
} else if (e.code === 'KeyP' || e.code === 'Escape') {
if (mode === 'race' || mode === 'countdown' || mode === 'pause') togglePause();
} else if (e.code === 'KeyM') {
hud.updateMute(audio.toggleMute());
} else if (e.code === 'KeyR') {
if (mode === 'race' || mode === 'pause' || mode === 'finish' || mode === 'countdown') {
startRace();
}
}
}, { passive: false });
window.addEventListener('keyup', (e) => {
keys.delete(e.code);
});
document.getElementById('btn-start').addEventListener('click', startRace);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-restart-pause').addEventListener('click', startRace);
document.getElementById('btn-restart-finish').addEventListener('click', startRace);
hud.el.btnPause.addEventListener('click', () => {
if (mode === 'race' || mode === 'countdown' || mode === 'pause') togglePause();
});
hud.el.btnMute.addEventListener('click', () => {
audio.unlock();
hud.updateMute(audio.toggleMute());
});
document.querySelectorAll('[data-touch]').forEach((btn) => {
const action = btn.getAttribute('data-touch');
const set = (on) => {
audio.unlock();
touch[action] = on;
btn.classList.toggle('active', on);
if (action === 'item' && on) itemJustPressed = true;
};
btn.addEventListener('pointerdown', (e) => { e.preventDefault(); set(true); });
btn.addEventListener('pointerup', () => set(false));
btn.addEventListener('pointerleave', () => set(false));
btn.addEventListener('pointercancel', () => set(false));
});
}
bindControls();
hud.updateMute(false);
if (shotParam && ['cover', 'race', 'drift', 'finish'].includes(shotParam)) {
mode = 'shot';
applyShotPreset(shotParam, seed, getState(), hud, renderer);
renderer.renderFrame(getState());
window.__SUNCREST_STATE__ = {
mode: 'shot',
shot: shotParam,
seed,
rank: player.rank,
lap: player.lap,
speed: Math.round(player.speed),
drifting: player.drifting,
driftTier: player.driftTier,
item: player.item,
frozen: true,
};
} else {
hud.enableTouchControlsIfNeeded();
setupAttractPose();
mode = 'title';
hud.setModeUI('title');
hud.update(player, raceTime);
renderer.renderFrame(getState());
lastTs = performance.now();
rafId = requestAnimationFrame(loop);
}
