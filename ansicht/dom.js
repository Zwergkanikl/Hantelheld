/** Kleines Hilfsmittel zum Bauen von Elementen. Texte immer als textContent, nie als HTML. */
export function el(tag, attrs = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = !!v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}
export const kgText = n => n == null ? '–' : String(Math.round(n * 100) / 100).replace('.', ',');
export function toast(text) {
  const t = el('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  setTimeout(() => t.classList.add('weg'), 2200);
  setTimeout(() => t.remove(), 2700);
}
export const STUFEN = ['', 'Anfänger', 'Grundlage', 'Fortgeschritten', 'Stark', 'Sehr stark'];
export const WOCHENTAGE = ['', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const GERAET_HINWEIS = { langhantel: 'kg mit Stange', kurzhantel: 'kg pro Hantel', koerpergewicht: 'Zusatzgewicht', maschine: 'kg', kabel: 'kg' };
