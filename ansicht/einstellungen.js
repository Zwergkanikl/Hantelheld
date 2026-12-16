import { el, kgText, toast, WOCHENTAGE, GERAET_HINWEIS } from './dom.js';
import { zahl, datum, neueId, neuerZustand } from '../logik/speicher.js';
import { uebung, alleUebungen } from '../logik/uebungen.js';
import { koerpergewichtAm } from '../logik/staerke.js';
import { MUSKELN } from '../daten/uebungen.js';
import { waehleUebung } from './suche.js';
import { STARTPLAN } from '../daten/startplan.js';

let offenerTag = null;

/* ---------- Erster Start ---------- */
export function zeigeEinrichtung(main, app) {
  let tabelle = 'mann';
  const kg = el('input', { class: 'feld', inputmode: 'decimal', placeholder: 'z. B. 72,5', 'aria-label': 'Körpergewicht in kg' });
  const knopf = (wert, text) => el('button', { class: 'chip' + (tabelle === wert ? ' an' : ''), onclick: e => {
    tabelle = wert; for (const b of e.target.parentNode.children) b.classList.toggle('an', b === e.target);
  } }, text);
  main.append(el('section', { class: 'einrichtung' },
    el('div', { class: 'logo' }, '⚡'),
    el('h1', {}, 'Willkommen bei Hantelheld'),
    el('p', { class: 'leise' }, 'Dein Trainingsplan (Push, Pull, Arme, Beine, Brust/Rücken) ist schon drin. Zwei kurze Fragen für das Körperbild:'),
    el('h3', {}, 'Welche Richtwerte?'),
    el('div', { class: 'chips' }, knopf('mann', 'Männer'), knopf('frau', 'Frauen')),
    el('h3', {}, 'Körpergewicht (kg)'), kg,
    el('button', { class: 'knopf haupt', onclick: () => {
      const w = zahl(kg.value);
      if (kg.value.trim() && !(w > 20 && w < 300)) { toast('Bitte ein Gewicht zwischen 20 und 300 kg'); return; }
      app.aendern(z => {
        z.einstellungen.tabelle = tabelle; z.einstellungen.eingerichtet = true; z.einstellungen.t = Date.now();
        if (w) z.gewichte[datum(Date.now())] = { kg: w, t: Date.now() };
      });
    } }, 'Los geht’s'),
    el('button', { class: 'knopf zart', onclick: () => app.aendern(z => { z.einstellungen.eingerichtet = true; }) }, 'Überspringen')));
}

/* ---------- Einstellungen ---------- */
export function zeigeEinstellungen(main, app) {
  const z = app.z;
  main.append(el('header', { class: 'kopf' }, el('h1', {}, 'Profil')));
  const design = el('div', { class: 'segment' }, [['hell', 'Hell'], ['dunkel', 'Dunkel'], ['auto', 'Automatisch']].map(([k, v]) =>
    el('button', { class: (localStorage.getItem('gym.design') || 'hell') === k ? 'an' : '', onclick: () => {
      localStorage.setItem('gym.design', k);
      const d = k === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dunkel' : 'hell') : k;
      document.documentElement.dataset.theme = d; app.zeige();
    } }, v)));

  // Körper
  const kgw = koerpergewichtAm(z, Date.now());
  const kg = el('input', { class: 'feld', inputmode: 'decimal', value: kgw ? kgText(kgw) : '', placeholder: 'kg', 'aria-label': 'Körpergewicht in kg' });
  const tab = el('select', { class: 'feld', 'aria-label': 'Richtwert-Tabelle' },
    el('option', { value: '' }, 'keine'), el('option', { value: 'mann', selected: z.einstellungen.tabelle === 'mann' ? true : null }, 'Männer'),
    el('option', { value: 'frau', selected: z.einstellungen.tabelle === 'frau' ? true : null }, 'Frauen'));
  tab.addEventListener('change', () => app.aendern(z => { z.einstellungen.tabelle = tab.value || null; z.einstellungen.t = Date.now(); }));
  const pause = el('select', { class: 'feld', 'aria-label': 'Pausenlänge' },
    [60, 90, 120, 150, 180, 240, 300].map(s => el('option', { value: s, selected: z.einstellungen.pauseSek === s ? true : null }, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} Min.`)));
  pause.addEventListener('change', () => app.aendern(z => { z.einstellungen.pauseSek = Number(pause.value); z.einstellungen.t = Date.now(); }));
  main.append(el('section', { class: 'karte' }, el('h2', {}, 'Du'),
    el('label', { class: 'reihe' }, el('span', {}, 'Körpergewicht'), el('div', { class: 'zeile eng' }, kg,
      el('button', { class: 'knopf zart klein', onclick: () => {
        const w = zahl(kg.value);
        if (!(w > 20 && w < 300)) { toast('Bitte ein Gewicht zwischen 20 und 300 kg'); return; }
        app.aendern(z => { z.gewichte[datum(Date.now())] = { kg: w, t: Date.now() }; }); toast('Gewicht gespeichert');
      } }, 'Speichern'))),
    el('label', { class: 'reihe' }, el('span', {}, 'Richtwerte'), tab),
    el('label', { class: 'reihe' }, el('span', {}, 'Pause nach jedem Satz'), pause),
    el('div', { class: 'reihe' }, el('span', {}, 'Design'), design)));

  // Plan
  const plan = el('section', { class: 'karte' }, el('h2', {}, 'Trainingsplan'),
    el('p', { class: 'leise klein' }, 'Aus deinem Vault übernommen. Änderungen gelten ab dem nächsten Training.'),
    el('div', { class: 'reihe' }, el('span', {}, 'Ablauf'), el('div', { class: 'segment' }, [['wochentage', 'Wochentage'], ['rotation', 'Rotation']].map(([k, v]) =>
      el('button', { class: (z.plan.modus || 'wochentage') === k ? 'an' : '', 'aria-pressed': (z.plan.modus || 'wochentage') === k ? 'true' : 'false',
        onclick: () => app.aendern(z => { z.plan.modus = k; z.plan.t = Date.now(); }) }, v)))),
    el('p', { class: 'leise klein' }, z.plan.modus === 'rotation'
      ? 'Rotation: Die App schlägt immer den nächsten Tag in der Reihe vor, egal welcher Wochentag ist.'
      : 'Wochentage: Jeder Tag hat seinen festen Wochentag. An anderen Tagen kommt der nächste in der Reihe.'));
  for (const tag of z.plan.tage) plan.append(tagEditor(app, tag));
  plan.append(el('button', { class: 'knopf zart klein', onclick: () => {
    if (!confirm('Plan auf den Trainingsplan aus dem Vault zurücksetzen? Deine Trainings bleiben erhalten.')) return;
    app.aendern(z => { z.plan = { tage: structuredClone(STARTPLAN), modus: z.plan.modus, t: Date.now() }; });
  } }, 'Plan zurücksetzen'));
  main.append(plan);

  // Eigene Übung
  const name = el('input', { class: 'feld', placeholder: 'Name der Übung', 'aria-label': 'Name der eigenen Übung' });
  const geraet = el('select', { class: 'feld', 'aria-label': 'Gerät' }, Object.entries({ maschine: 'Maschine', kabel: 'Kabel', kurzhantel: 'Kurzhantel', langhantel: 'Langhantel', koerpergewicht: 'Körpergewicht' }).map(([k, v]) => el('option', { value: k }, v)));
  const muskeln = el('div', { class: 'muskelwahl' }, Object.entries(MUSKELN).map(([k, v]) => el('label', { class: 'klein' }, el('input', { type: 'checkbox', value: k }), v)));
  main.append(el('section', { class: 'karte' }, el('details', {}, el('summary', {}, el('strong', {}, 'Eigene Übung anlegen')),
    name, geraet, el('p', { class: 'klein leise' }, 'Hauptmuskeln:'), muskeln,
    el('p', { class: 'klein leise' }, 'Eigene Übungen bekommen einen Verlauf, aber keine Stufe (kein Richtwert).'),
    el('button', { class: 'knopf zart', onclick: () => {
      const n = name.value.trim();
      const haupt = [...muskeln.querySelectorAll('input:checked')].map(i => i.value);
      if (!n) { toast('Name fehlt'); return; }
      if (!haupt.length) { toast('Mindestens einen Hauptmuskel wählen'); return; }
      const id = 'eigen-' + neueId();
      app.aendern(z => { z.eigene[id] = { id, name: n, geraet: geraet.value, haupt, hilfe: [], massstab: null, grob: false, eigen: true, t: Date.now() }; });
      toast(`„${n}“ angelegt`);
    } }, 'Anlegen'))));

  // Sicherung
  const datei = el('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  datei.addEventListener('change', async () => {
    const f = datei.files[0]; if (!f) return;
    try {
      const neu = JSON.parse(await f.text());
      if (!neu?.plan?.tage || !neu.saetze) throw new Error();
      const n = Object.values(neu.trainings || {}).filter(t => !t.geloescht).length;
      if (!confirm(`Sicherung mit ${n} Trainings laden? Der jetzige Stand wird ersetzt.`)) return;
      app.aendern(z => { Object.keys(z).forEach(k => delete z[k]); Object.assign(z, neuerZustand(), neu); });
      toast('Sicherung geladen');
    } catch { toast('Das ist keine gültige Sicherung'); }
    datei.value = '';
  });
  main.append(syncKarte(app));
  main.append(el('section', { class: 'karte' }, el('h2', {}, 'Sicherung'),
    el('p', { class: 'leise klein' }, 'Speichert alles als Datei, zusätzlich zum Sync.'),
    el('div', { class: 'zeile eng' },
      el('button', { class: 'knopf zart', onclick: () => {
        const blob = new Blob([JSON.stringify(z, null, 1)], { type: 'application/json' });
        const a = el('a', { href: URL.createObjectURL(blob), download: `gym-sicherung-${datum(Date.now())}.json` });
        document.body.append(a); a.click(); a.remove();
      } }, 'Speichern'),
      el('button', { class: 'knopf zart', onclick: () => datei.click() }, 'Laden'), datei)));

  main.append(el('p', { class: 'leise klein mitte' }, 'Hantelheld 0.6.1 · Richtwerte: strengthlevel.com'));
}

function tagEditor(app, tag) {
  const z = app.z;
  const det = el('details', { class: 'tag', open: offenerTag === tag.id ? true : null });
  det.addEventListener('toggle', () => { if (det.open) offenerTag = tag.id; else if (offenerTag === tag.id) offenerTag = null; });
  const wt = el('select', { class: 'feld klein', 'aria-label': `Wochentag für ${tag.name}` },
    WOCHENTAGE.map((w, i) => el('option', { value: i, selected: (tag.wochentag || 0) === i ? true : null }, i ? w : 'kein fester Tag')));
  wt.addEventListener('change', () => app.aendern(z => { tagIn(z, tag.id).wochentag = Number(wt.value) || null; z.plan.t = Date.now(); }));
  det.append(el('summary', {}, el('strong', {}, tag.name), el('span', { class: 'leise klein' }, ` · ${WOCHENTAGE[tag.wochentag] || 'flexibel'} · ${tag.uebungen.length} Übungen`)), wt);

  tag.uebungen.forEach((e, i) => {
    const u = uebung(z, e.id);
    const anz = (feld, label) => {
      const f = el('input', { class: 'zahl klein', inputmode: 'numeric', value: String(e[feld] ?? 0), 'aria-label': `${label} ${u?.name}` });
      f.addEventListener('change', () => {
        const n = zahl(f.value);
        if (n == null || n < 0 || n > 10 || !Number.isInteger(n)) { toast('0 bis 10'); app.zeige(); return; }
        app.aendern(z => { tagIn(z, tag.id).uebungen[i][feld] = n; z.plan.t = Date.now(); });
      });
      return el('label', { class: 'eingabe klein' }, f, el('span', { class: 'einheit' }, label));
    };
    det.append(el('div', { class: 'planzeile' },
      el('div', { class: 'name' }, u?.name || e.id, e.supersatz ? el('div', { class: 'ss-marke' }, '🔗 Supersatz mit der nächsten') : null, e.notiz ? el('div', { class: 'leise klein' }, e.notiz) : null),
      el('div', { class: 'zeile eng' }, anz('aufw', 'Aufw.'), anz('arbeit', 'Sätze'),
        i < tag.uebungen.length - 1 ? el('button', { class: 'mini' + (e.supersatz ? ' an' : ''), 'aria-pressed': e.supersatz ? 'true' : 'false',
          'aria-label': `${u?.name} als Supersatz mit der nächsten Übung`, title: 'Supersatz mit nächster',
          onclick: () => app.aendern(z => { const x = tagIn(z, tag.id).uebungen[i]; x.supersatz = !x.supersatz; z.plan.t = Date.now(); }) }, '🔗') : null,
        el('button', { class: 'mini', 'aria-label': 'nach oben', disabled: i === 0 ? true : null, onclick: () => schiebe(app, tag.id, i, -1) }, '↑'),
        el('button', { class: 'mini', 'aria-label': 'nach unten', disabled: i === tag.uebungen.length - 1 ? true : null, onclick: () => schiebe(app, tag.id, i, 1) }, '↓'),
        el('button', { class: 'mini', 'aria-label': 'entfernen', onclick: () => {
          if (confirm(`${u?.name || e.id} aus ${tag.name} entfernen?`)) app.aendern(z => { tagIn(z, tag.id).uebungen.splice(i, 1); z.plan.t = Date.now(); });
        } }, '✕'))));
  });
  det.append(el('button', { class: 'knopf zart', onclick: () => waehleUebung(app, { titel: `Übung zu ${tag.name}`, ohne: tag.uebungen.map(e => e.id) }, id => {
    offenerTag = tag.id;
    app.aendern(z => { tagIn(z, tag.id).uebungen.push({ id, aufw: 1, arbeit: 2, notiz: '' }); z.plan.t = Date.now(); });
  }) }, '＋ Übung hinzufügen'));
  return det;
}
const tagIn = (z, id) => z.plan.tage.find(t => t.id === id);
function schiebe(app, tagId, i, d) {
  app.aendern(z => { const l = tagIn(z, tagId).uebungen; [l[i], l[i + d]] = [l[i + d], l[i]]; z.plan.t = Date.now(); });
}

function syncKarte(app) {
  const sync = app.sync;
  const karte = el('section', { class: 'karte' }, el('h2', {}, 'Geräte-Sync'));
  if (!sync?.eingerichtet) { karte.append(el('p', { class: 'leise klein' }, 'Sync ist nicht eingerichtet.')); return karte; }
  const info = el('p', { class: 'klein', id: 'syncinfo' }, sync.info());
  const nutzer = sync.nutzer();
  if (nutzer) {
    karte.append(el('p', { class: 'klein' }, `Angemeldet als ${nutzer.email}`), info,
      el('div', { class: 'zeile eng' },
        el('button', { class: 'knopf zart', onclick: () => sync.jetzt() }, 'Jetzt abgleichen'),
        el('button', { class: 'knopf zart', onclick: () => { if (confirm('Abmelden? Deine Daten bleiben auf diesem Gerät.')) { sync.abmelden(); app.zeige(); } } }, 'Abmelden')));
    return karte;
  }
  const mail = el('input', { class: 'feld', type: 'email', autocomplete: 'username', placeholder: 'E-Mail', 'aria-label': 'E-Mail' });
  const pw = el('input', { class: 'feld', type: 'password', autocomplete: 'current-password', placeholder: 'Passwort', 'aria-label': 'Passwort' });
  const los = el('button', { class: 'knopf haupt', onclick: async () => {
    los.disabled = true; los.textContent = 'Melde an …';
    try { await sync.anmelden(mail.value.trim(), pw.value); toast('Angemeldet, Daten werden abgeglichen'); app.zeige(); }
    catch (e) { toast(e.message); los.disabled = false; los.textContent = 'Anmelden'; }
  } }, 'Anmelden');
  karte.append(el('p', { class: 'leise klein' }, 'Melde dich mit deinem Konto von Avanti Italiano an. Dann sind deine Trainings auf iPhone, iPad und PC gleich.'),
    mail, pw, los, info);
  return karte;
}
