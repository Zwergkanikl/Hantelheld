import { leistung } from '../logik/training.js';
import { datum } from '../logik/speicher.js';

/** Ein Punkt pro Trainingstag mit dem besten Wert. pr: an dem Tag gab es einen neuen Bestwert. */
export function kurve(z, uebungId) {
  const tage = new Map();
  for (const s of Object.values(z.saetze)) {
    if (s.uebungId !== uebungId) continue;
    const tr = z.trainings[s.trainingId];
    if (!tr || tr.geloescht) continue;
    const w = leistung(z, s);
    if (w == null) continue;
    const d = datum(tr.start);
    const alt = tage.get(d);
    const p = alt || { datum: d, ms: tr.start, wert: w, pr: false };
    p.wert = Math.max(p.wert, w);
    if (s.bestwert) p.pr = true;
    tage.set(d, p);
  }
  return [...tage.values()].sort((a, b) => a.ms - b.ms).map(({ datum, wert, pr }) => ({ datum, wert: Math.round(wert * 10) / 10, pr }));
}
