import { neuerZustand, lade, speichere, zahl, neueId } from '../logik/speicher.js';
import { gleich, wahr } from './hilfe.js';
export const tests = [
  ['zahl liest Komma und Punkt', () => {
    gleich(zahl('52,5'), 52.5); gleich(zahl('52.5'), 52.5); gleich(zahl(' 40 '), 40);
    gleich(zahl(''), null); gleich(zahl('abc'), null); gleich(zahl('-10'), -10); gleich(zahl('1,2,3'), null);
  }],
  ['neueId ist eindeutig', () => { wahr(neueId() !== neueId()); }],
  ['Startzustand hat fünf Tage mit Pauls Plan', () => {
    const z = neuerZustand();
    gleich(z.plan.tage.map(t => t.id), ['push', 'pull', 'arme', 'beine', 'brust-ruecken']);
    gleich(z.plan.tage[0].uebungen[0].id, 'schraegbank');
    gleich(z.einstellungen.pauseSek, 120);
  }],
  ['speichern und laden, auch offene Sätze', () => {
    const z = neuerZustand();
    z.saetze.a = { id: 'a', trainingId: 't', uebungId: 'dips', art: 'normal', kg: 0, wdh: 8, fertig: false, t: 1, geloescht: false, nr: 1 };
    speichere(z);
    gleich(lade(), z);
  }],
  ['kaputtes JSON ergibt Startzustand und Sicherung', () => {
    localStorage.setItem('gym.zustand', '{kaputt');
    const z = lade();
    gleich(z.plan.tage.length, 5);
    gleich(localStorage.getItem('gym.zustand.defekt'), '{kaputt');
  }],
];
