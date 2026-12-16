import { el, kgText } from './dom.js';
import { kurve } from './kurve.js';
import { uebung } from '../logik/uebungen.js';
import { ART_NAME, aendereSatz, loescheSatz, pruefe } from '../logik/training.js';
import { zahl } from '../logik/speicher.js';

const NS = 'http://www.w3.org/2000/svg';
let gewaehlteUebung = null, offen = null;

export function zeigeVerlauf(main, app) {
  const z = app.z;
  main.append(el('header', { class: 'kopf' }, el('h1', {}, 'Verlauf')));
  const trainings = Object.values(z.trainings).filter(t => !t.geloescht && t.ende != null).sort((a, b) => b.start - a.start);
  const satzVon = id => Object.values(z.saetze).filter(s => s.trainingId === id && s.fertig && !s.geloescht);

  // Wochenübersicht: letzte 8 Wochen, Trainings pro Woche
  main.append(wochen(trainings));

  // Kurve pro Übung
  const geuebt = [...new Set(Object.values(z.saetze).filter(s => s.fertig && !s.geloescht && z.trainings[s.trainingId] && !z.trainings[s.trainingId].geloescht).map(s => s.uebungId))];
  if (!geuebt.length) {
    main.append(el('section', { class: 'karte' }, el('p', { class: 'leise' }, 'Noch keine Trainings. Nach deinem ersten Training siehst du hier Kurven und Bestwerte.')));
    return;
  }
  if (!geuebt.includes(gewaehlteUebung)) gewaehlteUebung = geuebt[0];
  const auswahl = el('select', { class: 'feld', 'aria-label': 'Übung für die Kurve' },
    geuebt.map(id => el('option', { value: id, selected: id === gewaehlteUebung ? true : null }, uebung(z, id)?.name || id)));
  auswahl.addEventListener('change', () => { gewaehlteUebung = auswahl.value; app.zeige(); });
  const u = uebung(z, gewaehlteUebung);
  const punkte = kurve(z, gewaehlteUebung);
  const einheit = u?.massstab === 'wiederholungen' ? 'Wdh.' : (u?.geraet === 'koerpergewicht' ? 'kg inkl. Körpergewicht' : 'kg');
  main.append(el('section', { class: 'karte' }, auswahl,
    el('p', { class: 'leise klein' }, u?.massstab === 'wiederholungen' ? 'Beste Wiederholungszahl pro Training' : `Geschätztes Maximum für 1 Wdh. pro Training (${einheit})`),
    diagramm(punkte, einheit),
    el('details', {}, el('summary', { class: 'klein' }, 'Als Tabelle'),
      el('table', { class: 'tabelle klein' }, el('tr', {}, el('th', {}, 'Datum'), el('th', {}, 'Wert'), el('th', {}, '')),
        [...punkte].reverse().map(p => el('tr', {}, el('td', {}, datumKurz(p.datum)), el('td', {}, kgText(p.wert)), el('td', {}, p.pr ? '🏆 Bestwert' : '')))))));

  // Trainingsliste
  main.append(el('h2', { class: 'abschnitt' }, 'Trainings'));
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

function wochen(trainings) {
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const montag = heute.getTime() - ((heute.getDay() + 6) % 7) * 86400000;
  const balken = [];
  for (let i = 7; i >= 0; i--) {
    const von = montag - i * 7 * 86400000, bis = von + 7 * 86400000;
    balken.push({ von, n: trainings.filter(t => t.start >= von && t.start < bis).length });
  }
  const max = Math.max(5, ...balken.map(b => b.n));
  return el('section', { class: 'karte' }, el('div', { class: 'zeile' }, el('h3', {}, 'Trainings pro Woche'),
      el('span', { class: 'leise klein' }, `diese Woche: ${balken[7].n}`)),
    el('div', { class: 'wochen', role: 'img', 'aria-label': 'Trainings pro Woche, letzte 8 Wochen: ' + balken.map(b => b.n).join(', ') },
      balken.map((b, i) => el('div', { class: 'woche', title: `Woche ab ${new Date(b.von).toLocaleDateString('de-DE')}: ${b.n}` },
        el('div', { class: 'wert klein' }, b.n ? String(b.n) : ''),
        el('div', { class: 'balken' + (i === 7 ? ' jetzt' : ''), style: `height:${Math.max(2, (b.n / max) * 64)}px` }),
        el('div', { class: 'leise mini-text' }, i === 7 ? 'jetzt' : `KW${kw(new Date(b.von))}`)))));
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
