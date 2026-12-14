// Buddy – Zusammenfassung nach dem Gespräch (Text-Modell über die normale Gemini-API).

const STANDARD_REST = 'https://generativelanguage.googleapis.com/v1beta/models/';

function restAdresse() {
  try {
    return localStorage.getItem('buddy.debug.rest') || STANDARD_REST;
  } catch {
    return STANDARD_REST;
  }
}

function istModellFehler(text, status) {
  return status === 404 || /model|not found|not supported/i.test(text || '');
}

// Probiert die Modelle der Reihe nach, bis eines antwortet.
export async function textAnfrage(apiKey, modelle, prompt) {
  let letzterFehler = 'Kein Text-Modell verfügbar.';
  for (const modell of modelle) {
    let antwort;
    try {
      antwort = await fetch(`${restAdresse()}${modell}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
        }),
      });
    } catch (e) {
      throw new Error('err_offline');
    }
    const json = await antwort.json().catch(() => ({}));
    if (!antwort.ok) {
      letzterFehler = (json.error && json.error.message) || `HTTP ${antwort.status}`;
      if (istModellFehler(letzterFehler, antwort.status)) continue;
      throw new Error(fehlerSchluessel(antwort.status, letzterFehler));
    }
    return { modell, text: antwortText(json) };
  }
  throw new Error(letzterFehler);
}

function fehlerSchluessel(status, text) {
  if (status === 429 || /quota|RESOURCE_EXHAUSTED/i.test(text)) return 'err_quota';
  if (status === 401 || status === 403 || /api[ _-]?key|API_KEY/i.test(text)) return 'err_key';
  return text;
}

function antwortText(json) {
  const kandidat = json.candidates && json.candidates[0];
  const teile = (kandidat && kandidat.content && kandidat.content.parts) || [];
  return teile
    .filter((p) => !p.thought)
    .map((p) => p.text || '')
    .join('')
    .trim();
}

// Chat-Verlauf in das Format der Gemini-API bringen. Aufeinanderfolgende Nachrichten
// derselben Seite werden zusammengefasst, und der Verlauf beginnt immer mit dem Nutzer.
export function chatInhalte(verlauf) {
  const inhalte = [];
  for (const v of verlauf) {
    const rolle = v.rolle === 'model' ? 'model' : 'user';
    const letzte = inhalte[inhalte.length - 1];
    if (letzte && letzte.role === rolle) letzte.parts[0].text += '\n' + v.text;
    else inhalte.push({ role: rolle, parts: [{ text: v.text }] });
  }
  if (inhalte.length && inhalte[0].role === 'model') inhalte.unshift({ role: 'user', parts: [{ text: '(Chat beginnt)' }] });
  return inhalte;
}

// Antwort im Chat: probiert die Modelle der Reihe nach; lehnt Google die Suche ab, ohne Suche.
export async function chatAntwort({ apiKey, modelle, systemText, verlauf, suche }) {
  let letzterFehler = 'Kein Chat-Modell verfügbar.';
  const inhalte = chatInhalte(verlauf);
  for (const modell of modelle) {
    for (const mitSuche of suche ? [true, false] : [false]) {
      const body = {
        systemInstruction: { parts: [{ text: systemText }] },
        contents: inhalte,
        generationConfig: { temperature: 0.9, maxOutputTokens: 1200 },
      };
      if (mitSuche) body.tools = [{ googleSearch: {} }];
      let antwort;
      try {
        antwort = await fetch(`${restAdresse()}${modell}:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      } catch (e) {
        throw new Error('err_offline');
      }
      const json = await antwort.json().catch(() => ({}));
      if (antwort.ok) {
        const text = antwortText(json);
        if (text) return { modell, text, suche: mitSuche };
        letzterFehler = 'leere Antwort';
        break;
      }
      letzterFehler = (json.error && json.error.message) || `HTTP ${antwort.status}`;
      if (mitSuche && antwort.status === 400 && /tool|search|grounding/i.test(letzterFehler)) continue;
      if (istModellFehler(letzterFehler, antwort.status)) break;
      throw new Error(fehlerSchluessel(antwort.status, letzterFehler));
    }
  }
  throw new Error(letzterFehler);
}

export function jsonAusText(text) {
  let t = (text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a >= 0 && b > a) t = t.slice(a, b + 1);
  return JSON.parse(t);
}

export function ergebnisBereinigen(roh) {
  const liste = (x) => (Array.isArray(x) ? x : []);
  return {
    zusammenfassung: String(roh.zusammenfassung || '').trim(),
    neueFakten: liste(roh.neue_fakten).map((s) => String(s).trim()).filter(Boolean).slice(0, 5),
    veralteteFakten: liste(roh.veraltete_fakten).map((s) => String(s).trim()).filter(Boolean),
    mitnehmen: liste(roh.mitnehmen)
      .map((m) =>
        typeof m === 'string'
          ? { gedanke: m.trim(), nachpruefen: '' }
          : { gedanke: String(m.gedanke || '').trim(), nachpruefen: String(m.nachpruefen || '').trim() },
      )
      .filter((m) => m.gedanke)
      .slice(0, 3),
  };
}

// Übernimmt neue Fakten ins Gedächtnis und entfernt überholte.
export function faktenAktualisieren(daten, ergebnis, gespraechId) {
  const weg = new Set(ergebnis.veralteteFakten.map((s) => s.toLowerCase()));
  daten.fakten = daten.fakten.filter((f) => !weg.has(f.text.toLowerCase()));
  const vorhanden = new Set(daten.fakten.map((f) => f.text.toLowerCase()));
  for (const text of ergebnis.neueFakten) {
    if (!vorhanden.has(text.toLowerCase())) {
      daten.fakten.push({ text, seit: Date.now(), quelle: gespraechId });
      vorhanden.add(text.toLowerCase());
    }
  }
  if (daten.fakten.length > 80) daten.fakten = daten.fakten.slice(-80);
}
