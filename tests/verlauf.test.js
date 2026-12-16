import { kurve } from '../ansicht/kurve.js';
import { neuerZustand } from '../logik/speicher.js';
import { gleich, nahe } from './hilfe.js';
const T1 = new Date(2026, 11, 14, 18).getTime(), T2 = new Date(2026, 11, 16, 18).getTime();
const tr = (z, id, start) => { z.trainings[id] = { id, tagId: 'push', start, ende: start + 1, t: 1, geloescht: false }; };
const s = (z, id, trainingId, uebungId, art, kg, wdh, extra = {}) => { z.saetze[id] = { id, trainingId, uebungId, art, kg, wdh, fertig: true, t: 1, geloescht: false, nr: 1, ...extra }; };
export const tests = [
  ['ein Punkt pro Trainingstag, ohne Aufwärmen und Gelöschtes', () => {
    const z = neuerZustand(); tr(z, 'a', T1); tr(z, 'b', T2);
    s(z, '1', 'a', 'schraegbank', 'normal', 40, 8); s(z, '2', 'a', 'schraegbank', 'normal', 45, 5);
    s(z, '3', 'a', 'schraegbank', 'aufwaermen', 60, 10); s(z, '4', 'b', 'schraegbank', 'normal', 100, 1, { geloescht: true });
    s(z, '5', 'b', 'schraegbank', 'pr', 55, 1, { bestwert: true });
    const k = kurve(z, 'schraegbank');
    gleich(k.length, 2); gleich(k[0].datum, '2026-12-14'); nahe(k[0].wert, 52.5); gleich(k[1].pr, true); gleich(k[1].wert, 55);
  }],
  ['Übungen nach Wiederholungen nutzen die Anzahl', () => {
    const z = neuerZustand(); tr(z, 'a', T1); s(z, '1', 'a', 'crunches', 'normal', 0, 30);
    gleich(kurve(z, 'crunches')[0].wert, 30);
  }],
  ['ohne Daten leer', () => { gleich(kurve(neuerZustand(), 'dips'), []); }],
];
