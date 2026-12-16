import { STARTPLAN } from '../daten/startplan.js';

const SCHLUESSEL = 'gym.zustand';

export function neueId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** Liest eine Zahl aus einem Eingabefeld. „52,5“ und „52.5“ gehen, Unsinn ergibt null. */
export function zahl(text) {
  if (typeof text === 'number') return Number.isFinite(text) ? text : null;
  const s = String(text ?? '').trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

export function neuerZustand() {
  return {
    saetze: {},
    trainings: {},
    eigene: {},
    notizen: {},
    gewichte: {},
    abend: {},
    plan: { tage: structuredClone(STARTPLAN), t: 0 },
    einstellungen: { tabelle: null, pauseSek: 120, eingerichtet: false, t: 0 },
  };
}

export function lade() {
  const text = localStorage.getItem(SCHLUESSEL);
  if (!text) return neuerZustand();
  try {
    const z = JSON.parse(text);
    if (!z || typeof z !== 'object' || !z.plan) throw new Error('unbrauchbar');
    return { ...neuerZustand(), ...z };
  } catch {
    localStorage.setItem(SCHLUESSEL + '.defekt', text);
    return neuerZustand();
  }
}

export function speichere(z) {
  localStorage.setItem(SCHLUESSEL, JSON.stringify(z));
}

/** Datum als 'JJJJ-MM-TT' in Ortszeit. */
export function datum(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
