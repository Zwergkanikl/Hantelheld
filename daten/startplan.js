// Pauls Trainingsplan, aus „Trainingsplan Push Pull Arme Beine Brust-Rücken“ (Vault, 16.12.2026).
// aufw = Aufwärmsätze, arbeit = Arbeitssätze. wochentag: 1 = Montag … 7 = Sonntag.
const u = (id, aufw, arbeit, notiz = '') => ({ id, aufw, arbeit, notiz });
const VV = '1–2 Wdh. vor dem Versagen aufhören';

export const STARTPLAN = [
  { id: 'push', name: 'Push', wochentag: 1, uebungen: [
    u('schraegbank', 1, 2),
    u('dips', 1, 2, VV + ' · ab 10 sauberen Wdh. Zusatzgewicht'),
    u('butterfly', 1, 2),
    u('seitheben', 0, 3, 'leicht, ohne Schwung, 10–15 Wdh.'),
    u('reverse-butterfly', 1, 2),
    u('stirndruecken', 1, 2, 'Skull Crushers · ' + VV),
  ]},
  { id: 'pull', name: 'Pull', wochentag: 2, uebungen: [
    u('latzug', 1, 2, 'weiter Griff'),
    u('rudern-eng', 1, 2),
    u('ueberzuege-kabel', 1, 2, 'Start über Kopfhöhe'),
    u('preacher-curls', 1, 2),
    u('hammer-curls', 1, 2),
  ]},
  { id: 'arme', name: 'Arme', wochentag: 3, uebungen: [
    u('preacher-curls', 1, 2, 'Bizeps noch müde vom Pull-Tag? Mit Trizeps anfangen.'),
    u('trizeps-ueberkopf-kabel', 1, 2, 'Skull Crushers gehen auch (dann ' + VV + ')'),
    u('hammer-curls', 1, 2),
    u('trizepsdruecken', 1, 2),
    u('seitheben', 0, 3, 'leicht, ohne Schwung, 10–15 Wdh.'),
    u('reverse-butterfly', 1, 2),
  ]},
  { id: 'beine', name: 'Beine', wochentag: 5, uebungen: [
    u('beinpresse', 1, 3, 'normale Fußstellung · unterer Rücken bleibt an der Lehne'),
    u('beinpresse-einbeinig', 0, 3, '3 Sätze pro Bein · Gesäß, entlastet den Rücken'),
    u('beinstrecker', 0, 3),
    u('beinbeuger-sitzend', 0, 3),
    u('abduktoren', 1, 2),
    u('adduktoren', 1, 2),
    u('wadenheben-stehend', 0, 3),
    u('kabel-crunch', 0, 3, '10–15 Wdh.'),
  ]},
  { id: 'brust-ruecken', name: 'Brust/Rücken', wochentag: 6, uebungen: [
    u('klimmzuege', 1, 2),
    u('dips', 1, 2, VV),
    u('rudern-breit', 1, 2),
    u('butterfly', 1, 2),
    u('hyperextensions', 1, 2, 'Rückenstrecker: ohne Zusatzgewicht, nicht überstrecken'),
  ]},
];

export const ABEND = { name: 'Planks', text: '3 × 30 Sekunden, langsam steigern. Ab etwa 60 s lieber Seitstütz.' };

export const STEIGERUNG = [
  'In beiden Arbeitssätzen 10 Wdh. geschafft: nächstes Mal mehr Gewicht, wieder bei 6–8 Wdh. starten.',
  'Bis zum Versagen nur bei Maschinen, Kabel und Curls.',
];
