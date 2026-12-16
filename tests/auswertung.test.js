import { neuerZustand } from '../logik/speicher.js';
import { einRM, intensitaet, wochenAuswertung, jahresDaten, montagVon } from '../logik/auswertung.js';
import { verschiebeUebung, notizVon, setzeNotiz } from '../logik/training.js';
import { fuehreZusammen } from '../logik/sync.js';
import { naechsterTag, starteTraining, verbindeSupersatz, loeseSupersatz, supersatzVon, nachSatz, hakeAb } from '../logik/training.js';
import { sucheUebungen, alleUebungen } from '../logik/uebungen.js';
import { gleich, nahe, wahr } from './hilfe.js';

const MI = new Date(2026, 11, 16, 18).getTime();
const TAG = 86400000;
const tr = (z, id, tagId, start) => { z.trainings[id] = { id, tagId, start, ende: start + 1, t: 1, geloescht: false }; };
const s = (z, id, trainingId, uebungId, art, kg, wdh, extra = {}) => { z.saetze[id] = { id, trainingId, uebungId, art, kg, wdh, fertig: true, t: 1, geloescht: false, nr: 1, ...extra }; };

export const tests = [
  ['Reihenfolge im Training ändern, nächstes Training startet wieder im Original', () => {
    const z = neuerZustand(); const t = starteTraining(z, 'push', MI);
    const orig = [...t.uebungen];
    wahr(verschiebeUebung(z, t.id, orig[2], -1, MI));
    gleich(z.trainings[t.id].uebungen.slice(0, 3), [orig[0], orig[2], orig[1]]);
    gleich(verschiebeUebung(z, t.id, orig[0], -1, MI), false);
    gleich(z.plan.tage[0].uebungen.map(e => e.id), orig);
    gleich(starteTraining(z, 'push', MI + 1).uebungen, orig);
  }],
  ['Notizen pro Übung, leer löscht, Sync übernimmt die neuere', () => {
    const z = neuerZustand();
    gleich(notizVon(z, 'dips'), '');
    setzeNotiz(z, 'dips', '  Griff eng  ', 5); gleich(notizVon(z, 'dips'), 'Griff eng');
    const w = neuerZustand(); setzeNotiz(w, 'dips', 'Gürtel mitnehmen', 9);
    gleich(notizVon(fuehreZusammen(z, w), 'dips'), 'Gürtel mitnehmen');
    setzeNotiz(z, 'dips', '', 10); gleich(notizVon(z, 'dips'), '');
  }],
  ['Übungsliste: über 200, eindeutig, Suche mit Umlauten', () => {
    const l = alleUebungen({});
    wahr(l.length >= 200, 'zu wenige: ' + l.length);
    gleich(new Set(l.map(u => u.id)).size, l.length);
    wahr(sucheUebungen({}, 'ruecken maschine').some(u => u.id === 'rueckenstrecker-maschine'));
    wahr(sucheUebungen({}, 'Trizeps Seil').some(u => u.id === 'trizepsdruecken-seil'));
    wahr(sucheUebungen({}, '', 'Arme').every(u => u.haupt.some(m => ['bizeps', 'trizeps', 'unterarme'].includes(m))));
    gleich(sucheUebungen({}, 'gibtsnicht').length, 0);
  }],
  ['Rotation ignoriert den Wochentag', () => {
    const z = neuerZustand();
    gleich(naechsterTag(z, MI), 'arme');
    z.plan.modus = 'rotation';
    gleich(naechsterTag(z, MI), 'push');
    tr(z, 'a', 'push', MI - TAG); gleich(naechsterTag(z, MI), 'pull');
  }],
  ['Supersatz: verbinden, Pause erst nach der Runde, lösen', () => {
    const z = neuerZustand(); const t = starteTraining(z, 'arme', MI);
    const [a, b] = t.uebungen;
    wahr(verbindeSupersatz(z, t.id, a, MI));
    gleich(supersatzVon(z.trainings[t.id], a), [a, b]);
    const satz = id => Object.values(z.saetze).filter(x => x.uebungId === id && x.art === 'normal' && !x.fertig)[0];
    const sa = satz(a); hakeAb(z, sa.id, { kg: 20, wdh: 10 }, MI);
    gleich(nachSatz(z, sa.id), { pause: false, weiter: b });
    const sb = satz(b); hakeAb(z, sb.id, { kg: 20, wdh: 10 }, MI);
    gleich(nachSatz(z, sb.id), { pause: true, weiter: null });
    loeseSupersatz(z, t.id, b, MI);
    gleich(supersatzVon(z.trainings[t.id], a), []);
  }],
  ['Supersatz aus dem Plan', () => {
    const z = neuerZustand();
    z.plan.tage[2].uebungen[0].supersatz = true;
    const t = starteTraining(z, 'arme', MI);
    gleich(supersatzVon(t, t.uebungen[1]), t.uebungen.slice(0, 2));
  }],
  ['1RM: beste Schätzung, über 12 Wdh. ignoriert, Körpergewicht dazu', () => {
    const z = neuerZustand(); tr(z, 't', 'push', MI);
    s(z, 'a', 't', 'schraegbank', 'normal', 60, 10); s(z, 'b', 't', 'schraegbank', 'normal', 50, 20);
    nahe(einRM(z, 'schraegbank').kg, 80);
    s(z, 'd', 't', 'dips', 'normal', 10, 5);
    gleich(einRM(z, 'dips'), null);
    z.gewichte['2026-12-01'] = { kg: 80, t: 1 };
    nahe(einRM(z, 'dips').kg, 90 * (1 + 5 / 30));
  }],
  ['Intensität: Failure voll, leichte Sätze wenig', () => {
    const z = neuerZustand(); tr(z, 't', 'push', MI);
    gleich(intensitaet(z, MI + 1), null);
    s(z, 'a', 't', 'schraegbank', 'failure', 60, 10); s(z, 'b', 't', 'schraegbank', 'normal', 42, 10);
    const i = intensitaet(z, MI + 1);
    gleich(i.prozent, 50); gleich(i.stufe, 'moderat'); gleich(i.saetze, 2);
  }],
  ['Wochenauswertung: Vergleich, PRs, zu kurz', () => {
    const z = neuerZustand(); const m = montagVon(MI);
    tr(z, 'v', 'push', m - 3 * TAG); s(z, 'v1', 'v', 'schraegbank', 'normal', 50, 10);
    tr(z, 'w', 'push', MI); s(z, 'w1', 'w', 'schraegbank', 'normal', 60, 10, { bestwert: true }); s(z, 'w2', 'w', 'schraegbank', 'normal', 60, 10);
    const a = wochenAuswertung(z, m);
    gleich([a.trainings, a.saetze, a.saetzeVorher, a.volumen, a.volumenVorher], [1, 2, 1, 1200, 500]);
    gleich(a.prs.length, 1);
    wahr(a.zuKurz && a.zuKurz.saetze === 0);
  }],
  ['Jahresdaten: Tage und Serie in Wochen', () => {
    const z = neuerZustand();
    tr(z, 'a', 'push', new Date(2026, 0, 5, 18).getTime()); tr(z, 'b', 'pull', new Date(2026, 0, 13, 18).getTime());
    tr(z, 'c', 'arme', new Date(2026, 0, 20, 18).getTime()); tr(z, 'd', 'push', new Date(2026, 2, 2, 18).getTime());
    tr(z, 'e', 'push', new Date(2025, 11, 30, 18).getTime());
    const j = jahresDaten(z, 2026);
    gleich([j.trainings, j.tageMitTraining, j.serieWochen], [4, 4, 3]);
  }],
];
