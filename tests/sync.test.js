import { fuehreZusammen } from '../logik/sync.js';
import { neuerZustand } from '../logik/speicher.js';
import { gleich } from './hilfe.js';
const satz = (id, t, extra = {}) => ({ id, trainingId: 'tr', uebungId: 'dips', art: 'normal', kg: 0, wdh: 8, fertig: true, t, geloescht: false, nr: 1, ...extra });
export const tests = [
  ['neuerer Eintrag gewinnt, Löschen bleibt', () => {
    const a = neuerZustand(), b = neuerZustand();
    a.saetze.x = satz('x', 5, { geloescht: true });
    b.saetze.x = satz('x', 3, { wdh: 10 });
    gleich(fuehreZusammen(a, b).saetze.x.geloescht, true);
    gleich(fuehreZusammen(b, a).saetze.x.geloescht, true);
  }],
  ['verschiedene neue Sätze bleiben beide', () => {
    const a = neuerZustand(), b = neuerZustand();
    a.saetze.x = satz('x', 1); b.saetze.y = satz('y', 2);
    gleich(Object.keys(fuehreZusammen(a, b).saetze).sort(), ['x', 'y']);
  }],
  ['Reihenfolge egal', () => {
    const a = neuerZustand(), b = neuerZustand();
    a.saetze.x = satz('x', 4, { kg: 5 }); b.saetze.x = satz('x', 9, { kg: 7 });
    a.plan.t = 10; a.plan.tage[0].name = 'Push A'; b.plan.t = 2;
    a.einstellungen = { ...a.einstellungen, pauseSek: 90, t: 1 }; b.einstellungen = { ...b.einstellungen, pauseSek: 150, t: 3 };
    a.gewichte['2026-12-01'] = { kg: 70, t: 1 }; b.gewichte['2026-12-01'] = { kg: 71, t: 2 };
    a.abend['2026-12-16'] = { an: true, t: 5 }; b.abend['2026-12-16'] = { an: false, t: 6 };
    const ab = fuehreZusammen(a, b), ba = fuehreZusammen(b, a);
    gleich(ab, ba);
    gleich(ab.saetze.x.kg, 7); gleich(ab.plan.tage[0].name, 'Push A'); gleich(ab.einstellungen.pauseSek, 150);
    gleich(ab.gewichte['2026-12-01'].kg, 71); gleich(ab.abend['2026-12-16'].an, false);
  }],
  ['altes Abend-Format (true) wird verstanden', () => {
    const a = neuerZustand(), b = neuerZustand();
    a.abend['2026-12-15'] = true;
    gleich(fuehreZusammen(a, b).abend['2026-12-15'].an, true);
  }],
];
