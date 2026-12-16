import { el, kgText, toast, WOCHENTAGE, GERAET_HINWEIS } from './dom.js';
import { zahl, datum } from '../logik/speicher.js';
import { uebung, alleUebungen } from '../logik/uebungen.js';
import { ARTEN, ART_NAME, naechsterTag, laufendesTraining, starteTraining, neuerSatz, hakeAb, aendereSatz,
  setzeArt, loescheSatz, beendeTraining, letztesMal, pruefe, bestwert, leistung, tauscheUebung, scheiben,
  supersatzVon, verbindeSupersatz, loeseSupersatz, nachSatz, verschiebeUebung, notizVon, setzeNotiz } from '../logik/training.js';
import { waehleUebung } from './suche.js';
import { pauseLesen, pauseStarten, pauseAendern, pauseMelden, pauseStoppen } from '../logik/pause.js';
import { STEIGERUNG } from '../daten/startplan.js';
import { feiern } from './feier.js';
import { stufen } from '../logik/staerke.js';

let gewaehlterTag = null;
let letztesFertig = null;

export function zeigeTraining(main, app) {
  const tr = laufendesTraining(app.z);
  if (tr) zeigeLaufend(main, app, tr); else zeigeStart(main, app);
}

/* ---------- Kein Training läuft: Vorschlag und Start ---------- */
function zeigeStart(main, app) {
  const z = app.z;
  const vorschlag = naechsterTag(z);
  const tagId = gewaehlterTag && z.plan.tage.some(t => t.id === gewaehlterTag) ? gewaehlterTag : vorschlag;
  const tag = z.plan.tage.find(t => t.id === tagId);

  main.append(el('header', { class: 'kopf' }, el('h1', {}, 'Training'),
    el('p', { class: 'leise' }, new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }))));

  const chips = el('div', { class: 'chips', role: 'tablist' }, z.plan.tage.map(t =>
    el('button', { class: 'chip' + (t.id === tagId ? ' an' : ''), role: 'tab', 'aria-selected': t.id === tagId ? 'true' : 'false',
      onclick: () => { gewaehlterTag = t.id; app.zeige(); } }, t.name)));
  if (letztesFertig && z.trainings[letztesFertig] && !z.trainings[letztesFertig].geloescht) main.prepend(zusammenfassung(z, z.trainings[letztesFertig]));
  main.append(chips);

  if (!tag) { main.append(el('p', {}, 'Kein Tag im Plan. Leg in den Einstellungen einen an.')); return; }
  const karte = el('section', { class: 'karte gross' },
    el('div', { class: 'zeile' }, el('h2', {}, tag.name),
      el('span', { class: 'marke' }, tag.id === vorschlag ? 'Vorschlag' : (z.plan.modus === 'rotation' ? '' : WOCHENTAGE[tag.wochentag] || ''))),
    z.plan.modus === 'rotation' ? el('p', { class: 'leise' }, tag.id === vorschlag ? 'Als Nächstes in deiner Rotation' : 'Rotation: anderer Tag gewählt')
      : tag.wochentag ? el('p', { class: 'leise' }, `Laut Plan am ${WOCHENTAGE[tag.wochentag]}`) : null,
    el('ol', { class: 'uebungsliste' }, tag.uebungen.map(e => {
      const u = uebung(z, e.id);
      const lm = letztesMal(z, e.id);
      return el('li', {},
        el('div', { class: 'name' }, u?.name || e.id, e.supersatz ? el('span', { class: 'ss-marke' }, ' 🔗 Supersatz mit nächster') : null),
        el('div', { class: 'leise klein' }, saetzeText(e), e.notiz ? ` · ${e.notiz}` : ''),
        notizVon(z, e.id) ? el('div', { class: 'notiz klein' }, '📝 ' + notizVon(z, e.id)) : null,
        lm ? el('div', { class: 'leise klein' }, 'Letztes Mal: ' + letztesText(lm)) : null);
    })),
    el('button', { class: 'knopf haupt', onclick: () => {
      app.aendern(z => starteTraining(z, tag.id)); gewaehlterTag = null; window.scrollTo(0, 0);
    } }, `${tag.name} starten`));
  main.append(karte);

  main.append(el('section', { class: 'karte leise klein' }, el('h3', {}, 'Steigerung'),
    el('ul', {}, STEIGERUNG.map(s => el('li', {}, s)))));
}

function saetzeText(e) {
  const t = [];
  if (e.aufw) t.push(`${e.aufw} Aufw.`);
  if (e.arbeit) t.push(`${e.arbeit} Arbeitss${e.arbeit === 1 ? 'atz' : 'ätze'}`);
  return t.join(' + ');
}
function letztesText(saetze) {
  const kg = saetze.map(s => s.kg);
  const gleich = kg.every(k => k === kg[0]);
  if (gleich) return `${kgText(kg[0])} kg × ${saetze.map(s => s.wdh).join(', ')}`;
  return saetze.map(s => `${kgText(s.kg)}×${s.wdh}`).join(', ');
}

/* ---------- Laufendes Training ---------- */
function zeigeLaufend(main, app, tr) {
  const z = app.z;
  main.append(el('header', { class: 'kopf klebt' },
    el('div', { class: 'zeile' },
      el('div', {}, el('h1', {}, tr.name), el('p', { class: 'leise klein', id: 'dauer' }, dauerText(tr))),
      el('div', { id: 'pause', class: 'pause', hidden: true },
        el('button', { class: 'mini', 'aria-label': '30 Sekunden weniger', onclick: () => { pauseAendern(-30); tickPause(app, true); } }, '−30'),
        el('div', { class: 'pausezeit' }, el('span', { class: 'klein leise' }, 'Pause'), el('strong', { id: 'pausezeit' }, '')),
        el('button', { class: 'mini', 'aria-label': '30 Sekunden mehr', onclick: () => { pauseAendern(30); tickPause(app, true); } }, '+30'),
        el('button', { class: 'mini', 'aria-label': 'Pause beenden', onclick: () => { pauseStoppen(); tickPause(app, true); } }, '✕')))));

  const saetze = Object.values(z.saetze).filter(s => s.trainingId === tr.id && !s.geloescht).sort((a, b) => a.nr - b.nr);
  const planTag = z.plan.tage.find(t => t.id === tr.tagId);
  const ids = tr.uebungen || [...new Set(saetze.map(s => s.uebungId))];
  const huellen = {};
  for (const uid of ids) {
    const u = uebung(z, uid);
    const eigene = saetze.filter(s => s.uebungId === uid);
    const planEintrag = planTag?.uebungen.find(e => e.id === uid);
    const lm = letztesMal(z, uid, tr.id);
    const fertig = eigene.length > 0 && eigene.every(s => s.fertig);
    const karte = el('section', { class: 'karte uebung' + (fertig ? ' erledigt' : '') },
      el('div', { class: 'zeile kopfzeile' }, el('h2', {}, u?.name || uid),
        el('div', { class: 'zeile eng' }, fertig ? el('span', { class: 'marke' }, 'fertig') : null,
          el('button', { class: 'mini', 'aria-label': `${u?.name || uid} nach oben`, disabled: ids.indexOf(uid) === 0 ? true : null,
            onclick: () => { app.aendern(z => verschiebeUebung(z, tr.id, uid, -1)); document.getElementById('u-' + uid)?.scrollIntoView({ block: 'center' }); } }, '↑'),
          el('button', { class: 'mini', 'aria-label': `${u?.name || uid} nach unten`, disabled: ids.indexOf(uid) === ids.length - 1 ? true : null,
            onclick: () => { app.aendern(z => verschiebeUebung(z, tr.id, uid, 1)); document.getElementById('u-' + uid)?.scrollIntoView({ block: 'center' }); } }, '↓'))),
      planEintrag?.notiz ? el('p', { class: 'hinweis klein' }, planEintrag.notiz) : null,
      notizVon(z, uid) ? el('p', { class: 'notiz klein' }, '📝 ' + notizVon(z, uid)) : null,
      el('p', { class: 'leise klein' }, lm ? 'Letztes Mal: ' + letztesText(lm) : 'Noch keine Werte. Trag Gewicht und Wdh. ein.'),
      eigene.some(x => x.vorschlag && !x.fertig) ? el('p', { class: 'vorschlag' },
        `💡 Steigern: ${kgText(eigene.find(x => x.vorschlag).kg)} kg × 8 vorgeschlagen (letztes Mal überall 10 Wdh.)`) : null,
      el('div', { class: 'saetze' }, eigene.map(s => satzZeile(app, s, u))),
      el('button', { class: 'knopf zart', onclick: () => app.aendern(z => neuerSatz(z, tr.id, uid, 'normal')) }, '+ Satz'),
      werkzeuge(app, tr, uid, u, eigene, ids));
    karte.id = 'u-' + uid;
    const gruppe = supersatzVon(tr, uid);
    if (gruppe.length) {
      const g = tr.gruppe[uid];
      if (!huellen[g]) { huellen[g] = el('div', { class: 'supersatz' }, el('p', { class: 'ss-titel' }, `🔗 Supersatz · Pause erst nach ${gruppe.length === 2 ? 'beiden' : 'allen'}`)); main.append(huellen[g]); }
      huellen[g].append(karte);
    } else main.append(karte);
  }

  // Übung hinzufügen
  main.append(el('button', { class: 'knopf zart', onclick: () => waehleUebung(app, { titel: 'Übung hinzufügen', ohne: ids }, id =>
    app.aendern(z => { const t = z.trainings[tr.id]; t.uebungen = t.uebungen || ids; if (!t.uebungen.includes(id)) t.uebungen.push(id); neuerSatz(z, tr.id, id, 'normal'); })) },
    '＋ Übung hinzufügen'));

  main.append(el('div', { class: 'aktionen' },
    el('button', { class: 'knopf haupt', onclick: () => {
      const offen = Object.values(z.saetze).filter(s => s.trainingId === tr.id && !s.fertig && !s.geloescht).length;
      const frage = offen ? `Training beenden? ${offen} nicht abgehakte Sätze werden verworfen.` : 'Training beenden?';
      if (!confirm(frage)) return;
      pauseStoppen();
      letztesFertig = tr.id;
      app.aendern(z => beendeTraining(z, tr.id));
      window.scrollTo(0, 0);
    } }, 'Training beenden'),
    el('button', { class: 'knopf gefahr', onclick: () => {
      if (!confirm('Dieses Training komplett verwerfen?')) return;
      pauseStoppen();
      app.aendern(z => { const t = z.trainings[tr.id]; t.geloescht = true; t.ende = Date.now(); t.t = Date.now();
        for (const s of Object.values(z.saetze)) if (s.trainingId === tr.id) loescheSatz(z, s.id); });
    } }, 'Verwerfen')));
  tickPause(app, true);
}

function werkzeuge(app, tr, uid, u, eigene, ids) {
  const box = el('div');
  const knoepfe = el('div', { class: 'werkzeuge' });
  // Übung tauschen, z. B. wenn das Gerät besetzt ist
  knoepfe.append(el('button', { class: 'knopf zart klein-knopf', 'aria-label': `${u?.name || uid} tauschen`,
    onclick: () => waehleUebung(app, { titel: `${u?.name || 'Übung'} tauschen`, ohne: [uid], passendZu: u }, neu => app.aendern(z => tauscheUebung(z, tr.id, uid, neu))) }, '⇄ Tauschen'));
  // Eigene Notiz zur Übung, bleibt für alle Trainings
  knoepfe.append(el('button', { class: 'knopf zart klein-knopf', onclick: () => {
    if (box.querySelector('textarea')) { box.replaceChildren(); return; }
    const feld = el('textarea', { class: 'feld notizfeld', rows: 3, maxlength: 500, placeholder: 'z. B. Sitz auf Stufe 4, Griff eng, Gürtel …', 'aria-label': `Notiz zu ${u?.name || uid}` });
    feld.value = notizVon(app.z, uid);
    const sichern = () => { if (feld.value.trim() !== notizVon(app.z, uid)) app.aendern(z => setzeNotiz(z, uid, feld.value)); };
    box.replaceChildren(feld, el('button', { class: 'knopf zart klein-knopf', onclick: sichern }, 'Notiz speichern'));
    feld.addEventListener('change', sichern);
    feld.focus();
  } }, notizVon(app.z, uid) ? '📝 Notiz ändern' : '📝 Notiz'));
  // Supersatz mit der nächsten Übung
  const i = ids.indexOf(uid);
  const imSupersatz = supersatzVon(tr, uid).length > 0;
  if (imSupersatz) knoepfe.append(el('button', { class: 'knopf zart klein-knopf', onclick: () => app.aendern(z => loeseSupersatz(z, tr.id, uid)) }, '✂️ Supersatz lösen'));
  if (i >= 0 && i + 1 < ids.length && !(imSupersatz && tr.gruppe[ids[i + 1]] === tr.gruppe[uid])) knoepfe.append(el('button', { class: 'knopf zart klein-knopf',
    'aria-label': 'Supersatz mit der nächsten Übung', onclick: () => app.aendern(z => verbindeSupersatz(z, tr.id, uid)) }, '🔗 Supersatz'));
  // Scheibenrechner für die Langhantel
  if (u?.geraet === 'langhantel') {
    knoepfe.append(el('button', { class: 'knopf zart klein-knopf', onclick: () => {
      const offen = eigene.find(s => !s.fertig && s.kg > 0) || eigene[eigene.length - 1];
      const kg = offen?.kg;
      const p = kg ? scheiben(kg) : null;
      box.replaceChildren(el('div', { class: 'scheibenbox' },
        !kg ? 'Trag zuerst ein Gewicht ein.' : !p ? `${kgText(kg)} kg geht mit 20-kg-Stange nicht auf.` :
          [el('span', { class: 'leise' }, `${kgText(kg)} kg = Stange + pro Seite:`),
            p.length ? p.map(x => el('span', { class: 'scheibe', style: `background:${SCHEIBENFARBE[x]}` }, kgText(x))) : el('strong', {}, 'nichts')]));
    } }, '🧮 Scheiben'));
  }
  return el('div', {}, knoepfe, box);
}
const SCHEIBENFARBE = { 25: '#e5484d', 20: '#3b82f6', 15: '#eab308', 10: '#16a34a', 5: '#6b7280', 2.5: '#111827', 1.25: '#9ca3af' };

function satzZeile(app, s, u) {
  const z = app.z;
  const pr = s.art === 'pr';
  const kgFeld = el('input', { class: 'zahl', inputmode: 'decimal', 'aria-label': `Gewicht (${GERAET_HINWEIS[u?.geraet] || 'kg'})`,
    placeholder: u?.geraet === 'koerpergewicht' ? '0' : '–', value: s.kg == null ? '' : kgText(s.kg) });
  const wdhFeld = el('input', { class: 'zahl', inputmode: 'numeric', 'aria-label': 'Wiederholungen', placeholder: '–',
    value: s.wdh == null ? '' : String(s.wdh), hidden: pr });

  const lies = () => ({ kg: kgFeld.value.trim() === '' ? null : zahl(kgFeld.value), wdh: wdhFeld.value.trim() === '' ? null : zahl(wdhFeld.value) });
  const ungueltig = () => (kgFeld.value.trim() !== '' && zahl(kgFeld.value) === null) || (wdhFeld.value.trim() !== '' && zahl(wdhFeld.value) === null);

  // Offene Sätze: Eingaben sofort sichern, damit nach dem Schließen nichts fehlt.
  const sichern = () => {
    kgFeld.classList.toggle('falsch', kgFeld.value.trim() !== '' && zahl(kgFeld.value) === null);
    wdhFeld.classList.toggle('falsch', wdhFeld.value.trim() !== '' && zahl(wdhFeld.value) === null);
    if (s.fertig || ungueltig()) return;
    const w = lies(); s.kg = w.kg; s.wdh = w.wdh; app.speichern();
  };
  kgFeld.addEventListener('input', sichern); wdhFeld.addEventListener('input', sichern);
  // Abgehakte Sätze: Änderung erst übernehmen, wenn sie gültig ist.
  const aendern = () => {
    if (!s.fertig) return;
    const w = lies();
    const f = ungueltig() ? 'Ungültige Zahl' : pruefe(z, s, w.kg ?? (u?.geraet === 'koerpergewicht' ? 0 : null), pr ? 1 : w.wdh);
    if (f) { toast(f + ' – alter Wert bleibt.'); app.zeige(); return; }
    app.aendern(z => aendereSatz(z, s.id, { kg: w.kg ?? 0, wdh: pr ? 1 : w.wdh }));
  };
  kgFeld.addEventListener('change', aendern); wdhFeld.addEventListener('change', aendern);

  const artKnopf = el('button', { class: `art art-${s.art}`, 'aria-label': `Satzart ${ART_NAME[s.art]}, tippen zum Wechseln`,
    onclick: () => app.aendern(z => setzeArt(z, s.id, ARTEN[(ARTEN.indexOf(s.art) + 1) % ARTEN.length])) }, ART_NAME[s.art]);

  // Normal und Aufwärmen: abhaken. Failure und PR: kein Haken, der Satz zählt, sobald die Werte drinstehen.
  const automatisch = s.art === 'failure' || s.art === 'pr';
  let gesperrt = false;
  const speichereAb = (still = false) => {
    if (s.fertig || gesperrt) return;
    if (ungueltig()) { if (!still) toast('Bitte nur Zahlen eintragen, z. B. 52,5'); return; }
    const w = lies();
    if (still && (w.kg == null || (!pr && w.wdh == null))) return; // noch nicht fertig eingetragen
    gesperrt = true;
    const vorBest = bestwert(z, s.uebungId);
    const vorRang = stufen(z, Date.now());
    const r = hakeAb(z, s.id, w);
    if (!r.ok) { gesperrt = false; toast(r.fehler); return; }
    app.speichern();
    const weiter = nachSatz(z, s.id);
    if (weiter.pause) pauseStarten(z.einstellungen.pauseSek || 120);
    app.zeige();
    if (!weiter.pause) {
      toast(`Supersatz: weiter mit ${uebung(z, weiter.weiter)?.name || 'der nächsten Übung'}`);
      document.getElementById('u-' + weiter.weiter)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const nachRang = stufen(z, Date.now());
    const aufstiege = Object.keys(nachRang).filter(m => vorRang[m] && nachRang[m].rang > vorRang[m].rang)
      .map(m => ({ muskel: m, alt: vorRang[m].rang, neu: nachRang[m].rang }));
    if (r.neuerBestwert || aufstiege.length) {
      const wdhMass = u?.massstab === 'wiederholungen' || (u?.geraet === 'koerpergewicht' && !(s.kg > 0) && !koerpergewichtBekannt(z));
      feiern({ aufstiege, bestwert: r.neuerBestwert ? { name: u?.name || s.uebungId, kg: s.kg, wdh: s.wdh,
        plus: leistung(z, s) - vorBest, einheit: wdhMass ? 'Wdh.' : 'kg' } : null });
    }
  };
  if (automatisch && !s.fertig) { kgFeld.addEventListener('change', () => speichereAb(true)); wdhFeld.addEventListener('change', () => speichereAb(true)); }

  const haken = el('button', { class: 'haken' + (s.fertig ? ' an' : ''), 'aria-pressed': s.fertig ? 'true' : 'false', 'aria-label': s.fertig ? 'Abgehakt' : 'Satz abhaken',
    onclick: () => speichereAb() }, '✓');

  const loeschen = el('button', { class: 'mini leise', 'aria-label': 'Satz löschen', onclick: () => {
    if (s.fertig && !confirm('Satz löschen?')) return;
    app.aendern(z => loescheSatz(z, s.id));
  } }, '✕');

  return el('div', { class: 'satz' + (s.fertig ? ' fertig' : '') + (s.bestwert ? ' bestwert' : '') },
    artKnopf,
    el('label', { class: 'eingabe' }, kgFeld, el('span', { class: 'einheit' }, u?.geraet === 'koerpergewicht' ? '+kg' : 'kg')),
    pr ? el('span', { class: 'leise klein prwdh' }, '1 Wdh.') : el('label', { class: 'eingabe' }, wdhFeld, el('span', { class: 'einheit' }, 'Wdh')),
    automatisch ? loeschen : haken);
}

const koerpergewichtBekannt = z => Object.keys(z.gewichte || {}).length > 0;

function dauerText(tr) {
  const min = Math.max(0, Math.floor((Date.now() - tr.start) / 60000));
  return `seit ${min} Min. · ${new Date(tr.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
}

/* ---------- Pausentimer: rechnet mit der Uhrzeit, stimmt also auch nach dem Entsperren ---------- */
let ton = null;
export function tickPause(app, sofort = false) {
  const box = document.getElementById('pause');
  const tr = laufendesTraining(app.z);
  const dauer = document.getElementById('dauer');
  if (dauer && tr) dauer.textContent = dauerText(tr);
  const p = pauseLesen();
  if (!box) return;
  if (!p || !tr) { box.hidden = true; return; }
  const rest = Math.round((p.ende - Date.now()) / 1000);
  if (rest <= -60) { pauseStoppen(); box.hidden = true; return; }
  box.hidden = false;
  box.classList.toggle('vorbei', rest <= 0);
  const r = Math.abs(rest);
  document.getElementById('pausezeit').textContent = (rest < 0 ? '+' : '') + `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
  if (rest <= 0 && !p.gemeldet) { pauseMelden(); piep(); }
}
function piep() {
  try {
    navigator.vibrate?.([200, 100, 200]);
    ton = ton || new (window.AudioContext || window.webkitAudioContext)();
    for (const [i, f] of [[0, 880], [0.25, 880], [0.5, 1320]]) {
      const o = ton.createOscillator(), g = ton.createGain();
      o.frequency.value = f; o.connect(g); g.connect(ton.destination);
      g.gain.setValueAtTime(0.25, ton.currentTime + i); g.gain.exponentialRampToValueAtTime(0.001, ton.currentTime + i + 0.2);
      o.start(ton.currentTime + i); o.stop(ton.currentTime + i + 0.22);
    }
  } catch { /* ohne Ton weiter */ }
}
// iOS erlaubt Ton erst nach einer Berührung: beim ersten Tippen freischalten.
document.addEventListener('pointerdown', () => {
  try { ton = ton || new (window.AudioContext || window.webkitAudioContext)(); ton.resume?.(); } catch {}
}, { once: true });

/* Zusammenfassung nach dem Training */
function zusammenfassung(z, tr) {
  const saetze = Object.values(z.saetze).filter(s => s.trainingId === tr.id && s.fertig && !s.geloescht);
  const arbeit = saetze.filter(s => s.art !== 'aufwaermen');
  const volumen = arbeit.reduce((n, s) => n + (s.kg > 0 ? s.kg * s.wdh : 0), 0);
  const prs = saetze.filter(s => s.bestwert);
  const min = Math.round((tr.ende - tr.start) / 60000);
  const kachel = (wert, name) => el('div', { class: 'kachel' }, el('strong', {}, wert), el('span', { class: 'leise klein' }, name));
  return el('section', { class: 'karte gross geschafft' },
    el('div', { class: 'zeile' }, el('h2', {}, `${tr.name} geschafft 💪`),
      el('button', { class: 'mini leise', 'aria-label': 'Schließen', onclick: e => { letztesFertig = null; e.target.closest('section').remove(); } }, '✕')),
    el('div', { class: 'kacheln' }, kachel(`${min} Min.`, 'Dauer'), kachel(String(arbeit.length), 'Arbeitssätze'),
      kachel(`${kgText(Math.round(volumen))} kg`, 'bewegt'), kachel(String(prs.length), 'Bestwerte')),
    prs.length ? el('ul', { class: 'klein' }, prs.map(s => el('li', {}, `🏆 ${uebung(z, s.uebungId)?.name}: ${kgText(s.kg)} kg × ${s.wdh}`))) : null);
}
