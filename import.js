// Reading an existing CV (Word, PDF, ODT, plain text) and turning it into the
// app's fields. Text extraction runs in the browser; the fields come from
// Claude when the page can ask it (claude.ai), otherwise from the rules below.
window.CVImport = (() => {
  'use strict';

  // pdf.js ships with the app (vendor/, same server as the page); the CDN is
  // only a fallback, so a blocked or unreachable CDN does not stop PDF import.
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  const PDFJS_SOURCES = [
    { worker: 'vendor/pdf.worker.min.js', lib: 'vendor/pdf.min.js' },
    { worker: `${CDN}pdf.worker.min.js`, lib: `${CDN}pdf.min.js` },
  ];

  const fail = (code) => Object.assign(new Error(code), { code });

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(fail('load'));
      document.head.appendChild(s);
    });
  }

  // ---------- ZIP (for .docx / .odt) ----------

  async function inflateRaw(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function unzipEntry(buf, wanted) {
    const view = new DataView(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw fail('corrupt');
    const count = view.getUint16(eocd + 10, true);
    let p = view.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (view.getUint32(p, true) !== 0x02014b50) throw fail('corrupt');
      const method = view.getUint16(p + 10, true);
      const size = view.getUint32(p + 20, true);
      const nameLen = view.getUint16(p + 28, true);
      const extraLen = view.getUint16(p + 30, true);
      const commentLen = view.getUint16(p + 32, true);
      const local = view.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
      if (name === wanted) {
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        const data = new Uint8Array(buf, start, size);
        return dec.decode(method === 0 ? data : await inflateRaw(data));
      }
      p += 46 + nameLen + extraLen + commentLen;
    }
    throw fail('corrupt');
  }

  // ---------- Word / ODT ----------

  function docxLines(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const body = doc.getElementsByTagNameNS('*', 'body')[0];
    const lines = [];
    const paraText = (p) => {
      let s = '';
      const walk = (node) => {
        for (const c of node.childNodes) {
          if (c.nodeType !== 1) continue;
          const n = c.localName;
          if (n === 't') s += c.textContent;
          else if (n === 'tab') s += '\t';
          else if (n === 'br' || n === 'cr') s += '\n';
          else if (n !== 'pPr' && n !== 'rPr' && n !== 'drawing') walk(c);
        }
      };
      walk(p);
      const list = p.getElementsByTagNameNS('*', 'numPr').length > 0
        || /List/i.test(p.getElementsByTagNameNS('*', 'pStyle')[0]?.getAttribute('w:val') || '');
      return s.split('\n').map((l, i) => (list && i === 0 && l.trim() ? `• ${l}` : l));
    };
    const visit = (node) => {
      for (const c of node.childNodes) {
        if (c.nodeType !== 1) continue;
        if (c.localName === 'p') lines.push(...paraText(c));
        else if (c.localName === 'tbl' || c.localName === 'tr' || c.localName === 'tc' || c.localName === 'sdt' || c.localName === 'sdtContent') visit(c);
      }
    };
    visit(body || doc);
    return lines;
  }

  function odtLines(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const lines = [];
    const text = (node) => {
      let s = '';
      for (const c of node.childNodes) {
        if (c.nodeType === 3) s += c.textContent;
        else if (c.nodeType === 1) {
          if (c.localName === 'tab') s += '\t';
          else if (c.localName === 'line-break') s += '\n';
          else if (c.localName === 's') s += ' '.repeat(Number(c.getAttribute('text:c')) || 1);
          else s += text(c);
        }
      }
      return s;
    };
    for (const el of doc.getElementsByTagNameNS('*', '*')) {
      if (el.localName !== 'p' && el.localName !== 'h') continue;
      const inList = el.parentNode?.localName === 'list-item';
      text(el).split('\n').forEach((l, i) => lines.push(inList && i === 0 && l.trim() ? `• ${l}` : l));
    }
    return lines;
  }

  // ---------- PDF ----------

  let pdfjsPromise;
  function loadPdfjs() {
    // The worker script registers itself as globalThis.pdfjsWorker, so pdf.js
    // runs in the page; a separate worker file is not allowed everywhere.
    pdfjsPromise ||= (async () => {
      for (const src of PDFJS_SOURCES) {
        try {
          if (!window.pdfjsWorker) await loadScript(src.worker);
          if (!window.pdfjsLib) await loadScript(src.lib);
        } catch (_) { /* try the next source */ }
        if (window.pdfjsLib && window.pdfjsWorker) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = src.worker;
          return window.pdfjsLib;
        }
      }
      throw fail('load');
    })().catch((e) => { pdfjsPromise = null; throw e; });
    return pdfjsPromise;
  }

  // Splits a page into two columns when a vertical gap runs down it, so a
  // sidebar is read as its own block instead of being mixed into the main text.
  // A second column shows up as many lines starting at the same x with (almost)
  // no text crossing just before it. Right-aligned dates start at a different x
  // on every line, so the gap between a job title and its date is not mistaken
  // for a column.
  function columnSplit(items, pageWidth) {
    if (items.length < 12) return null;
    const limit = items.length * 0.08;
    const starts = new Map();
    items.forEach((it) => {
      if (it.x < pageWidth * 0.2 || it.x > pageWidth * 0.85) return;
      const k = Math.round(it.x / 3) * 3;
      starts.set(k, (starts.get(k) || 0) + 1);
    });
    const candidates = [...starts.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
    // Dates set at a tab stop also start at one x; a "column" of only dates is not one.
    const dateLike = (s) => /\d/.test(s) && /^[\s\d./–—-]*(obecnie|nadal|present|now|current|досі|зараз)?[\s\d./–—-]*$/i.test(s);
    for (const [x] of candidates) {
      const at = x - 4;
      const crossing = items.filter((it) => it.x < at - 1 && it.x + it.w > at + 1).length;
      const left = items.filter((it) => it.x + it.w <= at).length;
      const rightItems = items.filter((it) => it.x >= at);
      if (crossing > limit || left < items.length * 0.15 || rightItems.length < items.length * 0.15) continue;
      if (rightItems.filter((it) => dateLike(it.str)).length > rightItems.length * 0.5) continue;
      return at;
    }
    return null;
  }

  function itemsToLines(items) {
    const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    sorted.forEach((it) => {
      const row = rows.find((r) => Math.abs(r.y - it.y) <= Math.max(2, it.h * 0.45));
      if (row) row.items.push(it); else rows.push({ y: it.y, items: [it] });
    });
    rows.sort((a, b) => b.y - a.y);
    return rows.map((r) => {
      r.items.sort((a, b) => a.x - b.x);
      let s = '';
      let end = null;
      r.items.forEach((it) => {
        if (end !== null) {
          const gap = it.x - end;
          if (gap > it.h * 0.8) s += '\t'; else if (gap > it.h * 0.15 && !s.endsWith(' ')) s += ' ';
        }
        s += it.str;
        end = it.x + it.w;
      });
      return s;
    });
  }

  async function pdfLines(buf) {
    const pdfjs = await loadPdfjs();
    let pdf;
    try {
      pdf = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    } catch (e) {
      throw fail(e?.name === 'PasswordException' ? 'locked' : 'corrupt');
    }
    const lines = [];
    for (let n = 1; n <= Math.min(pdf.numPages, 6); n++) {
      const page = await pdf.getPage(n);
      const { width } = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items = content.items
        .filter((it) => it.str && it.str.trim())
        .map((it) => ({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || 10 }));
      const split = columnSplit(items, width);
      if (split) {
        lines.push(...itemsToLines(items.filter((it) => it.x < split)), '', ...itemsToLines(items.filter((it) => it.x >= split)));
      } else {
        lines.push(...itemsToLines(items));
      }
      lines.push('');
    }
    return lines;
  }

  // ---------- Entry point: file -> lines ----------

  async function extractText(file) {
    const name = (file.name || '').toLowerCase();
    const buf = await file.arrayBuffer();
    let lines;
    if (name.endsWith('.docx')) lines = docxLines(await unzipEntry(buf, 'word/document.xml'));
    else if (name.endsWith('.odt')) lines = odtLines(await unzipEntry(buf, 'content.xml'));
    else if (name.endsWith('.pdf') || file.type === 'application/pdf') lines = await pdfLines(buf);
    else if (name.endsWith('.txt') || name.endsWith('.md') || file.type.startsWith('text/')) lines = new TextDecoder().decode(buf).split(/\r?\n/);
    else if (name.endsWith('.doc')) throw fail('oldWord');
    else throw fail('unsupported');
    lines = lines.map((l) => l.replace(/ /g, ' ').replace(/[  -​]+/g, ' ').trim());
    return { lines, text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
  }

  // ---------- Rules: lines -> fields ----------

  const SECTIONS = {
    profile: ['profil', 'profil zawodowy', 'podsumowanie', 'podsumowanie zawodowe', 'o mnie', 'cel zawodowy', 'summary', 'profile', 'professional summary', 'about me', 'about', 'objective', 'career objective', 'про себе', 'профіль', 'коротко про себе', 'резюме', 'мета'],
    experience: ['doświadczenie', 'doświadczenie zawodowe', 'historia zatrudnienia', 'przebieg pracy', 'przebieg kariery', 'zatrudnienie', 'praca', 'experience', 'work experience', 'professional experience', 'employment', 'employment history', 'work history', 'career history', 'досвід', 'досвід роботи', 'професійний досвід', 'трудова діяльність', 'місця роботи'],
    education: ['wykształcenie', 'edukacja', 'wykształcenie i szkolenia', 'education', 'education and training', 'academic background', 'освіта', 'навчання'],
    certificates: ['certyfikaty', 'kursy', 'szkolenia', 'certyfikaty i kursy', 'kursy i certyfikaty', 'kursy i szkolenia', 'szkolenia i kursy', 'uprawnienia', 'certyfikaty i uprawnienia', 'certificates', 'certifications', 'courses', 'training', 'trainings', 'licenses', 'licenses and certifications', 'certificates and courses', 'сертифікати', 'курси', 'сертифікати та курси', 'тренінги', 'курси та сертифікати'],
    skills: ['umiejętności', 'kompetencje', 'umiejętności techniczne', 'umiejętności miękkie', 'umiejętności i kompetencje', 'skills', 'technical skills', 'key skills', 'core skills', 'competencies', 'skills and competencies', 'навички', 'вміння', 'компетенції', 'ключові навички', 'професійні навички'],
    languages: ['języki', 'języki obce', 'znajomość języków', 'znajomość języków obcych', 'languages', 'language skills', 'мови', 'знання мов', 'іноземні мови', 'володіння мовами'],
    interests: ['zainteresowania', 'hobby', 'pasje', 'zainteresowania i hobby', 'interests', 'hobbies', 'interests and hobbies', 'інтереси', 'хобі', 'захоплення'],
    contact: ['kontakt', 'dane kontaktowe', 'dane osobowe', 'contact', 'contact details', 'personal details', 'personal information', 'контакти', 'контактна інформація', 'особисті дані'],
  };
  const CONTACT_LABELS = /^(e-?mail|email|telefon|tel\.?|phone|mobile|miejscowość|adres|address|location|www|website|linkedin|github|ел\.? пошта|телефон|місто|адреса|сайт)\s*:?\s*$/i;
  const CONSENT_START = /^(wyrażam zgodę|zgadzam się na przetwarzanie|i hereby (give )?consent|i agree to the processing|я даю згоду|я погоджуюсь)/i;

  const keyOf = (line) => {
    let s = line.toLowerCase().replace(/[:•|*_#=]+/g, ' ').replace(/\s+/g, ' ').trim();
    // Letter-spaced headings such as "D O Ś W I A D C Z E N I E".
    if (/^(\p{L} ){3,}\p{L}$/u.test(s)) s = s.replace(/ /g, '');
    return s;
  };
  function headingOf(line) {
    if (!line) return null;
    const k = keyOf(line);
    if (line.length <= 48) {
      for (const [sec, names] of Object.entries(SECTIONS)) {
        if (names.includes(k)) return { sec, rest: '' };
      }
    }
    // "Umiejętności: Excel, Word" — a heading with content on the same line.
    const m = line.match(/^([^:]{3,32}):\s*(.+)$/);
    if (m) {
      const k2 = keyOf(m[1]);
      for (const [sec, names] of Object.entries(SECTIONS)) if (names.includes(k2)) return { sec, rest: m[2].trim() };
    }
    return null;
  }

  // A month only at the start of a word, so "logistyk" is not read as "sty(czeń)".
  const MONTH = '(?<!\\p{L})(?:sty|lut|mar|kwi|maj|cze|lip|sie|wrz|paź|paz|lis|gru|jan|feb|apr|may|jun|jul|aug|sep|oct|nov|dec|січ|лют|бер|кві|тра|чер|лип|сер|вер|жов|лис|гру)\\p{L}*\\.?';
  const DATE = `(?:${MONTH}\\s+\\d{4}|\\d{1,2}[./-]\\d{4}|\\d{4}[./-]\\d{1,2}|\\d{4})`;
  const PRESENT = '(?:obecnie|nadal|teraz|do\\s+dziś|do\\s+teraz|aktualnie|present|now|current(?:ly)?|ongoing|today|зараз|досі|дотепер|по\\s+теперішній\\s+час|тепер)';
  const RANGE = new RegExp(`(${DATE})\\s*(?:[-–—]|do\\b|to\\b|until\\b|до\\b|по\\b)\\s*(${DATE}|${PRESENT})`, 'iu');
  const LONE_DATE = new RegExp(`(?:^|[\\s(,|–—-])(${DATE})\\s*\\)?$`, 'iu');
  const BULLET = /^[•\-*▪●–◦·►✓]\s*/;
  const COMPANY_HINT = /\b(sp\.? ?z ?o\.? ?o\.?|s\.a\.|sp\. ?j\.|sp\. ?k\.|ltd|llc|inc|gmbh|plc|corp|group|тов|фоп|пп)\b/i;
  const SCHOOL_HINT = /(uniwersytet|politechnika|akademia|szkoła|liceum|technikum|uczelnia|wyższa|college|university|school|institute|academy|університет|інститут|академія|школа|коледж|ліцей|технікум|політехніка)/i;
  const COURSE_HINT = /(kurs|szkolenie|warsztat|course|training|workshop|bootcamp|курс|тренінг|навчання)/i;
  const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
  const PHONE = /(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?){2,4}\d{2,4}/;
  const URL_RE = /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/[\w/%-]+|github\.com\/[\w-]+|[\w-]+\.(?:pl|com|eu|net|io|dev|ua|me|org)(?:\/[\w/%-]*)?)/i;

  const clean = (s) => String(s || '').replace(BULLET, '').replace(/\s+/g, ' ').trim();
  const splitPieces = (s) => s.split(/\s*(?:\t+|\s\|\s|\s[—–]\s|\s-\s|,\s(?=\p{Lu}))\s*/u).map((x) => x.trim()).filter(Boolean);

  function splitRoleCompany(pieces, isEducation) {
    let parts = pieces.flatMap((p) => (pieces.length === 1 ? splitPieces(p) : [p])).filter(Boolean);
    if (parts.length === 1 && !isEducation) {
      const m = parts[0].match(/^(.+?)\s+(?:w|at|в|у)\s+(\p{Lu}.+)$/u);
      if (m) parts = [m[1], m[2]];
    }
    if (parts.length === 1 && isEducation && parts[0].includes(', ')) {
      const at = parts[0].indexOf(', ');
      parts = [parts[0].slice(0, at), parts[0].slice(at + 2)];
    }
    let [a = '', b = '', ...rest] = parts;
    if (isEducation) {
      if (!SCHOOL_HINT.test(a) && SCHOOL_HINT.test(b)) [a, b] = [b, a];
      return { school: a, degree: [b, ...rest].filter(Boolean).join(', ') };
    }
    if (COMPANY_HINT.test(a) && !COMPANY_HINT.test(b) && b) [a, b] = [b, a];
    return { role: a, company: [b, ...rest].filter(Boolean).join(', ') };
  }

  // Groups a section into dated entries (jobs or schools).
  function entries(lines, isEducation) {
    const out = [];
    let cur = null;
    let pending = [];
    let afterDate = false;
    let titleAbove = null; // learnt from the first entry
    const flushPendingToCurrent = () => {
      if (cur && pending.length) cur.bullets.push(...pending);
      pending = [];
    };
    lines.forEach((raw) => {
      const line = raw.trim();
      if (!line) { afterDate = false; return; }
      const range = line.match(RANGE);
      const m = range || (isEducation ? line.match(LONE_DATE) : null);
      if (m) {
        const rest = clean(line.replace(m[0], ' ').replace(/[()|,–—-]+\s*$|^\s*[()|,–—-]+/g, ''));
        // Short lines just before the dates are this entry's title/company;
        // longer ones still belong to the previous entry's description.
        const head = [];
        const maxAbove = titleAbove === false ? 0 : rest ? 1 : 2;
        while (pending.length && head.length < maxAbove && pending[pending.length - 1].length <= 90 && !/[.;]$/.test(pending[pending.length - 1])) {
          head.unshift(pending.pop());
        }
        if (titleAbove === null) titleAbove = head.length > 0;
        flushPendingToCurrent();
        cur = { start: m[1] || '', end: range ? range[2] : '', head: [...head, ...(rest ? [rest] : [])], bullets: [] };
        out.push(cur);
        afterDate = true;
        return;
      }
      if (BULLET.test(line)) {
        if (cur) { flushPendingToCurrent(); cur.bullets.push(clean(line)); } else pending.push(clean(line));
        afterDate = false;
        return;
      }
      if (cur && afterDate && cur.head.length < 2 && line.length <= 90) { cur.head.push(clean(line)); return; }
      pending.push(clean(line));
    });
    flushPendingToCurrent();
    if (!out.length && pending.length) {
      // No dates at all: one entry per non-empty line group.
      return isEducation ? pending.map((l) => ({ ...splitRoleCompany([l], true), start: '', end: '' })) : [];
    }
    return out.map((e) => {
      const head = e.head.filter(Boolean);
      return isEducation
        ? { ...splitRoleCompany(head, true), start: e.start, end: e.end }
        : { ...splitRoleCompany(head, false), start: e.start, end: e.end, description: e.bullets.join('\n') };
    });
  }

  function certificates(lines) {
    const out = [];
    lines.map((l) => l.trim()).filter(Boolean).forEach((line) => {
      const typeLabel = line.match(/^(certyfikat|kurs|certificate|course|сертифікат|курс)\s*[·•|:-]\s*/i);
      const m = line.match(LONE_DATE);
      const last = out[out.length - 1];
      if (!m && last && !last.issuer && !BULLET.test(line) && (typeLabel || line.length <= 60)) {
        last.issuer = clean(line.replace(typeLabel?.[0] || '', ''));
        if (typeLabel && COURSE_HINT.test(typeLabel[1])) last.type = 'course';
        return;
      }
      const text = clean(m ? line.slice(0, line.length - m[0].length) : line).replace(/[\s,;|–—-]+$/, '');
      const [name, issuer = ''] = splitPieces(text).map((x) => x.replace(/[\s,;|–—-]+$/, ''));
      out.push({ type: COURSE_HINT.test(text) ? 'course' : 'cert', name: name || text, issuer, date: m ? m[1] : '' });
    });
    return out.filter((c) => c.name);
  }

  // Splits list-like text into items; tabs separate items too (skills laid out in a grid).
  const pieces = (lines) => lines.join('\n').split(/[\n\t,;•|·]+/).map(clean).filter(Boolean);

  function skills(lines) {
    const seen = new Set();
    return pieces(lines)
      .map((s) => s.replace(/[●○◉◯■□★☆]+/g, '').replace(/\s*[-–:(]?\s*\d\s*\/\s*5\)?\s*$/, '').replace(/^\d\s*\/\s*5\s*/, '').trim())
      .filter((s) => s && s.length <= 45 && !/^\d+$/.test(s))
      .filter((s) => { const k = s.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, 30)
      .map((name) => ({ name, level: '3' }));
  }

  const LEVEL_WORDS = [
    [/ojczysty|native|mother tongue|рідна|рідний/i, 'ojczysty'],
    [/biegł|fluent|proficient|вільно|вільний/i, 'C1'],
    [/zaawansowan(?!.*średnio)|advanced|просунут/i, 'C1'],
    [/średnio|upper.?intermediate|вище середнього/i, 'B2'],
    [/komunikatywn|intermediate|середн/i, 'B1'],
    [/podstawow|basic|elementary|beginner|базов|початков/i, 'A2'],
  ];
  function languages(lines) {
    return pieces(lines.map((l) => l.replace(/\t+/g, ' – '))).map((p) => {
      const cefr = p.match(/\b([ABC][12])\b/i);
      let level = cefr ? cefr[1].toUpperCase() : '';
      if (!level) for (const [re, lv] of LEVEL_WORDS) if (re.test(p)) { level = lv; break; }
      const name = clean(p.replace(/\(.*?\)/g, '').replace(/\b[ABC][12]\b/gi, '').replace(/[-–:]\s*.*$/, '')
        .replace(/\b(ojczysty|native|рідна|biegły|biegle|fluent|zaawansowany|advanced|podstawowy|basic|komunikatywny|intermediate)\b/gi, ''));
      return name && name.length <= 30 ? { name, level: level || 'B2' } : null;
    }).filter(Boolean).slice(0, 10);
  }

  function detectLang(text) {
    const cyr = (text.match(/[Ѐ-ӿ]/g) || []).length;
    const pl = (text.match(/[ąćęłńóśźż]/gi) || []).length;
    const letters = (text.match(/\p{L}/gu) || []).length || 1;
    if (cyr / letters > 0.2) return 'uk';
    if (pl > 5 || /\b(doświadczenie|wykształcenie|umiejętności|obecnie)\b/i.test(text)) return 'pl';
    return 'en';
  }

  const looksLikeName = (l) => {
    if (!l || l.length > 40 || /[\d@/:]/.test(l) || headingOf(l)) return false;
    const words = l.split(/\s+/);
    return words.length >= 2 && words.length <= 4 && words.every((w) => /^\p{Lu}[\p{L}'’.-]*$/u.test(w));
  };

  function parse(rawLines) {
    const lines = rawLines.map((l) => l.trim());
    const text = lines.join('\n');
    const result = { docLang: detectLang(text) };

    // Consent clause: taken out first so it does not land in a section.
    const ci = lines.findIndex((l) => CONSENT_START.test(l));
    let body = lines;
    if (ci >= 0) {
      let end = ci + 1;
      while (end < lines.length && lines[end] && !headingOf(lines[end]) && end - ci < 6) end++;
      result.consent = lines.slice(ci, end).join(' ').replace(/\s+/g, ' ').trim();
      result.consentEnabled = true;
      body = [...lines.slice(0, ci), ...lines.slice(end)];
    }

    // Contact details from anywhere in the document.
    result.email = (text.match(EMAIL) || [''])[0];
    const urls = [...text.matchAll(new RegExp(URL_RE.source, 'gi'))].map((m) => m[0]).filter((u) => !u.includes('@') && !EMAIL.test(u));
    result.website = urls.find((u) => /linkedin/i.test(u)) || urls.find((u) => /github/i.test(u)) || '';
    const phoneLine = body.find((l) => (l.match(/\d/g) || []).length >= 9 && PHONE.test(l) && !RANGE.test(l));
    if (phoneLine) result.phone = (phoneLine.replace(EMAIL, ' ').match(PHONE) || [''])[0].trim();

    // Name and job title: the first name-like line, then the next short line.
    const nameIdx = body.findIndex(looksLikeName);
    let titleIdx = -1;
    if (nameIdx >= 0) {
      result.fullName = body[nameIdx];
      for (let i = nameIdx + 1; i <= nameIdx + 2 && i < body.length; i++) {
        const l = body[i];
        if (l && l.length <= 70 && !headingOf(l) && !EMAIL.test(l) && !PHONE.test(l) && !URL_RE.test(l) && !CONTACT_LABELS.test(l) && !RANGE.test(l)) {
          result.title = clean(l);
          titleIdx = i;
          break;
        }
      }
    }

    // Sections.
    const sections = { head: [] };
    let current = 'head';
    body.forEach((line, i) => {
      if (i === nameIdx || i === titleIdx) return;
      const h = headingOf(line);
      if (h) {
        current = h.sec;
        sections[current] ||= [];
        if (h.rest) sections[current].push(h.rest);
        return;
      }
      const contactLine = /^(e-?mail|email|telefon|tel\.?|phone|mobile|miejscowość|location|adres|address|www|website|linkedin|ел\.? пошта|телефон|місто|адреса|сайт)\b\s*:?\s+\S/i.test(line)
        || EMAIL.test(line) && line.replace(EMAIL, '').trim().length < 3
        || URL_RE.test(line) && line.replace(URL_RE, '').trim().length < 3;
      (sections[contactLine ? 'contact' : current] ||= []).push(line);
    });

    const all = [...sections.head, ...(sections.contact || []), ...body];

    // City: a labelled value, or a short leftover piece of a contact line.
    const locIdx = all.findIndex((l) => /^(miejscowość|location|адреса|місто|adres|address)\s*:?\s*$/i.test(l));
    const labelled = all.map((l) => l.match(/^(?:miejscowość|location|місто|adres|address|адреса)\s*:?\s+(\S.*)$/i)).find(Boolean);
    if (labelled) result.location = labelled[1].trim();
    else if (locIdx >= 0 && all[locIdx + 1]) result.location = all[locIdx + 1];
    else {
      const contactish = [...sections.head, ...(sections.contact || [])].filter((l) => EMAIL.test(l) || PHONE.test(l) || URL_RE.test(l) || /[|·•\t]/.test(l));
      for (const l of contactish) {
        const piece = l.split(/\s*[|·•\t]\s*/).map((x) => x.trim()).find((x) => x && !EMAIL.test(x) && !URL_RE.test(x) && !/\d{3}/.test(x) && x.length <= 40 && x !== result.fullName && x !== result.title);
        if (piece) { result.location = piece; break; }
      }
    }

    // City on its own line in the header, e.g. "Warszawa".
    if (!result.location) {
      const city = sections.head.find((l) => l && l !== result.fullName && l !== result.title
        && /^\p{L}[\p{L} .'’-]{1,30}$/u.test(l) && l.split(/\s+/).length <= 3 && !headingOf(l));
      if (city) result.location = city;
    }
    // "ANNA KOWALSKA" -> "Anna Kowalska".
    if (result.fullName && result.fullName === result.fullName.toUpperCase()) {
      result.fullName = result.fullName.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase());
    }

    const nonEmpty = (arr) => (arr || []).filter((l) => l && !CONTACT_LABELS.test(l));
    result.summary = nonEmpty(sections.profile).map(clean).join(' ').trim();
    result.experience = entries(nonEmpty(sections.experience), false);
    result.education = entries(nonEmpty(sections.education), true);
    result.certificates = certificates(nonEmpty(sections.certificates));
    result.skills = skills(nonEmpty(sections.skills));
    result.languages = languages(nonEmpty(sections.languages));
    result.interests = pieces(nonEmpty(sections.interests)).join(', ');
    return result;
  }

  // ---------- Claude (only where the page can ask it) ----------

  async function aiParse(sampleFn, text) {
    const prompt = [
      'Extract the CV below into JSON. Return only JSON with exactly this shape:',
      '{"fullName":"","title":"","email":"","phone":"","location":"","website":"","summary":"",',
      '"experience":[{"role":"","company":"","start":"","end":"","description":""}],',
      '"education":[{"school":"","degree":"","start":"","end":""}],',
      '"certificates":[{"type":"cert|course","name":"","issuer":"","date":""}],',
      '"skills":[{"name":"","level":3}],"languages":[{"name":"","level":"A1|A2|B1|B2|C1|C2|native"}],',
      '"interests":"comma, separated","consent":"","docLang":"pl|uk|en"}',
      'Rules: keep the original language and wording; never invent anything that is not in the CV;',
      'description = the duties and achievements of that job, one per line, without bullet characters;',
      'dates exactly as written (use "obecnie"/"present"/"досі" as written for a current job);',
      'title = the job title shown under the name, or the most recent role; website = LinkedIn or portfolio URL;',
      'skill level 1-5 only if the CV states it, otherwise 3; consent = the data-processing (GDPR/RODO) clause if present;',
      'docLang = the language the CV is written in.',
      '',
      'CV text:',
      `"""${text.slice(0, 60000)}"""`,
    ].join('\n');
    const data = await sampleFn.json(prompt, { cache: false });
    if (!data || typeof data !== 'object') throw fail('ai');
    (data.languages || []).forEach((l) => { if (l && /native/i.test(l.level)) l.level = 'ojczysty'; });
    (data.skills || []).forEach((s) => { if (s) s.level = String(Math.min(5, Math.max(1, Number(s.level) || 3))); });
    if (data.consent) data.consentEnabled = true;
    return data;
  }

  const counts = (r) => ({
    jobs: (r.experience || []).length,
    schools: (r.education || []).length,
    skills: (r.skills || []).length,
    certs: (r.certificates || []).length,
  });

  return { extractText, parse, aiParse, counts };
})();
