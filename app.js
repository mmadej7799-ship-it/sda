(() => {
  'use strict';

  const STORAGE_KEY = 'cv-builder:v1';
  const LISTS = ['experience', 'education', 'certificates', 'skills', 'languages'];
  const SIMPLE_FIELDS = [
    'fullName', 'title', 'email', 'phone', 'location', 'website',
    'summary', 'interests', 'consent',
  ];
  // Earlier, brighter preset colours mapped to their muted replacements, so saved
  // CVs follow the new palette; colours picked with the custom picker are kept.
  const RETIRED_ACCENTS = {
    '#2563eb': '#3b5b7d', '#1e3a8a': '#1f3a5f', '#0f766e': '#2f6b6b', '#15803d': '#2e5e4e',
    '#b91c1c': '#7a3b45', '#7c3aed': '#5e4b6e', '#c2410c': '#8a5a44',
    '#334155': '#3f4a56',
  };
  const TEMPLATES = ['modern', 'classic', 'minimal', 'bold', 'infographic', 'elegant', 'compact'];
  const HTML2PDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
  // GoatCounter site code (the "NAME" in NAME.goatcounter.com). Empty = no counting.
  // Only page views and PDF clicks are sent, never anything typed into the form.
  const GOATCOUNTER = '';
  const { LANGS, UI, DOC, DRAFT, SAMPLES, CURRENT_JOB, detectLang, certSection } = window.CVI18N;

  const LETTER_FIELDS = [
    'position', 'company', 'jobAd', 'recipient', 'address', 'date',
    'tone', 'gender', 'extra', 'greeting', 'body', 'closing',
  ];
  const LETTER_CHOICES = { tone: ['formal', 'warm', 'concise'], gender: ['neutral', 'f', 'm'] };

  // `lang` is the document language: it decides the default greeting,
  // closing and consent clause.
  const emptyLetter = (lang = 'pl') => ({
    position: '', company: '', jobAd: '', recipient: '', address: '', date: '',
    tone: 'formal', gender: 'neutral', extra: '',
    greeting: DOC[lang].greeting, body: '', closing: DOC[lang].closing,
    consentEnabled: true,
    justify: true,
  });

  const emptyState = (lang = 'pl') => ({
    fullName: '', title: '', email: '', phone: '', location: '', website: '',
    photo: '', summary: '', interests: '',
    consentEnabled: true, consent: DOC[lang].consent,
    consentType: 'standard', consentCompany: '', consentAuto: true,
    skillBars: true,
    justify: false,
    experience: [], education: [], certificates: [], skills: [], languages: [],
    template: 'modern', accent: '#3b5b7d',
    letter: emptyLetter(lang),
    doc: 'cv',
    uiLang: lang,
    docLang: lang,
    isSample: false,
  });

  const sampleState = (lang = 'pl') => {
    const sample = JSON.parse(JSON.stringify(SAMPLES[lang]));
    return {
      ...emptyState(lang),
      ...sample.cv,
      letter: { ...emptyLetter(lang), ...sample.letter },
      isSample: true,
    };
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const form = $('#editor');
  const letterForm = $('#letter-editor');
  const cv = $('#cv');
  const letterSheet = $('#letter');
  const accentCustom = $('#accent-custom');

  let state;

  // ---------- Persistence ----------

  // Coerces anything (saved state, an imported file) into a valid state object,
  // so a corrupt or hand-edited file can never break rendering.
  function normalize(data) {
    if (!data || typeof data !== 'object') return emptyState();
    // Files saved before languages existed are Polish.
    const docLang = LANGS.includes(data.docLang) ? data.docLang : 'pl';
    const out = emptyState(docLang);
    out.uiLang = LANGS.includes(data.uiLang) ? data.uiLang : docLang;
    SIMPLE_FIELDS.forEach((f) => { if (typeof data[f] === 'string') out[f] = data[f]; });
    LISTS.forEach((l) => {
      if (!Array.isArray(data[l])) return;
      out[l] = data[l]
        .filter((i) => i && typeof i === 'object')
        .map((i) => Object.fromEntries(Object.entries(i).map(([k, v]) => [k, v == null ? '' : String(v)])));
    });
    if (typeof data.photo === 'string' && /^data:image\//.test(data.photo)) out.photo = data.photo;
    if (TEMPLATES.includes(data.template)) out.template = data.template;
    if (typeof data.accent === 'string' && /^#[0-9a-f]{6}$/i.test(data.accent)) {
      out.accent = RETIRED_ACCENTS[data.accent.toLowerCase()] || data.accent;
    }
    out.consentEnabled = data.consentEnabled !== false;
    out.skillBars = data.skillBars !== false;
    out.consentType = ['standard', 'company', 'future'].includes(data.consentType) ? data.consentType : 'standard';
    out.consentCompany = typeof data.consentCompany === 'string' ? data.consentCompany : '';
    // The clause follows type, company and language only while the user has not rewritten it.
    out.consentAuto = data.consentAuto === true
      || out.consent === DOC[docLang].consentFor(out.consentType, out.consentCompany.trim());
    out.justify = data.justify === true;
    const letter = data.letter && typeof data.letter === 'object' ? data.letter : {};
    out.letter = emptyLetter(docLang);
    LETTER_FIELDS.forEach((f) => { if (typeof letter[f] === 'string') out.letter[f] = letter[f]; });
    Object.entries(LETTER_CHOICES).forEach(([f, allowed]) => {
      if (!allowed.includes(out.letter[f])) out.letter[f] = allowed[0];
    });
    out.letter.consentEnabled = letter.consentEnabled !== false;
    out.letter.justify = letter.justify !== false;
    out.doc = data.doc === 'letter' ? 'letter' : 'cv';
    out.isSample = data.isSample === true;
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (_) { /* storage unavailable or corrupt */ }
    return null;
  }

  let storageWarned = false;
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (profiles) saveProfiles();
    } catch (_) {
      if (!storageWarned) {
        storageWarned = true;
        toast(t('toastSaveFail'));
      }
    }
  }

  // ---------- Several CVs ("Moje CV") ----------
  // The open CV stays under STORAGE_KEY exactly as before; the other versions wait
  // under PROFILE_PREFIX + id, and LIST_KEY keeps their names and which one is open.
  const LIST_KEY = 'cv-builder:list';
  const PROFILE_PREFIX = 'cv-builder:cv:';
  const canStore = (() => {
    try {
      localStorage.setItem('cv-builder:probe', '1');
      localStorage.removeItem('cv-builder:probe');
      return true;
    } catch (_) { return false; }
  })();
  const memoryStore = new Map(); // used when the browser blocks storage
  const store = {
    get: (k) => (canStore ? localStorage.getItem(k) : memoryStore.get(k) ?? null),
    set(k, v) {
      if (!canStore) { memoryStore.set(k, v); return true; }
      try { localStorage.setItem(k, v); return true; } catch (_) { return false; }
    },
    remove(k) { if (canStore) localStorage.removeItem(k); else memoryStore.delete(k); },
  };
  let profiles = null;
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function autoName(s) {
    const L = s.letter || {};
    const job = [L.position, L.company].map((x) => (x || '').trim()).filter(Boolean).join(' – ');
    return (job || s.title.trim() || s.fullName.trim()).slice(0, 60);
  }
  const profileLabel = (p) => p.name || p.auto || t('cvUntitled');
  const activeProfile = () => profiles.items.find((p) => p.id === profiles.active);

  function loadProfiles() {
    let list = null;
    try { list = JSON.parse(store.get(LIST_KEY) || 'null'); } catch (_) { list = null; }
    const items = Array.isArray(list?.items)
      ? list.items.filter((p) => p && typeof p.id === 'string' && p.id).map((p) => ({
        id: p.id,
        name: typeof p.name === 'string' ? p.name.slice(0, 60) : '',
        auto: typeof p.auto === 'string' ? p.auto : '',
      }))
      : [];
    if (!items.some((p) => p.id === list?.active)) {
      const id = list?.active && typeof list.active === 'string' ? list.active : newId();
      items.unshift({ id, name: '', auto: '' });
      return { active: id, items };
    }
    return { active: list.active, items };
  }

  function saveProfiles() {
    activeProfile().auto = autoName(state);
    store.set(LIST_KEY, JSON.stringify(profiles));
    renderProfiles();
  }

  function renderProfiles() {
    const sel = $('#profile-select');
    const same = sel.options.length === profiles.items.length
      && profiles.items.every((p, i) => sel.options[i].value === p.id);
    if (!same) {
      sel.innerHTML = '';
      profiles.items.forEach((p) => sel.add(new Option(profileLabel(p), p.id)));
    } else {
      profiles.items.forEach((p, i) => {
        const label = profileLabel(p);
        if (sel.options[i].text !== label) sel.options[i].text = label;
      });
    }
    sel.value = profiles.active;
    $('#profile-delete').disabled = profiles.items.length < 2;
  }

  function readProfile(id) {
    try {
      const raw = store.get(PROFILE_PREFIX + id);
      if (raw) return normalize(JSON.parse(raw));
    } catch (_) { /* corrupt: start empty */ }
    return emptyState(state.docLang);
  }

  // Shows `next` as the open CV. The interface language is the viewer's choice,
  // so it does not change with the CV.
  function openState(next) {
    state = { ...next, uiLang: state.uiLang };
    applyLanguage();
    fillForm();
    save();
    render();
    resetTailor();
  }

  // Puts the open CV aside under its id; false when the browser storage is full.
  function stashActive() {
    if (store.set(PROFILE_PREFIX + profiles.active, JSON.stringify(state))) return true;
    toast(t('cvStorageFull'));
    renderProfiles();
    return false;
  }

  function addProfile(next, name) {
    if (!stashActive()) return false;
    const id = newId();
    profiles.items.push({ id, name: (name || '').slice(0, 60), auto: '' });
    profiles.active = id;
    openState(next);
    return true;
  }

  function switchProfile(id) {
    if (id === profiles.active || !profiles.items.some((p) => p.id === id)) return;
    const next = readProfile(id);
    if (!stashActive()) return;
    store.remove(PROFILE_PREFIX + id);
    profiles.active = id;
    openState(next);
    toast(t('cvOpened').replace('{name}', profileLabel(activeProfile())));
  }

  async function deleteProfile() {
    if (profiles.items.length < 2) return;
    const cur = activeProfile();
    if (!(await ask(t('cvDeleteConfirm').replace('{name}', profileLabel(cur)), t('cvDelete')))) return;
    const idx = profiles.items.indexOf(cur);
    profiles.items.splice(idx, 1);
    const nextP = profiles.items[Math.max(0, idx - 1)];
    const next = readProfile(nextP.id);
    store.remove(PROFILE_PREFIX + nextP.id);
    profiles.active = nextP.id;
    openState(next);
    toast(t('cvDeleted'));
  }

  async function renameProfile() {
    const cur = activeProfile();
    const name = await askText(t('cvRenamePrompt'), profileLabel(cur), t('ok'));
    if (name === null) return;
    cur.name = name.slice(0, 60);
    saveProfiles();
  }

  // ---------- Languages ----------

  // t(): interface text in the UI language; d(): text printed on the documents.
  const t = (key) => UI[state.uiLang][key] ?? UI.pl[key] ?? key;
  const d = (key) => DOC[state.docLang][key];

  function applyI18n(root = document) {
    $$('[data-i18n]', root).forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-attr]', root).forEach((el) => {
      el.dataset.i18nAttr.split(';').forEach((pair) => {
        const [attr, key] = pair.split(':');
        el.setAttribute(attr, t(key));
      });
    });
  }

  function applyLanguage() {
    applyI18n();
    $$('template').forEach((tpl) => applyI18n(tpl.content));
    document.documentElement.lang = state.uiLang;
    $('#ui-lang').value = state.uiLang;
    $$('.doc-lang').forEach((s) => { s.value = state.docLang; });
    $$('.sheet').forEach((s) => { s.lang = state.docLang; });
    // English has no grammatical gender in the first person.
    $('.gender-field').hidden = state.docLang === 'en';
  }

  // Switching the document language swaps texts the user never changed
  // (default greeting, closing, consent) and reloads the example if one is shown.
  function setDocLang(lang) {
    const prev = state.docLang;
    if (lang === prev) return;
    if (state.isSample) {
      const keep = { template: state.template, accent: state.accent, doc: state.doc, uiLang: state.uiLang, skillBars: state.skillBars };
      state = { ...sampleState(lang), ...keep };
    } else {
      state.docLang = lang;
      const L = state.letter;
      if (L.greeting === DOC[prev].greeting) L.greeting = DOC[lang].greeting;
      if (L.closing === DOC[prev].closing) L.closing = DOC[lang].closing;
      if (state.consentAuto) state.consent = DOC[lang].consentFor(state.consentType, state.consentCompany.trim());
    }
    state.docLang = lang;
    fillForm();
    save();
    render();
  }

  // While the document language matches the interface, it follows it.
  function setUiLang(lang) {
    const followDoc = state.docLang === state.uiLang;
    state.uiLang = lang;
    applyLanguage();
    if (followDoc) setDocLang(lang);
    applyLanguage();
    save();
    render();
  }

  // ---------- Small UI helpers ----------

  let toastTimer;
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
  }

  // Lets the user pick one of several options; resolves the option id, or null.
  function choose(title, options) {
    const box = $('#choice');
    $('#choice-title').textContent = title;
    const list = $('#choice-list');
    list.innerHTML = '';
    options.forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `choice-opt${o.primary ? ' primary' : ''}`;
      b.dataset.choice = o.id;
      const strong = document.createElement('strong');
      strong.textContent = o.title;
      const span = document.createElement('span');
      span.textContent = o.hint;
      b.append(strong, span);
      list.appendChild(b);
    });
    box.hidden = false;
    list.querySelector('button')?.focus();
    return new Promise((resolve) => {
      const done = (answer) => {
        box.hidden = true;
        box.removeEventListener('click', onClick);
        document.removeEventListener('keydown', onKey);
        resolve(answer);
      };
      const onClick = (ev) => {
        if (ev.target === box) return done(null);
        const b = ev.target.closest('[data-choice]');
        if (b) done(b.dataset.choice || null);
      };
      const onKey = (ev) => { if (ev.key === 'Escape') done(null); };
      box.addEventListener('click', onClick);
      document.addEventListener('keydown', onKey);
    });
  }

  // A waiting message for slow steps (reading a file, asking Claude, building a PDF).
  function busy(text) {
    $('#busy-text').textContent = text || '';
    $('#busy').hidden = !text;
  }

  // In-page replacement for confirm(), which is blocked inside sandboxed frames.
  function ask(message, okLabel = t('ok')) {
    const dialog = $('#dialog');
    $('#dialog-text').textContent = message;
    $('#dialog-ok').textContent = okLabel;
    dialog.hidden = false;
    $('#dialog-ok').focus();
    return new Promise((resolve) => {
      const done = (answer) => {
        dialog.hidden = true;
        dialog.removeEventListener('click', onClick);
        document.removeEventListener('keydown', onKey);
        resolve(answer);
      };
      const onClick = (ev) => {
        if (ev.target === dialog) return done(false);
        const btn = ev.target.closest('[data-answer]');
        if (btn) done(btn.dataset.answer === 'yes');
      };
      const onKey = (ev) => { if (ev.key === 'Escape') done(false); };
      dialog.addEventListener('click', onClick);
      document.addEventListener('keydown', onKey);
    });
  }

  // Same dialog with a text field; resolves to the text, or null when cancelled.
  function askText(message, value, okLabel) {
    const input = $('#dialog-input');
    input.hidden = false;
    input.value = value;
    const answer = ask(message, okLabel);
    input.focus();
    input.select();
    return answer.then((yes) => {
      input.hidden = true;
      return yes ? input.value.trim() : null;
    });
  }
  $('#dialog-input').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); $('#dialog-ok').click(); }
  });

  // ---------- Form <-> state ----------

  let radioGroup = 0;
  function addItem(list, data = {}) {
    const tpl = $(`#tpl-${list}`);
    const node = tpl.content.firstElementChild.cloneNode(true);
    radioGroup += 1;
    $$('[data-field]', node).forEach((el) => {
      const value = data[el.dataset.field];
      if (el.type === 'radio') {
        el.name = `${el.dataset.field}-${radioGroup}`;
        if (value !== undefined) el.checked = el.value === value;
      } else if (value !== undefined) {
        el.value = value;
      }
    });
    $(`[data-list="${list}"] .list`).appendChild(node);
    refreshItem(node);
    return node;
  }

  // Updates the item's heading ("Stanowisko · Firma") and the skill level label.
  function refreshItem(item) {
    const title = $('.item-title', item);
    if (title) {
      title.textContent = $$('[data-title]', item)
        .sort((a, b) => a.dataset.title - b.dataset.title)
        .map((el) => el.value.trim())
        .filter(Boolean)
        .join(' · ');
    }
    const out = $('.level-out', item);
    if (out) out.textContent = $('[data-field="level"]', item).value;
  }

  function fillForm() {
    SIMPLE_FIELDS.forEach((name) => { form.elements[name].value = state[name]; });
    form.elements.consentEnabled.checked = state.consentEnabled;
    form.elements.skillBars.checked = state.skillBars;
    $$('input[name="consentType"]').forEach((r) => { r.checked = r.value === state.consentType; });
    form.elements.consentCompany.value = state.consentCompany;
    $('#consent-company-field').hidden = state.consentType === 'standard';
    form.classList.toggle('no-skill-bars', !state.skillBars);
    LISTS.forEach((list) => {
      $(`[data-list="${list}"] .list`).innerHTML = '';
      state[list].forEach((item) => addItem(list, item));
    });
    syncLookControls();
    fillLetter();
  }

  function fillLetter() {
    LETTER_FIELDS.forEach((name) => { letterForm.elements[name].value = state.letter[name]; });
    letterForm.elements.consentEnabled.checked = state.letter.consentEnabled;
    letterForm.elements.justify.checked = state.letter.justify;
    $('#f-justify').checked = state.justify;
    $$('input[name="doc"]').forEach((r) => { r.checked = r.value === state.doc; });
    document.body.dataset.doc = state.doc;
  }

  function readLetter() {
    LETTER_FIELDS.forEach((name) => { state.letter[name] = letterForm.elements[name].value; });
    state.letter.consentEnabled = letterForm.elements.consentEnabled.checked;
    state.letter.justify = letterForm.elements.justify.checked;
  }

  function syncLookControls() {
    $$('input[name="template"]').forEach((r) => { r.checked = r.value === state.template; });
    let matched = false;
    $$('input[name="accent"]').forEach((r) => {
      r.checked = r.value.toLowerCase() === state.accent.toLowerCase();
      matched = matched || r.checked;
    });
    accentCustom.value = state.accent;
    accentCustom.parentElement.style.boxShadow = matched ? '' : '0 0 0 2px var(--fg)';
    // On phones both pickers scroll sideways: keep the chosen option in view.
    requestAnimationFrame(() => {
      [$('#template-picker input:checked'), $('#accent-picker input:checked')].forEach((input) => {
        const label = input?.closest('label');
        const row = label?.parentElement;
        if (!label || row.scrollWidth <= row.clientWidth) return;
        const target = label.offsetLeft - (row.clientWidth - label.offsetWidth) / 2;
        row.scrollLeft = Math.max(0, target);
      });
    });
  }

  function readForm() {
    SIMPLE_FIELDS.forEach((name) => { state[name] = form.elements[name].value; });
    state.consentEnabled = form.elements.consentEnabled.checked;
    state.skillBars = form.elements.skillBars.checked;
    state.consentType = form.elements.consentType.value || 'standard';
    state.consentCompany = form.elements.consentCompany.value;
    form.classList.toggle('no-skill-bars', !state.skillBars);
    LISTS.forEach((list) => {
      state[list] = $$(`[data-list="${list}"] .item`).map((item) => {
        const obj = {};
        $$('[data-field]', item).forEach((el) => {
          if (el.type !== 'radio' || el.checked) obj[el.dataset.field] = el.value;
        });
        return obj;
      });
    });
  }

  function commit() {
    state.isSample = false;
    save();
    render();
  }

  function update(ev) {
    const item = ev?.target?.closest?.('.item');
    if (item) refreshItem(item);
    readForm();
    commit();
  }

  // ---------- Rendering ----------

  const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const hasText = (obj) => Object.values(obj).some((v) => String(v).trim());
  const filled = (list, keys) => list.filter((item) => keys.some((k) => (item[k] || '').trim()));
  const dateRange = (item) => [item.start, item.end].map((s) => (s || '').trim()).filter(Boolean).map(esc).join(' – ');

  const section = (title, body) => (body ? `
    <section class="section">
      <h2 class="section-title">${esc(title)}</h2>
      ${body}
    </section>` : '');

  function contactList() {
    const row = (label, value) => `<li><span class="k">${label}</span>${value}</li>`;
    const items = [
      state.email.trim() && row(d('kEmail'), esc(state.email)),
      state.phone.trim() && row(d('kPhone'), esc(state.phone)),
      state.location.trim() && row(d('kLocation'), esc(state.location)),
      state.website.trim() && row(d('kWww'), esc(state.website)),
    ].filter(Boolean);
    return items.length ? `<ul class="contact">${items.join('')}</ul>` : '';
  }

  function experienceHtml() {
    return filled(state.experience, ['role', 'company']).map((e) => {
      const bullets = (e.description || '').split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
      return `
        <div class="entry">
          <div class="entry-head">
            <div>
              <div class="entry-title">${esc(e.role)}</div>
              <div class="entry-sub">${esc(e.company)}</div>
            </div>
            <div class="entry-date">${dateRange(e)}</div>
          </div>
          ${bullets.length ? `<ul>${bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
        </div>`;
    }).join('');
  }

  const certHeading = () => certSection(filled(state.certificates, ['name', 'issuer']), DOC[state.docLang]).heading;

  function certificatesHtml() {
    const certs = filled(state.certificates, ['name', 'issuer']);
    const { label } = certSection(certs, DOC[state.docLang]);
    return certs.map((c) => `
      <div class="entry">
        <div class="entry-head">
          <div>
            <div class="entry-title">${esc(c.name)}</div>
            <div class="entry-sub">${esc([label(c), (c.issuer || '').trim()].filter(Boolean).join(' · '))}</div>
          </div>
          <div class="entry-date">${esc((c.date || '').trim())}</div>
        </div>
      </div>`).join('');
  }

  function educationHtml() {
    return filled(state.education, ['school', 'degree']).map((e) => `
      <div class="entry">
        <div class="entry-head">
          <div>
            <div class="entry-title">${esc(e.school)}</div>
            <div class="entry-sub">${esc(e.degree)}</div>
          </div>
          <div class="entry-date">${dateRange(e)}</div>
        </div>
      </div>`).join('');
  }

  function skillsHtml() {
    const skills = filled(state.skills, ['name']);
    if (!state.skillBars) {
      return skills.length
        ? `<div class="tags">${skills.map((s) => `<span class="tag">${esc(s.name.trim())}</span>`).join('')}</div>` : '';
    }
    return skills.map((s) => {
      const level = Math.min(5, Math.max(1, Number(s.level) || 3));
      return `
        <div class="skill">
          ${esc(s.name)}
          <div class="bar"><span style="width:${level * 20}%"></span></div>
        </div>`;
    }).join('');
  }

  function languagesHtml() {
    return filled(state.languages, ['name']).map((l) => `
      <div class="entry-head"><span>${esc(l.name)}</span><span class="entry-date">${esc(l.level === 'ojczysty' ? d('native') : l.level)}</span></div>`).join('');
  }

  function interestsHtml() {
    const tags = state.interests.split(',').map((t) => t.trim()).filter(Boolean);
    return tags.length ? `<div class="tags">${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : '';
  }

  const photoHtml = () => (state.photo ? `<img class="photo" src="${esc(state.photo)}" alt="">` : '');
  const consentHtml = () => (state.consentEnabled && state.consent.trim()
    ? `<p class="consent">${esc(state.consent)}</p>` : '');
  const summaryHtml = () => (state.summary.trim() ? `<p>${esc(state.summary)}</p>` : '');


  // Light tints of the accent (share of accent over white) as CSS variables.
  // Computed here because the in-browser PDF renderer cannot parse color-mix().
  const TINTS = [8, 12, 25, 30, 45];
  function setAccent(el) {
    el.style.setProperty('--accent', state.accent);
    const rgb = [1, 3, 5].map((i) => parseInt(state.accent.slice(i, i + 2), 16));
    TINTS.forEach((pct) => {
      const mixed = rgb.map((c) => Math.round(255 + (c - 255) * pct / 100));
      el.style.setProperty(`--tint-${pct}`, `rgb(${mixed.join(', ')})`);
    });
  }

  // ---------- Icons and infographic parts ----------

  // Line icons (24×24). Colours are written into each SVG instead of taken
  // from CSS, because the in-browser PDF renderer draws SVG without page styles.
  const ICON_PATHS = {
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V17M8 7.2v.01M12 17v-6.5M12 13.5a2.5 2.5 0 0 1 5 0V17"/>',
    github: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v5"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    chat: '<path d="M4 5h11v8H9l-5 3.5z"/><path d="M15 9h5v8.5L16.5 15H11v-2"/>',
    heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
  };
  const icon = (name, color, size = 14) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

  const websiteIcon = (url) => (/linkedin\.com/i.test(url) ? 'linkedin' : /github\.com/i.test(url) ? 'github' : 'globe');

  // Contact details as icon + text rows.
  function contactIcons(color) {
    const rows = [
      ['phone', state.phone], ['mail', state.email], ['pin', state.location],
      [websiteIcon(state.website), state.website],
    ].filter(([, v]) => v.trim());
    return rows.length
      ? `<ul class="ig-contact">${rows.map(([ic, v]) => `<li><span class="ig-ico">${icon(ic, color)}</span><span>${esc(v.trim())}</span></li>`).join('')}</ul>`
      : '';
  }

  // Section with an icon badge in front of the title.
  const iconSection = (ic, title, body) => (body ? `
    <section class="section">
      <h2 class="section-title"><span class="ig-badge">${icon(ic, '#ffffff', 13)}</span>${esc(title)}</h2>
      ${body}
    </section>` : '');

  // Skills as rings filled to the level (1–5); without levels, as tags.
  function skillRings() {
    const skills = filled(state.skills, ['name']);
    if (!state.skillBars || !skills.length) return skillsHtml();
    const C = 2 * Math.PI * 20;
    return `<div class="rings">${skills.map((s) => {
      const level = Math.min(5, Math.max(1, Number(s.level) || 3));
      return `
        <div class="ring">
          <svg width="56" height="56" viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="20" fill="none" stroke="#e2e8f0" stroke-width="5"/>
            <circle cx="24" cy="24" r="20" fill="none" stroke="${state.accent}" stroke-width="5" stroke-linecap="round"
              stroke-dasharray="${(C * level / 5).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 24 24)"/>
            <text x="24" y="28.5" text-anchor="middle" font-size="12" font-weight="700" fill="#1e293b" font-family="Source Sans 3, Arial, sans-serif">${level}/5</text>
          </svg>
          <span class="ring-name">${esc(s.name.trim())}</span>
        </div>`;
    }).join('')}</div>`;
  }

  // Languages with six dots for A1…C2 (native fills all six).
  const CEFR_DOTS = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6, ojczysty: 6 };
  function languageDots() {
    return filled(state.languages, ['name']).map((l) => {
      const on = CEFR_DOTS[l.level] || 0;
      return `
        <div class="lang-dots">
          <div class="entry-head"><span>${esc(l.name)}</span><span class="entry-date">${esc(l.level === 'ojczysty' ? d('native') : l.level)}</span></div>
          <div class="dots">${Array.from({ length: 6 }, (_, i) => `<span class="${i < on ? 'on' : ''}"></span>`).join('')}</div>
        </div>`;
    }).join('');
  }

  // Entries with the date in a left column (used by the Elegant template).
  function gutterEntries(items) {
    return items.map((it) => `
      <div class="g-entry">
        <div class="g-date">${esc(it.date)}</div>
        <div class="g-body">
          <div class="entry-title">${esc(it.title)}</div>
          ${it.sub ? `<div class="entry-sub">${esc(it.sub)}</div>` : ''}
          ${it.bullets?.length ? `<ul>${it.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
        </div>
      </div>`).join('');
  }
  const spanOf = (e) => [e.start, e.end].map((s) => (s || '').trim()).filter(Boolean).join(' – ');
  const elegantExperience = () => gutterEntries(filled(state.experience, ['role', 'company']).map((e) => ({
    title: e.role, sub: e.company, date: spanOf(e),
    bullets: (e.description || '').split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean),
  })));
  const elegantEducation = () => gutterEntries(filled(state.education, ['school', 'degree']).map((e) => ({
    title: e.school, sub: e.degree, date: spanOf(e),
  })));
  function elegantCertificates() {
    const certs = filled(state.certificates, ['name', 'issuer']);
    const { label } = certSection(certs, DOC[state.docLang]);
    return gutterEntries(certs.map((c) => ({
      title: c.name, sub: [label(c), (c.issuer || '').trim()].filter(Boolean).join(' · '), date: (c.date || '').trim(),
    })));
  }
  const inlineList = (items) => (items.length ? `<p class="inline-list">${items.map(esc).join('<span class="sep">·</span>')}</p>` : '');

  const templates = {
    modern: () => `
      <aside class="sidebar">
        ${photoHtml()}
        ${section(d('contact'), contactList())}
        ${section(d('skills'), skillsHtml())}
        ${section(d('languages'), languagesHtml())}
        ${section(d('interests'), interestsHtml())}
      </aside>
      <div class="main">
        <h1 class="name">${esc(state.fullName)}</h1>
        <div class="role">${esc(state.title)}</div>
        ${section(d('profile'), summaryHtml())}
        ${section(d('experience'), experienceHtml())}
        ${section(d('education'), educationHtml())}
        ${section(certHeading(), certificatesHtml())}
        ${consentHtml()}
      </div>`,

    classic: () => {
      const skills = section(d('skills'), skillsHtml());
      const side = section(d('languages'), languagesHtml()) + section(d('interests'), interestsHtml());
      return `
        <header>
          ${photoHtml()}
          <h1 class="name">${esc(state.fullName)}</h1>
          <div class="role">${esc(state.title)}</div>
          ${contactList()}
        </header>
        ${section(d('profile'), summaryHtml())}
        ${section(d('experience'), experienceHtml())}
        ${section(d('education'), educationHtml())}
        ${section(certHeading(), certificatesHtml())}
        ${skills && side.trim() ? `<div class="two-col"><div>${skills}</div><div>${side}</div></div>` : skills + side}
        ${consentHtml()}`;
    },

    minimal: () => {
      const row = (title, body) => (body ? `
        <div class="row section">
          <h2 class="section-title">${esc(title)}</h2>
          <div>${body}</div>
        </div>` : '');
      return `
        <header>
          <div>
            <h1 class="name">${esc(state.fullName)}</h1>
            <div class="role">${esc(state.title)}</div>
            ${contactList()}
          </div>
          ${photoHtml()}
        </header>
        ${row(d('profile'), summaryHtml())}
        ${row(d('experience'), experienceHtml())}
        ${row(d('education'), educationHtml())}
        ${row(certHeading(), certificatesHtml())}
        ${row(d('skills'), skillsHtml())}
        ${row(d('languages'), languagesHtml())}
        ${row(d('interests'), interestsHtml())}
        ${consentHtml()}`;
    },

    // Full-width colour band, then a main column with a timeline and a side column.
    bold: () => `
      <header class="band">
        <div class="band-text">
          <h1 class="name">${esc(state.fullName)}</h1>
          <div class="role">${esc(state.title)}</div>
          ${contactList()}
        </div>
        ${photoHtml()}
      </header>
      <div class="cols">
        <div class="col-main">
          ${section(d('profile'), summaryHtml())}
          ${section(d('experience'), experienceHtml())}
          ${section(d('education'), educationHtml())}
          ${section(certHeading(), certificatesHtml())}
        </div>
        <aside class="col-side">
          ${section(d('skills'), skillsHtml())}
          ${section(d('languages'), languagesHtml())}
          ${section(d('interests'), interestsHtml())}
        </aside>
      </div>
      <div class="foot">${consentHtml()}</div>`,

    // Icons for contact details and sections, skill rings, language dots.
    infographic: () => `
      <header class="ig-head">
        ${state.photo ? `<div class="ig-photo">${photoHtml()}</div>` : ''}
        <div class="ig-id">
          <h1 class="name">${esc(state.fullName)}</h1>
          <div class="role">${esc(state.title)}</div>
        </div>
      </header>
      ${contactIcons(state.accent)}
      <div class="ig-cols">
        <div class="ig-main">
          ${iconSection('user', d('profile'), summaryHtml())}
          ${iconSection('briefcase', d('experience'), experienceHtml())}
          ${iconSection('cap', d('education'), educationHtml())}
          ${iconSection('award', certHeading(), certificatesHtml())}
        </div>
        <aside class="ig-side">
          ${iconSection('star', d('skills'), skillRings())}
          ${iconSection('chat', d('languages'), languageDots())}
          ${iconSection('heart', d('interests'), interestsHtml())}
        </aside>
      </div>
      ${consentHtml()}`,

    // Centred serif letterhead with fine rules; dates in a left column.
    elegant: () => {
      const contact = [state.email, state.phone, state.location, state.website].map((s) => s.trim()).filter(Boolean);
      const skills = filled(state.skills, ['name']).map((s) => s.name.trim());
      const langs = filled(state.languages, ['name'])
        .map((l) => `${l.name.trim()} (${l.level === 'ojczysty' ? d('native') : l.level})`);
      const interests = state.interests.split(',').map((x) => x.trim()).filter(Boolean);
      return `
        <header class="el-head">
          ${photoHtml()}
          <h1 class="name">${esc(state.fullName)}</h1>
          <div class="role">${esc(state.title)}</div>
          ${inlineList(contact)}
        </header>
        ${section(d('profile'), summaryHtml())}
        ${section(d('experience'), elegantExperience())}
        ${section(d('education'), elegantEducation())}
        ${section(certHeading(), elegantCertificates())}
        ${section(d('skills'), inlineList(skills))}
        ${section(d('languages'), inlineList(langs))}
        ${section(d('interests'), inlineList(interests))}
        ${consentHtml()}`;
    },

    // Dense layout to fit long experience on one page.
    compact: () => `
      <header class="cp-head">
        ${photoHtml()}
        <div class="cp-id">
          <h1 class="name">${esc(state.fullName)}</h1>
          <div class="role">${esc(state.title)}</div>
        </div>
        ${contactList()}
      </header>
      <div class="cp-cols">
        <div class="cp-main">
          ${section(d('profile'), summaryHtml())}
          ${section(d('experience'), experienceHtml())}
          ${section(d('education'), educationHtml())}
          ${section(certHeading(), certificatesHtml())}
        </div>
        <aside class="cp-side">
          ${section(d('skills'), skillsHtml())}
          ${section(d('languages'), languagesHtml())}
          ${section(d('interests'), interestsHtml())}
        </aside>
      </div>
      ${consentHtml()}`,
  };

  function isEmpty() {
    return SIMPLE_FIELDS.filter((f) => f !== 'consent').every((f) => !state[f].trim())
      && !state.photo
      && LISTS.every((l) => !state[l].some(hasText));
  }

  const letterEmpty = () => !state.letter.body.trim();
  const docEmpty = () => (state.doc === 'letter' ? letterEmpty() : isEmpty());

  function todayLine() {
    const date = new Date().toLocaleDateString(d('dateLocale'), { day: 'numeric', month: 'long', year: 'numeric' }) + d('dateSuffix');
    return `${state.location.trim() ? `${state.location.trim()}, ` : ''}${date}`;
  }

  function renderLetter() {
    const L = state.letter;
    letterSheet.className = `sheet letter tpl-${state.template}${state.letter.justify ? ' justify' : ''}`;
    setAccent(letterSheet);
    letterForm.elements.date.placeholder = todayLine();
    if (letterEmpty()) {
      letterSheet.innerHTML = `<p class="empty">${esc(t('emptyLetter'))}</p>`;
      return;
    }
    const contact = state.template === 'infographic'
      ? contactIcons(state.accent)
      : [state.email, state.phone, state.location, state.website]
        .map((s) => s.trim()).filter(Boolean).map(esc).join('<br>');
    const to = [
      L.recipient.trim() && `<strong>${esc(L.recipient.trim())}</strong>`,
      L.company.trim() && `<strong>${esc(L.company.trim())}</strong>`,
      L.address.trim() && esc(L.address.trim()),
    ].filter(Boolean).join('');
    const paragraphs = L.body.trim().split(/\n\s*\n/)
      .map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
    const consent = L.consentEnabled && state.consent.trim() ? `<p class="consent">${esc(state.consent)}</p>` : '';
    letterSheet.innerHTML = `
      <header class="lh">
        <div>
          <div class="lh-name">${esc(state.fullName)}</div>
          ${state.title.trim() ? `<div class="lh-role">${esc(state.title)}</div>` : ''}
        </div>
        <div class="lh-contact">${contact}</div>
      </header>
      <p class="date">${esc(L.date.trim() || todayLine())}</p>
      ${to ? `<div class="to">${to}</div>` : ''}
      ${L.position.trim() ? `<p class="subject">${esc(d('subject')(L.position.trim()))}</p>` : ''}
      ${L.greeting.trim() ? `<p class="greeting">${esc(L.greeting.trim())}</p>` : ''}
      <div class="body">${paragraphs}</div>
      ${L.closing.trim() ? `<p class="closing">${esc(L.closing.trim())}</p>` : ''}
      <p class="signature">${esc(state.fullName)}</p>
      ${consent}`;
  }

  function render() {
    renderLetter();
    cv.className = `sheet cv tpl-${state.template}${state.justify ? ' justify' : ''}`;
    setAccent(cv);
    cv.innerHTML = isEmpty()
      ? `<p class="empty">${esc(t('emptyCv'))}</p>`
      : templates[state.template]();

    LISTS.forEach((l) => {
      const n = state[l].filter(hasText).length;
      $(`[data-list="${l}"] .count`).textContent = n ? String(n) : '';
    });
    const thumb = $('#photo-thumb');
    thumb.style.backgroundImage = state.photo ? `url("${state.photo}")` : '';
    thumb.classList.toggle('has-photo', !!state.photo);
    $('#photo-remove').hidden = !state.photo;
    $('#sample-banner').hidden = !state.isSample;
    document.title = state.fullName.trim() ? `CV – ${state.fullName.trim()}` : t('appName');
    fitPreview();
  }

  // Scales the fixed-width A4 sheets down to the width available on screen.
  function fitPreview() {
    $$('.paper-wrap').forEach((wrap) => {
      const sheet = $('.sheet', wrap);
      const available = wrap.clientWidth;
      if (!available) return;
      const scale = Math.min(1, available / sheet.offsetWidth);
      sheet.style.transform = scale < 1 ? `scale(${scale})` : '';
      wrap.style.height = `${Math.ceil(sheet.offsetHeight * scale)}px`;
    });
  }

  function setDoc(doc) {
    state.doc = doc;
    document.body.dataset.doc = doc;
    save();
    window.scrollTo(0, 0);
    fitPreview();
  }

  // ---------- View switching (phones) ----------

  function setView(view) {
    document.body.dataset.view = view;
    $$('[data-view-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewBtn === view)));
    window.scrollTo(0, 0);
    if (view === 'preview') fitPreview();
  }

  // ---------- Photo ----------

  function resizeImage(file, maxSize = 480) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ---------- Files: PDF and JSON ----------

  // Inside claude.ai the page runs in a sandbox where downloads and printing
  // are blocked; there files go through the "downloads" capability instead.
  const downloadsPromise = window.claude?.use
    ? window.claude.use('downloads').catch(() => null)
    : Promise.resolve(null);
  const inSandbox = !!window.claude?.use;

  // Cookie-free counting through GoatCounter's image endpoint (no third-party script).
  function track(path, title, isEvent = false) {
    if (!GOATCOUNTER || inSandbox || location.protocol === 'file:') return;
    const params = new URLSearchParams({ p: path, t: title, rnd: String(Math.random()).slice(2, 10) });
    if (isEvent) params.set('e', 'true');
    else if (document.referrer) params.set('r', document.referrer);
    try {
      new Image().src = `https://${GOATCOUNTER}.goatcounter.com/count?${params}`;
    } catch (_) { /* counting must never break the app */ }
  }

  // File names are kept to ASCII: browsers drop non-Latin download names
  // (the file then arrives as "download" with no extension), and plain names
  // travel better as e-mail attachments. Cyrillic uses Ukrainian romanisation.
  const TRANSLIT = {
    ł: 'l', а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z',
    и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
    с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '',
    ю: 'iu', я: 'ia', ё: 'e', ы: 'y', э: 'e', ъ: '', '’': '', 'ʼ': '', "'": '',
  };
  const asciiSlug = (s) => s.toLowerCase()
    .replace(/[łа-яёєіїґ’ʼ']/g, (c) => TRANSLIT[c] ?? c)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  const fileBase = (prefix = 'cv') => {
    const slug = asciiSlug(state.fullName.trim());
    const base = asciiSlug(prefix) || 'cv';
    return slug ? `${base}-${slug}` : base;
  };

  async function saveFile(filename, data) {
    const downloads = await downloadsPromise;
    if (downloads) {
      try {
        await downloads.save({ filename, data });
        toast(t('toastSaved'));
      } catch (err) {
        if (['rejected_extension', 'extension_not_enabled'].includes(err?.code)) toast(t('formatUnavailable'));
        else if (err?.code !== 'declined') toast(t('toastSaveError'));
      }
      return;
    }
    if (inSandbox) {
      toast(t('toastNoSave'));
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  let html2pdfPromise;
  function loadHtml2pdf() {
    html2pdfPromise ||= new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = HTML2PDF_URL;
      s.onload = () => (window.html2pdf ? resolve(window.html2pdf) : reject(new Error('html2pdf missing')));
      s.onerror = () => { html2pdfPromise = null; reject(new Error('html2pdf failed to load')); };
      document.head.appendChild(s);
    });
    return html2pdfPromise;
  }

  // Square, centre-cropped JPEG bytes of the photo, for the round photo in Word.
  function squarePhotoBytes() {
    if (!state.photo) return Promise.resolve(null);
    return new Promise((resolve) => {
      const img = new Image();
      img.onerror = () => resolve(null);
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = Math.min(side, 400);
        canvas.getContext('2d').drawImage(
          img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height,
        );
        canvas.toBlob(async (blob) => {
          resolve(blob ? new Uint8Array(await blob.arrayBuffer()) : null);
        }, 'image/jpeg', 0.9);
      };
      img.src = state.photo;
    });
  }

  async function exportDocx() {
    const isLetter = state.doc === 'letter';
    if (docEmpty()) {
      toast(t(isLetter ? 'needLetter' : 'needCv'));
      return;
    }
    track(isLetter ? 'docx-list' : 'docx-cv', isLetter ? 'Word: list motywacyjny' : 'Word: CV', true);
    let blob;
    try {
      const ctx = { doc: DOC[state.docLang], filled, dateLine: todayLine() };
      blob = isLetter
        ? window.CVDocx.buildLetter(state, ctx)
        : window.CVDocx.buildCv(state, { ...ctx, photo: await squarePhotoBytes() });
    } catch (_) {
      toast(t('docxFail'));
      return;
    }
    await saveFile(`${fileBase(isLetter ? d('fileLetter') : 'cv')}.docx`, blob);
  }

  const LANG_TAG = { pl: 'pl-PL', uk: 'uk-UA', en: 'en-GB' };

  // Text PDF in one column: what applicant tracking systems read reliably.
  async function exportAtsPdf(isLetter) {
    busy(t('atsPdfBusy'));
    try {
      const doc = DOC[state.docLang];
      const blocks = isLetter
        ? CVAts.letterBlocks(state, doc, todayLine())
        : CVAts.cvBlocks(state, doc, certSection);
      const name = state.fullName.trim();
      const blob = await CVAtsPdf.build(blocks, {
        accent: state.accent,
        justify: isLetter ? state.letter.justify : state.justify,
        lang: LANG_TAG[state.docLang],
        title: [isLetter ? d('fileLetter').replace(/-/g, ' ') : 'CV', name].filter(Boolean).join(' – '),
        author: name,
        subject: state.title.trim() || state.letter.position.trim(),
        keywords: filled(state.skills, ['name']).map((x) => x.name.trim()).join(', '),
        fontBase: 'fonts/',
      });
      busy(null);
      await saveFile(`${fileBase(isLetter ? d('fileLetter') : 'cv')}.pdf`, blob);
    } catch (_) {
      busy(null);
      toast(t('atsPdfFail'));
    }
  }

  async function exportPdf() {
    const isLetter = state.doc === 'letter';
    if (docEmpty()) {
      toast(t(isLetter ? 'needLetter' : 'needCv'));
      return;
    }
    const multiColumn = !isLetter && CVAts.MULTI_COLUMN.includes(state.template);
    const kind = await choose(t('pdfChoiceTitle'), [
      { id: 'ats', title: t('pdfAts'), hint: t('pdfAtsHint'), primary: true },
      {
        id: 'design',
        title: t('pdfDesign'),
        hint: t(inSandbox ? 'pdfDesignHintImage' : multiColumn ? 'pdfDesignHintMulti' : 'pdfDesignHint'),
      },
    ]);
    if (!kind) return;
    track(`${kind === 'ats' ? 'pdf-ats' : 'pdf'}-${isLetter ? 'list' : 'cv'}`, `PDF ${kind}: ${isLetter ? 'list' : 'CV'}`, true);
    if (kind === 'ats') {
      await exportAtsPdf(isLetter);
      return;
    }
    // Standalone: the browser's print dialog gives a crisp PDF with selectable text.
    if (!inSandbox) {
      window.print();
      return;
    }
    const btn = $('#btn-pdf');
    btn.disabled = true;
    const label = btn.innerHTML;
    btn.textContent = t('pdfBusy');
    try {
      const html2pdf = await loadHtml2pdf();
      await document.fonts?.ready;
      // Render an unscaled copy off-screen so the PDF does not depend on the
      // phone's screen size.
      const holder = document.createElement('div');
      holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;';
      const copy = (isLetter ? letterSheet : cv).cloneNode(true);
      copy.style.transform = '';
      copy.style.boxShadow = 'none';
      // A hair under A4 height, so rounding never spills a blank second page.
      copy.style.minHeight = '1118px';
      holder.appendChild(copy);
      document.body.appendChild(holder);
      try {
        const blob = await html2pdf().set({
          margin: 0,
          image: { type: 'jpeg', quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 794 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'], avoid: ['.entry', '.skill', '.body p'] },
        }).from(copy).outputPdf('blob');
        await saveFile(`${fileBase(isLetter ? d('fileLetter') : 'cv')}.pdf`, blob);
      } finally {
        holder.remove();
      }
    } catch (_) {
      toast(t('pdfFail'));
    } finally {
      btn.disabled = false;
      btn.innerHTML = label;
    }
  }

  // ---------- ATS check ----------

  const atsPanel = $('#ats-panel');
  const atsAd = $('#ats-ad');

  function renderAts() {
    const r = CVAts.check(state, { doc: DOC[state.docLang], uiLang: state.uiLang, certSection, adText: state.letter.jobAd });
    const ring = $('#ats-ring');
    ring.dataset.level = r.level;
    ring.style.setProperty('--pct', r.score);
    $('#ats-score').textContent = String(r.score);
    $('#ats-verdict').textContent = r.verdict;
    const list = $('#ats-list');
    list.innerHTML = '';
    const ICON = { ok: '✓', warn: '!', fail: '✕', info: 'i' };
    r.items.forEach((it) => {
      const li = document.createElement('li');
      li.className = `ats-item ${it.status}`;
      const mark = document.createElement('span');
      mark.className = 'ats-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = ICON[it.status];
      const body = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = it.title;
      const text = document.createElement('p');
      text.textContent = it.text;
      body.append(title, text);
      li.append(mark, body);
      list.appendChild(li);
    });
    const kw = $('#ats-kw-result');
    kw.innerHTML = '';
    const group = (label, words, cls) => {
      if (!words.length) return;
      const addable = cls === 'missing';
      const wrap = document.createElement('div');
      wrap.className = 'kw-group';
      const h = document.createElement('p');
      h.className = 'kw-label';
      h.textContent = `${label} (${words.length})`;
      const chips = document.createElement('div');
      chips.className = 'kw-chips';
      words.forEach((w) => {
        const c = document.createElement(addable ? 'button' : 'span');
        c.className = `kw ${cls}`;
        if (addable) {
          c.type = 'button';
          c.dataset.kw = w;
          c.textContent = `+ ${w}`;
        } else {
          c.textContent = w;
        }
        chips.appendChild(c);
      });
      wrap.append(h, chips);
      if (addable) {
        const hint = document.createElement('p');
        hint.className = 'kw-hint';
        hint.textContent = t('tailorKwHint');
        wrap.appendChild(hint);
      }
      kw.appendChild(wrap);
    };
    group(t('atsMissing'), r.keywords.missing, 'missing');
    group(t('atsFound'), r.keywords.found, 'found');
    $('#ats-text').textContent = r.text;
  }

  function openAts() {
    closeMenu();
    atsAd.value = state.letter.jobAd;
    renderAts();
    atsPanel.hidden = false;
    document.body.classList.add('panel-open');
    $('#ats-close').focus();
  }
  function closeAts() {
    atsPanel.hidden = true;
    document.body.classList.remove('panel-open');
  }

  // ---------- Tailoring the CV to a job ad ----------

  function addSkillFromAd(word) {
    const key = word.toLowerCase();
    if (!state.skills.some((s) => s.name.trim().toLowerCase() === key)) {
      state.skills.push({ name: word, level: '3' });
      fillForm();
      commit();
    }
    renderAts();
    toast(t('tailorAdded').replace('{word}', word));
  }
  $('#ats-kw-result').addEventListener('click', (ev) => {
    const chip = ev.target.closest('[data-kw]');
    if (chip) addSkillFromAd(chip.dataset.kw);
  });

  const tailorStatus = $('#tailor-status');
  const setTailorStatus = (text) => { tailorStatus.textContent = text; tailorStatus.hidden = !text; };
  function resetTailor() {
    $('#tailor-list').innerHTML = '';
    setTailorStatus('');
  }

  // Name for a CV version made for this ad: position and company from the letter,
  // else the first line of the ad.
  function adName() {
    const L = state.letter;
    const job = [L.position.trim(), L.company.trim()].filter(Boolean).join(' – ');
    if (job) return job;
    const first = L.jobAd.split('\n').map((s) => s.trim()).find(Boolean) || '';
    return first.length > 50 ? `${first.slice(0, 48).trim()}…` : first;
  }

  $('#btn-tailor-copy').addEventListener('click', () => {
    if (!state.letter.jobAd.trim()) {
      toast(t('tailorNeedAd'));
      atsAd.focus();
      return;
    }
    const name = adName();
    if (addProfile({ ...clone(state), isSample: false }, name)) {
      renderAts();
      toast(t('cvCopied').replace('{name}', name));
    }
  });

  const LANG_NAMES = { pl: 'Polish', uk: 'Ukrainian', en: 'English' };
  function tailorPrompt() {
    const cv = {
      title: state.title,
      summary: state.summary,
      experience: state.experience.map((e, index) => ({
        index, role: e.role, company: e.company, start: e.start, end: e.end, description: e.description,
      })),
      education: state.education.filter(hasText).map((e) => ({ school: e.school, degree: e.degree })),
      certificates: state.certificates.filter(hasText).map((c) => [c.name, c.issuer].filter(Boolean).join(', ')),
      skills: state.skills.map((s) => s.name.trim()).filter(Boolean),
      languages: state.languages.filter(hasText).map((l) => `${l.name} ${l.level}`.trim()),
    };
    return [
      'You help a candidate tailor their CV to a job ad. Suggest edits; the candidate accepts or rejects each one.',
      'Return only JSON with exactly this shape:',
      '{"title":{"text":"","why":""},"summary":{"text":"","why":""},"experience":[{"index":0,"description":"","why":""}],"skills":[{"name":"","why":""}]}',
      'Rules:',
      `- CV text (title, summary, description, skill names) must be in ${LANG_NAMES[state.docLang]}. Every "why" is one short sentence in ${LANG_NAMES[state.uiLang]}.`,
      '- Never invent facts: no new employers, duties, tools, numbers, certificates or skills that the CV does not show. Only reword, reorder and emphasise what is already in the CV, using the wording of the ad where it truthfully describes the same thing.',
      '- title: a job title for under the name, close to the position in the ad, only if it is truthful for this candidate; otherwise empty text.',
      '- summary: 2-4 sentences aimed at this ad, built only from facts in the CV.',
      '- experience: only jobs whose description you would change; description = the full new list of duties and achievements, one per line, without bullet characters, the ones most relevant to the ad first. Keep every fact from the original.',
      '- skills: at most 8 skills the ad asks for that the CV clearly shows elsewhere (in duties, education or certificates) but that are missing from the skills list.',
      '- Leave out anything you would not change (empty text, empty arrays).',
      '',
      'Job ad:',
      `"""${state.letter.jobAd.trim().slice(0, 15000)}"""`,
      '',
      'CV (JSON):',
      JSON.stringify(cv),
    ].join('\n');
  }

  const cleanLines = (text) => String(text).split('\n')
    .map((l) => l.replace(/^\s*(?:[-•*·–▪●]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
    .join('\n');

  // Turns the model's JSON into suggestion cards; anything malformed is dropped.
  function tailorSuggestions(data) {
    const out = [];
    const str = (v) => (typeof v === 'string' ? v.trim() : '');
    const title = str(data?.title?.text);
    if (title && title !== state.title.trim()) {
      out.push({ label: t('fTitle'), why: str(data.title.why), current: state.title, proposed: title, apply: () => { state.title = title; } });
    }
    const summary = str(data?.summary?.text);
    if (summary && summary !== state.summary.trim()) {
      out.push({ label: t('secSummary'), why: str(data.summary.why), current: state.summary, proposed: summary, apply: () => { state.summary = summary; } });
    }
    const seen = new Set();
    (Array.isArray(data?.experience) ? data.experience : []).forEach((e) => {
      const i = Number(e?.index);
      const job = state.experience[i];
      const text = cleanLines(str(e?.description));
      if (!job || seen.has(i) || !text || text === cleanLines(job.description)) return;
      seen.add(i);
      const name = [job.role, job.company].map((x) => x.trim()).filter(Boolean).join(' – ');
      out.push({
        label: `${t('secExperience')}${name ? `: ${name}` : ''}`,
        why: str(e.why), current: job.description, proposed: text,
        apply: () => { job.description = text; },
      });
    });
    const have = new Set(state.skills.map((s) => s.name.trim().toLowerCase()));
    const skills = [];
    (Array.isArray(data?.skills) ? data.skills : []).forEach((s) => {
      const name = str(typeof s === 'string' ? s : s?.name);
      if (name && !have.has(name.toLowerCase()) && skills.length < 8) {
        have.add(name.toLowerCase());
        skills.push({ name, why: str(s?.why) });
      }
    });
    if (skills.length) {
      out.push({
        label: t('tailorSkills'),
        why: skills.map((s) => s.why).filter(Boolean).slice(0, 2).join(' '),
        current: '',
        proposed: skills.map((s) => s.name).join(', '),
        apply: () => { skills.forEach((s) => state.skills.push({ name: s.name, level: '3' })); },
      });
    }
    return out;
  }

  function applySuggestions(list) {
    list.forEach((s) => {
      if (s.done) return;
      s.apply();
      s.done = true;
      s.card.classList.add('done');
      s.button.disabled = true;
      s.button.textContent = `✓ ${t('tailorApplied')}`;
    });
    fillForm();
    commit();
    renderAts();
    const all = $('#tailor-apply-all');
    if (all && list.length && !all.disabled && $$('.tailor-card:not(.done)').length === 0) all.remove();
  }

  function renderTailor(list) {
    const box = $('#tailor-list');
    box.innerHTML = '';
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    list.forEach((s) => {
      const card = el('article', 'tailor-card');
      card.appendChild(el('strong', null, s.label));
      if (s.why) card.appendChild(el('p', 'tailor-why', s.why));
      card.appendChild(el('p', 'tailor-new', s.proposed));
      if (s.current.trim()) {
        const det = el('details');
        det.append(el('summary', null, t('tailorNow')), el('p', null, s.current));
        card.appendChild(det);
      }
      const b = el('button', 'btn btn-small', t('tailorApply'));
      b.type = 'button';
      b.addEventListener('click', () => applySuggestions([s]));
      card.appendChild(b);
      s.card = card;
      s.button = b;
      box.appendChild(card);
    });
    if (list.length > 1) {
      const all = el('button', 'btn btn-small btn-primary', t('tailorApplyAll'));
      all.type = 'button';
      all.id = 'tailor-apply-all';
      all.addEventListener('click', () => { applySuggestions(list); all.remove(); });
      box.appendChild(all);
    }
  }

  $('#btn-tailor-ai').addEventListener('click', async () => {
    if (!sampleFn) return;
    if (!state.letter.jobAd.trim()) {
      toast(t('tailorNeedAd'));
      atsAd.focus();
      return;
    }
    if (isEmpty()) {
      toast(t('aiNeedCv'));
      return;
    }
    const btn = $('#btn-tailor-ai');
    btn.disabled = true;
    resetTailor();
    setTailorStatus(t('tailorThinking'));
    const forProfile = profiles.active;
    try {
      const data = await sampleFn.json(tailorPrompt(), { cache: false });
      if (profiles.active !== forProfile) return; // the user opened another CV meanwhile
      const list = tailorSuggestions(data);
      renderTailor(list);
      setTailorStatus(t(list.length ? 'tailorReady' : 'tailorNone'));
    } catch (err) {
      const messages = { not_granted: t('aiNotGranted'), rate_limited: t('aiRateLimited') };
      setTailorStatus(messages[err?.code] || t('tailorFail'));
      if (['not_granted', 'sampling_disabled', 'capability_disabled', 'capability_removed', 'not_declared'].includes(err?.code)) hideAi();
    } finally {
      btn.disabled = false;
    }
  });

  // ---------- Loading a CV from a PDF / Word file ----------

  async function importCvFile(file) {
    busy(t('importReading'));
    let extracted;
    try {
      extracted = await CVImport.extractText(file);
    } catch (err) {
      busy(null);
      const code = err?.code;
      const key = { oldWord: 'importOldWord', unsupported: 'importUnsupported', locked: 'importLocked', corrupt: 'importCorrupt' }[code] || 'importFail';
      toast(t(key));
      return;
    }
    if (extracted.text.replace(/\s/g, '').length < 40) {
      busy(null);
      toast(t('importScan'));
      return;
    }
    let parsed = null;
    if (sampleFn) {
      busy(t('importAi'));
      try { parsed = await CVImport.aiParse(sampleFn, extracted.text); } catch (_) { parsed = null; }
    }
    if (!parsed) parsed = CVImport.parse(extracted.lines);
    busy(null);
    const n = CVImport.counts(parsed);
    if (!parsed.fullName && !n.jobs && !n.schools && !n.skills) {
      toast(t('importEmpty'));
      return;
    }
    if (!isEmpty() && !state.isSample && !(await ask(t('confirmImport'), t('replace')))) return;
    const docLang = LANGS.includes(parsed.docLang) ? parsed.docLang : state.docLang;
    const keep = {
      template: state.template,
      accent: state.accent,
      uiLang: state.uiLang,
      skillBars: state.skillBars,
      letter: state.letter,
      photo: state.isSample ? '' : state.photo,
      doc: 'cv',
    };
    const next = normalize({ ...parsed, docLang });
    if (!parsed.consent) {
      next.consent = DOC[docLang].consent;
      next.consentEnabled = docLang === 'pl';
    }
    state = { ...next, ...keep, isSample: false };
    applyLanguage();
    fillForm();
    save();
    render();
    setView('edit');
    toast(t('importDone').replace('%j', n.jobs).replace('%s', n.schools).replace('%k', n.skills));
    openAts();
  }

  // ---------- Events ----------

  // Consent clause: typing in it makes it the user's own text; changing the type
  // or company regenerates it (after asking, if the user rewrote it).
  $('#f-consent').addEventListener('input', () => { state.consentAuto = false; });
  async function regenerateConsent() {
    const type = form.elements.consentType.value || 'standard';
    const companyInput = form.elements.consentCompany;
    if (type !== 'standard' && !companyInput.value.trim() && state.letter.company.trim()) {
      companyInput.value = state.letter.company.trim();
    }
    state.consentType = type;
    state.consentCompany = companyInput.value;
    $('#consent-company-field').hidden = type === 'standard';
    const next = DOC[state.docLang].consentFor(type, state.consentCompany.trim());
    if (next === state.consent) return;
    if (!state.consentAuto && state.consent.trim() && !(await ask(t('confirmConsent'), t('replace')))) {
      commit();
      return;
    }
    state.consent = next;
    state.consentAuto = true;
    form.elements.consent.value = next;
    commit();
  }
  $('#consent-type').addEventListener('change', regenerateConsent);
  $('#f-consentCompany').addEventListener('input', regenerateConsent);

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', (ev) => ev.preventDefault());

  form.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('button');
    if (!btn) return;
    if (btn.dataset.add) {
      const node = addItem(btn.dataset.add);
      $('input, textarea', node)?.focus();
    } else if (btn.hasAttribute('data-remove')) {
      const item = btn.closest('.item');
      const typed = $$('input:not([type=range]):not([type=radio]), textarea', item).some((el) => el.value.trim());
      if (typed && !(await ask(t('confirmRemoveItem'), t('remove')))) return;
      item.remove();
    } else if (btn.dataset.move) {
      const item = btn.closest('.item');
      if (btn.dataset.move === '-1' && item.previousElementSibling) {
        item.parentNode.insertBefore(item, item.previousElementSibling);
      } else if (btn.dataset.move === '1' && item.nextElementSibling) {
        item.parentNode.insertBefore(item.nextElementSibling, item);
      }
      btn.focus();
    } else {
      return;
    }
    readForm();
    commit();
  });

  $('#template-picker').addEventListener('change', (ev) => {
    state.template = ev.target.value;
    commit();
  });
  $('#accent-picker').addEventListener('change', (ev) => {
    if (ev.target.name === 'accent') {
      state.accent = ev.target.value;
      syncLookControls();
      commit();
    }
  });
  accentCustom.addEventListener('input', () => {
    state.accent = accentCustom.value;
    syncLookControls();
    commit();
  });

  $('#photo-input').addEventListener('change', async (ev) => {
    ev.stopPropagation();
    const file = ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    try {
      state.photo = await resizeImage(file);
      commit();
    } catch (_) {
      toast(t('photoFail'));
    }
  });
  $('#photo-input').addEventListener('input', (ev) => ev.stopPropagation());

  $('#photo-remove').addEventListener('click', () => {
    state.photo = '';
    commit();
  });

  // ---------- Cover letter ----------

  $('#doc-picker').addEventListener('change', (ev) => setDoc(ev.target.value));

  letterForm.addEventListener('input', () => { readLetter(); commit(); });
  letterForm.addEventListener('change', () => { readLetter(); commit(); });
  letterForm.addEventListener('submit', (ev) => ev.preventDefault());

  function setBody(text) {
    letterForm.elements.body.value = text;
    readLetter();
    commit();
  }

  // Builds a letter from the CV without AI, in the document language
  // (the sentences live in i18n.js).
  function draftFromCv() {
    const L = state.letter;
    const jobs = filled(state.experience, ['role', 'company']).map((j) => ({
      role: j.role.trim(),
      company: j.company.trim(),
      current: CURRENT_JOB.test(j.end || ''),
      bullets: (j.description || '').split('\n')
        .map((l) => l.replace(/^[-•*]\s*/, '').trim().replace(/\.$/, '')).filter(Boolean).slice(0, 3),
    }));
    return DRAFT[state.docLang]({
      gender: L.gender,
      tone: L.tone,
      position: L.position.trim() || state.title.trim(),
      company: L.company.trim(),
      jobs,
      skills: filled(state.skills, ['name']).map((s) => s.name.trim()).slice(0, 5),
      langs: filled(state.languages, ['name'])
        .filter((l) => l.level !== 'ojczysty')
        .map((l) => ({ name: l.name.trim(), level: l.level })),
      summary: state.summary.trim(),
    });
  }

  $('#btn-draft').addEventListener('click', async () => {
    if (state.letter.body.trim() && !(await ask(t('confirmDraft'), t('replace')))) return;
    setBody(draftFromCv());
    toast(t('draftDone'));
  });

  // Plain-text CV for the AI prompt.
  function cvAsText() {
    const lines = [];
    const push = (label, value) => { if (value && value.trim()) lines.push(`${label}: ${value.trim()}`); };
    const span = (e) => [e.start, e.end].filter(Boolean).join(' – ');
    push('Name', state.fullName);
    push('Current title', state.title);
    push('Summary', state.summary);
    filled(state.experience, ['role', 'company']).forEach((e) => {
      lines.push(`Experience: ${[e.role, e.company].map((s) => s.trim()).filter(Boolean).join(', ')} (${span(e)})`);
      (e.description || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => lines.push(`  - ${l}`));
    });
    filled(state.education, ['school', 'degree']).forEach((e) => {
      lines.push(`Education: ${[e.school, e.degree].map((s) => s.trim()).filter(Boolean).join(', ')} (${span(e)})`);
    });
    filled(state.certificates, ['name', 'issuer']).forEach((c) => {
      lines.push(`${c.type === 'course' ? 'Course' : 'Certificate'}: ${[c.name, c.issuer, c.date].map((s) => (s || '').trim()).filter(Boolean).join(', ')}`);
    });
    const skills = filled(state.skills, ['name'])
      .map((s) => (state.skillBars ? `${s.name.trim()} (${s.level}/5)` : s.name.trim()));
    if (skills.length) lines.push(`Skills: ${skills.join(', ')}`);
    const langs = filled(state.languages, ['name'])
      .map((l) => `${l.name.trim()} (${l.level === 'ojczysty' ? 'native' : l.level})`);
    if (langs.length) lines.push(`Languages: ${langs.join(', ')}`);
    push('Interests', state.interests);
    return lines.join('\n');
  }

  function aiPrompt() {
    const L = state.letter;
    const language = d('promptName');
    const tone = {
      formal: 'formal and professional',
      warm: 'warm and personal, but professional',
      concise: 'concise and to the point (about 150 words)',
    }[L.tone];
    const gender = state.docLang === 'en' ? '' : {
      f: ' Use feminine grammatical forms for the writer.',
      m: ' Use masculine grammatical forms for the writer.',
      neutral: ' Avoid gendered grammatical forms for the writer (e.g. prefer present tense or phrases like "my experience includes").',
    }[L.gender];
    return [
      `Write the body of a cover letter in ${language}.`,
      '',
      'Rules:',
      `- Return ONLY the body paragraphs in ${language} (3–4 paragraphs, 180–280 words in total), separated by a blank line.`,
      '- No greeting at the start, no closing such as "Yours sincerely", no signature, no date, no headings and no Markdown.',
      `- First person singular.${gender}`,
      `- Tone: ${tone}.`,
      '- Use only facts from the CV. Do not invent experience, numbers, companies or certificates. If the job ad asks for something that is not in the CV, do not claim the candidate has it.',
      '- If a job ad is given, refer specifically to its 2–3 most important requirements and show how the candidate\'s experience matches them.',
      '- Avoid empty clichés ("I am a creative and communicative person"); use concrete details from the CV.',
      '- The CV and the job ad may be in another language; the letter must still be written entirely in ' + language + '.',
      '',
      `Position: ${L.position.trim() || state.title.trim() || '(not given)'}`,
      `Company: ${L.company.trim() || '(not given)'}`,
      L.extra.trim() ? `Emphasise: ${L.extra.trim()}` : '',
      '',
      'Job ad:',
      `"""${L.jobAd.trim() || '(not given)'}"""`,
      '',
      'Candidate CV:',
      `"""${cvAsText() || '(empty)'}"""`,
    ].filter((line, i, all) => line !== '' || all[i - 1] !== '').join('\n');
  }

  const samplePromise = window.claude?.use
    ? window.claude.use('sample').catch(() => null)
    : Promise.resolve(null);
  let sampleFn = null;
  let aiAbort = null;
  const aiStatus = $('#ai-status');
  const setAiStatus = (text) => { aiStatus.textContent = text; aiStatus.hidden = !text; };
  const hideAi = () => {
    $$('.ai-only').forEach((el) => { el.hidden = true; });
    document.body.classList.remove('has-ai');
  };

  samplePromise.then((fn) => {
    sampleFn = fn;
    if (fn) $$('.ai-only').forEach((el) => { el.hidden = false; });
    document.body.classList.toggle('has-ai', !!fn);
  });

  $('#btn-ai').addEventListener('click', async () => {
    if (!sampleFn) return;
    if (isEmpty()) {
      toast(t('aiNeedCv'));
      return;
    }
    if (state.letter.body.trim() && !(await ask(t('confirmAi'), t('replace')))) return;
    const previous = state.letter.body;
    const body = letterForm.elements.body;
    const aiBtn = $('#btn-ai');
    const stopBtn = $('#btn-ai-stop');
    aiAbort = new AbortController();
    aiBtn.disabled = true;
    stopBtn.hidden = false;
    body.readOnly = true;
    setAiStatus(t('aiThinking'));
    let got = false;
    try {
      const { text } = await sampleFn(aiPrompt(), {
        signal: aiAbort.signal,
        cache: false,
        onText: ({ text: partial }) => {
          got = true;
          setAiStatus(t('aiWriting'));
          body.value = partial;
          state.letter.body = partial;
          renderLetter();
          fitPreview();
        },
      });
      setBody(text.trim());
      setAiStatus(t('aiDone'));
    } catch (err) {
      const kept = (err?.text || '').trim();
      setBody(kept || (got ? body.value : previous));
      const messages = {
        cancelled: t(kept ? 'aiCancelledKept' : 'aiCancelled'),
        not_granted: t('aiNotGranted'),
        rate_limited: t('aiRateLimited'),
        prompt_too_large: t('aiTooLarge'),
      };
      setAiStatus(messages[err?.code] || t('aiFailed'));
      if (['not_granted', 'sampling_disabled', 'capability_disabled', 'capability_removed', 'not_declared'].includes(err?.code)) hideAi();
    } finally {
      aiBtn.disabled = false;
      stopBtn.hidden = true;
      body.readOnly = false;
      aiAbort = null;
    }
  });
  $('#btn-ai-stop').addEventListener('click', () => aiAbort?.abort());

  const menu = $('#menu');
  const moreBtn = $('#btn-more');
  const closeMenu = () => { menu.classList.remove('open'); moreBtn.setAttribute('aria-expanded', 'false'); };
  moreBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const open = menu.classList.toggle('open');
    moreBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (ev) => { if (!menu.contains(ev.target)) closeMenu(); });
  menu.addEventListener('click', (ev) => { if (ev.target.closest('button')) closeMenu(); });

  $('#btn-sample').addEventListener('click', async () => {
    if ((!isEmpty() || !letterEmpty()) && !state.isSample
      && !(await ask(t('confirmSample'), t('replace')))) return;
    state = {
      ...sampleState(state.docLang),
      template: state.template, accent: state.accent, doc: state.doc, uiLang: state.uiLang,
    };
    fillForm();
    save();
    render();
  });

  const clearAll = async () => {
    if ((!isEmpty() || !letterEmpty()) && !state.isSample
      && !(await ask(t('confirmClear'), t('reset')))) return;
    state = { ...emptyState(state.docLang), template: state.template, accent: state.accent, uiLang: state.uiLang };
    fillForm();
    save();
    render();
    $('#editor details.card').open = true;
    setView('edit');
  };
  $('#btn-reset').addEventListener('click', clearAll);
  $('#btn-start-empty').addEventListener('click', clearAll);

  $('#btn-export').addEventListener('click', () => {
    saveFile(`${fileBase(t('backupFile'))}.json`, JSON.stringify(state, null, 2));
  });

  $('#btn-import').addEventListener('change', async (ev) => {
    const file = ev.target.files[0];
    ev.target.value = '';
    closeMenu();
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid');
      // The file's document language is kept; the interface stays in the viewer's language.
      state = { ...normalize(data), isSample: false, uiLang: state.uiLang };
      applyLanguage();
      fillForm();
      save();
      render();
      toast(t('importOk'));
    } catch (_) {
      toast(t('importBad'));
    }
  });

  $('#profile-select').addEventListener('change', (ev) => switchProfile(ev.target.value));
  $('#profile-new').addEventListener('click', () => {
    const look = {
      template: state.template, accent: state.accent, skillBars: state.skillBars, justify: state.justify,
    };
    if (addProfile({ ...emptyState(state.docLang), ...look }, '')) {
      setView('edit');
      $('#editor details.card').open = true;
      toast(t('cvCreated'));
    }
  });
  $('#profile-copy').addEventListener('click', () => {
    const name = `${profileLabel(activeProfile())} (${t('cvCopySuffix')})`;
    if (addProfile({ ...clone(state), isSample: false }, name)) toast(t('cvCopied').replace('{name}', name));
  });
  $('#profile-rename').addEventListener('click', renameProfile);
  $('#profile-delete').addEventListener('click', deleteProfile);

  $('#btn-pdf').addEventListener('click', exportPdf);
  $('#f-justify').addEventListener('change', (ev) => {
    state.justify = ev.target.checked;
    commit();
  });
  $('#btn-ats').addEventListener('click', openAts);
  $('#btn-ats-menu').addEventListener('click', openAts);
  $('#ats-close').addEventListener('click', closeAts);
  atsPanel.addEventListener('click', (ev) => { if (ev.target === atsPanel) closeAts(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !atsPanel.hidden) closeAts(); });
  // The job ad is shared with the cover letter form.
  atsAd.addEventListener('input', () => {
    state.letter.jobAd = atsAd.value;
    letterForm.elements.jobAd.value = atsAd.value;
    save();
    renderAts();
  });
  $('#cv-file').addEventListener('change', (ev) => {
    const file = ev.target.files[0];
    ev.target.value = '';
    closeMenu();
    if (file) importCvFile(file);
  });
  $('#btn-docx').addEventListener('click', exportDocx);

  $('#ui-lang').addEventListener('change', (ev) => setUiLang(ev.target.value));
  $$('.doc-lang').forEach((sel) => sel.addEventListener('change', (ev) => {
    ev.stopPropagation();
    setDocLang(ev.target.value);
    applyLanguage();
  }));
  $$('.doc-lang').forEach((sel) => sel.addEventListener('input', (ev) => ev.stopPropagation()));

  $$('[data-view-btn]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.viewBtn)));

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(fitPreview);
    $$('.paper-wrap').forEach((w) => ro.observe(w));
  } else {
    window.addEventListener('resize', fitPreview);
  }
  document.fonts?.ready.then(fitPreview);
  window.addEventListener('beforeprint', () => { $$('.sheet').forEach((s) => { s.style.transform = ''; }); });
  window.addEventListener('afterprint', fitPreview);

  // ---------- Init ----------
  // First visit opens with clearly marked sample data, so the tool shows what it does.
  // The first visit picks the phone's or browser's language.
  state = load() || sampleState(detectLang());
  profiles = loadProfiles();
  activeProfile().auto = autoName(state);
  applyLanguage();
  fillForm();
  render();
  renderProfiles();
  // Fixed title: document.title contains the user's name, which must not leave the device.
  track(location.pathname, 'CV builder');
})();
