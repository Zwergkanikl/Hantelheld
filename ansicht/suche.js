import { el } from './dom.js';
import { MUSKELN } from '../daten/uebungen.js';
import { sucheUebungen, GRUPPEN, geraetName } from '../logik/uebungen.js';

/**
 * Übung suchen und wählen, als Blatt über der Seite.
 * optionen: titel, ohne (Ids, die fehlen sollen), passendZu (Übung: deren Muskeln kommen zuerst), gruppe (Startfilter).
 */
export function waehleUebung(app, optionen, beiWahl) {
  const { titel = 'Übung wählen', ohne = [], passendZu = null } = optionen;
  let gruppe = optionen.gruppe || null;
  const feld = el('input', { class: 'feld', type: 'search', placeholder: 'Suchen, z. B. „Trizeps Kabel“', 'aria-label': 'Übung suchen', autocomplete: 'off' });
  const filter = el('div', { class: 'chips' });
  const liste = el('ul', { class: 'suchliste' });
  const zaehler = el('p', { class: 'leise klein' });
  const blatt = el('div', { class: 'blatt', role: 'dialog', 'aria-modal': 'true', 'aria-label': titel },
    el('div', { class: 'blatt-innen' },
      el('div', { class: 'zeile' }, el('h2', {}, titel), el('button', { class: 'mini', 'aria-label': 'Schließen', onclick: () => zu() }, '✕')),
      feld, filter, zaehler, liste));
  const zu = () => { blatt.remove(); document.body.classList.remove('blatt-offen'); };
  blatt.addEventListener('click', e => { if (e.target === blatt) zu(); });

  const zeichne = () => {
    filter.replaceChildren(...[null, ...Object.keys(GRUPPEN)].map(g =>
      el('button', { class: 'chip' + (gruppe === g ? ' an' : ''), onclick: () => { gruppe = g; zeichne(); } }, g || 'Alle')));
    let treffer = sucheUebungen(app.z, feld.value, gruppe).filter(u => !ohne.includes(u.id));
    if (passendZu && !feld.value.trim()) {
      const passt = u => u.haupt.some(m => passendZu.haupt.includes(m));
      treffer = [...treffer.filter(passt), ...treffer.filter(u => !passt(u))];
    }
    zaehler.textContent = `${treffer.length} ${treffer.length === 1 ? "Übung" : "Übungen"}${treffer.length > 100 ? ', die ersten 100 angezeigt' : ''}`;
    liste.replaceChildren(...treffer.slice(0, 100).map(u => el('li', {},
      el('button', { onclick: () => { zu(); beiWahl(u.id); } },
        el('span', { class: 'name' }, u.name),
        el('span', { class: 'leise klein' }, `${geraetName(u.geraet)} · ${u.haupt.map(m => MUSKELN[m]).join(', ')}${u.massstab ? ' · mit Rang' : ''}`)))));
    if (!treffer.length) liste.append(el('li', { class: 'leise klein' }, 'Nichts gefunden. Eigene Übungen legst du im Profil an.'));
  };
  feld.addEventListener('input', zeichne);
  zeichne();
  document.body.append(blatt);
  document.body.classList.add('blatt-offen');
  setTimeout(() => feld.focus(), 50);
}
