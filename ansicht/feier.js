import { el, kgText } from './dom.js';
import { RAENGE } from '../logik/staerke.js';
import { MUSKELN } from '../daten/uebungen.js';

const SPRUECHE = ['Rekord geknackt! 💪', 'Beast Mode! 🔥', 'Stärker als je zuvor!', 'Das war dein bester Satz bisher!', 'Läuft bei dir! 🚀', 'Neues Level freigeschaltet!'];

/** Glückwunsch-Overlay mit Konfetti. bestwert: {name, kg, wdh, plus, einheit} | null, aufstiege: [{muskel, alt, neu}] */
export function feiern({ bestwert, aufstiege = [] }) {
  document.querySelector('.feier')?.remove();
  const farbe = n => `var(--r${n})`;
  const canvas = el('canvas', { class: 'konfetti', 'aria-hidden': 'true' });
  const karte = el('div', { class: 'feierkarte', role: 'dialog', 'aria-label': 'Glückwunsch' },
    el('div', { class: 'pokal' }, bestwert ? '🏆' : '⬆️'),
    el('h2', {}, bestwert ? SPRUECHE[Math.floor(Math.random() * SPRUECHE.length)] : 'Rang-Aufstieg!'),
    bestwert ? el('p', { class: 'gross-text' }, `Neuer Bestwert: ${bestwert.name}`) : null,
    bestwert ? el('p', { class: 'leise' }, `${bestwert.kg != null && bestwert.kg !== 0 ? `${kgText(bestwert.kg)} kg × ` : ''}${bestwert.wdh} Wdh.` +
      (bestwert.plus > 0 ? ` · +${kgText(Math.round(bestwert.plus * 10) / 10)} ${bestwert.einheit} mehr als dein alter Rekord` : '')) : null,
    aufstiege.map(a => el('div', { class: 'aufstieg' },
      el('span', {}, MUSKELN[a.muskel]),
      el('span', { class: 'rangwechsel' },
        el('b', { style: `color:${farbe(a.alt)}` }, RAENGE[a.alt]), ' → ', el('b', { style: `color:${farbe(a.neu)}` }, RAENGE[a.neu])))),
    el('button', { class: 'knopf haupt', onclick: () => schliessen() }, 'Weiter geht’s'));
  const huelle = el('div', { class: 'feier', onclick: e => { if (e.target === huelle) schliessen(); } }, canvas, karte);
  document.body.append(huelle);
  const stop = konfetti(canvas, aufstiege.length ? aufstiege.map(a => getComputedStyle(document.documentElement).getPropertyValue(`--r${a.neu}`).trim()) : null);
  fanfare();
  navigator.vibrate?.([80, 60, 80, 60, 200]);
  function schliessen() { stop(); huelle.classList.add('weg'); setTimeout(() => huelle.remove(), 300); }
}

function konfetti(canvas, farben) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.width = innerWidth * dpr, H = canvas.height = innerHeight * dpr;
  const bunt = farben?.length ? [...farben, '#ffd23f', '#ffffff'] : ['#3dffa8', '#ffd23f', '#ff4d6d', '#4ea8ff', '#a878ff', '#ff9f43'];
  const teile = Array.from({ length: 140 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.2, y: H * 0.35,
    vx: (Math.random() - 0.5) * 22 * dpr, vy: (-Math.random() * 18 - 6) * dpr,
    g: 0.45 * dpr, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
    w: (6 + Math.random() * 6) * dpr, h: (3 + Math.random() * 4) * dpr, f: bunt[Math.floor(Math.random() * bunt.length)],
  }));
  let lauf = true, t0 = performance.now();
  const schritt = now => {
    if (!lauf) return;
    ctx.clearRect(0, 0, W, H);
    for (const p of teile) {
      p.vy += p.g; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.f; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (now - t0 < 4500) requestAnimationFrame(schritt); else ctx.clearRect(0, 0, W, H);
  };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(schritt);
  return () => { lauf = false; };
}

let ton = null;
function fanfare() {
  try {
    ton = ton || new (window.AudioContext || window.webkitAudioContext)();
    const noten = [[0, 523], [0.12, 659], [0.24, 784], [0.36, 1047], [0.6, 784], [0.72, 1047]];
    for (const [t, f] of noten) {
      const o = ton.createOscillator(), g = ton.createGain();
      o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(ton.destination);
      const s = ton.currentTime + t;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.25, s + 0.02); g.gain.exponentialRampToValueAtTime(0.001, s + 0.3);
      o.start(s); o.stop(s + 0.32);
    }
  } catch { /* ohne Ton */ }
}
