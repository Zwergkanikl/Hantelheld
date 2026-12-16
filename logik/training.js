import { neueId, datum } from './speicher.js';
import { uebung } from './uebungen.js';
import { maximumRoh, koerpergewichtAm } from './staerke.js';

export const ARTEN = ['normal', 'failure', 'pr', 'aufwaermen'];
export const ART_NAME = { normal: 'Normal', failure: 'Failure', pr: 'PR', aufwaermen: 'Aufw.' };

const aktiv = z => Object.values(z.trainings).filter(t => !t.geloescht).sort((a, b) => a.start - b.start);

export function laufendesTraining(z) {
  return aktiv(z).filter(t => t.ende == null).pop() || null;
}

/** Heute ein Plan-Wochentag und noch nicht trainiert: dieser Tag. Sonst der nächste in der Reihe. */
export function naechsterTag(z, jetzt = Date.now()) {
  const tage = z.plan.tage;
  const wt = ((new Date(jetzt).getDay() + 6) % 7) + 1;
  const heute = datum(jetzt);
  const trainings = aktiv(z);
  const heuteTag = tage.find(t => t.wochentag === wt);
  if (heuteTag && !trainings.some(t => t.tagId === heuteTag.id && datum(t.start) === heute)) return heuteTag.id;
  const letztes = trainings.pop();
  if (!letztes) return tage[0]?.id;
  const i = tage.findIndex(t => t.id === letztes.tagId);
  return tage[(i + 1) % tage.length]?.id;
}

function fertigeSaetze(z, uebungId) {
  return Object.values(z.saetze)
    .filter(s => s.uebungId === uebungId && s.fertig && !s.geloescht && z.trainings[s.trainingId] && !z.trainings[s.trainingId].geloescht)
    .sort((a, b) => (z.trainings[a.trainingId].start - z.trainings[b.trainingId].start) || (a.nr - b.nr));
}

export function vorlage(z, uebungId, art) {
  const s = fertigeSaetze(z, uebungId).filter(x => x.art === art).pop();
  if (!s || art === 'pr') return { kg: null, wdh: null };
  return { kg: s.kg, wdh: art === 'failure' ? null : s.wdh };
}

/** Vergleichswert eines Satzes: geschätztes Maximum, bei Übungen nach Wdh. oder ohne Last die Wiederholungen. */
export function leistung(z, s) {
  const u = uebung(z, s.uebungId);
  if (!u || s.art === 'aufwaermen' || !s.fertig || s.geloescht) return null;
  if (u.massstab === 'wiederholungen') return s.kg ? null : s.wdh;
  let last = s.kg;
  if (u.massstab === 'gesamtgewicht' || u.geraet === 'koerpergewicht') {
    const tr = z.trainings[s.trainingId];
    const kgw = tr ? koerpergewichtAm(z, tr.start) : null;
    last = (kgw || 0) + (s.kg || 0);
  }
  if (!(last > 0)) return s.wdh;
  return maximumRoh(last, s.wdh);
}

export function bestwert(z, uebungId, ohneSatzId) {
  let best = null;
  for (const s of fertigeSaetze(z, uebungId)) {
    if (s.id === ohneSatzId) continue;
    const w = leistung(z, s);
    if (w != null && (best == null || w > best)) best = w;
  }
  return best;
}

export function starteTraining(z, tagId, jetzt = Date.now()) {
  const tag = z.plan.tage.find(t => t.id === tagId);
  const t = { id: neueId(), tagId, name: tag?.name || tagId, start: jetzt, ende: null, t: jetzt, geloescht: false,
    uebungen: (tag?.uebungen || []).map(e => e.id) };
  z.trainings[t.id] = t;
  for (const e of tag?.uebungen || []) {
    const v = gewichtsVorschlag(z, e.id);
    for (let i = 0; i < (e.aufw || 0); i++) neuerSatz(z, t.id, e.id, 'aufwaermen', jetzt);
    for (let i = 0; i < (e.arbeit || 0); i++) {
      const id = neuerSatz(z, t.id, e.id, 'normal', jetzt);
      if (v) Object.assign(z.saetze[id], v, { vorschlag: true });
    }
  }
  return t;
}

export function neuerSatz(z, trainingId, uebungId, art = 'normal', jetzt = Date.now()) {
  const v = vorlage(z, uebungId, art);
  const nr = Math.max(0, ...Object.values(z.saetze).map(s => s.nr || 0)) + 1;
  const s = { id: neueId(), trainingId, uebungId, art, kg: v.kg, wdh: v.wdh, fertig: false, t: jetzt, geloescht: false, nr };
  z.saetze[s.id] = s;
  const tr = z.trainings[trainingId];
  if (tr && tr.uebungen && !tr.uebungen.includes(uebungId)) tr.uebungen.push(uebungId);
  return s.id;
}

export function pruefe(z, s, kg, wdh) {
  const u = uebung(z, s.uebungId);
  const koerper = u?.geraet === 'koerpergewicht';
  if (kg == null && !(koerper && s.art !== 'pr')) return 'Gewicht fehlt';
  if (kg != null && kg > 1000) return 'Gewicht ist zu hoch';
  if (s.art !== 'pr' && (wdh == null || wdh < 1 || !Number.isInteger(wdh))) return 'Wiederholungen fehlen';
  if (wdh != null && wdh > 500) return 'Zu viele Wiederholungen';
  if (!koerper && u?.massstab !== null && !(kg > 0)) return 'Gewicht muss über 0 liegen';
  if (u?.massstab === null && !koerper && kg < 0) return 'Gewicht darf nicht negativ sein';
  return null;
}

export function hakeAb(z, satzId, { kg, wdh }, jetzt = Date.now()) {
  const s = z.saetze[satzId];
  if (!s || s.geloescht) return { ok: false, fehler: 'Satz nicht gefunden', neuerBestwert: false };
  if (s.fertig) return { ok: true, schonFertig: true, neuerBestwert: false };
  const u = uebung(z, s.uebungId);
  if (kg == null && u?.geraet === 'koerpergewicht' && s.art !== 'pr') kg = 0;
  if (s.art === 'pr') wdh = 1;
  const fehler = pruefe(z, s, kg, wdh);
  if (fehler) return { ok: false, fehler, neuerBestwert: false };
  const vorher = bestwert(z, s.uebungId);
  Object.assign(s, { kg, wdh, fertig: true, t: jetzt });
  const jetztWert = leistung(z, s);
  const neuerBestwert = vorher != null && jetztWert != null && jetztWert > vorher + 1e-9;
  if (neuerBestwert) s.bestwert = true;
  return { ok: true, neuerBestwert };
}

/** Werte eines Satzes ändern (auch nach dem Abhaken). */
export function aendereSatz(z, satzId, felder, jetzt = Date.now()) {
  const s = z.saetze[satzId];
  if (!s) return;
  Object.assign(s, felder, { t: jetzt });
  if (s.art === 'pr' && s.fertig) s.wdh = 1;
}

export function setzeArt(z, satzId, art, jetzt = Date.now()) {
  const s = z.saetze[satzId];
  if (!s || !ARTEN.includes(art)) return;
  s.art = art; s.t = jetzt;
  if (!s.fertig) {
    const v = vorlage(z, s.uebungId, art);
    if (art === 'pr') { s.wdh = null; if (v.kg == null) s.kg = s.kg ?? null; }
    else if (v.kg != null) { s.kg = v.kg; s.wdh = v.wdh ?? (art === 'failure' ? null : s.wdh); }
    if (art === 'failure') s.wdh = null;
  } else if (art === 'pr') s.wdh = 1;
}

export function loescheSatz(z, satzId, jetzt = Date.now()) {
  const s = z.saetze[satzId];
  if (s) { s.geloescht = true; s.t = jetzt; }
}

export function beendeTraining(z, trainingId, jetzt = Date.now()) {
  const t = z.trainings[trainingId];
  if (!t) return;
  // Nicht abgehakte Sätze verwerfen, damit nur Gemachtes zählt.
  for (const s of Object.values(z.saetze)) if (s.trainingId === trainingId && !s.fertig && !s.geloescht) loescheSatz(z, s.id, jetzt);
  t.ende = jetzt; t.t = jetzt;
}

export function saetzeDieseWoche(z, muskelId, jetzt = Date.now()) {
  const d = new Date(jetzt); d.setHours(0, 0, 0, 0);
  const montag = d.getTime() - ((d.getDay() + 6) % 7) * 86400000;
  let n = 0;
  for (const s of Object.values(z.saetze)) {
    if (!s.fertig || s.geloescht || s.art === 'aufwaermen') continue;
    const tr = z.trainings[s.trainingId];
    if (!tr || tr.geloescht || tr.start < montag || tr.start > jetzt) continue;
    if (uebung(z, s.uebungId)?.haupt.includes(muskelId)) n++;
  }
  return n;
}

export function letztesMal(z, uebungId, ohneTrainingId) {
  const saetze = fertigeSaetze(z, uebungId).filter(s => s.trainingId !== ohneTrainingId && s.art !== 'aufwaermen');
  if (!saetze.length) return null;
  const tid = saetze[saetze.length - 1].trainingId;
  return saetze.filter(s => s.trainingId === tid);
}

/** Steigerungsregel aus dem Plan: in allen Arbeitssätzen (mind. 2) 10 Wdh. geschafft → mehr Gewicht, wieder bei 8 Wdh. */
export function gewichtsVorschlag(z, uebungId) {
  const u = uebung(z, uebungId);
  if (!u || u.massstab === 'wiederholungen' || u.geraet === 'koerpergewicht') return null;
  const normal = fertigeSaetze(z, uebungId).filter(s => s.art === 'normal');
  if (!normal.length) return null;
  const tid = normal[normal.length - 1].trainingId;
  const letzte = normal.filter(s => s.trainingId === tid);
  if (letzte.length < 2 || !letzte.every(s => s.wdh >= 10)) return null;
  const kg = Math.max(...letzte.map(s => s.kg));
  if (!(kg > 0)) return null;
  const schritt = u.geraet === 'kurzhantel' ? (kg < 10 ? 1 : 2) : 2.5;
  return { kg: Math.round((kg + schritt) * 100) / 100, wdh: 8 };
}

/** Scheiben pro Seite für eine 20-kg-Stange. null, wenn es nicht aufgeht. */
export function scheiben(gesamt, stange = 20) {
  if (!(gesamt >= stange)) return null;
  let rest = Math.round(((gesamt - stange) / 2) * 100) / 100;
  const out = [];
  for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (rest >= p - 1e-9) { out.push(p); rest = Math.round((rest - p) * 100) / 100; }
  return rest > 1e-9 ? null : out;
}

/** Übung mitten im Training tauschen (Gerät besetzt). Offene Sätze wandern mit, erledigte bleiben. */
export function tauscheUebung(z, trainingId, altId, neuId, jetzt = Date.now()) {
  const tr = z.trainings[trainingId];
  if (!tr || altId === neuId) return;
  tr.uebungen = tr.uebungen || [];
  const offen = Object.values(z.saetze).filter(s => s.trainingId === trainingId && s.uebungId === altId && !s.fertig && !s.geloescht);
  const erledigt = Object.values(z.saetze).some(s => s.trainingId === trainingId && s.uebungId === altId && s.fertig && !s.geloescht);
  for (const s of offen) {
    const v = vorlage(z, neuId, s.art);
    Object.assign(s, { uebungId: neuId, kg: v.kg, wdh: v.wdh, t: jetzt });
    delete s.vorschlag;
  }
  const i = tr.uebungen.indexOf(altId);
  if (!tr.uebungen.includes(neuId)) {
    if (erledigt) tr.uebungen.splice(i + 1, 0, neuId); else tr.uebungen.splice(i, 1, neuId);
  } else if (!erledigt) tr.uebungen.splice(i, 1);
  tr.t = jetzt;
}
