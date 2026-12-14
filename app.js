// Buddy – Oberfläche und Ablauf (Version 2: Chat wie WhatsApp + Anrufe).

import {
  ROLLEN,
  STIMMEN,
  BUDDY_SPRACHEN,
  STANDARD_LIVE_MODELLE,
  STANDARD_CHAT_MODELLE,
  STANDARD_TEXT_MODELLE,
  laden,
  speichern,
  leereDaten,
  neueId,
  getApiKey,
  setApiKey,
  allesLoeschen,
  exportJson,
  importJson,
  tagSchluessel,
  bewertungenProTag,
} from './store.js?v=6';
import { systemPrompt, begruessung, zusammenfassungPrompt, effektivesTempo } from './prompt.js?v=6';
import { LiveAnruf, verbindungTesten } from './live.js?v=6';
import { textAnfrage, chatAntwort, jsonAusText, ergebnisBereinigen, faktenAktualisieren } from './summary.js?v=6';
import { t, tIn, setSprache, aktuelleSprache, erkannteSprache, rolleText, rolleTextIn, datumsFormat, UI_SPRACHEN } from './i18n.js?v=6';

const VERSION = '2.1';
let daten = laden() || leereDaten();
const app = document.getElementById('app');
let ansicht = { name: 'chats' };
let anruf = null;
let anrufTimer = null;
let klingel = null;
let klingelTimeout = null;
const tippt = {};
let gedaechtnisLaeuft = false;

setSprache((daten.nutzer && daten.nutzer.uiSprache) || erkannteSprache());

// ---------- Hilfsfunktionen ----------

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function absatz(s) {
  return esc(s).replace(/\n/g, '<br>');
}

function sichern() {
  if (!speichern(daten)) toast(t('speichern_fehler'));
}

function buddy(id) {
  return daten.buddies.find((b) => b.id === id);
}

function gespraech(id) {
  return daten.gespraeche.find((g) => g.id === id);
}

function fehlerAnzeige(f) {
  if (!f) return '';
  if (typeof f === 'object') return t(f.key, f);
  if (String(f).startsWith('err_')) return t(f);
  return String(f);
}

function toast(text) {
  const alt = document.querySelector('.toast');
  if (alt) alt.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

function avatar(b, groesse) {
  const r = ROLLEN[b.rolle] || ROLLEN.coach;
  return `<div class="avatar ${groesse || ''}" style="background:${r.farbe}">${esc((b.name || '?').charAt(0).toUpperCase())}</div>`;
}

function dauerText(sek) {
  const m = Math.floor(sek / 60);
  const s = String(sek % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function uhrzeit(ts) {
  return new Date(ts).toLocaleTimeString(datumsFormat(), { hour: '2-digit', minute: '2-digit' });
}

function tagLabel(ts) {
  const heute = tagSchluessel();
  const g = new Date();
  g.setDate(g.getDate() - 1);
  const k = tagSchluessel(ts);
  if (k === heute) return t('heute');
  if (k === tagSchluessel(g)) return t('gestern');
  return new Date(ts).toLocaleDateString(datumsFormat(), { weekday: 'long', day: 'numeric', month: 'long' });
}

function listenZeit(ts) {
  return tagSchluessel(ts) === tagSchluessel() ? uhrzeit(ts) : new Date(ts).toLocaleDateString(datumsFormat(), { day: 'numeric', month: 'numeric' });
}

function anrufLink(b) {
  const pfad = location.pathname.replace(/index\.html$/, '');
  return `${location.origin}${pfad}?anruf=${b.id}`;
}

function optionen(obj, aktiv) {
  return Object.entries(obj)
    .map(([k, v]) => `<option value="${esc(k)}" ${k === aktiv ? 'selected' : ''}>${esc(v)}</option>`)
    .join('');
}

function nachrichtenVon(buddyId) {
  return daten.nachrichten.filter((n) => n.buddyId === buddyId);
}

function letzteAktivitaet(b) {
  const n = nachrichtenVon(b.id);
  return n.length ? n[n.length - 1].zeit : b.erstellt || 0;
}

function ungelesen(b) {
  return nachrichtenVon(b.id).filter((n) => n.von === 'buddy' && n.zeit > (b.gelesenBis || 0)).length;
}

function nachrichtNeu(buddyId, felder) {
  const n = { id: neueId(), buddyId, zeit: Date.now(), ...felder };
  daten.nachrichten.push(n);
  return n;
}

function grussText(b) {
  const sprache = b.sprache || aktuelleSprache();
  const art = b.anrede === 'sie' ? 'sie' : 'du';
  const key = b.rolle === 'vertraut' ? `vertraut_${art}` : `gruss_${art}`;
  return tIn(sprache, key, { n: (daten.nutzer && daten.nutzer.name) || '', b: b.name, label: rolleTextIn(sprache, b.rolle) });
}

const BEWERTUNGEN = ['gut', 'mittel', 'schlecht'];

// ---------- Navigation ----------

function zeige(neu) {
  const vorher = ansicht;
  if (vorher.name === 'chat' && (neu.name !== 'chat' || neu.id !== vorher.id)) {
    const b = buddy(vorher.id);
    if (b) chatGedaechtnis(b, 4);
  }
  ansicht = neu;
  render();
  window.scrollTo(0, 0);
}

function render() {
  const v = ansicht.name;
  document.body.dataset.ansicht = v;
  const ansichten = {
    willkommen: vWillkommen,
    chats: vChats,
    chat: vChat,
    buddy: vBuddyBearbeiten,
    klingeln: vKlingeln,
    anruf: vAnruf,
    gedaechtnis: vGedaechtnis,
    einstellungen: vEinstellungen,
  };
  app.innerHTML = (ansichten[v] || vChats)();
  if (v === 'chat') {
    const b = buddy(ansicht.id);
    if (b) {
      b.gelesenBis = Date.now();
      sichern();
    }
    verlaufNachUnten();
  }
}

function kopf(titel, zurueck = 'chats', id) {
  return `<header class="kopf"><button class="zurueck" data-aktion="gehe" data-ziel="${zurueck}" ${id ? `data-id="${id}"` : ''} aria-label="${t('zurueck')}">‹</button><h1>${esc(titel)}</h1></header>`;
}

function sprachPillen(aktion) {
  return `<div class="sprach-wahl">${Object.entries(UI_SPRACHEN)
    .map(([k, v]) => `<button type="button" class="pille ${k === aktuelleSprache() ? 'aktiv' : ''}" data-aktion="${aktion}" data-wert="${k}">${esc(v)}</button>`)
    .join('')}</div>`;
}

// ---------- Ansichten ----------

const START_ROLLEN = ['plaudern', 'coach', 'vertraut', 'bewerbung', 'sport', 'reise', 'denken'];

function vWillkommen() {
  const e = ansicht.entwurf || {};
  const nu = daten.nutzer || {};
  const sp = aktuelleSprache();
  return `<main class="seite">
  ${sprachPillen('uiSpracheStart')}
  <h1 class="gross-titel">${t('willkommen_titel')}</h1>
  <p class="leise">${t('willkommen_text')}</p>
  <form id="f-willkommen" class="formular">
    <label>${t('alter_frage')}<input name="alter" type="number" required min="1" max="120" inputmode="numeric" value="${esc(e.alter || nu.alter)}">
      <small class="leise">${t('alter18_hinweis')}</small></label>
    <label>${t('name_frage')}<input name="name" required autocomplete="given-name" value="${esc(e.name || nu.name)}"></label>
    <fieldset><legend>${t('wofuer')}</legend>
      ${START_ROLLEN.map(
        (k, i) =>
          `<label class="wahl"><input type="radio" name="rolle" value="${k}" ${(e.rolle ? e.rolle === k : i === 0) ? 'checked' : ''}><span><b>${esc(rolleText(k))}</b><br><small>${esc(rolleText(k, 'beschreibung'))}</small></span></label>`,
      ).join('')}
    </fieldset>
    <fieldset><legend>${t('tempo_frage')}</legend>
      ${['normal', 'ruhig', 'langsam']
        .map((k, i) => `<label class="wahl"><input type="radio" name="tempo" value="${k}" ${(e.tempo ? e.tempo === k : i === 0) ? 'checked' : ''}><span>${t('tempo_a_' + k)}</span></label>`)
        .join('')}
    </fieldset>
    <fieldset><legend>${t('hoeren_frage')}</legend>
      <label class="wahl"><input type="radio" name="hoeren" value="gut" ${e.hoeren !== 'schlecht' ? 'checked' : ''}><span>${t('hoeren_gut')}</span></label>
      <label class="wahl"><input type="radio" name="hoeren" value="schlecht" ${e.hoeren === 'schlecht' ? 'checked' : ''}><span>${t('hoeren_schlecht')}</span></label>
    </fieldset>
    <label>${t('buddy_sprache_frage')}<select name="sprache">${optionen(BUDDY_SPRACHEN, e.sprache || sp)}</select></label>
    <fieldset><legend>${t('anrede_frage')}</legend>
      <label class="wahl"><input type="radio" name="anrede" value="du" ${e.anrede !== 'sie' ? 'checked' : ''}><span>${t('anrede_du')}</span></label>
      <label class="wahl"><input type="radio" name="anrede" value="sie" ${e.anrede === 'sie' ? 'checked' : ''}><span>${t('anrede_sie')}</span></label>
    </fieldset>
    <label>${t('schluessel')}
      <input name="key" type="password" required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="AIza…" value="${esc(e.key || getApiKey())}">
      <small class="leise">${t('schluessel_hilfe')}</small>
    </label>
    <details class="anleitung-box">
      <summary>${t('schluessel_wie')}</summary>
      <ol>
        <li>${t('schluessel_s1')}</li>
        <li>${t('schluessel_s2')}</li>
        <li>${t('schluessel_s3')}</li>
        <li>${t('schluessel_s4')}</li>
      </ol>
    </details>
    <div class="hinweis">
      <b>${t('datenschutz_titel')}</b><br>${t('datenschutz_text')}
      <label class="wahl"><input type="checkbox" name="ok" required><span>${t('verstanden')}</span></label>
    </div>
    <button class="knopf haupt" type="submit">${t('los')}</button>
  </form>
</main>`;
}

function vChats() {
  const sortiert = [...daten.buddies].sort((a, b) => letzteAktivitaet(b) - letzteAktivitaet(a));
  const proTag = bewertungenProTag(daten);
  const punkte = [];
  const z = { gut: 0, mittel: 0, schlecht: 0 };
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const w = proTag[tagSchluessel(d)];
    if (w) z[w]++;
    if (i < 14) punkte.push(`<span class="punkt ${w || 'leer'}" title="${d.toLocaleDateString(datumsFormat())}"></span>`);
  }
  const bewertet = z.gut + z.mittel + z.schlecht;

  return `<main class="seite chats">
  <header class="app-kopf"><h1>${t('chats_titel')}</h1><button class="icon-knopf" data-aktion="gehe" data-ziel="einstellungen" aria-label="${t('einstellungen')}">⚙️</button></header>
  <ul class="chat-liste">
    ${sortiert
      .map((b) => {
        const n = nachrichtenVon(b.id);
        const letzte = n[n.length - 1];
        let vorschau = t('noch_nichts');
        if (letzte) {
          if (letzte.typ === 'anruf') vorschau = `📞 ${t('anruf_kurz')}`;
          else if (letzte.typ === 'text') vorschau = (letzte.von === 'du' ? `${t('du')}: ` : '') + letzte.text;
          else if (letzte.typ === 'fehler') vorschau = '⚠️';
        }
        const u = ungelesen(b);
        return `<li><button class="chat-zeile" data-aktion="oeffneChat" data-id="${b.id}">
          ${avatar(b)}
          <span class="cz-mitte">
            <span class="cz-oben"><b>${esc(b.name)}</b><span class="cz-zeit">${letzte ? listenZeit(letzte.zeit) : ''}</span></span>
            <span class="cz-unten"><span class="cz-vorschau">${esc(vorschau)}</span>${u ? `<span class="badge">${u}</span>` : ''}</span>
          </span>
        </button></li>`;
      })
      .join('')}
  </ul>
  <button class="knopf zweit" data-aktion="neuerBuddy">+ ${t('neuer_buddy')}</button>

  <section class="karte">
    <h2>${t('deine_tage')}</h2>
    <div class="punkte">${punkte.join('')}</div>
    <p class="leise klein-text">${t('tage_hinweis')}</p>
    <p class="${bewertet ? '' : 'leise'}">${bewertet ? t('tage_30', { g: z.gut, m: z.mittel, s: z.schlecht }) : t('tage_leer')}</p>
  </section>
  <button class="knopf zweit" data-aktion="gehe" data-ziel="gedaechtnis">${t('gemerkt_link')}</button>
</main>`;
}

function anrufKarte(n) {
  const g = gespraech(n.gespraechId);
  if (!g) return `<div class="anruf-karte"><div class="ak-kopf">📞 ${t('anruf_kurz')}</div></div>`;
  let inhalt = '';
  if (g.endeText && g.endeGrund !== 'aufgelegt') inhalt += `<p class="fehler klein-text">${esc(fehlerAnzeige(g.endeText))}</p>`;
  if (g.dauerSek > 0) {
    inhalt += `<div class="ak-frage">${t('tag_frage')}</div>
      <div class="bewertung">${BEWERTUNGEN.map(
        (w) => `<button class="bew ${w} ${g.bewertung === w ? 'aktiv' : ''}" data-aktion="bewerten" data-wert="${w}" data-id="${g.id}"><span class="bew-punkt ${w}"></span>${t('bew_' + w)}</button>`,
      ).join('')}</div>`;
  }
  if (g.zusammenfassungStatus === 'laeuft') inhalt += `<p class="leise klein-text">${t('zusammenfassung_laeuft')}</p>`;
  else if (g.zusammenfassungStatus === 'fehler')
    inhalt += `<p class="fehler klein-text">${esc(t('zusammenfassung_fehler', { f: fehlerAnzeige(g.zusammenfassungFehler) }))}</p>
      <button class="knopf klein" data-aktion="zusammenfassen" data-id="${g.id}">${t('nochmal')}</button>`;
  else if (g.zusammenfassung) {
    inhalt += `<p class="ak-notiz">${esc(g.zusammenfassung)}</p>`;
    if (g.mitnehmen && g.mitnehmen.length) {
      inhalt += `<div class="mitnehmen"><h3>${t('mitnehmen_titel')}</h3><ul>${g.mitnehmen
        .map(
          (m) =>
            `<li>${esc(m.gedanke)}${
              m.nachpruefen
                ? ` <a class="pruefen" href="https://www.google.com/search?q=${encodeURIComponent(m.nachpruefen)}" target="_blank" rel="noopener">${t('nachpruefen')}</a>`
                : ''
            }</li>`,
        )
        .join('')}</ul></div>`;
    }
  }
  if (g.protokoll && g.protokoll.length) {
    const text = g.protokoll.join('\n');
    inhalt += `<details class="protokoll"><summary>${t('protokoll')}</summary><pre>${esc(text)}</pre>
      <button class="knopf klein" data-aktion="kopieren" data-text="${esc(text)}">${t('protokoll_kopieren')}</button></details>`;
  }
  return `<div class="anruf-karte"><div class="ak-kopf">📞 ${t('anruf_eintrag', { dauer: dauerText(g.dauerSek || 0) })} · ${uhrzeit(n.zeit)}</div>${inhalt}</div>`;
}

function verlaufHtml(b) {
  const n = nachrichtenVon(b.id);
  let html = '';
  let letzterTag = '';
  for (const m of n) {
    const tag = tagSchluessel(m.zeit);
    if (tag !== letzterTag) {
      html += `<div class="tag-trenner"><span>${esc(tagLabel(m.zeit))}</span></div>`;
      letzterTag = tag;
    }
    if (m.typ === 'text') {
      html += `<div class="blase ${m.von === 'du' ? 'du' : 'buddy'}">${absatz(m.text)}<span class="zeit">${uhrzeit(m.zeit)}</span></div>`;
    } else if (m.typ === 'anruf') {
      html += anrufKarte(m);
    } else if (m.typ === 'fehler') {
      html += `<div class="system-hinweis fehler">${esc(t('antwort_fehler', { f: m.text }))}
        <button class="knopf klein" data-aktion="wiederholen" data-id="${m.id}">${t('nochmal')}</button></div>`;
    }
  }
  if (tippt[b.id]) html += `<div class="blase buddy tippt"><span class="punkte-anim"><i></i><i></i><i></i></span></div>`;
  return html;
}

function vChat() {
  const b = buddy(ansicht.id);
  if (!b) return vChats();
  return `<div class="chat-seite">
  <header class="chat-kopf">
    <button class="zurueck" data-aktion="gehe" data-ziel="chats" aria-label="${t('zurueck')}">‹</button>
    <button class="chat-kopf-info" data-aktion="bearbeiten" data-id="${b.id}" aria-label="${t('bearbeiten')}">
      ${avatar(b, 'klein')}
      <span><b>${esc(b.name)}</b><small>${esc(rolleText(b.rolle))} · ${t('ki_label')}</small></span>
    </button>
    <button class="icon-knopf anruf-icon" data-aktion="anrufen" data-id="${b.id}" aria-label="${t('anrufen')}">📞</button>
  </header>
  <main class="verlauf" id="verlauf">${verlaufHtml(b)}</main>
  <form id="f-nachricht" class="eingabe">
    <textarea name="text" rows="1" placeholder="${t('nachricht_ph')}" autocomplete="off"></textarea>
    <button type="submit" class="senden" aria-label="${t('senden')}">➤</button>
  </form>
</div>`;
}

function renderVerlauf() {
  if (ansicht.name !== 'chat') return;
  const b = buddy(ansicht.id);
  const el = document.getElementById('verlauf');
  if (!b || !el) return;
  const unten = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  el.innerHTML = verlaufHtml(b);
  b.gelesenBis = Date.now();
  if (unten) verlaufNachUnten();
}

function verlaufNachUnten() {
  const el = document.getElementById('verlauf');
  if (el) el.scrollTop = el.scrollHeight;
}

function vBuddyBearbeiten() {
  const neu = !ansicht.id;
  const rolleStart = ansicht.rolle || 'plaudern';
  const b = neu
    ? {
        name: ROLLEN[rolleStart].standardName,
        rolle: rolleStart,
        sprache: aktuelleSprache(),
        anrede: 'du',
        stimme: ROLLEN[rolleStart].stimme,
        tempo: 'profil',
        wuensche: '',
        rollenText: '',
        internet: !!ROLLEN[rolleStart].suche,
      }
    : buddy(ansicht.id);
  if (!b) return vChats();

  return `<main class="seite">
  ${kopf(neu ? t('buddy_neu') : t('buddy_bearbeiten', { name: b.name }), neu ? 'chats' : 'chat', neu ? '' : b.id)}
  <form id="f-buddy" class="formular">
    <label>${t('name')}<input name="name" required value="${esc(b.name)}"></label>
    <label>${t('rolle')}<select name="rolle" ${neu ? 'data-neu="1"' : ''}>${Object.keys(ROLLEN)
      .map((k) => `<option value="${k}" ${k === b.rolle ? 'selected' : ''}>${esc(rolleText(k))} – ${esc(rolleText(k, 'beschreibung'))}</option>`)
      .join('')}</select></label>
    <label id="rollen-text" ${b.rolle === 'eigene' ? '' : 'hidden'}>${t('rollen_text_frage')}
      <textarea name="rollenText" rows="4" placeholder="${esc(t('rollen_text_ph'))}">${esc(b.rollenText)}</textarea></label>
    <label>${t('sprache')}<select name="sprache">${optionen(BUDDY_SPRACHEN, b.sprache)}</select></label>
    <label>${t('anrede')}<select name="anrede">${optionen({ du: t('anrede_kurz_du'), sie: t('anrede_kurz_sie') }, b.anrede)}</select></label>
    <label>${t('stimme')}<select name="stimme">${STIMMEN.map(
      (s) => `<option value="${s.id}" ${s.id === b.stimme ? 'selected' : ''}>${s.id} (${t(s.g === 'w' ? 'weiblich' : 'maennlich')})</option>`,
    ).join('')}</select>
      <small class="leise">${t('stimme_hinweis')}</small></label>
    <label>${t('tempo')}<select name="tempo">${optionen(
      { profil: t('tempo_profil'), normal: t('tempo_normal'), ruhig: t('tempo_ruhig'), langsam: t('tempo_langsam') },
      b.tempo || 'profil',
    )}</select></label>
    <label class="wahl"><input type="checkbox" name="internet" ${b.internet ? 'checked' : ''}><span>${t('internet')}<br><small class="leise">${t('internet_hinweis')}</small></span></label>
    <label>${t('wuensche')} <span class="leise">${t('optional')}</span>
      <textarea name="wuensche" rows="3" placeholder="${esc(t('wuensche_ph'))}">${esc(b.wuensche)}</textarea></label>
    <button class="knopf haupt" type="submit">${t('speichern')}</button>
  </form>
  ${
    neu
      ? ''
      : `<details class="karte">
    <summary><b>${t('auto_titel')}</b></summary>
    <p>${t('auto_text', { b: esc(b.name) })}</p>
    <div class="link-box"><code id="anruf-link">${esc(anrufLink(b))}</code></div>
    <button class="knopf zweit" data-aktion="kopieren" data-text="${esc(anrufLink(b))}" data-meldung="link_kopiert">${t('link_kopieren')}</button>
    <ol class="anleitung">
      <li>${t('anleitung1', { b: esc(b.name) })}</li>
      <li>${t('anleitung2')}</li>
      <li>${t('anleitung3')}</li>
      <li>${t('anleitung4')}</li>
    </ol>
  </details>
  <button class="knopf gefahr" data-aktion="buddyLoeschen" data-id="${b.id}">${t('buddy_loeschen', { name: esc(b.name) })}</button>`
  }
</main>`;
}

function vKlingeln() {
  const b = buddy(ansicht.id);
  if (!b) return vChats();
  return `<main class="anrufseite">
  <div class="anruf-oben">
    <p class="anruf-label">${t('ki_anruf')}</p>
    ${avatar(b, 'gross')}
    <h1>${esc(b.name)}</h1>
    <p class="anruf-status">${t('ruft_an')}</p>
  </div>
  <div class="anruf-knoepfe zwei">
    <div><button class="rund rot" data-aktion="ablehnen" aria-label="${t('ablehnen')}">✕</button><span>${t('ablehnen')}</span></div>
    <div><button class="rund gruen wackeln" data-aktion="annehmen" aria-label="${t('annehmen')}">📞</button><span>${t('annehmen')}</span></div>
  </div>
</main>`;
}

function vAnruf() {
  const b = buddy(ansicht.id);
  if (!b) return vChats();
  const ut = daten.technik.untertitel;
  return `<main class="anrufseite">
  <div class="anruf-oben">
    <p class="anruf-label">${t('ki_anruf')}</p>
    ${avatar(b, 'gross')}
    <h1>${esc(b.name)}</h1>
    <p class="anruf-status" id="status">${t('st_verbinde')}</p>
    <p class="anruf-zeit" id="zeit"></p>
    <div class="pegel"><div id="pegel"></div></div>
  </div>
  <div class="untertitel ${ut ? '' : 'aus'}">
    <p class="ut-buddy" id="ut-buddy"></p>
    <p class="ut-du" id="ut-du"></p>
  </div>
  <button id="ton-knopf" class="ton-hinweis" data-aktion="tonFortsetzen" hidden>${t('ton_unterbrochen')}</button>
  <div class="anruf-knoepfe zwei">
    <div><button class="rund grau" id="stumm-knopf" data-aktion="stumm" aria-label="${t('stumm')}">🎙️</button><span id="stumm-text">${t('stumm')}</span></div>
    <div><button class="rund rot" data-aktion="auflegen" aria-label="${t('auflegen')}">✕</button><span>${t('auflegen')}</span></div>
  </div>
</main>`;
}

function vGedaechtnis() {
  return `<main class="seite">
  ${kopf(t('gemerkt_link'))}
  <p class="leise">${t('gedaechtnis_text')}</p>
  <form id="f-fakt" class="zeile-form"><input name="text" placeholder="${t('selbst_hinzufuegen')}"><button class="knopf klein" type="submit">+</button></form>
  ${daten.fakten.length ? '' : `<p class="leise">${t('nichts_gemerkt')}</p>`}
  <ul class="fakten">
    ${daten.fakten
      .map((f, i) => `<li><span>${esc(f.text)}</span><button class="x" data-aktion="faktLoeschen" data-index="${i}" aria-label="${t('loeschen')}">✕</button></li>`)
      .join('')}
  </ul>
</main>`;
}

function vEinstellungen() {
  const nu = daten.nutzer || {};
  const tk = daten.technik;
  const key = getApiKey();
  return `<main class="seite">
  ${kopf(t('einstellungen'))}
  <section class="karte"><h2>${t('app_sprache')}</h2>${sprachPillen('uiSprache')}</section>

  <form id="f-profil" class="formular karte">
    <h2>${t('ueber_dich')}</h2>
    <label>${t('name')}<input name="name" required value="${esc(nu.name)}"></label>
    <label>${t('alter_frage')}<input name="alter" type="number" min="18" max="120" inputmode="numeric" value="${esc(nu.alter)}"></label>
    <label>${t('ueber_mich')}<textarea name="ueberMich" rows="3">${esc(nu.ueberMich)}</textarea></label>
    <label>${t('interessen')}<textarea name="interessen" rows="2">${esc(nu.interessen)}</textarea></label>
    <label>${t('tempo')}<select name="tempo">${optionen({ normal: t('tempo_normal'), ruhig: t('tempo_ruhig'), langsam: t('tempo_langsam') }, nu.tempo || 'normal')}</select></label>
    <label>${t('hoeren')}<select name="hoeren">${optionen({ gut: t('hoeren_gut'), schlecht: t('hoeren_schlecht') }, nu.hoeren || 'gut')}</select></label>
    <button class="knopf haupt" type="submit">${t('speichern')}</button>
  </form>

  <form id="f-schluessel" class="formular karte">
    <h2>${t('schluessel_titel')}</h2>
    <p class="leise">${t('schluessel_gespeichert', { x: key ? '••••' + esc(key.slice(-4)) : t('kein_schluessel') })}</p>
    <label>${t('neuer_schluessel')}<input name="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="AIza…"></label>
    <button class="knopf zweit" type="submit">${t('schluessel_ersetzen')}</button>
  </form>

  <form id="f-technik" class="formular karte">
    <h2>${t('technik')}</h2>
    <label class="wahl"><input type="checkbox" name="untertitel" ${tk.untertitel ? 'checked' : ''}><span>${t('untertitel')}</span></label>
    <label class="wahl"><input type="checkbox" name="unterbrechen" ${tk.unterbrechen ? 'checked' : ''}><span>${t('unterbrechen')}<br><small class="leise">${t('unterbrechen_hinweis')}</small></span></label>
    <label>${t('sprachmodell')}<input name="liveModell" value="${esc(tk.liveModell)}" autocapitalize="off" spellcheck="false"><small class="leise">${t('standard', { m: STANDARD_LIVE_MODELLE[0] })}${tk.liveModellAktiv ? ` · ✓ ${esc(tk.liveModellAktiv)}` : ''}</small></label>
    <label>${t('chatmodell')}<input name="chatModell" value="${esc(tk.chatModell)}" placeholder="${t('automatisch')}" autocapitalize="off" spellcheck="false">${tk.chatModellAktiv ? `<small class="leise">✓ ${esc(tk.chatModellAktiv)}</small>` : ''}</label>
    <label>${t('textmodell')}<input name="textModell" value="${esc(tk.textModell)}" placeholder="${t('automatisch')}" autocapitalize="off" spellcheck="false"></label>
    <button class="knopf zweit" type="submit">${t('speichern')}</button>
    <button class="knopf zweit" type="button" data-aktion="testen">${t('verbindung_testen')}</button>
    <p id="test-ergebnis" class="leise"></p>
  </form>

  <section class="karte">
    <h2>${t('daten_titel')}</h2>
    <p class="leise">${t('daten_hinweis')}</p>
    <button class="knopf zweit" data-aktion="exportieren">${t('sicherung_laden')}</button>
    <label class="knopf zweit datei">${t('sicherung_einspielen')}<input type="file" accept="application/json,.json" id="import-datei" hidden></label>
    <button class="knopf gefahr" data-aktion="allesLoeschen">${t('alles_loeschen')}</button>
  </section>
  <p class="leise klein-text mitte">${t('version', { v: VERSION })}</p>
</main>`;
}

// ---------- Chat ----------

function chatVerlauf(b) {
  const verlauf = [];
  for (const m of nachrichtenVon(b.id).slice(-40)) {
    if (m.typ === 'text') verlauf.push({ rolle: m.von === 'du' ? 'user' : 'model', text: m.text });
    else if (m.typ === 'anruf') {
      const g = gespraech(m.gespraechId);
      if (g && g.zusammenfassung) {
        verlauf.push({ rolle: 'user', text: `(Hinweis der App: Ihr habt am ${new Date(m.zeit).toLocaleString('de-DE')} telefoniert. Notizen dazu: ${g.zusammenfassung})` });
      }
    }
  }
  return verlauf;
}

async function antwortHolen(b) {
  if (tippt[b.id]) return;
  tippt[b.id] = true;
  renderVerlauf();
  verlaufNachUnten();
  try {
    const bevorzugt = daten.technik.chatModell || daten.technik.chatModellAktiv;
    const modelle = [...new Set([bevorzugt, ...STANDARD_CHAT_MODELLE].filter(Boolean))];
    const r = await chatAntwort({
      apiKey: getApiKey(),
      modelle,
      systemText: systemPrompt(daten, b, 'chat'),
      verlauf: chatVerlauf(b),
      suche: !!b.internet,
    });
    daten.technik.chatModellAktiv = r.modell;
    nachrichtNeu(b.id, { von: 'buddy', typ: 'text', text: r.text });
  } catch (e) {
    console.error(e);
    nachrichtNeu(b.id, { von: 'system', typ: 'fehler', text: fehlerAnzeige(e.message) });
  }
  tippt[b.id] = false;
  sichern();
  renderVerlauf();
  verlaufNachUnten();
  const seitLetztem = nachrichtenVon(b.id).filter((m) => m.von === 'du' && m.typ === 'text' && m.zeit > (b.gedaechtnisBis || 0)).length;
  if (seitLetztem >= 10) chatGedaechtnis(b, 10);
}

// Nach einigen Chat-Nachrichten: Wichtiges ins Gedächtnis übernehmen.
async function chatGedaechtnis(b, mindestens) {
  if (gedaechtnisLaeuft || !getApiKey()) return;
  const neu = nachrichtenVon(b.id).filter((m) => m.typ === 'text' && m.zeit > (b.gedaechtnisBis || 0));
  if (neu.filter((m) => m.von === 'du').length < mindestens) return;
  gedaechtnisLaeuft = true;
  try {
    const transkript = neu.map((m) => ({ wer: m.von === 'du' ? 'du' : 'buddy', text: m.text }));
    const modelle = daten.technik.textModell ? [daten.technik.textModell, ...STANDARD_TEXT_MODELLE] : STANDARD_TEXT_MODELLE;
    const { text } = await textAnfrage(getApiKey(), modelle, zusammenfassungPrompt(daten, b, transkript, 'chat'));
    const ergebnis = ergebnisBereinigen(jsonAusText(text));
    const id = neueId();
    faktenAktualisieren(daten, ergebnis, id);
    if (ergebnis.zusammenfassung) {
      daten.gespraeche.push({ id, typ: 'chat', buddyId: b.id, start: neu[0].zeit, zusammenfassung: ergebnis.zusammenfassung, bewertung: null });
    }
    b.gedaechtnisBis = neu[neu.length - 1].zeit;
    sichern();
  } catch (e) {
    console.warn('Chat-Gedächtnis fehlgeschlagen', e);
  }
  gedaechtnisLaeuft = false;
}

// ---------- Klingeln ----------

function klingelnStarten() {
  klingelnStoppen();
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    ctx.resume().catch(() => {});
    const ton = () => {
      if (ctx.state !== 'running') return; // iOS: ohne Antippen kein Ton – der Wecker hat ja schon geklingelt
      const t0 = ctx.currentTime;
      for (const f of [440, 480]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.06, t0 + 0.05);
        g.gain.setValueAtTime(0.06, t0 + 1.5);
        g.gain.linearRampToValueAtTime(0, t0 + 1.6);
        o.connect(g).connect(ctx.destination);
        o.start(t0);
        o.stop(t0 + 1.7);
      }
    };
    ton();
    const iv = setInterval(ton, 3500);
    klingel = { ctx, iv };
  } catch {}
  clearTimeout(klingelTimeout);
  klingelTimeout = setTimeout(() => {
    if (ansicht.name === 'klingeln') {
      const id = ansicht.id;
      klingelnStoppen();
      zeige({ name: 'chat', id });
      toast(t('verpasst'));
    }
  }, 90000);
}

function klingelnStoppen() {
  clearTimeout(klingelTimeout);
  if (!klingel) return;
  clearInterval(klingel.iv);
  klingel.ctx.close().catch(() => {});
  klingel = null;
}

// ---------- Anruf ----------

function anrufStarten(buddyId, richtung) {
  const b = buddy(buddyId);
  const key = getApiKey();
  if (!b) return;
  if (!key) {
    toast(t('err_key'));
    return zeige({ name: 'einstellungen' });
  }
  klingelnStoppen();
  zeige({ name: 'anruf', id: b.id });

  const start = Date.now();
  const bevorzugt = daten.technik.liveModell || STANDARD_LIVE_MODELLE[0];

  anruf = new LiveAnruf({
    apiKey: key,
    modell: bevorzugt,
    ersatzModelle: STANDARD_LIVE_MODELLE,
    systemText: systemPrompt(daten, b, 'anruf'),
    stimme: b.stimme || ROLLEN[b.rolle].stimme,
    tempo: effektivesTempo(daten, b),
    unterbrechen: daten.technik.unterbrechen,
    suche: !!b.internet,
    begruessung: begruessung(daten, b, richtung),
    nameNutzer: (daten.nutzer && daten.nutzer.name) || '',
    onModell: (m) => {
      daten.technik.liveModellAktiv = m;
    },
    onTonUnterbrochen: (wert) => {
      const k = document.getElementById('ton-knopf');
      if (k) k.hidden = !wert;
    },
    onStatus: (key) => {
      const el = document.getElementById('status');
      if (!el) return;
      el.textContent = t(key);
      if (key === 'st_verbunden' && !anrufTimer) {
        const t0 = Date.now();
        anrufTimer = setInterval(() => {
          const z = document.getElementById('zeit');
          if (z) z.textContent = dauerText(Math.round((Date.now() - t0) / 1000));
        }, 1000);
      }
    },
    onUntertitel: (wer, text) => {
      const el = document.getElementById(wer === 'du' ? 'ut-du' : 'ut-buddy');
      if (el) el.textContent = text.length > 220 ? '… ' + text.slice(-220) : text;
    },
    onPegel: (wert) => {
      const el = document.getElementById('pegel');
      if (el) el.style.width = `${Math.min(100, Math.round(wert * 400))}%`;
    },
    onEnde: (ergebnis) => anrufBeendet(b, start, ergebnis),
  });
  anruf.starten();
}

function anrufBeendet(b, start, { grund, text, dauerSek, transkript, protokoll }) {
  clearInterval(anrufTimer);
  anrufTimer = null;
  anruf = null;
  const hatInhalt = transkript.some((z) => z.wer === 'du');
  if (!hatInhalt && grund === 'fehler') {
    zeige({ name: 'chat', id: b.id });
    zeigeFehler(fehlerAnzeige(text), protokoll);
    return;
  }
  const g = {
    id: neueId(),
    typ: 'anruf',
    buddyId: b.id,
    start,
    dauerSek,
    endeGrund: grund,
    endeText: text,
    transkript,
    protokoll: protokoll || [],
    bewertung: null,
    zusammenfassung: '',
    mitnehmen: [],
  };
  daten.gespraeche.push(g);
  const n = nachrichtNeu(b.id, { von: 'system', typ: 'anruf', gespraechId: g.id });
  n.zeit = start;
  daten.nachrichten.sort((a, c) => a.zeit - c.zeit);
  sichern();
  zeige({ name: 'chat', id: b.id });
  if (hatInhalt) zusammenfassen(g.id);
}

function zeigeFehler(text, protokoll) {
  const el = document.createElement('div');
  el.className = 'dialog-hinter';
  const p = protokoll && protokoll.length ? protokoll.join('\n') : '';
  el.innerHTML = `<div class="dialog"><h2>${t('dialog_titel')}</h2><p>${esc(text)}</p>${
    p
      ? `<details class="protokoll"><summary>${t('protokoll')}</summary><pre>${esc(p)}</pre><button class="knopf klein" data-aktion="kopieren" data-text="${esc(p)}">${t('protokoll_kopieren')}</button></details>`
      : ''
  }<button class="knopf haupt" data-aktion="dialogZu">${t('ok')}</button></div>`;
  document.body.appendChild(el);
}

async function zusammenfassen(gespraechId) {
  const g = gespraech(gespraechId);
  if (!g) return;
  const b = buddy(g.buddyId) || { name: 'Buddy', rolle: 'coach' };
  g.zusammenfassungStatus = 'laeuft';
  renderVerlauf();
  try {
    const modelle = daten.technik.textModell
      ? [daten.technik.textModell, ...STANDARD_TEXT_MODELLE.filter((m) => m !== daten.technik.textModell)]
      : STANDARD_TEXT_MODELLE;
    const { modell, text } = await textAnfrage(getApiKey(), modelle, zusammenfassungPrompt(daten, b, g.transkript, 'anruf'));
    const ergebnis = ergebnisBereinigen(jsonAusText(text));
    g.zusammenfassung = ergebnis.zusammenfassung || '…';
    g.mitnehmen = ergebnis.mitnehmen;
    faktenAktualisieren(daten, ergebnis, g.id);
    if (!daten.technik.textModell) daten.technik.textModell = modell;
    g.zusammenfassungStatus = 'fertig';
  } catch (e) {
    console.error(e);
    g.zusammenfassungStatus = 'fehler';
    g.zusammenfassungFehler = e.message || String(e);
  }
  sichern();
  renderVerlauf();
}

// ---------- Aktionen ----------

function formEntwurf() {
  const f = document.getElementById('f-willkommen');
  if (!f) return {};
  const o = {};
  for (const [k, v] of new FormData(f).entries()) o[k] = v;
  return o;
}

const aktionen = {
  gehe: (el) => zeige(el.dataset.id ? { name: el.dataset.ziel, id: el.dataset.id } : { name: el.dataset.ziel }),
  oeffneChat: (el) => zeige({ name: 'chat', id: el.dataset.id }),
  uiSpracheStart: (el) => {
    const entwurf = formEntwurf();
    setSprache(el.dataset.wert);
    zeige({ name: 'willkommen', entwurf: { ...entwurf, sprache: el.dataset.wert } });
  },
  uiSprache: (el) => {
    setSprache(el.dataset.wert);
    if (daten.nutzer) daten.nutzer.uiSprache = el.dataset.wert;
    sichern();
    render();
  },
  anrufen: (el) => anrufStarten(el.dataset.id, 'ausgehend'),
  annehmen: () => anrufStarten(ansicht.id, 'eingehend'),
  ablehnen: () => {
    const id = ansicht.id;
    klingelnStoppen();
    zeige({ name: 'chat', id });
  },
  auflegen: () => {
    if (anruf) anruf.auflegen();
    else zeige({ name: 'chats' });
  },
  tonFortsetzen: () => {
    if (anruf) anruf.tonFortsetzen();
  },
  stumm: () => {
    if (!anruf) return;
    const neu = !anruf.stumm;
    anruf.setStumm(neu);
    const k = document.getElementById('stumm-knopf');
    const s = document.getElementById('stumm-text');
    if (k) k.classList.toggle('aktiv', neu);
    if (s) s.textContent = neu ? t('stumm_an') : t('stumm');
  },
  bearbeiten: (el) => zeige({ name: 'buddy', id: el.dataset.id }),
  neuerBuddy: () => zeige({ name: 'buddy' }),
  buddyLoeschen: (el) => {
    const b = buddy(el.dataset.id);
    if (!b || !confirm(t('buddy_loeschen_frage', { name: b.name }))) return;
    daten.buddies = daten.buddies.filter((x) => x.id !== b.id);
    daten.nachrichten = daten.nachrichten.filter((n) => n.buddyId !== b.id);
    sichern();
    zeige({ name: 'chats' });
  },
  kopieren: async (el) => {
    try {
      await navigator.clipboard.writeText(el.dataset.text);
      toast(t(el.dataset.meldung || 'kopiert'));
    } catch {
      toast(t('kopieren_fehler'));
    }
  },
  bewerten: (el) => {
    const g = gespraech(el.dataset.id);
    if (!g) return;
    g.bewertung = g.bewertung === el.dataset.wert ? null : el.dataset.wert;
    sichern();
    renderVerlauf();
  },
  zusammenfassen: (el) => zusammenfassen(el.dataset.id),
  wiederholen: (el) => {
    const m = daten.nachrichten.find((x) => x.id === el.dataset.id);
    if (!m) return;
    daten.nachrichten = daten.nachrichten.filter((x) => x.id !== m.id);
    const b = buddy(m.buddyId);
    if (b) antwortHolen(b);
  },
  faktLoeschen: (el) => {
    daten.fakten.splice(Number(el.dataset.index), 1);
    sichern();
    render();
  },
  testen: async () => {
    const out = document.getElementById('test-ergebnis');
    if (out) out.textContent = t('test_laeuft');
    const modelle = [...new Set([daten.technik.liveModell, ...STANDARD_LIVE_MODELLE].filter(Boolean))];
    const r = await verbindungTesten({ apiKey: getApiKey(), modelle });
    if (out) {
      out.textContent = r.ok ? `✓ ${t(r.key, { m: r.m })}` : `✕ ${fehlerAnzeige(r.fehler)}`;
      out.className = r.ok ? 'ok' : 'fehler';
    }
  },
  exportieren: () => {
    const blob = new Blob([exportJson(daten)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `buddy-sicherung-${tagSchluessel()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  allesLoeschen: () => {
    if (!confirm(t('alles_loeschen_frage'))) return;
    allesLoeschen();
    daten = leereDaten();
    zeige({ name: 'willkommen' });
  },
  dialogZu: (el) => el.closest('.dialog-hinter').remove(),
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-aktion]');
  if (!el) return;
  const f = aktionen[el.dataset.aktion];
  if (f) {
    e.preventDefault();
    f(el, e);
  }
});

// ---------- Formulare ----------

function formDaten(form) {
  const fd = new FormData(form);
  const o = {};
  for (const [k, v] of fd.entries()) o[k] = typeof v === 'string' ? v.trim() : v;
  return o;
}

function buddyAnlegen(werte) {
  const b = { id: neueId(), erstellt: Date.now(), gelesenBis: 0, ...werte };
  daten.buddies.push(b);
  nachrichtNeu(b.id, { von: 'buddy', typ: 'text', text: grussText(b) });
  return b;
}

document.addEventListener('submit', (e) => {
  const form = e.target;
  e.preventDefault();
  const f = formDaten(form);

  if (form.id === 'f-nachricht') {
    const text = (form.elements.text.value || '').trim();
    const b = buddy(ansicht.id);
    if (!text || !b) return;
    form.elements.text.value = '';
    form.elements.text.style.height = '';
    nachrichtNeu(b.id, { von: 'du', typ: 'text', text });
    sichern();
    renderVerlauf();
    verlaufNachUnten();
    antwortHolen(b);
    return;
  }

  if (form.id === 'f-willkommen') {
    if (parseInt(f.alter, 10) < 18) return toast(t('fehler_18'));
    if (!f.key || f.key.length < 20) return toast(t('fehler_schluessel_kurz'));
    setApiKey(f.key);
    daten.nutzer = {
      ...(daten.nutzer || {}),
      name: f.name,
      alter: f.alter || '',
      tempo: f.tempo || 'normal',
      hoeren: f.hoeren || 'gut',
      uiSprache: aktuelleSprache(),
    };
    let erster = daten.buddies[0];
    if (!erster) {
      const r = ROLLEN[f.rolle] || ROLLEN.plaudern;
      erster = buddyAnlegen({
        name: r.standardName,
        rolle: f.rolle || 'plaudern',
        sprache: f.sprache || aktuelleSprache(),
        anrede: f.anrede || 'du',
        stimme: r.stimme,
        tempo: 'profil',
        wuensche: '',
        internet: !!r.suche,
      });
    }
    sichern();
    zeige({ name: 'chat', id: erster.id });
    toast(t('fertig_toast'));
    return;
  }

  if (form.id === 'f-buddy') {
    const werte = {
      name: f.name,
      rolle: f.rolle,
      sprache: f.sprache,
      anrede: f.anrede,
      stimme: f.stimme,
      tempo: f.tempo,
      wuensche: f.wuensche,
      rollenText: f.rolle === 'eigene' ? f.rollenText || '' : '',
      internet: !!f.internet,
    };
    if (ansicht.id) {
      Object.assign(buddy(ansicht.id), werte);
      sichern();
      toast(t('gespeichert'));
      zeige({ name: 'chat', id: ansicht.id });
    } else {
      const neu = buddyAnlegen(werte);
      sichern();
      toast(t('angelegt', { name: neu.name }));
      zeige({ name: 'chat', id: neu.id });
    }
    return;
  }

  if (form.id === 'f-profil') {
    daten.nutzer = { ...daten.nutzer, name: f.name, alter: f.alter, ueberMich: f.ueberMich, interessen: f.interessen, tempo: f.tempo, hoeren: f.hoeren };
    sichern();
    toast(t('gespeichert'));
    return;
  }

  if (form.id === 'f-schluessel') {
    if (!f.key || f.key.length < 20) return toast(t('fehler_schluessel_kurz'));
    setApiKey(f.key);
    toast(t('schluessel_ok'));
    render();
    return;
  }

  if (form.id === 'f-technik') {
    daten.technik.untertitel = !!f.untertitel;
    daten.technik.unterbrechen = !!f.unterbrechen;
    daten.technik.liveModell = f.liveModell || STANDARD_LIVE_MODELLE[0];
    daten.technik.chatModell = f.chatModell || '';
    daten.technik.textModell = f.textModell || '';
    sichern();
    toast(t('gespeichert'));
    return;
  }

  if (form.id === 'f-fakt') {
    if (!f.text) return;
    daten.fakten.push({ text: f.text, seit: Date.now(), quelle: 'selbst' });
    sichern();
    render();
  }
});

// Chat: Eingabefeld wächst mit; Enter auf dem Computer sendet, Umschalt+Enter macht eine neue Zeile.
document.addEventListener('input', (e) => {
  if (e.target.name === 'text' && e.target.form && e.target.form.id === 'f-nachricht') {
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px';
  }
  if (e.target.name === 'alter' && e.target.form && e.target.form.id === 'f-willkommen') {
    const alter = parseInt(e.target.value, 10);
    const ziel = alter >= 80 ? 'langsam' : alter >= 70 ? 'ruhig' : 'normal';
    const radio = e.target.form.querySelector(`input[name="tempo"][value="${ziel}"]`);
    if (radio) radio.checked = true;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && e.target.name === 'text' && e.target.form && e.target.form.id === 'f-nachricht') {
    const mobil = matchMedia('(pointer: coarse)').matches;
    if (!mobil) {
      e.preventDefault();
      e.target.form.requestSubmit();
    }
  }
});

document.addEventListener('change', async (e) => {
  if (e.target.name === 'rolle' && e.target.form && e.target.form.id === 'f-buddy') {
    const form = e.target.form;
    const r = ROLLEN[e.target.value];
    const feld = document.getElementById('rollen-text');
    if (feld) feld.hidden = e.target.value !== 'eigene';
    if (e.target.dataset.neu && r) {
      const name = form.querySelector('input[name="name"]');
      const istStandard = !name.value.trim() || Object.values(ROLLEN).some((x) => x.standardName === name.value.trim());
      if (istStandard) name.value = r.standardName;
      form.querySelector('select[name="stimme"]').value = r.stimme;
      form.querySelector('input[name="internet"]').checked = !!r.suche;
    }
    return;
  }
  if (e.target.id !== 'import-datei' || !e.target.files || !e.target.files[0]) return;
  try {
    const text = await e.target.files[0].text();
    const neu = importJson(text);
    if (!confirm(t('einspielen_frage'))) return;
    daten = neu;
    sichern();
    toast(t('eingespielt'));
    zeige({ name: 'chats' });
  } catch (err) {
    toast(t('einspielen_fehler', { f: err.message }));
  }
});

// Nach dem Rendern: Klingeln starten/stoppen.
const beobachter = new MutationObserver(() => {
  if (ansicht.name === 'klingeln' && !klingel) klingelnStarten();
  if (ansicht.name !== 'klingeln' && klingel) klingelnStoppen();
});
beobachter.observe(app, { childList: true });

window.addEventListener('pagehide', () => {
  if (anruf) anruf.auflegen();
});

// ---------- Start ----------

function start() {
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch {}
  const p = new URLSearchParams(location.search);
  const anrufId = p.get('anruf');
  if (anrufId !== null) history.replaceState(null, '', location.pathname);

  if (!daten.nutzer || !getApiKey() || !daten.buddies.length) {
    zeige({ name: 'willkommen' });
  } else if (anrufId !== null) {
    const b = buddy(anrufId) || daten.buddies[0];
    zeige({ name: 'klingeln', id: b.id });
  } else {
    zeige({ name: 'chats' });
  }
}

start();
