import { el, kgText } from './dom.js';
import { kurve } from './kurve.js';
import { uebung, GRUPPEN } from '../logik/uebungen.js';
import { intensitaet, einRM, einRMListe, jahresDaten } from '../logik/auswertung.js';
import { datum } from '../logik/speicher.js';
import { ART_NAME, aendereSatz, loescheSatz, pruefe } from '../logik/training.js';
import { zahl } from '../logik/speicher.js';

const NS = 'http://www.w3.org/2000/svg';
let gewaehlteUebung = null, offen = null, zeitraum = 'monat', kalMonat = null, jahr = null, alleRM = false;

export function zeigeVerlauf(main, app) {
  const z = app.z;
  main.append(el('header', { class: 'kopf' }, el('h1', {}, 'Statistik')));
  const trainings = Object.values(z.trainings).filter(t => !t.geloescht && t.ende != null).sort((a, b) => b.start - a.start);
  const satzVon = id => Object.values(z.saetze).filter(s => s.trainingId === id && s.fertig && !s.geloescht);

  // Zeitraum
  main.append(el('div', { class: 'segment', role: 'tablist' }, Object.entries(ZEITRAUM).map(([k, v]) =>
    el('button', { class: zeitraum === k ? 'an' : '', role: 'tab', 'aria-selected': zeitraum === k ? 'true' : 'false', onclick: () => { zeitraum = k; app.zeige(); } }, v.name))));
  const { von, eimer } = ZEITRAUM[zeitraum].eimer();
  const imZeitraum = trainings.filter(t => t.start >= von);
  const arbeit = imZeitraum.flatMap(t => satzVon(t.id)).filter(s => s.art !== 'aufwaermen');
  const vol = l => l.reduce((n, s) => n + (s.kg > 0 ? s.kg * s.wdh : 0), 0);
  const fmtVol = v => v >= 1000 ? `${kgText(Math.round(v / 100) / 10)} t` : `${Math.round(v)} kg`;
  main.append(el('div', { class: 'kacheln drei' },
    kachel(String(imZeitraum.length), 'Einheiten'), kachel(String(arbeit.length), 'Sätze'), kachel(fmtVol(vol(arbeit)), 'Volumen')));

  // Volumen pro Abschnitt
  const werte = eimer.map(e => ({ ...e, v: vol(imZeitraum.filter(t => t.start >= e.von && t.start < e.bis).flatMap(t => satzVon(t.id)).filter(s => s.art !== 'aufwaermen')) }));
  const max = Math.max(1, ...werte.map(w => w.v));
  main.append(el('section', { class: 'karte' }, el('div', { class: 'zeile' }, el('h3', {}, 'Volumen'), el('span', { class: 'leise klein' }, 'kg × Wdh., ohne Aufwärmen')),
    el('div', { class: 'saeulen', role: 'img', 'aria-label': 'Volumen: ' + werte.map(w => `${w.l} ${Math.round(w.v)} kg`).join(', ') },
      werte.map((w, i) => el('div', { class: 'saeule' + (i === werte.length - 1 ? ' letzte' : ''), title: `${w.l}: ${fmtVol(w.v)}` },
        el('div', { class: 'b', style: `height:${Math.max(2, (w.v / max) * 100)}px` }), el('div', { class: 'l' }, w.l))))));

  // Intensität
  main.append(intensitaetsKarte(z));

  // Erholung je Muskelgruppe
  main.append(erholung(z, satzVon, trainings));

  // Kalender und Jahr
  main.append(kalender(app, trainings));
  main.append(jahresKarte(app));

  main.append(el('h2', { class: 'abschnitt' }, 'Übungen'));
  // Kurve pro Übung
  const geuebt = [...new Set(Object.values(z.saetze).filter(s => s.fertig && !s.geloescht && z.trainings[s.trainingId] && !z.trainings[s.trainingId].geloescht).map(s => s.uebungId))];
  if (!geuebt.length) {
    main.append(el('section', { class: 'karte' }, el('p', { class: 'leise' }, 'Nach deinem ersten Training siehst du hier Kurven und Bestwerte pro Übung.')));
    return;
  }
  if (!geuebt.includes(gewaehlteUebung)) gewaehlteUebung = geuebt[0];
  const auswahl = el('select', { class: 'feld', 'aria-label': 'Übung für die Kurve' },
    geuebt.map(id => el('option', { value: id, selected: id === gewaehlteUebung ? true : null }, uebung(z, id)?.name || id)));
  auswahl.addEventListener('change', () => { gewaehlteUebung = auswahl.value; app.zeige(); });
  const u = uebung(z, gewaehlteUebung);
  const punkte = kurve(z, gewaehlteUebung);
  const einheit = u?.massstab === 'wiederholungen' ? 'Wdh.' : (u?.geraet === 'koerpergewicht' ? 'kg inkl. Körpergewicht' : 'kg');
  const rmJetzt = einRM(z, gewaehlteUebung, Date.now() - 42 * TAG), rmBest = einRM(z, gewaehlteUebung);
  main.append(el('section', { class: 'karte' }, auswahl,
    rmBest ? el('div', { class: 'kacheln zwei' },
      el('div', { class: 'kachel' }, el('span', { class: 'leise klein' }, '1RM jetzt (6 Wochen)'), el('strong', {}, rmJetzt ? `${kgText(Math.round(rmJetzt.kg * 2) / 2)} kg` : '–')),
      el('div', { class: 'kachel' }, el('span', { class: 'leise klein' }, '1RM Bestwert'), el('strong', {}, `${kgText(Math.round(rmBest.kg * 2) / 2)} kg`))) : null,
    el('p', { class: 'leise klein' }, u?.massstab === 'wiederholungen' ? 'Beste Wiederholungszahl pro Training' : `Geschätztes Maximum für 1 Wdh. pro Training (${einheit})`),
    diagramm(punkte, einheit),
    el('details', {}, el('summary', { class: 'klein' }, 'Als Tabelle'),
      el('table', { class: 'tabelle klein' }, el('tr', {}, el('th', {}, 'Datum'), el('th', {}, 'Wert'), el('th', {}, '')),
        [...punkte].reverse().map(p => el('tr', {}, el('td', {}, datumKurz(p.datum)), el('td', {}, kgText(p.wert)), el('td', {}, p.pr ? '🏆 Bestwert' : '')))))));

  // 1RM aller Übungen
  main.append(rmKarte(app));

  // Trainingsliste
  main.append(el('h2', { class: 'abschnitt' }, 'Alle Trainings'));
  for (const t of trainings) {
    const saetze = satzVon(t.id).sort((a, b) => a.nr - b.nr);
    const volumen = saetze.filter(s => s.art !== 'aufwaermen').reduce((n, s) => n + (s.kg > 0 ? s.kg * s.wdh : 0), 0);
    const min = Math.round((t.ende - t.start) / 60000);
    const prs = saetze.filter(s => s.bestwert).length;
    const karte = el('section', { class: 'karte' },
      el('button', { class: 'zeile kartenkopf', 'aria-expanded': offen === t.id ? 'true' : 'false', onclick: () => { offen = offen === t.id ? null : t.id; app.zeige(); } },
        el('div', {}, el('strong', {}, t.name || t.tagId), el('div', { class: 'leise klein' },
          new Date(t.start).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }),
          ` · ${min} Min. · ${saetze.length} Sätze · ${kgText(Math.round(volumen))} kg bewegt`)),
        prs ? el('span', { class: 'marke' }, `🏆 ${prs}`) : null));
    if (offen === t.id) {
      const nachUebung = new Map();
      for (const s of saetze) { if (!nachUebung.has(s.uebungId)) nachUebung.set(s.uebungId, []); nachUebung.get(s.uebungId).push(s); }
      for (const [uid, liste] of nachUebung) {
        karte.append(el('h3', {}, uebung(z, uid)?.name || uid));
        for (const s of liste) karte.append(bearbeitbar(app, s));
      }
      karte.append(el('button', { class: 'knopf gefahr', onclick: () => {
        if (!confirm('Training löschen?')) return;
        app.aendern(z => { const tt = z.trainings[t.id]; tt.geloescht = true; tt.t = Date.now(); for (const s of saetze) loescheSatz(z, s.id); });
      } }, 'Training löschen'));
    }
    main.append(karte);
  }
}

function bearbeitbar(app, s) {
  const kg = el('input', { class: 'zahl', inputmode: 'decimal', value: kgText(s.kg), 'aria-label': 'Gewicht' });
  const wdh = el('input', { class: 'zahl', inputmode: 'numeric', value: String(s.wdh), 'aria-label': 'Wiederholungen', disabled: s.art === 'pr' });
  const speichern = () => {
    const k = zahl(kg.value), w = s.art === 'pr' ? 1 : zahl(wdh.value);
    const f = (k === null && kg.value.trim() !== '') ? 'Ungültige Zahl' : pruefe(app.z, s, k ?? 0, w);
    if (f) { alertKurz(f); app.zeige(); return; }
    app.aendern(z => aendereSatz(z, s.id, { kg: k ?? 0, wdh: w }));
  };
  kg.addEventListener('change', speichern); wdh.addEventListener('change', speichern);
  return el('div', { class: 'satz fertig' + (s.bestwert ? ' bestwert' : '') },
    el('span', { class: `art art-${s.art}` }, ART_NAME[s.art]),
    el('label', { class: 'eingabe' }, kg, el('span', { class: 'einheit' }, 'kg')),
    el('label', { class: 'eingabe' }, wdh, el('span', { class: 'einheit' }, 'Wdh')),
    el('button', { class: 'mini leise', 'aria-label': 'Satz löschen', onclick: () => { if (confirm('Satz löschen?')) app.aendern(z => loescheSatz(z, s.id)); } }, '✕'));
}
function alertKurz(t) { import('./dom.js').then(m => m.toast(t)); }

const datumKurz = d => { const [j, m, t] = d.split('-'); return `${Number(t)}.${Number(m)}.${j.slice(2)}`; };

const kachel = (wert, name) => el('div', { class: 'kachel gross-k' }, el('span', { class: 'leise klein' }, name), el('strong', {}, wert));
const TAG = 86400000;
const tagStart = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const montagVon = ms => tagStart(ms) - ((new Date(ms).getDay() + 6) % 7) * TAG;
const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const ZEITRAUM = {
  woche: { name: 'Woche', eimer: () => { const m = montagVon(Date.now()); return { von: m, eimer: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((l, i) => ({ l, von: m + i * TAG, bis: m + (i + 1) * TAG })) }; } },
  monat: { name: 'Monat', eimer: () => wochenEimer(5) },
  quartal: { name: '3 Monate', eimer: () => wochenEimer(13) },
  jahr: { name: 'Jahr', eimer: () => {
    const jetzt = new Date(); const e = [];
    for (let i = 11; i >= 0; i--) { const a = new Date(jetzt.getFullYear(), jetzt.getMonth() - i, 1); const b = new Date(jetzt.getFullYear(), jetzt.getMonth() - i + 1, 1); e.push({ l: MON[a.getMonth()], von: a.getTime(), bis: b.getTime() }); }
    return { von: e[0].von, eimer: e };
  } },
};
function wochenEimer(n) {
  const m = montagVon(Date.now()); const e = [];
  for (let i = n - 1; i >= 0; i--) { const von = m - i * 7 * TAG; e.push({ l: i === 0 ? 'jetzt' : `KW${kw(new Date(von))}`, von, bis: von + 7 * TAG }); }
  return { von: e[0].von, eimer: e };
}


function erholung(z, satzVon, trainings) {
  const jetzt = Date.now();
  const zuletzt = {}, woche = {};
  const montag = montagVon(jetzt);
  for (const t of trainings) for (const s of satzVon(t.id)) {
    if (s.art === 'aufwaermen') continue;
    const u = uebung(z, s.uebungId); if (!u) continue;
    for (const [g, ms] of Object.entries(GRUPPEN)) if (u.haupt.some(m => ms.includes(m))) {
      zuletzt[g] = Math.max(zuletzt[g] || 0, t.ende || t.start);
      if (t.start >= montag) woche[g] = (woche[g] || 0) + 1;
    }
  }
  return el('section', { class: 'karte' }, el('div', { class: 'zeile' }, el('h3', {}, 'Erholung'), el('span', { class: 'leise klein' }, 'Sätze diese Woche')),
    el('ul', { class: 'erholung' }, Object.keys(GRUPPEN).map(g => {
      const h = zuletzt[g] ? (jetzt - zuletzt[g]) / 3600000 : null;
      const [k, t] = h == null ? ['leer', 'noch nicht trainiert'] : h < 24 ? ['muede', 'erschöpft'] : h < 48 ? ['erholt', 'erholt sich'] : ['bereit', 'bereit'];
      return el('li', {}, el('div', {}, el('strong', {}, g), el('div', { class: 'leise klein' },
        `${woche[g] || 0} ${woche[g] === 1 ? 'Satz' : 'Sätze'}${h != null ? ` · ${h < 1 ? 'gerade eben' : h < 24 ? `vor ${Math.round(h)} Std.` : `vor ${Math.round(h / 24)} ${Math.round(h / 24) === 1 ? 'Tag' : 'Tagen'}`}` : ''}`)),
        el('span', { class: `ampel ${k}` }, t));
    })));
}

function kalender(app, trainings) {
  const jetzt = new Date();
  kalMonat = kalMonat || { j: jetzt.getFullYear(), m: jetzt.getMonth() };
  const erster = new Date(kalMonat.j, kalMonat.m, 1);
  const tage = new Date(kalMonat.j, kalMonat.m + 1, 0).getDate();
  const versatz = (erster.getDay() + 6) % 7;
  const trainiert = new Map();
  for (const t of trainings) { const d = new Date(t.start); if (d.getFullYear() === kalMonat.j && d.getMonth() === kalMonat.m) trainiert.set(d.getDate(), t.name || t.tagId); }
  const blaettern = d => { const n = new Date(kalMonat.j, kalMonat.m + d, 1); kalMonat = { j: n.getFullYear(), m: n.getMonth() }; app.zeige(); };
  return el('section', { class: 'karte' },
    el('div', { class: 'zeile' }, el('button', { class: 'mini', 'aria-label': 'Monat zurück', onclick: () => blaettern(-1) }, '‹'),
      el('h3', {}, `${erster.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })} · ${trainiert.size} Trainings`),
      el('button', { class: 'mini', 'aria-label': 'Monat vor', onclick: () => blaettern(1) }, '›')),
    el('div', { class: 'kalender' },
      ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => el('div', { class: 'kopfzeile' }, t)),
      [...Array(versatz)].map(() => el('div', { class: 'tag leer' })),
      [...Array(tage)].map((_, i) => {
        const n = i + 1;
        const heute = n === jetzt.getDate() && kalMonat.m === jetzt.getMonth() && kalMonat.j === jetzt.getFullYear();
        return el('div', { class: 'tag' + (trainiert.has(n) ? ' trainiert' : '') + (heute ? ' heute' : ''), title: trainiert.get(n) || '' }, String(n));
      })));
}

function kw(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const tag = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - tag);
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}

/** Liniendiagramm: eine Linie, PRs markiert, Tippen/Hovern zeigt den Wert. */
function diagramm(punkte, einheit) {
  const W = 340, H = 190, L = 36, R = 12, O = 14, U = 26;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'kurve');
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `Verlauf in ${einheit}, ${punkte.length} Trainings`);
  const n = (tag, a, text) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; svg.append(e); return e; };
  if (!punkte.length) { n('text', { x: W / 2, y: H / 2, class: 'achse', 'text-anchor': 'middle' }, 'Noch keine Werte'); return svg; }
  const werte = punkte.map(p => p.wert);
  let lo = Math.min(...werte), hi = Math.max(...werte);
  if (hi - lo < 1) { lo -= 2; hi += 2; }
  const pad = (hi - lo) * 0.15; lo = Math.max(0, lo - pad); hi += pad;
  const x = i => punkte.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (punkte.length - 1);
  const y = v => O + (1 - (v - lo) / (hi - lo)) * (H - O - U);
  for (const v of [lo, (lo + hi) / 2, hi]) {
    n('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'gitter' });
    n('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'achse' }, kgText(Math.round(v)));
  }
  n('text', { x: L, y: H - 6, class: 'achse' }, datumKurz(punkte[0].datum));
  if (punkte.length > 1) n('text', { x: W - R, y: H - 6, 'text-anchor': 'end', class: 'achse' }, datumKurz(punkte[punkte.length - 1].datum));
  if (punkte.length > 1) n('polyline', { points: punkte.map((p, i) => `${x(i)},${y(p.wert)}`).join(' '), class: 'linie' });
  const tip = document.createElementNS(NS, 'g'); tip.setAttribute('class', 'tip'); tip.style.display = 'none';
  punkte.forEach((p, i) => {
    n('circle', { cx: x(i), cy: y(p.wert), r: p.pr ? 6 : 4, class: p.pr ? 'punkt pr' : 'punkt' });
    if (p.pr) n('text', { x: x(i), y: y(p.wert) - 10, 'text-anchor': 'middle', class: 'achse prtext' }, 'PR');
    const ziel = n('rect', { x: x(i) - 14, y: O, width: 28, height: H - O - U, class: 'ziel' });
    const zeigen = () => {
      tip.style.display = ''; tip.replaceChildren();
      const text = `${datumKurz(p.datum)}: ${kgText(p.wert)} ${einheit.startsWith('kg') ? 'kg' : 'Wdh.'}${p.pr ? ' 🏆' : ''}`;
      const bx = Math.min(Math.max(x(i) - 60, 2), W - 122);
      const r = document.createElementNS(NS, 'rect'); Object.entries({ x: bx, y: 0, width: 120, height: 18, rx: 4, class: 'tipbox' }).forEach(([k, v]) => r.setAttribute(k, v));
      const t = document.createElementNS(NS, 'text'); Object.entries({ x: bx + 60, y: 13, 'text-anchor': 'middle', class: 'tiptext' }).forEach(([k, v]) => t.setAttribute(k, v)); t.textContent = text;
      tip.append(r, t);
    };
    ziel.addEventListener('pointerenter', zeigen); ziel.addEventListener('click', zeigen);
    ziel.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
  });
  svg.append(tip);
  return svg;
}

/* ---------- Intensität ---------- */
function intensitaetsKarte(z) {
  const i = intensitaet(z);
  const karte = el('section', { class: 'karte' }, el('div', { class: 'zeile' }, el('h3', {}, 'Intensität'), el('span', { class: 'leise klein' }, 'letzte 12 Wochen')));
  if (!i) { karte.append(el('p', { class: 'leise klein' }, 'Nach ein paar Trainings siehst du hier, wie hart du trainierst.')); return karte; }
  const an = Math.round(i.prozent / 100 * 16);
  karte.append(
    el('p', { class: 'intensitaet' }, el('strong', {}, `${i.prozent}`), el('span', {}, ' %'), el('span', { class: 'leise' }, ` ${i.stufe}`)),
    el('div', { class: 'segmente', role: 'img', 'aria-label': `Intensität ${i.prozent} Prozent, ${i.stufe}` },
      [...Array(16)].map((_, k) => el('i', { class: k < an ? 'an' : '' }))),
    el('p', { class: 'leise klein' }, `${i.saetze} Arbeitssätze. Failure- und PR-Sätze zählen voll, normale Sätze danach, wie nah sie an deinem Bestwert waren.`));
  return karte;
}

/* ---------- 1RM aller Übungen ---------- */
function rmKarte(app) {
  const z = app.z;
  const liste = einRMListe(z);
  const karte = el('section', { class: 'karte' }, el('div', { class: 'zeile' }, el('h3', {}, 'Geschätztes 1RM'), el('span', { class: 'leise klein' }, 'jetzt · Bestwert')));
  if (!liste.length) { karte.append(el('p', { class: 'leise klein' }, 'Kommt nach deinen ersten Sätzen mit Gewicht (bis 12 Wdh.).')); return karte; }
  const zeigen = alleRM ? liste : liste.slice(0, 6);
  const r = v => v ? `${kgText(Math.round(v.kg * 2) / 2)} kg` : '–';
  karte.append(el('ul', { class: 'erholung' }, zeigen.map(e => el('li', {},
    el('span', {}, uebung(z, e.uebungId)?.name || e.uebungId),
    el('span', { class: 'rmwerte' }, el('strong', {}, r(e.jetzt)), el('span', { class: 'leise klein' }, ` · ${r(e.best)}`))))));
  if (liste.length > 6) karte.append(el('button', { class: 'knopf zart', onclick: () => { alleRM = !alleRM; app.zeige(); } }, alleRM ? 'Weniger zeigen' : `Alle ${liste.length} zeigen`));
  karte.append(el('p', { class: 'leise klein' }, 'Das Gewicht, das du ungefähr genau einmal schaffen würdest, geschätzt aus Sätzen mit bis zu 12 Wdh.'));
  return karte;
}

/* ---------- Jahresübersicht ---------- */
function jahresKarte(app) {
  const z = app.z;
  jahr = jahr || new Date().getFullYear();
  const d = jahresDaten(z, jahr);
  const werte = [...d.tage.values()].sort((a, b) => a - b);
  const stufe = v => { if (!v) return 0; const r = werte.indexOf(v) / Math.max(1, werte.length - 1); return r < 0.25 ? 1 : r < 0.5 ? 2 : r < 0.75 ? 3 : 4; };
  const heute = datum(Date.now());
  const raster = el('div', { class: 'jahr', role: 'img', 'aria-label': `${jahr}: ${d.trainings} Trainings an ${d.tageMitTraining} Tagen` });
  for (let m = 0; m < 12; m++) {
    raster.append(el('span', { class: 'mon' }, MON[m]));
    const tage = new Date(jahr, m + 1, 0).getDate();
    for (let t = 1; t <= 31; t++) {
      if (t > tage) { raster.append(el('i', { class: 'nix' })); continue; }
      const key = datum(new Date(jahr, m, t, 12).getTime());
      raster.append(el('i', { class: `s${stufe(d.tage.get(key))}${key === heute ? ' heute' : ''}`, title: d.tage.has(key) ? `${t}. ${MON[m]}: Training` : '' }));
    }
  }
  return el('section', { class: 'karte' },
    el('div', { class: 'zeile' }, el('button', { class: 'mini', 'aria-label': 'Jahr zurück', onclick: () => { jahr--; app.zeige(); } }, '‹'),
      el('h3', {}, `Jahr ${jahr}`), el('button', { class: 'mini', 'aria-label': 'Jahr vor', onclick: () => { jahr++; app.zeige(); } }, '›')),
    el('div', { class: 'kacheln drei' },
      el('div', { class: 'kachel' }, el('span', { class: 'leise klein' }, 'Trainings'), el('strong', {}, String(d.trainings))),
      el('div', { class: 'kachel' }, el('span', { class: 'leise klein' }, 'Trainingstage'), el('strong', {}, String(d.tageMitTraining))),
      el('div', { class: 'kachel' }, el('span', { class: 'leise klein' }, 'Serie'), el('strong', {}, `${d.serieWochen} ${d.serieWochen === 1 ? 'Woche' : 'Wochen'}`))),
    raster,
    el('div', { class: 'jahrlegende leise klein' }, 'weniger', [0, 1, 2, 3, 4].map(n => el('i', { class: `s${n}` })), 'mehr Volumen'));
}
