import { naechsterTag, vorlage, hakeAb, bestwert, saetzeDieseWoche, starteTraining, neuerSatz, laufendesTraining } from '../logik/training.js';
import { neuerZustand } from '../logik/speicher.js';
import { gleich, wahr } from './hilfe.js';
const DO = new Date(2026, 11, 17, 18).getTime(); // Donnerstag, kein Trainingstag
const MI = new Date(2026, 11, 16, 18).getTime(); // Mittwoch
const tr = (z, id, tagId, start) => { z.trainings[id] = { id, tagId, start, ende: start + 1, t: 1, geloescht: false }; };
const s = (z, id, trainingId, uebungId, art, kg, wdh, nr = 1) => { z.saetze[id] = { id, trainingId, uebungId, art, kg, wdh, fertig: true, t: 1, geloescht: false, nr }; };
export const tests = [
  ['nächster Tag: Wochentag zuerst, sonst Reihe', () => {
    const z = neuerZustand();
    gleich(naechsterTag(z, MI), 'arme');
    gleich(naechsterTag(z, DO), 'push');
    tr(z, 'a', 'brust-ruecken', DO - 86400000 * 3); gleich(naechsterTag(z, DO), 'push');
    tr(z, 'b', 'arme', MI); gleich(naechsterTag(z, DO), 'beine');
    z.trainings.b.geloescht = true; gleich(naechsterTag(z, DO), 'push');
    tr(z, 'c', 'arme', MI - 1000); gleich(naechsterTag(z, MI + 1000), 'beine');
  }],
  ['Vorlage nach Satzart', () => {
    const z = neuerZustand(); tr(z, 't', 'push', MI);
    gleich(vorlage(z, 'dips', 'normal'), { kg: null, wdh: null });
    s(z, 'n', 't', 'dips', 'normal', 10, 8, 1); s(z, 'f', 't', 'dips', 'failure', 10, 11, 2); s(z, 'p', 't', 'dips', 'pr', 30, 1, 3);
    gleich(vorlage(z, 'dips', 'normal'), { kg: 10, wdh: 8 });
    gleich(vorlage(z, 'dips', 'failure'), { kg: 10, wdh: null });
    gleich(vorlage(z, 'dips', 'pr'), { kg: null, wdh: null });
  }],
  ['Abhaken prüft Eingaben, kein Doppelsatz', () => {
    const z = neuerZustand(); const t = starteTraining(z, 'push', MI);
    const id = neuerSatz(z, t.id, 'schraegbank', 'normal', MI);
    gleich(hakeAb(z, id, { kg: 40, wdh: null }, MI).ok, false);
    gleich(hakeAb(z, id, { kg: 0, wdh: 8 }, MI).ok, false);
    gleich(hakeAb(z, id, { kg: 40, wdh: 8 }, MI).ok, true);
    const vorher = JSON.stringify(z); hakeAb(z, id, { kg: 99, wdh: 9 }, MI + 5); gleich(JSON.stringify(z), vorher);
    const d = neuerSatz(z, t.id, 'dips', 'normal', MI);
    gleich(hakeAb(z, d, { kg: 0, wdh: 8 }, MI).ok, true);
    const p = neuerSatz(z, t.id, 'schraegbank', 'pr', MI);
    gleich(hakeAb(z, p, { kg: 60, wdh: null }, MI).ok, true); gleich(z.saetze[p].wdh, 1);
  }],
  ['Bestwert nur bei echter Steigerung', () => {
    const z = neuerZustand(); const t = starteTraining(z, 'push', MI);
    const a = neuerSatz(z, t.id, 'schraegbank', 'normal', MI);
    gleich(hakeAb(z, a, { kg: 40, wdh: 8 }, MI).neuerBestwert, false);
    const b = neuerSatz(z, t.id, 'schraegbank', 'pr', MI);
    gleich(hakeAb(z, b, { kg: 45, wdh: null }, MI).neuerBestwert, false); // 45 < 50,7
    const c = neuerSatz(z, t.id, 'schraegbank', 'pr', MI);
    gleich(hakeAb(z, c, { kg: 55, wdh: null }, MI).neuerBestwert, true);
    gleich(bestwert(z, 'schraegbank'), 55);
  }],
  ['Training starten legt Sätze aus dem Plan an', () => {
    const z = neuerZustand(); const t = starteTraining(z, 'push', MI);
    gleich(laufendesTraining(z).id, t.id);
    const sb = Object.values(z.saetze).filter(x => x.uebungId === 'schraegbank');
    gleich(sb.map(x => x.art), ['aufwaermen', 'normal', 'normal']);
    gleich(Object.values(z.saetze).filter(x => x.uebungId === 'seitheben').length, 3);
  }],
  ['Sätze diese Woche', () => {
    const z = neuerZustand(); tr(z, 't', 'push', MI); tr(z, 'v', 'push', MI - 7 * 86400000);
    s(z, 'a', 't', 'schraegbank', 'normal', 40, 8, 1); s(z, 'b', 't', 'schraegbank', 'aufwaermen', 20, 10, 2);
    s(z, 'c', 'v', 'schraegbank', 'normal', 40, 8, 3); s(z, 'd', 't', 'dips', 'normal', 0, 8, 4);
    gleich(saetzeDieseWoche(z, 'brust', DO), 2); gleich(saetzeDieseWoche(z, 'schulter_vorne', DO), 0);
  }],
];
import { gewichtsVorschlag, scheiben, tauscheUebung } from '../logik/training.js';
export const tests2 = [
  ['Gewichtsvorschlag nach der Steigerungsregel', () => {
    const z = neuerZustand(); tr(z, 't', 'push', MI - 7 * 86400000);
    gleich(gewichtsVorschlag(z, 'schraegbank'), null);
    s(z, 'a', 't', 'schraegbank', 'normal', 40, 10, 1); s(z, 'b', 't', 'schraegbank', 'normal', 40, 9, 2);
    gleich(gewichtsVorschlag(z, 'schraegbank'), null);
    z.saetze.b.wdh = 10;
    gleich(gewichtsVorschlag(z, 'schraegbank'), { kg: 42.5, wdh: 8 });
    s(z, 'c', 't', 'seitheben', 'normal', 6, 12, 3); s(z, 'd', 't', 'seitheben', 'normal', 6, 11, 4);
    gleich(gewichtsVorschlag(z, 'seitheben'), { kg: 7, wdh: 8 });
  }],
  ['Training übernimmt den Vorschlag', () => {
    const z = neuerZustand(); tr(z, 't', 'push', MI - 7 * 86400000);
    s(z, 'a', 't', 'schraegbank', 'normal', 40, 10, 1); s(z, 'b', 't', 'schraegbank', 'normal', 40, 10, 2);
    const t = starteTraining(z, 'push', MI);
    const n = Object.values(z.saetze).filter(x => x.trainingId === t.id && x.uebungId === 'schraegbank' && x.art === 'normal');
    gleich(n.map(x => [x.kg, x.wdh]), [[42.5, 8], [42.5, 8]]);
  }],
  ['Scheiben pro Seite', () => {
    gleich(scheiben(60), [20]); gleich(scheiben(42.5), [10, 1.25]); gleich(scheiben(20), []); gleich(scheiben(15), null);
    gleich(scheiben(101), null);
  }],
  ['Übung tauschen nimmt offene Sätze mit', () => {
    const z = neuerZustand(); const t = starteTraining(z, 'push', MI);
    const erster = Object.values(z.saetze).find(x => x.trainingId === t.id && x.uebungId === 'butterfly');
    hakeAb(z, erster.id, { kg: 30, wdh: 10 }, MI);
    tauscheUebung(z, t.id, 'butterfly', 'crossover', MI);
    gleich(z.trainings[t.id].uebungen.includes('crossover'), true);
    gleich(Object.values(z.saetze).filter(x => x.trainingId === t.id && x.uebungId === 'crossover' && !x.geloescht).length, 2);
    gleich(z.saetze[erster.id].uebungId, 'butterfly');
  }],
];
tests.push(...tests2);
