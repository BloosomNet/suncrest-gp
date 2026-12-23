import { clamp, wrapZ } from './rng.js';
import { ROAD_WIDTH, SEGMENT_LENGTH } from './track.js';
const CAMERA_HEIGHT = 1040;
const BASE_FOV = 96;
const DRAW_DISTANCE = 215;
export function createRenderer(canvas, minimapCanvas) {
const ctx = canvas.getContext('2d');
const mctx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
let width = 1280;
let height = 720;
let dpr = 1;
function resize() {
dpr = Math.min(window.devicePixelRatio || 1, 2);
width = canvas.clientWidth || window.innerWidth || 1280;
height = canvas.clientHeight || window.innerHeight || 720;
canvas.width = Math.round(width * dpr);
canvas.height = Math.round(height * dpr);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function project(p, camX, camY, camZ, camDepth) {
p.camera.x = (p.world.x || 0) - camX;
p.camera.y = p.world.y - camY;
p.camera.z = p.world.z - camZ;
p.screen.scale = camDepth / Math.max(1, p.camera.z);
p.screen.x = Math.round(width * 0.5 + p.screen.scale * p.camera.x * width * 0.5);
p.screen.y = Math.round(height * 0.5 - p.screen.scale * p.camera.y * height * 0.5);
p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * width * 0.5);
}
function drawPoly(x1, y1, x2, y2, x3, y3, x4, y4, color) {
ctx.fillStyle = color;
ctx.beginPath();
ctx.moveTo(x1, y1);
ctx.lineTo(x2, y2);
ctx.lineTo(x3, y3);
ctx.lineTo(x4, y4);
ctx.closePath();
ctx.fill();
}
function drawSkyAndBackdrop(skyOffset, time, coastalFactor, horizonY) {
const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
skyGrad.addColorStop(0.0, '#163c78');
skyGrad.addColorStop(0.38, '#3672b5');
skyGrad.addColorStop(0.68, '#d48e76');
skyGrad.addColorStop(0.90, '#f4b975');
skyGrad.addColorStop(1.0, '#ffe39c');
ctx.fillStyle = skyGrad;
ctx.fillRect(0, 0, width, horizonY + 40);
const sunX = width * 0.68 - ((skyOffset * 48) % (width * 0.5));
const sunY = horizonY * 0.64;
const halo = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, height * 0.34);
halo.addColorStop(0.0, 'rgba(255, 248, 210, 0.96)');
halo.addColorStop(0.18, 'rgba(255, 214, 126, 0.52)');
halo.addColorStop(0.5, 'rgba(255, 160, 96, 0.16)');
halo.addColorStop(1.0, 'rgba(255, 160, 96, 0)');
ctx.fillStyle = halo;
ctx.fillRect(0, 0, width, horizonY + 40);
ctx.fillStyle = '#fff5cf';
ctx.beginPath();
ctx.arc(sunX, sunY, Math.max(22, height * 0.052), 0, Math.PI * 2);
ctx.fill();
const cloudSpan = width + 420;
for (let i = 0; i < 6; i++) {
const cx = (((i * 290 - skyOffset * 24 - time * 6) % cloudSpan) + cloudSpan) % cloudSpan - 180;
const cy = horizonY * (0.24 + (i % 3) * 0.14);
const cw = 90 + (i % 3) * 34;
const ch = 22 + (i % 2) * 10;
ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 236, 206, 0.62)' : 'rgba(255, 224, 198, 0.44)';
ctx.beginPath();
ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
ctx.ellipse(cx - cw * 0.42, cy + 5, cw * 0.55, ch * 0.72, 0, 0, Math.PI * 2);
ctx.ellipse(cx + cw * 0.44, cy + 6, cw * 0.5, ch * 0.68, 0, 0, Math.PI * 2);
ctx.fill();
}
const mtSpan = width * 1.6;
const mtOffset = ((skyOffset * 68) % width + width) % width;
ctx.fillStyle = '#3f517a';
ctx.beginPath();
ctx.moveTo(0, horizonY + 12);
for (let x = -40; x <= width + 60; x += 48) {
const u = (x + mtOffset) / mtSpan * Math.PI * 6;
const hPeak = Math.abs(Math.sin(u)) * height * 0.16 + Math.abs(Math.cos(u * 2.3 + 0.7)) * height * 0.065;
ctx.lineTo(x, horizonY - hPeak + 6);
}
ctx.lineTo(width + 60, horizonY + 12);
ctx.closePath();
ctx.fill();
const hillOffset = ((skyOffset * 120) % width + width) % width;
ctx.fillStyle = '#5c6f59';
ctx.beginPath();
ctx.moveTo(0, horizonY + 24);
for (let x = -40; x <= width + 60; x += 40) {
const u = (x + hillOffset) / width * Math.PI * 4;
const hy = Math.sin(u) * height * 0.042 + Math.cos(u * 2.1 + 1.2) * height * 0.02 + height * 0.032;
ctx.lineTo(x, horizonY - hy + 10);
}
ctx.lineTo(width + 60, horizonY + 24);
ctx.closePath();
ctx.fill();
if (coastalFactor > 0.15) {
const seaY = horizonY - 2;
const seaH = 18;
const seaGrad = ctx.createLinearGradient(0, seaY, 0, seaY + seaH);
seaGrad.addColorStop(0, '#1d8ea8');
seaGrad.addColorStop(1, '#12647e');
ctx.globalAlpha = clamp(coastalFactor, 0.25, 0.95);
ctx.fillStyle = seaGrad;
ctx.fillRect(0, seaY, width, seaH);
ctx.fillStyle = 'rgba(255, 240, 178, 0.72)';
for (let s = 0; s < 12; s++) {
const sx = sunX + Math.sin(time * 2.2 + s * 1.9) * (16 + s * 12);
const sy = seaY + 3 + (s % 4) * 3.5;
ctx.fillRect(sx - 8, sy, 16 - (s % 3) * 3, 2);
}
ctx.globalAlpha = 1;
}
ctx.fillStyle = '#4a7a40';
ctx.fillRect(0, horizonY, width, height - horizonY + 12);
}
function drawRoadSegment(seg, time) {
const p1 = seg.p1.screen;
const p2 = seg.p2.screen;
const x1 = p1.x;
const y1 = p1.y;
const w1 = p1.w;
const x2 = p2.x;
const y2 = p2.y;
const w2 = p2.w;
ctx.fillStyle = seg.color.grass;
ctx.fillRect(0, y2, width, y1 - y2 + 1);
const s1 = w1 * 1.38;
const s2 = w2 * 1.38;
drawPoly(x1 - s1, y1, x1 + s1, y1, x2 + s2, y2, x2 - s2, y2, seg.color.sand);
const r1 = w1 * 1.14;
const r2 = w2 * 1.14;
drawPoly(x1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - r2, y2, seg.color.rumble);
drawPoly(x1 + w1, y1, x1 + r1, y1, x2 + r2, y2, x2 + w2, y2, seg.color.rumble);
drawPoly(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.color.road);
if (seg.isStartLine && seg.index >= 2 && seg.index < 4) {
const cols = 12;
for (let c = 0; c < cols; c++) {
if ((c + seg.index) % 2 === 0) {
const lx1 = x1 - w1 + (2 * w1 * c) / cols;
const rx1 = x1 - w1 + (2 * w1 * (c + 1)) / cols;
const lx2 = x2 - w2 + (2 * w2 * c) / cols;
const rx2 = x2 - w2 + (2 * w2 * (c + 1)) / cols;
drawPoly(lx1, y1, rx1, y1, rx2, y2, lx2, y2, '#1c2433');
}
}
return;
}
const e1 = w1 * 0.032;
const e2 = w2 * 0.032;
const edgeColor = 'rgba(255, 248, 232, 0.72)';
drawPoly(x1 - w1 + e1, y1, x1 - w1 + e1 * 2.1, y1, x2 - w2 + e2 * 2.1, y2, x2 - w2 + e2, y2, edgeColor);
drawPoly(x1 + w1 - e1 * 2.1, y1, x1 + w1 - e1, y1, x2 + w2 - e2, y2, x2 + w2 - e2 * 2.1, y2, edgeColor);
if (seg.color.lane) {
const l1 = w1 * 0.028;
const l2 = w2 * 0.028;
drawPoly(x1 - l1, y1, x1 + l1, y1, x2 + l2, y2, x2 - l2, y2, seg.color.lane);
}
if (seg.boostPad) {
const bp = seg.boostPad;
const pulse = Math.floor(time * 9 + bp.stripe) % 2 === 0;
const col = pulse ? '#2ad8f0' : '#ffcf40';
const hw1 = w1 * bp.width * 0.5;
const hw2 = w2 * bp.width * 0.5;
const bx1 = x1 + bp.x * w1;
const bx2 = x2 + bp.x * w2;
drawPoly(bx1 - hw1, y1, bx1 + hw1, y1, bx2 + hw2, y2, bx2 - hw2, y2, '#13243b');
drawPoly(bx1 - hw1 * 0.82, y1, bx1 + hw1 * 0.82, y1, bx2 + hw2 * 0.82, y2, bx2 - hw2 * 0.82, y2, col);
drawPoly(bx1 - hw1 * 0.25, y1, bx1 + hw1 * 0.25, y1, bx2, y2, bx2, y2, 'rgba(255,255,255,0.7)');
}
}
function drawRoadsideSprite(sprite, x, y, roadW, scale, time, clipY) {
if (y <= 0 || scale <= 0) return;
const s = scale * (sprite.scale || 1) * width * 0.58;
if (s < 3) return;
ctx.save();
if (clipY < height) {
ctx.beginPath();
ctx.rect(0, 0, width, clipY);
ctx.clip();
}
if (sprite.type === 'arch') {
const span = roadW * 2.24;
const colW = Math.max(4, roadW * 0.14);
const archH = Math.max(12, roadW * 0.92);
const left = x - span * 0.5;
const right = x + span * 0.5;
ctx.fillStyle = sprite.isFinish ? '#1a2335' : '#283852';
ctx.fillRect(left, y - archH, colW, archH);
ctx.fillRect(right - colW, y - archH, colW, archH);
ctx.fillStyle = sprite.isFinish ? '#ffbf3c' : '#e24c38';
ctx.fillRect(left, y - archH * 0.52, colW, archH * 0.14);
ctx.fillRect(right - colW, y - archH * 0.52, colW, archH * 0.14);
const beamH = archH * 0.27;
ctx.fillStyle = sprite.isFinish ? '#162033' : '#e24c38';
ctx.fillRect(left - colW * 0.15, y - archH, span + colW * 0.3, beamH);
ctx.strokeStyle = '#ffcf4c';
ctx.lineWidth = Math.max(1.5, beamH * 0.1);
ctx.strokeRect(left - colW * 0.15, y - archH, span + colW * 0.3, beamH);
if (sprite.isFinish) {
const checks = 16;
const cw = (span + colW * 0.3) / checks;
const ch = beamH * 0.26;
for (let c = 0; c < checks; c++) {
ctx.fillStyle = c % 2 === 0 ? '#fff6e6' : '#162033';
ctx.fillRect(left - colW * 0.15 + c * cw, y - archH + beamH - ch, cw, ch);
}
}
if (beamH > 12) {
ctx.fillStyle = '#fff6e6';
ctx.font = `900 ${Math.round(beamH * 0.52)}px "Arial Black", sans-serif`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText(sprite.label || 'SUNCREST', x, y - archH + beamH * (sprite.isFinish ? 0.38 : 0.52));
}
const wave = Math.sin(time * 6) * beamH * 0.18;
ctx.fillStyle = '#ff5a3c';
ctx.beginPath();
ctx.moveTo(left + colW * 0.5, y - archH);
ctx.lineTo(left + colW * 0.5, y - archH - beamH * 0.72);
ctx.lineTo(left + colW * 0.5 + beamH * 0.9, y - archH - beamH * 0.5 + wave);
ctx.lineTo(left + colW * 0.5, y - archH - beamH * 0.32);
ctx.fill();
ctx.fillStyle = '#2ad8f0';
ctx.beginPath();
ctx.moveTo(right - colW * 0.5, y - archH);
ctx.lineTo(right - colW * 0.5, y - archH - beamH * 0.72);
ctx.lineTo(right - colW * 0.5 - beamH * 0.9, y - archH - beamH * 0.5 - wave);
ctx.lineTo(right - colW * 0.5, y - archH - beamH * 0.32);
ctx.fill();
} else if (sprite.type === 'grandstand') {
const w = s * 2.2;
const h = s * 1.15;
ctx.fillStyle = 'rgba(0,0,0,0.22)';
ctx.fillRect(x - w * 0.52, y - 3, w * 1.04, 6);
ctx.fillStyle = '#2b374e';
ctx.fillRect(x - w * 0.5, y - h * 0.65, w, h * 0.65);
const colors = ['#ff5a3c', '#ffbf3c', '#2ad8f0', '#fff6e6', '#39d98a', '#f346c8'];
for (let r = 0; r < 3; r++) {
for (let c = 0; c < 8; c++) {
ctx.fillStyle = colors[(r * 3 + c) % colors.length];
ctx.fillRect(x - w * 0.44 + c * w * 0.115, y - h * (0.2 + r * 0.16), w * 0.06, h * 0.09);
}
}
ctx.fillStyle = '#f5efe0';
ctx.fillRect(x - w * 0.54, y - h * 0.88, w * 1.08, h * 0.14);
ctx.fillStyle = '#e24c38';
ctx.fillRect(x - w * 0.54, y - h * 0.77, w * 1.08, h * 0.07);
} else if (sprite.type === 'palm') {
const h = s * 1.65;
ctx.fillStyle = 'rgba(18, 28, 18, 0.28)';
ctx.beginPath();
ctx.ellipse(x, y, s * 0.34, s * 0.09, 0, 0, Math.PI * 2);
ctx.fill();
ctx.strokeStyle = '#7c5536';
ctx.lineWidth = Math.max(2, s * 0.12);
ctx.lineCap = 'round';
ctx.beginPath();
ctx.moveTo(x, y);
ctx.quadraticCurveTo(x + s * 0.16, y - h * 0.5, x + s * 0.06, y - h);
ctx.stroke();
const tx = x + s * 0.06;
const ty = y - h;
const sway = Math.sin(time * 2.2 + x * 0.01) * s * 0.05;
for (let f = 0; f < 6; f++) {
const ang = (f / 6) * Math.PI * 2 + 0.3;
ctx.fillStyle = f % 2 === 0 ? '#2f8c4e' : '#45ad5c';
ctx.beginPath();
ctx.moveTo(tx, ty);
ctx.quadraticCurveTo(
tx + Math.cos(ang) * s * 0.45 + sway,
ty + Math.sin(ang) * s * 0.22 - s * 0.16,
tx + Math.cos(ang) * s * 0.72 + sway,
ty + Math.sin(ang) * s * 0.38 + s * 0.08
);
ctx.quadraticCurveTo(
tx + Math.cos(ang) * s * 0.32,
ty + Math.sin(ang) * s * 0.12 + s * 0.05,
tx, ty
);
ctx.fill();
}
} else if (sprite.type === 'cypress') {
const h = s * 1.45;
ctx.fillStyle = 'rgba(18, 28, 18, 0.28)';
ctx.beginPath();
ctx.ellipse(x, y, s * 0.24, s * 0.08, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = '#5e4028';
ctx.fillRect(x - s * 0.05, y - h * 0.22, s * 0.1, h * 0.22);
ctx.fillStyle = '#255a36';
ctx.beginPath();
ctx.ellipse(x, y - h * 0.58, s * 0.23, h * 0.46, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = '#3c8049';
ctx.beginPath();
ctx.ellipse(x + s * 0.06, y - h * 0.62, s * 0.12, h * 0.36, 0, 0, Math.PI * 2);
ctx.fill();
} else if (sprite.type === 'pine') {
const h = s * 1.3;
ctx.fillStyle = 'rgba(18, 28, 18, 0.28)';
ctx.beginPath();
ctx.ellipse(x, y, s * 0.42, s * 0.1, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = '#6c472c';
ctx.fillRect(x - s * 0.06, y - h * 0.65, s * 0.12, h * 0.65);
ctx.fillStyle = '#2d6c3d';
ctx.beginPath();
ctx.ellipse(x, y - h * 0.72, s * 0.52, h * 0.24, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = '#4e9b52';
ctx.beginPath();
ctx.ellipse(x + s * 0.08, y - h * 0.78, s * 0.38, h * 0.16, 0, 0, Math.PI * 2);
ctx.fill();
} else if (sprite.type === 'bush') {
ctx.fillStyle = '#367541';
ctx.beginPath();
ctx.ellipse(x, y - s * 0.12, s * 0.32, s * 0.18, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = '#539e51';
ctx.beginPath();
ctx.ellipse(x + s * 0.08, y - s * 0.18, s * 0.2, s * 0.12, 0, 0, Math.PI * 2);
ctx.fill();
} else if (sprite.type === 'chevron') {
const w = s * 0.56;
const h = s * 0.42;
ctx.fillStyle = '#353e52';
ctx.fillRect(x - w * 0.08, y - h * 1.4, w * 0.16, h * 1.4);
ctx.fillStyle = '#fff6e6';
ctx.fillRect(x - w * 0.5, y - h * 1.65, w, h);
ctx.fillStyle = '#e24c38';
ctx.beginPath();
const d = sprite.dir || 1;
ctx.moveTo(x - w * 0.25 * d, y - h * 1.6);
ctx.lineTo(x + w * 0.12 * d, y - h * 1.6);
ctx.lineTo(x + w * 0.4 * d, y - h * 1.15);
ctx.lineTo(x + w * 0.12 * d, y - h * 0.7);
ctx.lineTo(x - w * 0.25 * d, y - h * 0.7);
ctx.lineTo(x + w * 0.04 * d, y - h * 1.15);
ctx.closePath();
ctx.fill();
} else if (sprite.type === 'billboard') {
const w = s * 1.25;
const h = s * 0.62;
const tones = ['#19335c', '#c94032', '#177e89'];
ctx.fillStyle = '#2a3447';
ctx.fillRect(x - w * 0.36, y - h * 0.7, w * 0.08, h * 0.7);
ctx.fillRect(x + w * 0.28, y - h * 0.7, w * 0.08, h * 0.7);
ctx.fillStyle = tones[sprite.tone || 0];
ctx.fillRect(x - w * 0.5, y - h * 1.38, w, h);
ctx.strokeStyle = '#ffcf4c';
ctx.lineWidth = Math.max(1.5, h * 0.08);
ctx.strokeRect(x - w * 0.5, y - h * 1.38, w, h);
if (h > 14) {
ctx.fillStyle = '#fff6e6';
ctx.font = `900 ${Math.round(h * 0.42)}px "Arial Black", sans-serif`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText(sprite.label || 'APEX', x, y - h * 1.07);
}
} else if (sprite.type === 'tires') {
const r = s * 0.16;
for (let t = 0; t < 2; t++) {
ctx.fillStyle = t === 0 ? '#1b2029' : '#e24c38';
ctx.fillRect(x - r * 1.6, y - r * (t + 1) * 0.85, r * 3.2, r * 0.75);
ctx.fillStyle = '#fff6e6';
ctx.fillRect(x - r * 0.4, y - r * (t + 1) * 0.85, r * 0.8, r * 0.75);
}
} else if (sprite.type === 'flagpole') {
const h = s * 1.6;
ctx.fillStyle = '#dfe6f0';
ctx.fillRect(x - s * 0.035, y - h, s * 0.07, h);
const wave = Math.sin(time * 5 + x * 0.02) * s * 0.08;
ctx.fillStyle = '#ffbf3c';
ctx.beginPath();
ctx.moveTo(x + s * 0.035, y - h);
ctx.lineTo(x + s * 0.55, y - h * 0.88 + wave);
ctx.lineTo(x + s * 0.035, y - h * 0.72);
ctx.closePath();
ctx.fill();
} else if (sprite.type === 'lamp') {
const h = s * 1.75;
ctx.fillStyle = '#2c384f';
ctx.fillRect(x - s * 0.04, y - h, s * 0.08, h);
const glow = ctx.createRadialGradient(x, y - h, 1, x, y - h, s * 0.34);
glow.addColorStop(0, 'rgba(255, 240, 170, 0.95)');
glow.addColorStop(1, 'rgba(255, 195, 90, 0)');
ctx.fillStyle = glow;
ctx.beginPath();
ctx.arc(x, y - h, s * 0.34, 0, Math.PI * 2);
ctx.fill();
}
ctx.restore();
}
function drawItemBox(x, y, scale, phase, clipY) {
const s = scale * width * 0.21;
if (s < 4 || y <= 0) return;
const bob = Math.sin(phase) * s * 0.22;
const cy = y - s * 0.78 + bob;
ctx.save();
if (clipY < height) {
ctx.beginPath();
ctx.rect(0, 0, width, clipY);
ctx.clip();
}
ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
ctx.beginPath();
ctx.ellipse(x, y - 1, s * 0.56, s * 0.16, 0, 0, Math.PI * 2);
ctx.fill();
const pulse = 0.82 + 0.18 * Math.sin(phase * 1.8);
ctx.translate(x, cy);
ctx.rotate(Math.sin(phase * 0.8) * 0.22);
const sz = s * 0.88 * pulse;
const grad = ctx.createLinearGradient(-sz * 0.5, -sz * 0.5, sz * 0.5, sz * 0.5);
grad.addColorStop(0, '#ffdf5e');
grad.addColorStop(0.5, '#ff73d0');
grad.addColorStop(1, '#30e5ff');
ctx.fillStyle = grad;
ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
ctx.strokeStyle = '#fff9ec';
ctx.lineWidth = Math.max(1.5, sz * 0.09);
ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
ctx.fillStyle = '#fff9ec';
ctx.font = `900 ${Math.round(sz * 0.68)}px "Arial Black", sans-serif`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText('?', 0, sz * 0.04);
ctx.restore();
}
function drawBanana(x, y, scale, clipY) {
const s = scale * width * 0.19;
if (s < 3 || y <= 0) return;
ctx.save();
if (clipY < height) {
ctx.beginPath();
ctx.rect(0, 0, width, clipY);
ctx.clip();
}
ctx.fillStyle = 'rgba(0,0,0,0.28)';
ctx.beginPath();
ctx.ellipse(x, y - 1, s * 0.48, s * 0.14, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = '#ffe036';
ctx.strokeStyle = '#5c4200';
ctx.lineWidth = Math.max(1.2, s * 0.06);
ctx.beginPath();
ctx.moveTo(x, y - s * 0.62);
ctx.quadraticCurveTo(x + s * 0.52, y - s * 0.25, x + s * 0.45, y - s * 0.04);
ctx.quadraticCurveTo(x + s * 0.15, y - s * 0.22, x, y - s * 0.1);
ctx.quadraticCurveTo(x - s * 0.15, y - s * 0.22, x - s * 0.45, y - s * 0.04);
ctx.quadraticCurveTo(x - s * 0.52, y - s * 0.25, x, y - s * 0.62);
ctx.fill();
ctx.stroke();
ctx.fillStyle = '#4a3210';
ctx.fillRect(x - s * 0.07, y - s * 0.72, s * 0.14, s * 0.14);
ctx.restore();
}
function drawShell(x, y, scale, spin, clipY) {
const s = scale * width * 0.19;
if (s < 3 || y <= 0) return;
ctx.save();
if (clipY < height) {
ctx.beginPath();
ctx.rect(0, 0, width, clipY);
ctx.clip();
}
ctx.fillStyle = 'rgba(0,0,0,0.28)';
ctx.beginPath();
ctx.ellipse(x, y - 1, s * 0.52, s * 0.15, 0, 0, Math.PI * 2);
ctx.fill();
ctx.strokeStyle = 'rgba(42, 216, 240, 0.72)';
ctx.lineWidth = Math.max(1.5, s * 0.1);
ctx.beginPath();
ctx.ellipse(x, y - s * 0.28, s * 0.56, s * 0.26, 0, 0, Math.PI * 2);
ctx.stroke();
const domeGrad = ctx.createRadialGradient(x - s * 0.12, y - s * 0.48, s * 0.06, x, y - s * 0.34, s * 0.48);
domeGrad.addColorStop(0, '#ff8066');
domeGrad.addColorStop(0.55, '#d92f2f');
domeGrad.addColorStop(1, '#6e1010');
ctx.fillStyle = domeGrad;
ctx.beginPath();
ctx.ellipse(x, y - s * 0.32, s * 0.46, s * 0.34, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = '#fff5dc';
const hx = x + Math.sin(spin) * s * 0.22;
ctx.beginPath();
ctx.ellipse(hx, y - s * 0.34, s * 0.12, s * 0.09, 0, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
}
function drawKart(kart, x, y, drawWidth, time, isPlayerView, clipY) {
if (drawWidth < 8) return;
const hopOffset = kart.hopY * (drawWidth / 150) * 0.55;
const spinRot = kart.spinTimer > 0 ? kart.spinTimer * 16 : 0;
const lean = kart.visualLean || 0;
const bounce = kart.offRoad
? Math.sin(time * 38 + kart.index) * drawWidth * 0.025
: Math.sin(time * 18 + kart.index) * drawWidth * 0.008;
ctx.save();
if (!isPlayerView && clipY < height) {
ctx.beginPath();
ctx.rect(0, 0, width, clipY);
ctx.clip();
}
const s = drawWidth / 140;
ctx.fillStyle = 'rgba(10, 14, 24, 0.38)';
ctx.beginPath();
ctx.ellipse(x, y + 2 * s, 68 * s, 17 * s, 0, 0, Math.PI * 2);
ctx.fill();
ctx.translate(x, y - hopOffset + bounce);
ctx.rotate(lean * 0.11 + (spinRot ? Math.sin(spinRot) * 0.35 : 0));
if (kart.spinTimer > 0) {
ctx.scale(Math.cos(spinRot) > 0 ? 1 : -1, 1);
}
if (kart.boostTimer > 0) {
const flick = 0.8 + 0.35 * Math.sin(time * 42 + kart.index);
const flameH = (44 + kart.boostPower * 16) * s * flick;
for (const side of [-1, 1]) {
const fx = side * 23 * s;
const fy = -22 * s;
const fg = ctx.createRadialGradient(fx, fy + flameH * 0.3, 2 * s, fx, fy + flameH * 0.25, flameH * 0.72);
fg.addColorStop(0, '#fffdf0');
fg.addColorStop(0.35, '#2ad8f0');
fg.addColorStop(0.75, '#ff7b29');
fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
ctx.fillStyle = fg;
ctx.beginPath();
ctx.ellipse(fx, fy + flameH * 0.15, 16 * s, flameH * 0.56, 0, 0, Math.PI * 2);
ctx.fill();
}
}
ctx.fillStyle = '#181e2b';
const frontShift = lean * 7 * s;
ctx.fillRect((-52 * s) + frontShift, -54 * s, 18 * s, 26 * s);
ctx.fillRect((34 * s) + frontShift, -54 * s, 18 * s, 26 * s);
for (const side of [-1, 1]) {
const tx = side * 49 * s;
ctx.fillStyle = '#151a24';
ctx.beginPath();
ctx.roundRect(tx - 15 * s, -44 * s, 30 * s, 44 * s, 7 * s);
ctx.fill();
ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
ctx.fillRect(tx - 6 * s, -39 * s, 12 * s, 8 * s);
ctx.fillStyle = '#384256';
ctx.fillRect(tx - 12 * s, -22 * s, 24 * s, 5 * s);
}
if (kart.drifting && kart.driftTier >= 0) {
const sparkColors = ['#9cf4ff', '#2ad8f0', '#ffaa22', '#ff3de2'];
const col = sparkColors[kart.driftTier];
const count = 4 + kart.driftTier * 3;
const side = -kart.driftDir;
for (let i = 0; i < count; i++) {
const ang = (i / count) * 1.4 - 0.5;
const dist = (18 + ((i * 19 + time * 140) % 34)) * s * (0.7 + kart.driftTier * 0.22);
const sx = side * 52 * s + side * Math.cos(ang) * dist * 0.85;
const sy = -10 * s - Math.sin(Math.abs(ang) + 0.35) * dist * 0.65;
ctx.fillStyle = i % 2 === 0 ? '#fffdf2' : col;
ctx.beginPath();
ctx.arc(sx, sy, (3.2 + kart.driftTier * 1.6) * s, 0, Math.PI * 2);
ctx.fill();
}
const glow = ctx.createRadialGradient(side * 52 * s, -8 * s, 2 * s, side * 52 * s, -8 * s, (26 + kart.driftTier * 12) * s);
glow.addColorStop(0, col);
glow.addColorStop(1, 'rgba(255,255,255,0)');
ctx.fillStyle = glow;
ctx.beginPath();
ctx.arc(side * 52 * s, -8 * s, (26 + kart.driftTier * 12) * s, 0, Math.PI * 2);
ctx.fill();
}
ctx.fillStyle = kart.body;
ctx.beginPath();
ctx.moveTo(-46 * s, -18 * s);
ctx.lineTo(46 * s, -18 * s);
ctx.lineTo(52 * s, -40 * s);
ctx.lineTo(36 * s, -54 * s);
ctx.lineTo(-36 * s, -54 * s);
ctx.lineTo(-52 * s, -40 * s);
ctx.closePath();
ctx.fill();
ctx.strokeStyle = 'rgba(15, 23, 38, 0.72)';
ctx.lineWidth = Math.max(1.2, 2.6 * s);
ctx.stroke();
ctx.fillStyle = kart.accent;
ctx.fillRect(-14 * s, -52 * s, 28 * s, 32 * s);
ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
ctx.fillRect(-42 * s, -42 * s, 16 * s, 8 * s);
ctx.fillRect(26 * s, -42 * s, 16 * s, 8 * s);
for (const side of [-1, 1]) {
ctx.fillStyle = '#8b97aa';
ctx.fillRect(side * 23 * s - 6 * s, -32 * s, 12 * s, 16 * s);
ctx.fillStyle = '#1b2230';
ctx.beginPath();
ctx.arc(side * 23 * s, -18 * s, 5.2 * s, 0, Math.PI * 2);
ctx.fill();
}
if (s > 0.36) {
ctx.fillStyle = '#101828';
ctx.font = `900 ${Math.round(13 * s)}px "Arial Black", sans-serif`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText(kart.num, 0, -34 * s);
}
const dx = lean * 8 * s;
ctx.fillStyle = '#222b3d';
ctx.beginPath();
ctx.ellipse(dx, -58 * s, 24 * s, 16 * s, 0, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = kart.accent;
ctx.fillRect(dx - 8 * s, -70 * s, 16 * s, 18 * s);
ctx.fillStyle = kart.helmet;
ctx.beginPath();
ctx.arc(dx * 1.15, -80 * s, 21 * s, 0, Math.PI * 2);
ctx.fill();
ctx.strokeStyle = 'rgba(15, 22, 36, 0.72)';
ctx.lineWidth = Math.max(1.2, 2.4 * s);
ctx.stroke();
ctx.fillStyle = kart.body;
ctx.fillRect(dx * 1.15 - 4.5 * s, -100 * s, 9 * s, 22 * s);
ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
ctx.beginPath();
ctx.ellipse(dx * 1.15 - 7 * s, -88 * s, 5 * s, 3 * s, -0.4, 0, Math.PI * 2);
ctx.fill();
ctx.fillStyle = kart.body;
ctx.fillRect(-44 * s, -62 * s, 88 * s, 9 * s);
ctx.fillStyle = kart.accent;
ctx.fillRect(-46 * s, -66 * s, 6 * s, 15 * s);
ctx.fillRect(40 * s, -66 * s, 6 * s, 15 * s);
if (kart.shieldTimer > 0) {
const pulse = 0.85 + 0.15 * Math.sin(time * 9);
const sg = ctx.createRadialGradient(0, -52 * s, 18 * s, 0, -52 * s, 78 * s * pulse);
sg.addColorStop(0, 'rgba(42, 216, 240, 0.08)');
sg.addColorStop(0.75, 'rgba(42, 216, 240, 0.28)');
sg.addColorStop(1, 'rgba(160, 246, 255, 0.85)');
ctx.fillStyle = sg;
ctx.beginPath();
ctx.arc(0, -52 * s, 74 * s * pulse, 0, Math.PI * 2);
ctx.fill();
}
if (kart.spinTimer > 0) {
for (let i = 0; i < 3; i++) {
const a = time * 8 + (i * Math.PI * 2) / 3;
ctx.fillStyle = '#ffe066';
ctx.beginPath();
ctx.arc(Math.cos(a) * 34 * s, -106 * s + Math.sin(a) * 10 * s, 6 * s, 0, Math.PI * 2);
ctx.fill();
}
}
ctx.restore();
if (!isPlayerView && s > 0.28 && s < 1.15 && y < clipY) {
ctx.save();
ctx.font = `800 ${Math.max(10, Math.round(13 * s))}px "Segoe UI", sans-serif`;
const tag = `${kart.name}`;
const tw = ctx.measureText(tag).width + 12;
ctx.fillStyle = 'rgba(14, 22, 38, 0.72)';
ctx.beginPath();
ctx.roundRect(x - tw * 0.5, y - 124 * s, tw, 18, 9);
ctx.fill();
ctx.fillStyle = '#fff6e6';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText(tag, x, y - 115 * s);
ctx.restore();
}
}
function drawSpeedLines(intensity, time) {
if (intensity <= 0.05) return;
ctx.save();
ctx.globalAlpha = clamp(intensity * 0.65, 0, 0.65);
const cx = width * 0.5;
const cy = height * 0.48;
const count = 26;
for (let i = 0; i < count; i++) {
const ang = (i / count) * Math.PI * 2 + Math.sin(time * 7 + i) * 0.04;
const inner = Math.min(width, height) * (0.34 + (i % 3) * 0.07);
const outer = Math.max(width, height) * 0.75;
ctx.strokeStyle = i % 3 === 0 ? '#ffe68c' : '#9cf4ff';
ctx.lineWidth = i % 4 === 0 ? 3.2 : 1.6;
ctx.beginPath();
ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
ctx.stroke();
}
ctx.restore();
}
function drawParticles(particles) {
for (const p of particles) {
ctx.save();
ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
ctx.fillStyle = p.color;
if (p.shape === 'confetti') {
ctx.translate(p.x, p.y);
ctx.rotate(p.rot);
ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
} else {
ctx.beginPath();
ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
ctx.fill();
}
ctx.restore();
}
}
function renderFrame(state) {
const { track, karts, player, itemsState, particles, time, shake } = state;
const boostKick = player.boostTimer > 0 ? 0.16 : 0;
const fov = BASE_FOV + boostKick * 28 + (player.speed / 11800) * 6;
const camDepth = 1 / Math.tan(((fov / 2) * Math.PI) / 180);
const playerZBehind = 720;
const camZ = wrapZ(player.z - playerZBehind, track.length);
const baseSeg = track.findSegment(camZ);
const playerSeg = track.findSegment(player.z);
const basePercent = (camZ % SEGMENT_LENGTH) / SEGMENT_LENGTH;
const playerPercent = (player.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPercent;
const camY = playerY + CAMERA_HEIGHT;
const camX = player.x * ROAD_WIDTH * 0.92;
const slope = (playerSeg.p2.world.y - playerSeg.p1.world.y) / SEGMENT_LENGTH;
const horizonY = clamp(height * 0.50 + slope * 130, height * 0.34, height * 0.62);
const roll = (player.visualLean || 0) * -0.022;
const shakeX = shake > 0 ? Math.sin(time * 75) * shake * 8 : 0;
const shakeY = shake > 0 ? Math.cos(time * 68) * shake * 6 : 0;
ctx.save();
ctx.translate(width * 0.5 + shakeX, height * 0.5 + shakeY);
ctx.rotate(roll);
ctx.translate(-width * 0.5, -height * 0.5);
const skyOffset = (baseSeg.index / track.segmentCount) * 8 + baseSeg.curve * 0.15;
drawSkyAndBackdrop(skyOffset, time, playerSeg.coastal, horizonY);
const dynMap = new Map();
function pushDyn(segIdx, entry) {
let arr = dynMap.get(segIdx);
if (!arr) { arr = []; dynMap.set(segIdx, arr); }
arr.push(entry);
}
for (const k of karts) {
if (k === player) continue;
const seg = track.findSegment(k.z);
pushDyn(seg.index, { kind: 'kart', kart: k, offsetX: k.x });
}
for (const box of itemsState.boxes) {
if (box.respawn > 0) continue;
const seg = track.findSegment(box.z);
pushDyn(seg.index, { kind: 'box', box, offsetX: box.x });
}
for (const h of itemsState.hazards) {
const seg = track.findSegment(h.z);
pushDyn(seg.index, { kind: 'banana', hazard: h, offsetX: h.x });
}
for (const p of itemsState.projectiles) {
const seg = track.findSegment(p.z);
pushDyn(seg.index, { kind: 'shell', proj: p, offsetX: p.x });
}
let maxy = height;
let x = 0;
let dx = -(baseSeg.curve * basePercent);
const visibleSegs = [];
for (let n = 0; n < DRAW_DISTANCE; n++) {
const segIdx = (baseSeg.index + n) % track.segmentCount;
const seg = track.segments[segIdx];
const looped = seg.index < baseSeg.index;
const zShift = looped ? track.length : 0;
project(seg.p1, camX - x, camY, camZ - zShift, camDepth);
project(seg.p2, camX - x - dx, camY, camZ - zShift, camDepth);
x += dx;
dx += seg.curve;
seg.clip = maxy;
if (seg.p1.camera.z <= camDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) {
continue;
}
drawRoadSegment(seg, time);
visibleSegs.push(seg);
maxy = seg.p2.screen.y;
}
for (let n = visibleSegs.length - 1; n >= 0; n--) {
const seg = visibleSegs[n];
const p1 = seg.p1.screen;
const clipY = seg.clip;
for (const sp of seg.sprites) {
const sx = p1.x + p1.scale * sp.x * ROAD_WIDTH * width * 0.5;
drawRoadsideSprite(sp, sx, p1.y, p1.w, p1.scale, time, clipY);
}
const dyns = dynMap.get(seg.index);
if (dyns) {
for (const d of dyns) {
const ex = p1.x + p1.scale * d.offsetX * ROAD_WIDTH * width * 0.5;
if (d.kind === 'box') drawItemBox(ex, p1.y, p1.scale, d.box.phase, clipY);
else if (d.kind === 'banana') drawBanana(ex, p1.y, p1.scale, clipY);
else if (d.kind === 'shell') drawShell(ex, p1.y, p1.scale, d.proj.spin, clipY);
else if (d.kind === 'kart') drawKart(d.kart, ex, p1.y, p1.w * 0.42, time, false, clipY);
}
}
}
const playerScreenX = width * 0.5 + (player.steer * 12);
const playerScreenY = height * 0.90;
const playerWidth = clamp(Math.min(width, height) * 0.25, 130, 195);
drawKart(player, playerScreenX, playerScreenY, playerWidth, time, true, height);
ctx.restore();
const speedIntensity = player.boostTimer > 0 ? 0.95 : clamp((player.speed / 11800 - 0.94) * 2.5, 0, 0.45);
drawSpeedLines(speedIntensity, time);
drawParticles(particles);
const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, height * 0.34, width * 0.5, height * 0.5, Math.max(width, height) * 0.78);
vig.addColorStop(0, 'rgba(0,0,0,0)');
vig.addColorStop(1, 'rgba(12,18,34,0.34)');
ctx.fillStyle = vig;
ctx.fillRect(0, 0, width, height);
renderMinimap(track, karts, player);
}
function renderMinimap(track, karts, player) {
if (!mctx || !minimapCanvas) return;
const mw = minimapCanvas.width;
const mh = minimapCanvas.height;
mctx.clearRect(0, 0, mw, mh);
const pad = 12;
const pts = track.minimap;
const tx = (u) => pad + u * (mw - pad * 2);
const ty = (v) => pad + v * (mh - pad * 2);
mctx.lineJoin = 'round';
mctx.lineCap = 'round';
mctx.beginPath();
pts.forEach((p, idx) => {
if (idx === 0) mctx.moveTo(tx(p.x), ty(p.y));
else mctx.lineTo(tx(p.x), ty(p.y));
});
mctx.closePath();
mctx.strokeStyle = 'rgba(255, 246, 230, 0.35)';
mctx.lineWidth = 8;
mctx.stroke();
mctx.strokeStyle = '#314261';
mctx.lineWidth = 5;
mctx.stroke();
const startPt = pts[0];
mctx.fillStyle = '#ffbf3c';
mctx.beginPath();
mctx.arc(tx(startPt.x), ty(startPt.y), 4.2, 0, Math.PI * 2);
mctx.fill();
function pointForZ(z) {
const f = wrapZ(z, track.length) / track.length;
const idx = Math.floor(f * pts.length) % pts.length;
return pts[idx];
}
for (const k of karts) {
if (k === player) continue;
const pt = pointForZ(k.z);
mctx.fillStyle = k.body;
mctx.beginPath();
mctx.arc(tx(pt.x), ty(pt.y), 3.6, 0, Math.PI * 2);
mctx.fill();
mctx.strokeStyle = '#fff';
mctx.lineWidth = 1;
mctx.stroke();
}
const pp = pointForZ(player.z);
mctx.fillStyle = '#ff5a3c';
mctx.beginPath();
mctx.arc(tx(pp.x), ty(pp.y), 5.6, 0, Math.PI * 2);
mctx.fill();
mctx.strokeStyle = '#fff8e6';
mctx.lineWidth = 2;
mctx.stroke();
}
resize();
return { resize, renderFrame, getSize: () => ({ width, height }) };
}
