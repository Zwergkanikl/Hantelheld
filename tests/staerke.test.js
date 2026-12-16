import { maximum, stufeVonSatz, stufen, koerpergewichtAm, rangVon, RAENGE } from '../logik/staerke.js';
import { UEBUNGEN } from '../daten/uebungen.js';
import { neuerZustand } from '../logik/speicher.js';
import { gleich, nahe } from './hilfe.js';
const U = id => UEBUNGEN.find(u => u.id === id);
const satz = (kg, wdh, extra = {}) => ({ id: 's', art: 'normal', kg, wdh, fertig: true, geloescht: false, ...extra });
const TAG = 86400000;
export const tests = [
  ['maximum', () => {
    gleich(maximum(100, 1), 100); nahe(maximum(60, 10), 80); gleich(maximum(60, 13), null); gleich(maximum(60, 0), null);
  }],
  ['Stufen Bankdrücken 80 kg', () => {
    const b = U('bankdruecken');
    gleich(stufeVonSatz(satz(80, 1), b, 80, 'mann').stufe, 2);
    gleich(stufeVonSatz(satz(100, 1), b, 80, 'mann').stufe, 3);
    gleich(stufeVonSatz(satz(20, 5), b, 80, 'mann').stufe, 1);
    const e = stufeVonSatz(satz(160, 1), b, 80, 'mann'); gleich(e.stufe, 5); gleich(e.naechste, null);
  }],
  ['Klimmzüge und Crunches', () => {
    const k = stufeVonSatz(satz(0, 8), U('klimmzuege'), 70, 'mann');
    nahe(k.wert, 1.27); gleich(k.stufe, 2);
    gleich(stufeVonSatz(satz(0, 50), U('crunches'), null, 'mann').stufe, 3);
    gleich(stufeVonSatz(satz(5, 50), U('crunches'), 70, 'mann'), null);
  }],
  ['keine Stufe in Sonderfällen', () => {
    const b = U('bankdruecken');
    gleich(stufeVonSatz(satz(80, 5, { art: 'aufwaermen' }), b, 80, 'mann'), null);
    gleich(stufeVonSatz(satz(80, 5, { fertig: false }), b, 80, 'mann'), null);
    gleich(stufeVonSatz(satz(80, 5, { geloescht: true }), b, 80, 'mann'), null);
    gleich(stufeVonSatz(satz(80, 5), b, null, 'mann'), null);
    gleich(stufeVonSatz(satz(80, 5), b, 80, null), null);
    gleich(stufeVonSatz(satz(80, 5), U('plank'), 80, 'mann'), null);
  }],
  ['stufen: 42 Tage, nur Hauptmuskel', () => {
    const jetzt = Date.UTC(2026, 11, 16, 12);
    const z = neuerZustand(); z.einstellungen.tabelle = 'mann'; z.gewichte['2026-01-01'] = { kg: 80, t: 1 };
    z.trainings.alt = { id: 'alt', tagId: 'push', start: jetzt - 50 * TAG, ende: jetzt - 50 * TAG, t: 1, geloescht: false };
    z.trainings.neu = { id: 'neu', tagId: 'push', start: jetzt - TAG, ende: jetzt - TAG, t: 1, geloescht: false };
    z.saetze.a = { ...satz(160, 1), id: 'a', trainingId: 'alt', uebungId: 'bankdruecken' };
    z.saetze.b = { ...satz(100, 1), id: 'b', trainingId: 'neu', uebungId: 'bankdruecken' };
    const s = stufen(z, jetzt);
    gleich(s.brust.stufe, 3); gleich(s.brust.uebungId, 'bankdruecken');
    gleich(s.trizeps, undefined); gleich(s.schulter_vorne, undefined);
  }],
  ['Körpergewicht am Tag', () => {
    const z = neuerZustand();
    gleich(koerpergewichtAm(z, Date.UTC(2026, 11, 1)), null);
    z.gewichte['2026-11-01'] = { kg: 70, t: 1 }; z.gewichte['2026-12-01'] = { kg: 72, t: 1 };
    gleich(koerpergewichtAm(z, Date.UTC(2026, 11, 10)), 72);
    gleich(koerpergewichtAm(z, Date.UTC(2026, 10, 10)), 70);
    gleich(koerpergewichtAm(z, Date.UTC(2026, 0, 10)), 70);
  }],

  ['Ränge 1 bis 10', () => {
    const g = [0.5, 1.0, 1.25, 1.5, 2.0];
    gleich(RAENGE.length, 11);
    gleich(rangVon(0.3, g).rang, 1); gleich(rangVon(0.3, g).naechste, 0.5);
    gleich(rangVon(0.5, g).rang, 2); gleich(rangVon(0.74, g).rang, 2); gleich(rangVon(0.75, g).rang, 3);
    gleich(rangVon(1.0, g).rang, 4); gleich(rangVon(1.2, g).rang, 5);
    gleich(rangVon(1.5, g).rang, 8); gleich(rangVon(1.8, g).rang, 9); gleich(rangVon(1.8, g).naechste, 2.0);
    gleich(rangVon(2.5, g).rang, 10); gleich(rangVon(2.5, g).naechste, null);
  }],
  ['stufen liefert Rang', () => {
    const jetzt = Date.UTC(2026, 11, 16, 12);
    const z = neuerZustand(); z.einstellungen.tabelle = 'mann'; z.gewichte['2026-01-01'] = { kg: 80, t: 1 };
    z.trainings.neu = { id: 'neu', tagId: 'push', start: jetzt - TAG, ende: jetzt - TAG, t: 1, geloescht: false };
    z.saetze.b = { ...satz(100, 1), id: 'b', trainingId: 'neu', uebungId: 'bankdruecken' };
    gleich(stufen(z, jetzt).brust.rang, 6);
  }],
];
