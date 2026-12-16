const KEY = 'gym.pause';
export function pauseLesen() {
  try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; }
}
export function pauseStarten(sek, jetzt = Date.now()) {
  const p = { ende: jetzt + sek * 1000, gemeldet: false };
  localStorage.setItem(KEY, JSON.stringify(p)); return p;
}
export function pauseAendern(deltaSek) {
  const p = pauseLesen(); if (!p) return;
  p.ende += deltaSek * 1000; p.gemeldet = false;
  localStorage.setItem(KEY, JSON.stringify(p));
}
export function pauseMelden() { const p = pauseLesen(); if (p) { p.gemeldet = true; localStorage.setItem(KEY, JSON.stringify(p)); } }
export function pauseStoppen() { localStorage.removeItem(KEY); }
