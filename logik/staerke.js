import { uebung } from './uebungen.js';
import { datum } from './speicher.js';

const TAG = 86400000;

/** Geschätztes Maximum für eine Wiederholung. Über 12 Wdh. zu ungenau: null. */
export function maximum(kg, wdh) {
  if (typeof kg !== 'number' || typeof wdh !== 'number' || wdh < 1 || wdh > 12) return null;
  return wdh === 1 ? kg : kg * (1 + wdh / 30);
}

/** Wie maximum, aber ohne Obergrenze bei den Wiederholungen (für Verlauf und Bestwerte). */
export function maximumRoh(kg, wdh) {
  if (typeof kg !== 'number' || typeof wdh !== 'number' || wdh < 1) return null;
  return wdh === 1 ? kg : kg * (1 + wdh / 30);
}

export function zaehlt(satz) {
  return !!satz && satz.fertig && !satz.geloescht && satz.art !== 'aufwaermen';
}

export function stufeVonSatz(satz, ueb, koerperKg, tabelle) {
  if (!zaehlt(satz) || !ueb || !ueb.massstab || !tabelle) return null;
  const grenzen = ueb[tabelle];
  if (!grenzen) return null;
  let wert;
  if (ueb.massstab === 'wiederholungen') {
    if (satz.kg) return null;
    wert = satz.wdh;
  } else {
    if (!koerperKg) return null;
    const last = ueb.massstab === 'gesamtgewicht' ? koerperKg + (satz.kg || 0) : satz.kg;
    const m = maximum(last, satz.wdh);
    if (m === null) return null;
    wert = m / koerperKg;
  }
  if (typeof wert !== 'number' || !(wert > 0)) return null;
  let stufe = grenzen.filter(g => wert >= g - 1e-9).length;
  stufe = Math.max(1, stufe);
  return { stufe, wert, naechste: stufe < 5 ? grenzen[stufe] : null };
}

export function koerpergewichtAm(z, ms) {
  const tage = Object.keys(z.gewichte || {}).filter(k => z.gewichte[k] && !z.gewichte[k].geloescht).sort();
  if (!tage.length) return null;
  const d = datum(ms);
  const bis = tage.filter(k => k <= d);
  return z.gewichte[bis.length ? bis[bis.length - 1] : tage[0]].kg;
}

/** Stufe pro Muskel aus den letzten 6 Wochen. */
export function stufen(z, jetzt) {
  const tabelle = z.einstellungen?.tabelle;
  const erg = {};
  for (const s of Object.values(z.saetze)) {
    const tr = z.trainings[s.trainingId];
    if (!tr || tr.geloescht || tr.start < jetzt - 42 * TAG || tr.start > jetzt) continue;
    const u = uebung(z, s.uebungId);
    if (!u) continue;
    const r = stufeVonSatz(s, u, koerpergewichtAm(z, tr.start), tabelle);
    if (!r) continue;
    for (const m of u.haupt) {
      const alt = erg[m];
      const besser = !alt || r.stufe > alt.stufe ||
        (r.stufe === alt.stufe && alt.grob && !u.grob) ||
        (r.stufe === alt.stufe && alt.grob === !!u.grob && alt.uebungId === u.id && r.wert > alt.wert) ||
        (r.stufe === alt.stufe && alt.grob === !!u.grob && alt.uebungId !== u.id && r.wert / (r.naechste || r.wert) > alt.wert / (alt.naechste || alt.wert));
      if (besser) erg[m] = { stufe: r.stufe, uebungId: u.id, grob: !!u.grob, naechste: r.naechste, wert: r.wert, satzId: s.id };
    }
  }
  return erg;
}
