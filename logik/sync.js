import { neuerZustand } from './speicher.js';

/* ---------- Zusammenführen: pro Eintrag gewinnt die neuere Änderung (t) ---------- */
const jt = x => JSON.stringify(x ?? null);
function neuer(x, y) {
  if (!x) return y; if (!y) return x;
  const tx = x.t || 0, ty = y.t || 0;
  if (tx !== ty) return tx > ty ? x : y;
  return jt(x) >= jt(y) ? x : y; // Gleichstand: feste Regel, damit beide Geräte dasselbe Ergebnis haben
}
function karte(a = {}, b = {}) {
  const out = {};
  for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) out[k] = neuer(a[k], b[k]);
  return out;
}
const abendEintrag = v => (v === true ? { an: true, t: 0 } : v);
function abend(a = {}, b = {}) {
  const norm = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, abendEintrag(v)]));
  return karte(norm(a), norm(b));
}

export function fuehreZusammen(a, b) {
  const leer = neuerZustand();
  a = { ...leer, ...a }; b = { ...leer, ...b };
  return {
    saetze: karte(a.saetze, b.saetze),
    trainings: karte(a.trainings, b.trainings),
    eigene: karte(a.eigene, b.eigene),
    notizen: karte(a.notizen, b.notizen),
    gewichte: karte(a.gewichte, b.gewichte),
    abend: abend(a.abend, b.abend),
    plan: neuer(a.plan, b.plan),
    einstellungen: neuer(a.einstellungen, b.einstellungen),
  };
}

/* ---------- Supabase: Anmeldung und Abgleich (gleiches Projekt und Konto wie Avanti Italiano) ---------- */
const AUTH_KEY = 'gym.auth';

function fehlerText(d) {
  const m = d?.error_description || d?.msg || d?.message || d?.error || 'Unbekannter Fehler';
  if (/invalid login/i.test(m)) return 'E-Mail oder Passwort falsch.';
  if (/not confirmed/i.test(m)) return 'E-Mail noch nicht bestätigt. Schau in dein Postfach.';
  if (/relation .* does not exist|gym_stand/i.test(m)) return 'Die Tabelle gym_stand fehlt noch in Supabase.';
  return m;
}

export function erstelleSync({ url, key }, { holen, setzen, nachher }) {
  url = (url || '').replace(/\/+$/, '');
  const eingerichtet = !!(url && key);
  let auth = null;
  try { auth = JSON.parse(localStorage.getItem(AUTH_KEY)); } catch { auth = null; }
  let status = auth ? 'bereit' : 'aus', fehler = '', laeuft = false, nochmal = false, timer = null;
  let zuletzt = Number(localStorage.getItem('gym.syncZeit')) || 0;
  const beobachter = new Set();
  const melden = () => beobachter.forEach(f => f());

  function merkeAuth(d) {
    auth = { access_token: d.access_token, refresh_token: d.refresh_token, ablauf: Date.now() + (d.expires_in || 3600) * 1000,
      user: { id: d.user.id, email: d.user.email } };
    localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  }
  async function authRuf(pfad, body) {
    const r = await fetch(`${url}/auth/v1/${pfad}`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(fehlerText(d));
    return d;
  }
  async function token() {
    if (!auth) return null;
    if (Date.now() > auth.ablauf - 60000) {
      try { merkeAuth(await authRuf('token?grant_type=refresh_token', { refresh_token: auth.refresh_token })); }
      catch { abmelden(); throw new Error('Anmeldung abgelaufen. Bitte neu anmelden.'); }
    }
    return auth.access_token;
  }
  async function anmelden(email, passwort) {
    merkeAuth(await authRuf('token?grant_type=password', { email, password: passwort }));
    status = 'bereit'; fehler = ''; await jetzt();
  }
  function abmelden() { auth = null; localStorage.removeItem(AUTH_KEY); status = 'aus'; melden(); }

  async function jetzt() {
    if (!eingerichtet || !auth) return;
    if (!navigator.onLine) { status = 'offline'; melden(); return; }
    if (laeuft) { nochmal = true; return; }
    laeuft = true; status = 'laeuft'; melden();
    try {
      for (let versuch = 0; versuch < 4; versuch++) {
        const h = { apikey: key, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' };
        const r = await fetch(`${url}/rest/v1/gym_stand?select=data,updated_at`, { headers: h });
        if (!r.ok) throw new Error(fehlerText(await r.json().catch(() => ({}))));
        const zeilen = await r.json();
        const fern = zeilen[0];
        const zusammen = fern ? fuehreZusammen(holen(), fern.data) : holen();
        setzen(zusammen);
        const neu = new Date().toISOString();
        let w;
        if (fern) {
          // Nur schreiben, wenn seit dem Lesen niemand anders geschrieben hat.
          w = await fetch(`${url}/rest/v1/gym_stand?user_id=eq.${auth.user.id}&updated_at=eq.${encodeURIComponent(fern.updated_at)}`, {
            method: 'PATCH', headers: { ...h, Prefer: 'return=representation' }, body: JSON.stringify({ data: zusammen, updated_at: neu }) });
          if (!w.ok) throw new Error(fehlerText(await w.json().catch(() => ({}))));
          if ((await w.json()).length === 0) continue; // anderes Gerät war schneller: neu lesen
        } else {
          w = await fetch(`${url}/rest/v1/gym_stand`, { method: 'POST', headers: { ...h, Prefer: 'return=minimal' },
            body: JSON.stringify({ user_id: auth.user.id, data: zusammen, updated_at: neu }) });
          if (w.status === 409) continue;
          if (!w.ok) throw new Error(fehlerText(await w.json().catch(() => ({}))));
        }
        zuletzt = Date.now(); localStorage.setItem('gym.syncZeit', String(zuletzt));
        status = 'ok'; fehler = '';
        nachher?.();
        return;
      }
      throw new Error('Andere Geräte schreiben gerade, versuche es gleich nochmal.');
    } catch (e) {
      status = auth ? 'fehler' : 'aus'; fehler = e.message || String(e);
    } finally {
      laeuft = false; melden();
      if (nochmal) { nochmal = false; bald(500); }
    }
  }
  function bald(ms = 2500) { if (!eingerichtet || !auth) return; clearTimeout(timer); timer = setTimeout(jetzt, ms); }
  function info() {
    if (!eingerichtet) return 'Sync ist nicht eingerichtet.';
    if (!auth) return 'Nicht angemeldet: Deine Daten bleiben nur auf diesem Gerät.';
    if (status === 'laeuft') return 'Synchronisiere …';
    if (status === 'fehler') return 'Fehler: ' + fehler;
    if (status === 'offline') return 'Offline: wird synchronisiert, sobald du wieder online bist.';
    return zuletzt ? 'Synchronisiert ' + new Date(zuletzt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : 'Angemeldet.';
  }
  return { eingerichtet, anmelden, abmelden, jetzt, bald, info, status: () => status, nutzer: () => auth?.user || null,
    beobachte: f => { beobachter.add(f); return () => beobachter.delete(f); } };
}
