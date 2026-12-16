import { el, kgText, STUFEN } from './dom.js';
import { figur } from './figur.js';
import { MUSKELN } from '../daten/uebungen.js';
import { MUSKELINFOS } from '../daten/muskelinfos.js';
import { stufen, koerpergewichtAm, RAENGE } from '../logik/staerke.js';
import { saetzeDieseWoche } from '../logik/training.js';
import { einRMvonSatz, einRM } from '../logik/auswertung.js';
import { uebung, alleUebungen } from '../logik/uebungen.js';

let gewaehlt = null;

export function zeigeKoerper(main, app) {
  const z = app.z, jetzt = Date.now();
  const st = stufen(z, jetzt);
  const kgw = koerpergewichtAm(z, jetzt);
  main.append(el('header', { class: 'kopf' }, el('h1', {}, 'Körper'),
    el('p', { class: 'leise klein' }, 'Dein Rang pro Muskel aus den letzten 6 Wochen. Grobe Einordnung, kein Test.')));
  if (!z.einstellungen.tabelle || !kgw) {
    main.append(el('section', { class: 'karte hinweis' },
      el('p', {}, !kgw ? 'Trag dein Körpergewicht ein, dann färbt sich die Figur.' : 'Wähl in den Einstellungen die Richtwert-Tabelle.'),
      el('button', { class: 'knopf zart', onclick: () => app.wechsle('einstellungen') }, 'Zu den Einstellungen')));
  }
  const figuren = el('div', { class: 'figuren' });
  for (const seite of ['vorne', 'hinten']) {
    const svg = figur(seite);
    for (const p of svg.querySelectorAll('[data-muskel]')) {
      const m = p.dataset.muskel, s = st[m];
      p.classList.add(s ? `rang${s.rang}` : 'leer');
      if (m === gewaehlt) p.classList.add('gewaehlt');
      const titel = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      titel.textContent = `${MUSKELN[m]}: ${s ? `${RAENGE[s.rang]}${s.grob ? ' (≈)' : ''}` : 'noch keine Daten'}`;
      p.append(titel);
      p.addEventListener('click', () => { gewaehlt = m; app.zeige(); document.getElementById('muskelinfo')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
    }
    figuren.append(el('figure', {}, svg, el('figcaption', { class: 'leise klein' }, seite === 'vorne' ? 'Vorne' : 'Hinten')));
  }
  main.append(figuren);
  main.append(el('div', { class: 'legende' },
    el('span', {}, el('i', { class: 'farbe leer' }), 'keine Daten'),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => el('span', {}, el('i', { class: `farbe rang${n}` }), RAENGE[n]))));

  if (gewaehlt) main.append(info(z, gewaehlt, st[gewaehlt], kgw, jetzt));
  else main.append(el('p', { class: 'leise klein mitte' }, 'Tipp auf einen Muskel für Details.'));

  // Liste aller trainierten Muskeln als Text (nicht nur Farbe)
  const trainiert = Object.entries(st).sort((a, b) => b[1].rang - a[1].rang || b[1].wert - a[1].wert);
  if (trainiert.length) main.append(el('section', { class: 'karte' }, el('h3', {}, 'Alle Ränge'),
    el('ul', { class: 'stufenliste' }, trainiert.map(([m, s]) => el('li', { onclick: () => { gewaehlt = m; app.zeige(); } },
      el('span', {}, MUSKELN[m]), el('strong', { class: `marke rang-text${s.rang}` }, `${s.grob ? '≈ ' : ''}${RAENGE[s.rang]}`))))));
}

function info(z, m, s, kgw, jetzt) {
  const u = s ? uebung(z, s.uebungId) : null;
  const passend = alleUebungen(z).filter(x => x.haupt.includes(m));
  const imPlan = new Set(z.plan.tage.flatMap(t => t.uebungen.map(e => e.id)));
  const mitRichtwert = passend.some(x => x.massstab);
  let fehlt = null;
  const ziel = s?.naechsterRang;
  if (s && ziel != null && u) {
    if (u.massstab === 'wiederholungen') fehlt = `${Math.ceil(ziel)} Wdh. am Stück`;
    else if (u.massstab === 'gesamtgewicht') fehlt = `ca. ${kgText(Math.round(Math.max(0, ziel * kgw - kgw) * 2) / 2)} kg Zusatzgewicht für 1 Wdh.`;
    else fehlt = `ca. ${kgText(Math.round(ziel * kgw * 2) / 2)} kg für 1 Wdh. (geschätzt)`;
  }
  return el('section', { class: 'karte', id: 'muskelinfo' },
    el('div', { class: 'zeile' }, el('h2', {}, MUSKELN[m]),
      s ? el('span', { class: `marke rang-text${s.rang}` }, `${s.grob ? '≈ ' : ''}${RAENGE[s.rang]}`) : el('span', { class: 'marke' }, 'keine Daten')),
    s ? el('p', {}, `Rang ${s.rang} von 10 (Richtwert-Stufe: ${STUFEN[s.stufe]}), aus ${u?.name || s.uebungId}${s.grob ? '. Maschine/Kabel, nur grob vergleichbar' : ''}.`) : null,
    s ? el('p', { class: 'klein' }, ziel == null ? 'Höchster Rang erreicht. Legende! 👑' : `Bis ${RAENGE[s.rang + 1]}: ${fehlt}.`) : null,
    s && u ? (() => {
      const rm = z.saetze[s.satzId] ? einRMvonSatz(z, z.saetze[s.satzId]) : null;
      const best = einRM(z, u.id, jetzt - 42 * 86400000);
      const w = best?.kg ?? rm;
      return w ? el('p', { class: 'klein' }, el('strong', {}, `Geschätztes 1RM: ${kgText(Math.round(w * 2) / 2)} kg`), ` bei ${u.name}${u.geraet === 'koerpergewicht' ? ' (inkl. Körpergewicht)' : ''}.`) : null;
    })() : null,
    !mitRichtwert ? el('p', { class: 'hinweis klein' }, 'Für diesen Muskel gibt es keinen brauchbaren Richtwert. Du siehst seine Übungen nur im Verlauf.') : null,
    el('p', { class: 'klein' }, `Sätze diese Woche: ${saetzeDieseWoche(z, m, jetzt)}`),
    el('p', { class: 'leise' }, MUSKELINFOS[m]?.funktion || ''),
    el('h3', {}, 'Passende Übungen'),
    el('ul', { class: 'klein' }, passend.map(x => el('li', {}, x.name, imPlan.has(x.id) ? el('span', { class: 'marke klein' }, 'im Plan') : null))));
}
