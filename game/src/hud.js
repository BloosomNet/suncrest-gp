import { speedToKmh } from './kart.js';
import { TOTAL_LAPS } from './track.js';

const ITEM_SVGS = {
  boost: `<svg viewBox="0 0 48 48" fill="none"><path d="M27 3L9 27h13l-3 18 20-25H26l1-17z" fill="#ffe047" stroke="#ff5a26" stroke-width="3" stroke-linejoin="round"/></svg>`,
  banana: `<svg viewBox="0 0 48 48" fill="none"><path d="M25 10c1 12 10 22 16 25-7 2-13-1-17-6-4 5-10 8-17 6 6-3 15-13 16-25h2z" fill="#ffe23b" stroke="#664700" stroke-width="2.6" stroke-linejoin="round"/><rect x="21" y="5" width="6" height="6" rx="1.5" fill="#523710"/></svg>`,
  shell: `<svg viewBox="0 0 48 48" fill="none"><ellipse cx="24" cy="26" rx="17" ry="13" fill="#e63939" stroke="#fff6e6" stroke-width="3"/><path d="M10 29c6 4 22 4 28 0" stroke="#ffe194" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="24" cy="22" rx="8" ry="5" fill="#ff947a"/></svg>`,
  shield: `<svg viewBox="0 0 48 48" fill="none"><path d="M24 5L8 12v12c0 10.5 7 16.5 16 19 9-2.5 16-8.5 16-19V12L24 5z" fill="#2ad8f0" stroke="#fff6e6" stroke-width="3" stroke-linejoin="round"/><path d="M24 11l-10 4.5v8.5c0 6.8 4.4 10.8 10 12.6" stroke="#b5f8ff" stroke-width="2.5" fill="none"/></svg>`,
  roulette: `<svg viewBox="0 0 48 48" fill="none"><rect x="8" y="8" width="32" height="32" rx="7" fill="#ffbf3c" stroke="#fff6e6" stroke-width="3"/><text x="24" y="32" text-anchor="middle" fill="#10192b" font-size="24" font-weight="900" font-family="Arial Black, sans-serif">?</text></svg>`,
};

export function ordinalSuffix(n) {
  if (n === 1) return 'ST';
  if (n === 2) return 'ND';
  if (n === 3) return 'RD';
  return 'TH';
}

export function formatTime(sec) {
  if (sec === null || sec === undefined || Number.isNaN(sec)) return '--:--.--';
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  const whole = Math.floor(rem);
  const cs = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function createHud() {
  const el = {
    hud: document.getElementById('hud'),
    posNum: document.getElementById('pos-num'),
    posOrd: document.getElementById('pos-ord'),
    lapVal: document.getElementById('lap-val'),
    itemSlot: document.getElementById('hud-item-slot'),
    itemIcon: document.getElementById('item-icon'),
    banner: document.getElementById('hud-banner'),
    raceTime: document.getElementById('race-time'),
    bestLap: document.getElementById('best-lap'),
    speedNum: document.getElementById('speed-num'),
    speedFill: document.getElementById('speed-fill'),
    driftMeter: document.getElementById('drift-meter'),
    driftFill: document.getElementById('drift-fill'),
    driftLabel: document.getElementById('drift-label'),
    btnMute: document.getElementById('btn-mute'),
    btnPause: document.getElementById('btn-pause'),
    countdownOverlay: document.getElementById('countdown-overlay'),
    countdownText: document.getElementById('countdown-text'),
    titleOverlay: document.getElementById('title-overlay'),
    coverEmblem: document.getElementById('cover-emblem'),
    pauseOverlay: document.getElementById('pause-overlay'),
    finishOverlay: document.getElementById('finish-overlay'),
    finishHeadline: document.getElementById('finish-headline'),
    finishTotalTime: document.getElementById('finish-total-time'),
    finishBestLap: document.getElementById('finish-best-lap'),
    standingsBody: document.getElementById('standings-body'),
    touchControls: document.getElementById('touch-controls'),
  };

  let lastItemKey = null;
  let bannerTimeout = null;

  function setVisible(node, show) {
    if (!node) return;
    node.classList.toggle('hidden', !show);
  }

  function showBanner(text, tone = '', durationSec = 1.8) {
    el.banner.textContent = text;
    el.banner.className = `hud-banner ${tone}`;
    setVisible(el.banner, true);
    if (bannerTimeout) clearTimeout(bannerTimeout);
    if (durationSec > 0) {
      bannerTimeout = setTimeout(() => setVisible(el.banner, false), durationSec * 1000);
    }
  }

  function hideBanner() {
    if (bannerTimeout) clearTimeout(bannerTimeout);
    setVisible(el.banner, false);
  }

  function updateMute(muted) {
    el.btnMute.classList.toggle('muted', muted);
    el.btnMute.textContent = muted ? 'OFF' : 'SFX';
  }

  function updateCountdown(text, isGo = false) {
    if (!text) {
      setVisible(el.countdownOverlay, false);
      return;
    }
    el.countdownText.textContent = text;
    el.countdownText.classList.toggle('go', isGo);
    setVisible(el.countdownOverlay, true);
  }

  function setModeUI(mode) {
    // modes: title | countdown | race | pause | finish | coverShot
    setVisible(el.hud, mode !== 'title');
    setVisible(el.titleOverlay, mode === 'title');
    setVisible(el.coverEmblem, mode === 'coverShot');
    setVisible(el.pauseOverlay, mode === 'pause');
    setVisible(el.finishOverlay, mode === 'finish');
    if (mode !== 'countdown') setVisible(el.countdownOverlay, false);
  }

  function update(player, raceTime) {
    el.posNum.textContent = String(player.rank);
    el.posOrd.textContent = ordinalSuffix(player.rank);
    el.lapVal.innerHTML = `${Math.min(player.lap, TOTAL_LAPS)}<small>/${TOTAL_LAPS}</small>`;
    el.raceTime.textContent = formatTime(raceTime);
    el.bestLap.textContent = formatTime(player.bestLap);

    const kmh = speedToKmh(player.speed);
    el.speedNum.textContent = String(kmh);
    el.speedFill.style.width = `${Math.min(100, (kmh / 260) * 100).toFixed(1)}%`;

    // Item icon (dirty-checked)
    let itemKey = 'empty';
    if (player.itemRouletteTimer > 0) itemKey = 'roulette';
    else if (player.item) itemKey = player.item;

    if (itemKey !== lastItemKey) {
      lastItemKey = itemKey;
      el.itemIcon.innerHTML = itemKey === 'empty' ? '' : ITEM_SVGS[itemKey];
      el.itemSlot.classList.toggle('empty', itemKey === 'empty');
      el.itemSlot.classList.toggle('pulse', itemKey === 'roulette' || itemKey === 'boost' || itemKey === 'shell');
    }

    // Drift charge bar
    const showDrift = player.drifting && player.driftCharge > 0.05;
    setVisible(el.driftMeter, showDrift);
    if (showDrift) {
      const pct = Math.min(100, (player.driftCharge / 2.25) * 100);
      el.driftFill.style.width = `${pct.toFixed(1)}%`;
      el.driftLabel.textContent = player.driftTier === 3
        ? 'ULTRA BOOST READY!'
        : player.driftTier === 2
          ? 'SUPER BOOST READY!'
          : player.driftTier === 1
            ? 'MINI BOOST READY'
            : 'CHARGING DRIFT...';
    }
  }

  function populateFinish(sortedKarts, player) {
    const pos = player.rank;
    el.finishHeadline.textContent = pos === 1
      ? '1ST PLACE — CHAMPION!'
      : `${pos}${ordinalSuffix(pos)} PLACE!`;
    el.finishTotalTime.textContent = formatTime(player.finishTime || 0);
    el.finishBestLap.textContent = formatTime(player.bestLap);

    const leaderTime = sortedKarts[0]?.finishTime || 0;
    const rows = sortedKarts.map((k, idx) => {
      const finishT = k.finishTime !== null ? k.finishTime : leaderTime + (idx + 1) * 1.45;
      const gap = idx === 0 ? '—' : `+${(finishT - leaderTime).toFixed(2)}s`;
      return `
        <tr class="${k.isPlayer ? 'is-player' : ''}">
          <td>${idx + 1}${ordinalSuffix(idx + 1)}</td>
          <td><span class="racer-chip" style="background:${k.body}"></span>${k.name} #${k.num}</td>
          <td class="mono">${formatTime(finishT)}</td>
          <td class="mono">${gap}</td>
        </tr>`;
    }).join('');
    el.standingsBody.innerHTML = rows;
  }

  function enableTouchControlsIfNeeded() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (coarse || window.innerWidth <= 820) {
      setVisible(el.touchControls, true);
    }
  }

  return {
    el,
    update,
    updateMute,
    updateCountdown,
    showBanner,
    hideBanner,
    setModeUI,
    populateFinish,
    enableTouchControlsIfNeeded,
  };
}
