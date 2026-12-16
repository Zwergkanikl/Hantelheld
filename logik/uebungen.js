import { UEBUNGEN, MUSKELN } from '../daten/uebungen.js';
import { BIBLIOTHEK } from '../daten/bibliothek.js';
const ALLE = [...UEBUNGEN, ...BIBLIOTHEK.filter(b => !UEBUNGEN.some(u => u.id === b.id))];
const KATALOG = new Map(ALLE.map(u => [u.id, u]));
export function uebung(z, id) { return KATALOG.get(id) || z?.eigene?.[id] || null; }
export function alleUebungen(z) {
  return [...ALLE, ...Object.values(z?.eigene || {}).filter(u => !u.geloescht)];
}

export const GRUPPEN = {
  Brust: ['brust'], Rücken: ['latissimus', 'ruecken_mitte', 'rueckenstrecker', 'trapez_oben'],
  Schultern: ['schulter_vorne', 'schulter_seite', 'schulter_hinten', 'rotatoren'], Arme: ['bizeps', 'trizeps', 'unterarme'],
  Beine: ['quadrizeps', 'beinbeuger', 'gesaess', 'gesaess_seite', 'adduktoren', 'waden', 'schienbein', 'hueftbeuger'], Bauch: ['bauch', 'bauch_schraeg'],
};
const GERAETE = { langhantel: 'Langhantel', kurzhantel: 'Kurzhantel', maschine: 'Maschine', kabel: 'Kabel', koerpergewicht: 'Körpergewicht' };
export const geraetName = g => GERAETE[g] || g;

const norm = t => String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Suche nach Name, Gerät oder Muskel. Jedes Wort muss vorkommen. gruppe: Schlüssel aus GRUPPEN oder null. */
export function sucheUebungen(z, text, gruppe = null) {
  const woerter = norm(text).split(' ').filter(Boolean);
  return alleUebungen(z).filter(u => {
    if (gruppe && !u.haupt.some(m => GRUPPEN[gruppe]?.includes(m))) return false;
    if (!woerter.length) return true;
    const heu = norm([u.name, GERAETE[u.geraet], ...u.haupt.map(m => MUSKELN[m]), ...Object.entries(GRUPPEN).filter(([, ms]) => u.haupt.some(m => ms.includes(m))).map(([g]) => g)].join(' '));
    return woerter.every(w => heu.includes(w));
  }).sort((a, b) => {
    const t = norm(text);
    const sa = norm(a.name).startsWith(t) ? 0 : 1, sb = norm(b.name).startsWith(t) ? 0 : 1;
    return sa - sb || a.name.localeCompare(b.name, 'de');
  });
}
