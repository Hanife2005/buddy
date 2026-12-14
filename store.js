// Buddy – Datenhaltung. Alles bleibt im Browser dieses Geräts (localStorage).

const DATEN_KEY = 'buddy.daten.v1';
const SCHLUESSEL_KEY = 'buddy.apikey';

// Texte der Rollen (Name, Beschreibung) stehen mehrsprachig in i18n.js.
// `label` hier ist die deutsche Bezeichnung für die Anweisungen an die KI.
export const ROLLEN = {
  coach: { label: 'Coach', standardName: 'Clara', stimme: 'Kore', farbe: '#1f6f5c' },
  plaudern: { label: 'Plauderpartner', standardName: 'Anna', stimme: 'Leda', farbe: '#9b4f96' },
  vertraut: { label: 'Vertraute Zuhörerin', standardName: 'Leyla', stimme: 'Aoede', farbe: '#b5654a' },
  bewerbung: { label: 'Bewerbungstrainer', standardName: 'Jonas', stimme: 'Orus', farbe: '#2e7d32', suche: true },
  sport: { label: 'Sportbuddy', standardName: 'Max', stimme: 'Puck', farbe: '#d9662b' },
  reise: { label: 'Reisebuddy', standardName: 'Lina', stimme: 'Zephyr', farbe: '#2a6fb0', suche: true },
  denken: { label: 'Denkpartner', standardName: 'Theo', stimme: 'Charon', farbe: '#5b5bd6', suche: true },
  marketing: { label: 'Marketing-Buddy', standardName: 'Richard', stimme: 'Orus', farbe: '#c2185b', arbeit: true, suche: true },
  recruiting: { label: 'Recruiting-Buddy', standardName: 'Ela', stimme: 'Zephyr', farbe: '#00897b', arbeit: true, suche: true },
  chef: { label: 'CEO-Sparring', standardName: 'Paul', stimme: 'Charon', farbe: '#37474f', arbeit: true, suche: true },
  it: { label: 'IT-Buddy', standardName: 'Kiril', stimme: 'Fenrir', farbe: '#6d4c41', arbeit: true, suche: true },
  eigene: { label: 'Eigene Rolle', standardName: 'Sam', stimme: 'Kore', farbe: '#757575' },
};

export const STIMMEN = [
  { id: 'Kore', g: 'w' },
  { id: 'Aoede', g: 'w' },
  { id: 'Leda', g: 'w' },
  { id: 'Zephyr', g: 'w' },
  { id: 'Puck', g: 'm' },
  { id: 'Charon', g: 'm' },
  { id: 'Fenrir', g: 'm' },
  { id: 'Orus', g: 'm' },
];

// Sprachen, in denen ein Buddy sprechen kann (Name in der jeweiligen Sprache).
export const BUDDY_SPRACHEN = {
  de: 'Deutsch',
  en: 'English',
  tr: 'Türkçe',
  fr: 'Français',
};

export const STANDARD_LIVE_MODELLE = ['gemini-4-live', 'gemini-3.8-live'];
export const STANDARD_CHAT_MODELLE = ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
export const STANDARD_TEXT_MODELLE = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-flash-latest'];

export function neueId() {
  return Math.random().toString(36).slice(2, 9);
}

export function leereDaten() {
  return {
    version: 2,
    nutzer: null,
    buddies: [],
    fakten: [],
    gespraeche: [],
    nachrichten: [],
    technik: {
      liveModell: STANDARD_LIVE_MODELLE[0],
      chatModell: '',
      textModell: '',
      unterbrechen: true,
      untertitel: true,
    },
  };
}

function vervollstaendigen(d) {
  const leer = leereDaten();
  const out = { ...leer, ...d };
  out.technik = { ...leer.technik, ...(d.technik || {}) };
  // Version 1 hatte 3.8 als Standard – auf das neue Modell umstellen (mit automatischem Rückfall).
  if (!d.version || d.version < 2) {
    if (out.technik.liveModell === 'gemini-3.8-live') out.technik.liveModell = STANDARD_LIVE_MODELLE[0];
  }
  out.buddies = (Array.isArray(d.buddies) ? d.buddies : []).map((b) =>
    b.internet === undefined ? { ...b, internet: !!(ROLLEN[b.rolle] && ROLLEN[b.rolle].suche) } : b,
  );
  out.fakten = Array.isArray(d.fakten) ? d.fakten : [];
  out.gespraeche = Array.isArray(d.gespraeche) ? d.gespraeche : [];
  out.nachrichten = Array.isArray(d.nachrichten) ? d.nachrichten : [];
  // Alte Anrufe als Einträge im Chat anzeigen.
  if (!d.version || d.version < 2) {
    for (const g of out.gespraeche) {
      if (g.typ === 'chat') continue;
      if (!out.nachrichten.some((n) => n.gespraechId === g.id)) {
        out.nachrichten.push({ id: neueId(), buddyId: g.buddyId, von: 'system', typ: 'anruf', gespraechId: g.id, zeit: g.start });
      }
    }
    out.nachrichten.sort((a, b) => a.zeit - b.zeit);
  }
  if (out.nutzer && !out.nutzer.uiSprache) out.nutzer.uiSprache = 'de';
  out.version = 2;
  return out;
}

export function laden() {
  try {
    const roh = localStorage.getItem(DATEN_KEY);
    if (!roh) return null;
    return vervollstaendigen(JSON.parse(roh));
  } catch (e) {
    console.error('Laden fehlgeschlagen', e);
    return null;
  }
}

export function speichern(daten) {
  // Alte Wortprotokolle von Anrufen kürzen, damit der Speicher nicht vollläuft.
  const MAX_PROTOKOLLE = 15;
  let mitProtokoll = 0;
  for (const g of [...daten.gespraeche].sort((a, b) => b.start - a.start)) {
    if (g.transkript && g.transkript.length) {
      mitProtokoll++;
      if (mitProtokoll > MAX_PROTOKOLLE && g.zusammenfassung) g.transkript = [];
    }
  }
  // Chatverlauf pro Buddy begrenzen.
  const MAX_PRO_BUDDY = 400;
  const zaehler = {};
  for (let i = daten.nachrichten.length - 1; i >= 0; i--) {
    const n = daten.nachrichten[i];
    zaehler[n.buddyId] = (zaehler[n.buddyId] || 0) + 1;
    if (zaehler[n.buddyId] > MAX_PRO_BUDDY) daten.nachrichten.splice(i, 1);
  }
  try {
    localStorage.setItem(DATEN_KEY, JSON.stringify(daten));
    return true;
  } catch (e) {
    console.error('Speichern fehlgeschlagen', e);
    return false;
  }
}

export function getApiKey() {
  try {
    return localStorage.getItem(SCHLUESSEL_KEY) || '';
  } catch {
    return '';
  }
}

export function setApiKey(k) {
  localStorage.setItem(SCHLUESSEL_KEY, (k || '').trim());
}

export function allesLoeschen() {
  localStorage.removeItem(DATEN_KEY);
  localStorage.removeItem(SCHLUESSEL_KEY);
}

// Sicherung ohne den Schlüssel – der gehört nicht in eine Datei, die man herumschickt.
export function exportJson(daten) {
  return JSON.stringify({ app: 'buddy', exportiert: new Date().toISOString(), daten }, null, 2);
}

export function importJson(text) {
  const obj = JSON.parse(text);
  const d = obj && obj.app === 'buddy' ? obj.daten : obj;
  if (!d || typeof d !== 'object' || !Array.isArray(d.buddies)) {
    throw new Error('keine Buddy-Sicherung');
  }
  return vervollstaendigen(d);
}

// Lokales Datum als JJJJ-MM-TT (nicht UTC, sonst springt der Tag um Mitternacht falsch).
export function tagSchluessel(datum = new Date()) {
  const d = new Date(datum);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const t = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${t}`;
}

// Pro Tag zählt die zuletzt abgegebene Bewertung.
export function bewertungenProTag(daten) {
  const proTag = {};
  const sortiert = [...daten.gespraeche].sort((a, b) => a.start - b.start);
  for (const g of sortiert) {
    if (g.bewertung) proTag[tagSchluessel(g.start)] = g.bewertung;
  }
  return proTag;
}
