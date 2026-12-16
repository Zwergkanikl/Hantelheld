import { lade, speichere } from './logik/speicher.js';
import { laufendesTraining } from './logik/training.js';
import { zeigeTraining, tickPause } from './ansicht/training.js';
import { zeigeKoerper } from './ansicht/koerper.js';
import { zeigeVerlauf } from './ansicht/verlauf.js';
import { zeigeEinstellungen, zeigeEinrichtung } from './ansicht/einstellungen.js';

export const VERSION = '0.1';

const app = {
  z: lade(),
  bereich: localStorage.getItem('gym.bereich') || 'training',
  speichern() { speichere(this.z); },
  aendern(fn) { fn(this.z); this.speichern(); this.zeige(); },
  zeige() {
    const main = document.getElementById('inhalt');
    const scroll = window.scrollY;
    const gleicherBereich = main.dataset.bereich === this.bereich;
    main.replaceChildren();
    main.dataset.bereich = this.bereich;
    if (!this.z.einstellungen.eingerichtet) { zeigeEinrichtung(main, this); markiere(null); return; }
    ({ training: zeigeTraining, koerper: zeigeKoerper, verlauf: zeigeVerlauf, einstellungen: zeigeEinstellungen })[this.bereich](main, this);
    markiere(this.bereich);
    if (gleicherBereich) window.scrollTo(0, scroll);
    bildschirmAn(this);
  },
  wechsle(b) { this.bereich = b; localStorage.setItem('gym.bereich', b); this.zeige(); window.scrollTo(0, 0); },
};

function markiere(b) {
  document.getElementById('leiste').hidden = !b;
  for (const k of document.querySelectorAll('#leiste button')) k.classList.toggle('aktiv', k.dataset.bereich === b);
}
for (const k of document.querySelectorAll('#leiste button')) k.addEventListener('click', () => app.wechsle(k.dataset.bereich));

// Bildschirm während des Trainings anlassen, soweit das Gerät es erlaubt.
let sperre = null;
async function bildschirmAn(a) {
  const laeuft = !!laufendesTraining(a.z);
  try {
    if (laeuft && !sperre && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      sperre = await navigator.wakeLock.request('screen');
      sperre.addEventListener('release', () => { sperre = null; });
    } else if (!laeuft && sperre) { await sperre.release(); sperre = null; }
  } catch { sperre = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { app.z = lade(); app.zeige(); } });
window.addEventListener('storage', e => { if (e.key === 'gym.zustand') { app.z = lade(); app.zeige(); } });
setInterval(() => tickPause(app), 250);

app.zeige();
window.gymApp = app;

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
