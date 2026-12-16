import { figur } from '../ansicht/figur.js';
import { MUSKELN } from '../daten/uebungen.js';
import { MUSKELINFOS } from '../daten/muskelinfos.js';
import { wahr, gleich } from './hilfe.js';
export const tests = [
  ['jeder Muskel ist in einer Figur und hat einen Text', () => {
    const da = new Set();
    for (const seite of ['vorne', 'hinten']) for (const el of figur(seite).querySelectorAll('[data-muskel]')) da.add(el.dataset.muskel);
    for (const m of Object.keys(MUSKELN)) { wahr(da.has(m), `fehlt in Figur: ${m}`); wahr(MUSKELINFOS[m]?.funktion, `kein Text: ${m}`); }
    for (const m of da) wahr(m in MUSKELN, `unbekannt: ${m}`);
  }],
  ['Figur ist ein SVG', () => { gleich(figur('vorne').tagName.toLowerCase(), 'svg'); }],
];
