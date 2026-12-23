export function createAudio() {
let ctx = null;
let master = null;
let engineOsc1 = null;
let engineOsc2 = null;
let engineFilter = null;
let engineGain = null;
let driftGain = null;
let driftFilter = null;
let muted = false;
let unlocked = false;
function init() {
if (unlocked || typeof window === 'undefined') return;
const AudioCtx = window.AudioContext || window.webkitAudioContext;
if (!AudioCtx) return;
try {
ctx = new AudioCtx();
master = ctx.createGain();
master.gain.value = muted ? 0 : 0.34;
master.connect(ctx.destination);
engineFilter = ctx.createBiquadFilter();
engineFilter.type = 'lowpass';
engineFilter.frequency.value = 260;
engineGain = ctx.createGain();
engineGain.gain.value = 0.0;
engineOsc1 = ctx.createOscillator();
engineOsc1.type = 'sawtooth';
engineOsc1.frequency.value = 64;
engineOsc2 = ctx.createOscillator();
engineOsc2.type = 'triangle';
engineOsc2.frequency.value = 128;
engineOsc1.connect(engineFilter);
engineOsc2.connect(engineFilter);
engineFilter.connect(engineGain);
engineGain.connect(master);
engineOsc1.start();
engineOsc2.start();
const bufSize = ctx.sampleRate * 1.5;
const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
const data = noiseBuf.getChannelData(0);
for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
const noiseSrc = ctx.createBufferSource();
noiseSrc.buffer = noiseBuf;
noiseSrc.loop = true;
driftFilter = ctx.createBiquadFilter();
driftFilter.type = 'bandpass';
driftFilter.frequency.value = 1400;
driftFilter.Q.value = 3.5;
driftGain = ctx.createGain();
driftGain.gain.value = 0;
noiseSrc.connect(driftFilter);
driftFilter.connect(driftGain);
driftGain.connect(master);
noiseSrc.start();
unlocked = true;
} catch {
ctx = null;
}
}
function unlock() {
if (!unlocked) init();
if (ctx && ctx.state === 'suspended') {
ctx.resume().catch(() => {});
}
}
function setMuted(val) {
muted = Boolean(val);
if (master && ctx) {
master.gain.setTargetAtTime(muted ? 0 : 0.34, ctx.currentTime, 0.03);
}
return muted;
}
function toggleMute() {
return setMuted(!muted);
}
function isMuted() {
return muted;
}
function tone(freqStart, freqEnd, duration, type = 'triangle', volume = 0.25, delay = 0) {
if (!ctx || muted) return;
const t = ctx.currentTime + delay;
const osc = ctx.createOscillator();
const g = ctx.createGain();
osc.type = type;
osc.frequency.setValueAtTime(freqStart, t);
if (freqEnd !== freqStart) {
osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t + duration);
}
g.gain.setValueAtTime(0.0001, t);
g.gain.linearRampToValueAtTime(volume, t + 0.015);
g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
osc.connect(g);
g.connect(master);
osc.start(t);
osc.stop(t + duration + 0.02);
}
function updateEngine(speedRatio, drifting, boosting, active, revCharge = 0) {
if (!ctx || !engineGain) return;
const t = ctx.currentTime;
if (!active) {
engineGain.gain.setTargetAtTime(0, t, 0.08);
driftGain.gain.setTargetAtTime(0, t, 0.06);
return;
}
const r = Math.max(speedRatio, revCharge * 0.55);
const freq = 58 + r * 145 + (boosting ? 42 : 0);
engineOsc1.frequency.setTargetAtTime(freq, t, 0.05);
engineOsc2.frequency.setTargetAtTime(freq * 1.98, t, 0.05);
engineFilter.frequency.setTargetAtTime(220 + r * 620 + (boosting ? 480 : 0), t, 0.06);
engineGain.gain.setTargetAtTime(0.085 + Math.min(0.11, r * 0.09), t, 0.06);
const screech = drifting && speedRatio > 0.35 ? 0.075 : 0;
driftGain.gain.setTargetAtTime(screech, t, 0.05);
if (screech > 0) {
driftFilter.frequency.setTargetAtTime(1250 + speedRatio * 680, t, 0.06);
}
}
function playCountdown(isGo) {
if (isGo) {
tone(880, 1175, 0.38, 'square', 0.22);
tone(587, 880, 0.38, 'triangle', 0.18);
} else {
tone(440, 420, 0.18, 'triangle', 0.22);
}
}
function playPickup() {
tone(523, 784, 0.12, 'triangle', 0.22, 0);
tone(784, 1046, 0.18, 'sine', 0.22, 0.07);
}
function playBoost(tier = 1) {
const base = 180 + tier * 55;
tone(base, base * 3.1, 0.34, 'sawtooth', 0.18);
tone(base * 1.5, base * 4.0, 0.28, 'triangle', 0.14, 0.04);
}
function playDriftTier(tier) {
tone(520 + tier * 170, 680 + tier * 190, 0.11, 'sine', 0.15);
}
function playShell() {
tone(320, 920, 0.18, 'sawtooth', 0.18);
}
function playBanana() {
tone(480, 190, 0.16, 'sine', 0.2);
}
function playHit() {
tone(220, 65, 0.28, 'sawtooth', 0.28);
tone(140, 48, 0.24, 'square', 0.18, 0.03);
}
function playShield(on = true) {
if (on) {
tone(580, 1160, 0.24, 'sine', 0.18);
} else {
tone(1020, 320, 0.22, 'triangle', 0.22);
}
}
function playBump() {
tone(130, 82, 0.09, 'triangle', 0.2);
}
function playLap(finalLap = false) {
const notes = finalLap ? [523, 659, 784, 1046] : [523, 659, 784];
notes.forEach((n, idx) => tone(n, n * 1.02, 0.16, 'triangle', 0.2, idx * 0.07));
}
function playFinish(rank = 1) {
const melody = rank <= 3
? [523, 659, 784, 1046, 988, 1046]
: [440, 523, 587, 659];
melody.forEach((n, idx) => tone(n, n, 0.22, 'triangle', 0.22, idx * 0.09));
}
return {
unlock,
setMuted,
toggleMute,
isMuted,
updateEngine,
playCountdown,
playPickup,
playBoost,
playDriftTier,
playShell,
playBanana,
playHit,
playShield,
playBump,
playLap,
playFinish,
};
}
