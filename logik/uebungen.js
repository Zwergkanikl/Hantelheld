import { UEBUNGEN } from '../daten/uebungen.js';
const KATALOG = new Map(UEBUNGEN.map(u => [u.id, u]));
export function uebung(z, id) { return KATALOG.get(id) || z?.eigene?.[id] || null; }
export function alleUebungen(z) {
  return [...UEBUNGEN, ...Object.values(z?.eigene || {}).filter(u => !u.geloescht)];
}
