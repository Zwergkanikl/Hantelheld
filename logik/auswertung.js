import { uebung, GRUPPEN } from './uebungen.js';
import { maximum, koerpergewichtAm, stufen } from './staerke.js';
import { datum } from './speicher.js';

const TAG = 86400000;
export const montagVon = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime() - ((d.getDay() + 6) % 7) * TAG; };
const naechsterMontag = m => { const d = new Date(m); d.setDate(d.getDate() + 7); return d.getTime(); };

function arbeitsSaetze(z, von = -Infinity, bis = Infinity) {
  return Object.values(z.saetze).filter(s => {
    if (!s.fertig || s.geloescht || s.art === 'aufwaermen') return false;
    const t = z.trainings[s.trainingId];
    return t && !t.geloescht && t.start >= von && t.start < bis;
  });
}
const volumen = l => l.reduce((n, s) => n + (s.kg > 0 ? s.kg * s.wdh : 0), 0);

/** Geschätztes 1RM eines Satzes in kg (bei Körpergewichtsübungen inkl. Körpergewicht). Über 12 Wdh.: null. */
export function einRMvonSatz(z, s) {
  const u = uebung(z, s.uebungId);
  if (!u || u.massstab === 'wiederholungen' || s.art === 'aufwaermen' || !s.fertig || s.geloescht) return null;
  let last = s.kg;
  if (u.geraet === 'koerpergewicht' || u.massstab === 'gesamtgewicht') {
    const kgw = koerpergewichtAm(z, z.trainings[s.trainingId]?.start);
    if (!kgw) return null;
    last = kgw + (s.kg || 0);
  }
  if (!(last > 0)) return null;
  return maximum(last, s.wdh);
}

/** Bestes geschätztes 1RM einer Übung, optional nur ab einem Zeitpunkt. */
export function einRM(z, uebungId, von = -Infinity) {
  let best = null;
  for (const s of arbeitsSaetze(z, von)) {
    if (s.uebungId !== uebungId) continue;
    const w = einRMvonSatz(z, s);
    if (w != null && (!best || w > best.kg)) best = { kg: w, satzId: s.id, start: z.trainings[s.trainingId].start };
  }
  return best;
}

/** Alle Übungen mit 1RM: aktuell (letzte 6 Wochen) und bestes überhaupt. */
export function einRMListe(z, jetzt = Date.now()) {
  const ids = [...new Set(arbeitsSaetze(z).map(s => s.uebungId))];
  return ids.map(id => ({ uebungId: id, jetzt: einRM(z, id, jetzt - 42 * TAG), best: einRM(z, id) }))
    .filter(e => e.best).sort((a, b) => b.best.kg - a.best.kg);
}

/**
 * Intensität der letzten Wochen in Prozent. Failure- und PR-Sätze zählen voll,
 * normale Sätze danach, wie nah ihr geschätztes 1RM am besten 1RM der Übung im Zeitraum liegt
 * (70 % oder weniger = 0, 100 % = voll).
 */
export function intensitaet(z, jetzt = Date.now(), wochen = 12) {
  const saetze = arbeitsSaetze(z, jetzt - wochen * 7 * TAG, jetzt + 1);
  if (!saetze.length) return null;
  const best = {};
  for (const s of saetze) { const w = einRMvonSatz(z, s); if (w != null) best[s.uebungId] = Math.max(best[s.uebungId] || 0, w); }
  let summe = 0, n = 0;
  for (const s of saetze) {
    if (s.art === 'failure' || s.art === 'pr') { summe += 1; n++; continue; }
    const w = einRMvonSatz(z, s), b = best[s.uebungId];
    if (w == null || !b) continue;
    summe += Math.min(1, Math.max(0, (w / b - 0.7) / 0.3)); n++;
  }
  if (!n) return null;
  const prozent = Math.round((summe / n) * 100);
  return { prozent, stufe: prozent < 40 ? 'leicht' : prozent < 70 ? 'moderat' : 'hart', saetze: saetze.length, wochen };
}

/** Wochenauswertung für die Woche, die am Montag `montag` beginnt. */
export function wochenAuswertung(z, montag) {
  const ende = naechsterMontag(montag), vorher = montagVon(montag - 1);
  const trainings = Object.values(z.trainings).filter(t => !t.geloescht && t.ende != null && t.start >= montag && t.start < ende);
  const diese = arbeitsSaetze(z, montag, ende), letzte = arbeitsSaetze(z, vorher, montag);
  const prs = diese.filter(s => s.bestwert).map(s => ({ uebungId: s.uebungId, kg: s.kg, wdh: s.wdh }));
  const vor = stufen(z, montag - 1), nach = stufen(z, ende - 1);
  const aufstiege = Object.keys(nach).filter(m => vor[m] && nach[m].rang > vor[m].rang).map(m => ({ muskel: m, alt: vor[m].rang, neu: nach[m].rang }));
  // Welche Muskelgruppe aus dem Plan kam zu kurz?
  const imPlan = new Set();
  for (const tag of z.plan.tage) for (const e of tag.uebungen) {
    const u = uebung(z, e.id);
    for (const [g, ms] of Object.entries(GRUPPEN)) if (u?.haupt.some(m => ms.includes(m))) imPlan.add(g);
  }
  const proGruppe = Object.fromEntries([...imPlan].map(g => [g, 0]));
  for (const s of diese) {
    const u = uebung(z, s.uebungId);
    for (const [g, ms] of Object.entries(GRUPPEN)) if (g in proGruppe && u?.haupt.some(m => ms.includes(m))) proGruppe[g]++;
  }
  const knapp = Object.entries(proGruppe).sort((a, b) => a[1] - b[1])[0];
  return {
    montag, trainings: trainings.length, ziel: Math.max(1, z.plan.tage.length),
    saetze: diese.length, saetzeVorher: letzte.length,
    volumen: volumen(diese), volumenVorher: volumen(letzte),
    prs, aufstiege, zuKurz: diese.length && knapp && knapp[1] < 6 ? { gruppe: knapp[0], saetze: knapp[1] } : null,
  };
}

/** Jahresübersicht: Volumen pro Tag, Zahl der Trainings, längste Serie in Wochen. */
export function jahresDaten(z, jahr) {
  const tage = new Map();
  const trainings = Object.values(z.trainings).filter(t => !t.geloescht && t.ende != null);
  const imJahr = trainings.filter(t => new Date(t.start).getFullYear() === jahr);
  for (const t of imJahr) {
    const d = datum(t.start);
    const v = volumen(arbeitsSaetze(z).filter(s => s.trainingId === t.id));
    tage.set(d, (tage.get(d) || 0) + v + 1); // +1: auch ein Training ohne Gewicht zählt
  }
  const wochen = [...new Set(imJahr.map(t => montagVon(t.start)))].sort((a, b) => a - b);
  let serie = 0, lauf = 0, vorher = null;
  for (const w of wochen) { lauf = vorher != null && Math.round((w - vorher) / (7 * TAG)) === 1 ? lauf + 1 : 1; serie = Math.max(serie, lauf); vorher = w; }
  return { tage, trainings: imJahr.length, tageMitTraining: tage.size, serieWochen: serie };
}
