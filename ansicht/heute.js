import { el, kgText, WOCHENTAGE } from './dom.js';
import { datum } from '../logik/speicher.js';
import { uebung } from '../logik/uebungen.js';
import { MUSKELN } from '../daten/uebungen.js';
import { ABEND } from '../daten/startplan.js';
import { naechsterTag, laufendesTraining, starteTraining } from '../logik/training.js';
import { wochenAuswertung, montagVon } from '../logik/auswertung.js';
import { RAENGE } from '../logik/staerke.js';

const KURZ = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function zeigeHeute(main, app) {
  const z = app.z, jetzt = Date.now();
  const trainings = Object.values(z.trainings).filter(t => !t.geloescht && t.ende != null);
  const saetze = Object.values(z.saetze).filter(s => s.fertig && !s.geloescht && s.art !== 'aufwaermen' && z.trainings[s.trainingId] && !z.trainings[s.trainingId].geloescht);
  const stunde = new Date().getHours();
  const gruss = stunde < 11 ? 'Guten Morgen' : stunde < 18 ? 'Hey' : 'Guten Abend';
  const name = z.einstellungen.name || 'Paul';

  main.append(el('header', { class: 'kopf' },
    el('p', { class: 'gruss' }, new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })),
    el('h1', {}, `${gruss}, ${name} 👋`)));

  // Laufendes Training
  const lauf = laufendesTraining(z);
  if (lauf) {
    const offen = Object.values(z.saetze).filter(s => s.trainingId === lauf.id && !s.fertig && !s.geloescht).length;
    main.append(el('section', { class: 'karte gross' },
      el('div', { class: 'zeile' }, el('h2', {}, `${lauf.name} läuft`), el('span', { class: 'marke' }, `${offen} Sätze offen`)),
      el('button', { class: 'knopf haupt', onclick: () => app.wechsle('training') }, 'Weiter trainieren')));
  }

  // Diese Woche
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const montag = heute.getTime() - ((heute.getDay() + 6) % 7) * 86400000;
  const tageDerWoche = [...Array(7)].map((_, i) => montag + i * 86400000);
  const trainiert = new Set(trainings.filter(t => t.start >= montag).map(t => datum(t.start)));
  const geplant = new Set(z.plan.tage.map(t => t.wochentag).filter(Boolean));
  const ziel = Math.max(1, geplant.size);
  const anzahl = trainings.filter(t => t.start >= montag).length;
  main.append(el('section', { class: 'karte' },
    el('div', { class: 'zeile' }, el('h3', {}, 'Diese Woche'), el('span', { class: 'leise klein' }, `${anzahl} von ${ziel} Trainings`)),
    el('div', { class: 'wochenpunkte' }, tageDerWoche.map((ms, i) => {
      const d = datum(ms);
      const kl = ['tagpunkt', trainiert.has(d) ? 'erledigt' : '', geplant.has(i + 1) ? 'geplant' : '', d === datum(jetzt) ? 'heute' : ''].join(' ');
      return el('div', { class: kl, title: WOCHENTAGE[i + 1] }, el('div', { class: 'p' }, trainiert.has(d) ? '✓' : new Date(ms).getDate()), KURZ[i]);
    })),
    el('div', { class: 'fortschritt', role: 'progressbar', 'aria-valuenow': anzahl, 'aria-valuemax': ziel },
      el('div', { style: `width:${Math.min(100, (anzahl / ziel) * 100)}%` }))));

  // Wochenauswertung: nach dem letzten Training der Woche oder am Sonntag, am Montag/Dienstag die Vorwoche
  const karteW = auswertungsKarte(app, jetzt, anzahl, z.plan.tage.length);
  if (karteW) main.append(karteW);

  // Nächstes Training
  if (!lauf) {
    const tagId = naechsterTag(z, jetzt);
    const tag = z.plan.tage.find(t => t.id === tagId);
    if (tag) {
      const anzSaetze = tag.uebungen.reduce((n, e) => n + (e.aufw || 0) + (e.arbeit || 0), 0);
      const muskeln = [...new Set(tag.uebungen.flatMap(e => uebung(z, e.id)?.haupt || []))];
      main.append(el('section', { class: 'karte gross' },
        el('p', { class: 'leise klein' }, z.plan.modus !== 'rotation' && tag.wochentag === ((new Date().getDay() + 6) % 7) + 1 ? 'Heute dran' : 'Als Nächstes'),
        el('h2', {}, tag.name),
        el('p', { class: 'leise klein' }, `${tag.uebungen.length} Übungen · ${anzSaetze} Sätze · ca. ${Math.round(anzSaetze * 2.5 / 5) * 5} Min.`),
        el('div', { class: 'muskelchips' }, muskeln.slice(0, 6).map(m => el('span', {}, MUSKELN[m]))),
        el('button', { class: 'knopf haupt', onclick: () => { app.aendern(z => starteTraining(z, tag.id)); app.wechsle('training'); } }, 'Training starten'),
        el('button', { class: 'knopf zart', onclick: () => app.wechsle('training') }, 'Anderen Tag wählen')));
    }
  }

  // Kennzahlen
  const volumen = saetze.reduce((n, s) => n + (s.kg > 0 ? s.kg * s.wdh : 0), 0);
  main.append(el('div', { class: 'kacheln drei' },
    kachel(String(trainings.length), 'Trainings'), kachel(String(saetze.length), 'Sätze'),
    kachel(volumen >= 1000 ? `${kgText(Math.round(volumen / 100) / 10)} t` : `${Math.round(volumen)} kg`, 'Volumen')));

  // Abend
  const d = datum(jetzt);
  const eintrag = z.abend?.[d];
  const erledigt = eintrag === true || !!eintrag?.an;
  main.append(el('section', { class: 'karte' },
    el('div', { class: 'zeile' }, el('div', {}, el('h3', {}, `Heute Abend: ${ABEND.name}`), el('p', { class: 'leise klein' }, ABEND.text)),
      el('button', { class: 'haken' + (erledigt ? ' an' : ''), 'aria-pressed': erledigt ? 'true' : 'false', 'aria-label': 'Planks heute erledigt',
        onclick: () => app.aendern(z => { z.abend = z.abend || {}; z.abend[d] = { an: !erledigt, t: Date.now() }; }) }, '✓'))));

  // Letzte Bestwerte
  const prs = saetze.filter(s => s.bestwert).sort((a, b) => z.trainings[b.trainingId].start - z.trainings[a.trainingId].start).slice(0, 3);
  if (prs.length) main.append(el('section', { class: 'karte' }, el('h3', {}, '🏆 Letzte Bestwerte'),
    el('ul', { class: 'erholung' }, prs.map(s => el('li', {},
      el('span', {}, uebung(z, s.uebungId)?.name || s.uebungId),
      el('strong', {}, `${s.kg ? kgText(s.kg) + ' kg × ' : ''}${s.wdh}`))))));
}

function kachel(wert, name) {
  return el('div', { class: 'kachel gross-k' }, el('span', { class: 'leise klein' }, name), el('strong', {}, wert));
}

const ZU = 'gym.auswertung.zu';
function auswertungsKarte(app, jetzt, anzahlDieseWoche, planTage) {
  const z = app.z;
  const wt = (new Date(jetzt).getDay() + 6) % 7; // 0 = Montag
  const diese = montagVon(jetzt);
  let montag = null;
  if (wt === 6 || (anzahlDieseWoche >= Math.max(1, planTage) && anzahlDieseWoche > 0)) montag = diese;
  else if (wt <= 1) montag = montagVon(diese - 1);
  if (montag == null || String(montag) === localStorage.getItem(ZU)) return null;
  const a = wochenAuswertung(z, montag);
  if (!a.trainings) return null;
  const fmt = v => v >= 1000 ? `${kgText(Math.round(v / 100) / 10)} t` : `${Math.round(v)} kg`;
  const vergleich = (jetztW, vorher) => {
    if (!vorher) return null;
    const p = Math.round((jetztW / vorher - 1) * 100);
    return el('span', { class: 'vergleich ' + (p >= 0 ? 'plus' : 'minus') }, `${p >= 0 ? '▲' : '▼'} ${Math.abs(p)} %`);
  };
  const kachelV = (wert, name, v) => el('div', { class: 'kachel gross-k' }, el('span', { class: 'leise klein' }, name), el('strong', {}, wert), v);
  const vorwoche = montag !== diese;
  const tipp = a.zuKurz ? `${a.zuKurz.gruppe} kam ${vorwoche ? 'letzte' : 'diese'} Woche zu kurz (${a.zuKurz.saetze} ${a.zuKurz.saetze === 1 ? 'Satz' : 'Sätze'}). Plan da nächste Woche ein, zwei Sätze mehr ein.`
    : a.trainings >= a.ziel ? 'Alle Trainings geschafft. Stark, so weitermachen! 💪'
    : `${a.ziel - a.trainings} ${a.ziel - a.trainings === 1 ? 'Training' : 'Trainings'} weniger als geplant. Nächste Woche holst du das.`;
  return el('section', { class: 'karte auswertung' },
    el('div', { class: 'zeile' }, el('h3', {}, vorwoche ? '📊 Deine letzte Woche' : '📊 Deine Woche'),
      el('button', { class: 'mini leise', 'aria-label': 'Auswertung ausblenden', onclick: () => { localStorage.setItem(ZU, String(montag)); app.zeige(); } }, '✕')),
    el('div', { class: 'kacheln drei' },
      kachelV(`${a.trainings}/${a.ziel}`, 'Trainings', null),
      kachelV(String(a.saetze), 'Sätze', vergleich(a.saetze, a.saetzeVorher)),
      kachelV(fmt(a.volumen), 'Volumen', vergleich(a.volumen, a.volumenVorher))),
    a.prs.length ? el('p', { class: 'klein' }, `🏆 ${a.prs.length} ${a.prs.length === 1 ? 'neuer Bestwert' : 'neue Bestwerte'}: ${[...new Set(a.prs.map(p => uebung(z, p.uebungId)?.name))].join(', ')}`) : null,
    a.aufstiege.length ? el('p', { class: 'klein' }, `⬆️ Rang-Aufstieg: ${a.aufstiege.map(x => `${MUSKELN[x.muskel]} → ${RAENGE[x.neu]}`).join(', ')}`) : null,
    el('p', { class: 'tipp' }, tipp),
    a.saetzeVorher ? el('p', { class: 'leise klein' }, 'Pfeile: Vergleich zur Woche davor.') : null);
}
