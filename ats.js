// ATS support: the plain single-column content used for the ATS PDF and the
// "how an ATS reads you" preview, plus a rule-based CV check with keyword
// matching against a job ad. Rules follow what applicant tracking systems
// commonly need; no real ATS is called.
window.CVAts = (() => {
  'use strict';

  const filled = (list, keys) => (list || []).filter((item) => keys.some((k) => String(item[k] || '').trim()));
  const tr = (s) => String(s || '').trim();
  const bulletsOf = (text) => String(text || '').split('\n').map((l) => l.replace(/^[-•*▪●–]\s*/, '').trim()).filter(Boolean);
  const spanOf = (e) => [e.start, e.end].map(tr).filter(Boolean).join(' – ');

  // ---------- Content in reading order (one column) ----------

  // Blocks: name, title, contact, heading, para, entry {title, sub, date, bullets}, list, small.
  function cvBlocks(state, doc, certSection) {
    const out = [];
    out.push({ type: 'name', text: tr(state.fullName) });
    if (tr(state.title)) out.push({ type: 'title', text: tr(state.title) });
    const contact = [state.email, state.phone, state.location, state.website].map(tr).filter(Boolean);
    if (contact.length) out.push({ type: 'contact', items: contact });

    if (tr(state.summary)) out.push({ type: 'heading', text: doc.profile }, { type: 'para', text: tr(state.summary) });

    const jobs = filled(state.experience, ['role', 'company']);
    if (jobs.length) {
      out.push({ type: 'heading', text: doc.experience });
      jobs.forEach((e) => out.push({
        type: 'entry', title: tr(e.role) || tr(e.company), sub: tr(e.role) ? tr(e.company) : '', date: spanOf(e), bullets: bulletsOf(e.description),
      }));
    }
    const schools = filled(state.education, ['school', 'degree']);
    if (schools.length) {
      out.push({ type: 'heading', text: doc.education });
      schools.forEach((e) => out.push({ type: 'entry', title: tr(e.school) || tr(e.degree), sub: tr(e.school) ? tr(e.degree) : '', date: spanOf(e), bullets: [] }));
    }
    const certs = filled(state.certificates, ['name', 'issuer']);
    if (certs.length) {
      const { heading, label } = certSection(certs, doc);
      out.push({ type: 'heading', text: heading });
      // The date goes in brackets after the name, so it stays with the certificate.
      certs.forEach((c) => {
        const title = tr(c.name) || tr(c.issuer);
        out.push({
          type: 'entry', title: tr(c.date) ? `${title} (${tr(c.date)})` : title, sub: [label(c), tr(c.name) ? tr(c.issuer) : ''].filter(Boolean).join(' · '), date: '', bullets: [],
        });
      });
    }
    const skills = filled(state.skills, ['name']).map((s) => tr(s.name));
    if (skills.length) out.push({ type: 'heading', text: doc.skills }, { type: 'list', items: skills });
    const langs = filled(state.languages, ['name']).map((l) => `${tr(l.name)} (${l.level === 'ojczysty' ? doc.native : l.level})`);
    if (langs.length) out.push({ type: 'heading', text: doc.languages }, { type: 'list', items: langs });
    const interests = String(state.interests || '').split(',').map(tr).filter(Boolean);
    if (interests.length) out.push({ type: 'heading', text: doc.interests }, { type: 'list', items: interests });
    if (state.consentEnabled && tr(state.consent)) out.push({ type: 'small', text: tr(state.consent) });
    return out;
  }

  function letterBlocks(state, doc, dateLine) {
    const L = state.letter;
    const out = [{ type: 'name', text: tr(state.fullName) }];
    if (tr(state.title)) out.push({ type: 'title', text: tr(state.title) });
    const contact = [state.email, state.phone, state.location, state.website].map(tr).filter(Boolean);
    if (contact.length) out.push({ type: 'contact', items: contact });
    out.push({ type: 'date', text: tr(L.date) || dateLine });
    const to = [tr(L.recipient), tr(L.company), ...String(L.address || '').split('\n').map(tr)].filter(Boolean);
    if (to.length) out.push({ type: 'address', lines: to });
    if (tr(L.position)) out.push({ type: 'subject', text: doc.subject(tr(L.position)) });
    if (tr(L.greeting)) out.push({ type: 'para', text: tr(L.greeting) });
    String(L.body || '').trim().split(/\n\s*\n/).map(tr).filter(Boolean).forEach((p) => out.push({ type: 'para', text: p.replace(/\s*\n\s*/g, ' ') }));
    if (tr(L.closing)) out.push({ type: 'closing', text: tr(L.closing) });
    out.push({ type: 'signature', text: tr(state.fullName) });
    if (L.consentEnabled && tr(state.consent)) out.push({ type: 'small', text: tr(state.consent) });
    return out;
  }

  // What a parser extracts from the ATS PDF / Word file.
  function plainText(blocks) {
    return blocks.map((b) => {
      switch (b.type) {
        case 'contact': return b.items.join(' | ');
        case 'heading': return `\n${b.text.toUpperCase()}`;
        case 'entry': return [b.title, [b.sub, b.date].filter(Boolean).join(' | '), ...b.bullets.map((x) => `• ${x}`)].filter(Boolean).join('\n');
        case 'list': return b.items.join(', ');
        case 'address': return b.lines.join('\n');
        default: return b.text;
      }
    }).filter((x) => x !== '').join('\n');
  }

  // ---------- Keywords from a job ad ----------

  const STOP = new Set(`
    a aby albo ale ani bardzo bez bo być będzie będziesz będą był była było co czy dla do dzięki go gdy i ich ile im innych jak jaki jakie jako je jego jej jest jeśli już każdy kiedy kto która które który ma mamy masz między mnie mogą może można na nad nam nas nasz nasza nasze naszego naszej naszym naszych nie niż o od oraz po pod podczas pracy praca prace pracę przez przy również się są ta tak także te tego tej ten to tu twoje twój twoja tych tylko u w we wraz wszystkie z za ze że żeby oferujemy oferta oferty wymagania wymagamy obowiązki zakres kandydat kandydata kandydatów osoba osoby osobę firma firmy firmie zatrudnienia umowa umowy wynagrodzenie aplikuj aplikacji rekrutacji rekrutacja mile widziane mile widziana stanowisko stanowiska stanowisku dział działu zespół zespole zespołu oczekujemy szukamy poszukujemy dołącz nasi lub itp itd min m.in według dzień dni godzin roku lat
    the and for with you your our are will have has this that from all any can who what when where which while about into more most other such than then them they their there these those not but also may must should would could per etc join offer offers benefits requirements responsibilities candidate role team company work working job apply salary contract years year day days week including include required preferred plus nice
    і й та або але як що це для від до на по при про через із зі з у в ви ваш ваша ваші наш наша наші ми ти він вона вони бути буде є був була було щоб також лише всі усі які який яка яке пропонуємо вимоги обовязки обов’язки кандидат кандидата компанія компанії команда команди робота роботи роботу посада посади років рік досвід
  `.split(/\s+/).filter(Boolean));

  const norm = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/ё/g, 'е');
  const tokens = (s) => norm(s).match(/[\p{L}\p{N}][\p{L}\p{N}+#.]*[\p{L}\p{N}+#]|[\p{L}\p{N}]/gu) || [];
  // Polish and Ukrainian inflect words; comparing a shortened stem matches
  // "komunikatywność" with "komunikatywny", "Excel" with "Excela".
  const stem = (w) => (w.length >= 6 ? w.slice(0, Math.max(5, w.length - 3)) : w);

  function keywordsFromAd(ad, cvSkills) {
    const raw = String(ad || '');
    if (raw.trim().length < 40) return [];
    const counts = new Map();
    const original = new Map();
    for (const m of raw.matchAll(/[\p{L}\p{N}][\p{L}\p{N}+#.]*[\p{L}\p{N}+#]|[\p{L}\p{N}]/gu)) {
      const w = norm(m[0]);
      if (w.length < 3 && !/^[a-z]{1,2}[#+]+$|^(c|r|go|ai|bi|qa|ux|ui|hr|it|sql)$/.test(w)) continue;
      if (STOP.has(w) || /^\d+$/.test(w)) continue;
      counts.set(w, (counts.get(w) || 0) + 1);
      if (!original.has(w)) original.set(w, m[0]);
    }
    const scored = [...counts.entries()].map(([w, n]) => {
      const o = original.get(w);
      const tech = /[A-Z].*[A-Z]|[+#.\d]/.test(o) || /^[A-Z]/.test(o) ? 2 : 0;
      return { word: o, key: w, score: n * 2 + tech };
    }).sort((a, b) => b.score - a.score);
    // Skills the person already lists that the ad mentions count first.
    const adNorm = norm(raw);
    const fromSkills = (cvSkills || []).filter((s) => s.length > 1 && adNorm.includes(norm(s))).map((s) => ({ word: s, key: norm(s) }));
    const seen = new Set(fromSkills.map((k) => stem(k.key)));
    const picked = [...fromSkills];
    for (const k of scored) {
      if (picked.length >= 18) break;
      const st = stem(k.key);
      if (seen.has(st)) continue;
      seen.add(st);
      picked.push(k);
    }
    return picked;
  }

  function matchKeywords(keywords, cvText) {
    const cvTokens = tokens(cvText);
    const cvNorm = norm(cvText);
    const cvStems = new Set(cvTokens.map(stem));
    const found = [];
    const missing = [];
    keywords.forEach((k) => {
      const hit = k.key.includes(' ') || /[+#.]/.test(k.key) ? cvNorm.includes(k.key) : cvStems.has(stem(k.key)) || cvTokens.includes(k.key);
      (hit ? found : missing).push(k.word);
    });
    return { found, missing };
  }

  // ---------- The check ----------

  const T = {
    pl: {
      name: ['Imię i nazwisko', 'Wpisz imię i nazwisko — ATS zakłada po nim profil kandydata.'],
      email: ['Adres e-mail', 'Brak poprawnego adresu e-mail. Bez niego rekruter nie odpisze.'],
      phone: ['Numer telefonu', 'Dodaj numer telefonu z numerem kierunkowym, np. +48 600 123 456.'],
      headline: ['Stanowisko pod imieniem', 'Wpisz stanowisko, o które się starasz — ATS i rekruterzy dopasowują CV po tytule.'],
      location: ['Miejscowość', 'Dodaj miejscowość — wiele ofert filtruje kandydatów po lokalizacji.'],
      summaryOk: ['Podsumowanie zawodowe', 'Długość w sam raz (%n słów).'],
      summaryShort: ['Podsumowanie zawodowe', 'Za krótkie (%n słów). Napisz 2–4 zdania o doświadczeniu i mocnych stronach, z nazwami umiejętności z ogłoszenia.'],
      summaryLong: ['Podsumowanie zawodowe', 'Za długie (%n słów). Skróć do 2–4 zdań — szczegóły zostaw w doświadczeniu.'],
      summaryMissing: ['Podsumowanie zawodowe', 'Brak podsumowania. To pierwsze miejsce, które czyta rekruter i w którym ATS szuka słów kluczowych.'],
      expMissing: ['Doświadczenie', 'Brak doświadczenia. Wpisz pracę, staże, wolontariat albo praktyki.'],
      expOk: ['Doświadczenie', 'Wpisano %n stanowisk(a) ze stanowiskiem i firmą.'],
      datesMissing: ['Daty zatrudnienia', 'Brak dat przy: %s. ATS liczy na ich podstawie lata doświadczenia.'],
      datesMixed: ['Daty zatrudnienia', 'Daty w różnych formatach (%s). Używaj jednego, np. 03.2021 – 06.2023.'],
      datesOk: ['Daty zatrudnienia', 'Daty są kompletne i w jednym formacie.'],
      bulletsFew: ['Opis obowiązków', 'Za mało punktów przy: %s. Dodaj 2–5 punktów z obowiązkami i osiągnięciami.'],
      bulletsOk: ['Opis obowiązków', 'Każde stanowisko ma co najmniej 2 punkty.'],
      numbersNo: ['Konkretne wyniki', 'Żaden punkt nie zawiera liczb. Dodaj mierzalne efekty, np. „obsługa 120 klientów dziennie”, „skrócenie czasu o 30%”.'],
      numbersOk: ['Konkretne wyniki', 'Opis zawiera liczby i mierzalne efekty.'],
      eduMissing: ['Wykształcenie', 'Brak wykształcenia. Wpisz szkołę lub uczelnię — wiele ofert ma ten wymóg.'],
      eduOk: ['Wykształcenie', 'Wykształcenie jest uzupełnione.'],
      skillsNone: ['Umiejętności', 'Brak umiejętności. To główne źródło słów kluczowych dla ATS — dodaj co najmniej 5.'],
      skillsFew: ['Umiejętności', 'Tylko %n. Dodaj co najmniej 5, najlepiej nazwanych tak jak w ogłoszeniu.'],
      skillsOk: ['Umiejętności', 'Wpisano %n umiejętności.'],
      langsMissing: ['Języki', 'Brak języków. Wpisz język ojczysty i obce z poziomem (np. B2).'],
      langsOk: ['Języki', 'Języki są uzupełnione.'],
      lengthShort: ['Długość CV', 'CV jest bardzo krótkie (%n słów). Rozwiń opis doświadczenia i umiejętności.'],
      lengthLong: ['Długość CV', 'CV jest długie (%n słów). Skróć starsze stanowiska — rekruter czyta CV ok. 30 sekund.'],
      lengthOk: ['Długość CV', '%n słów — w porządku.'],
      emoji: ['Znaki specjalne', 'W tekście są emotikony lub symbole (%s). Systemy ATS często je gubią — usuń je.'],
      emojiOk: ['Znaki specjalne', 'Brak emotikon i nietypowych symboli.'],
      kwNone: ['Słowa kluczowe z ogłoszenia', 'Wklej poniżej treść ogłoszenia, a sprawdzę, ile jego słów kluczowych jest w CV.'],
      kwScore: ['Słowa kluczowe z ogłoszenia', 'CV zawiera %p% słów kluczowych z ogłoszenia (%f z %t).'],
      kwLow: ['Słowa kluczowe z ogłoszenia', 'CV zawiera tylko %p% słów kluczowych z ogłoszenia (%f z %t). Dopisz brakujące tam, gdzie są prawdą — w umiejętnościach lub opisie.'],
      layoutMulti: ['Układ pliku', 'Wybrany motyw ma kolumny. Do formularzy online pobieraj „PDF do ATS” albo Word — mają jedną kolumnę i prawdziwy tekst.'],
      layoutOk: ['Układ pliku', 'Motyw ma jedną kolumnę. Do formularzy online i tak najlepszy jest „PDF do ATS” albo Word.'],
      headings: ['Nagłówki sekcji', 'Aplikacja używa standardowych nagłówków („Doświadczenie”, „Wykształcenie”…), które ATS rozpoznaje.'],
      photoEn: ['Zdjęcie', 'CV po angielsku jest zwykle bez zdjęcia (Wielka Brytania, USA, Irlandia) — rozważ jego usunięcie.'],
      consentPl: ['Klauzula RODO', 'Polscy pracodawcy zwykle wymagają klauzuli RODO — włącz ją w sekcji „Klauzula RODO”.'],
      consentOk: ['Klauzula RODO', 'Klauzula RODO jest dołączona.'],
      scoreGood: 'Bardzo dobrze — CV jest gotowe dla systemów ATS.',
      scoreMid: 'Nieźle — popraw punkty oznaczone na pomarańczowo.',
      scoreLow: 'CV wymaga poprawek — zacznij od punktów oznaczonych na czerwono.',
    },
    uk: {
      name: ['Ім’я та прізвище', 'Введіть ім’я та прізвище — ATS створює за ними профіль кандидата.'],
      email: ['Ел. пошта', 'Немає правильної адреси ел. пошти. Без неї рекрутер не відповість.'],
      phone: ['Номер телефону', 'Додайте номер телефону з кодом країни, напр. +48 600 123 456.'],
      headline: ['Посада під іменем', 'Вкажіть посаду, на яку претендуєте — ATS і рекрутери підбирають CV за назвою.'],
      location: ['Місто', 'Додайте місто — багато вакансій фільтрують кандидатів за місцем.'],
      summaryOk: ['Коротко про себе', 'Довжина саме така (%n слів).'],
      summaryShort: ['Коротко про себе', 'Занадто коротко (%n слів). Напишіть 2–4 речення про досвід і сильні сторони, з навичками з оголошення.'],
      summaryLong: ['Коротко про себе', 'Занадто довго (%n слів). Скоротіть до 2–4 речень — деталі залиште в досвіді.'],
      summaryMissing: ['Коротко про себе', 'Немає опису. Це перше, що читає рекрутер, і там ATS шукає ключові слова.'],
      expMissing: ['Досвід роботи', 'Немає досвіду. Додайте роботу, стажування, волонтерство чи практику.'],
      expOk: ['Досвід роботи', 'Вказано %n посад(и) з назвою посади і компанією.'],
      datesMissing: ['Дати роботи', 'Немає дат у: %s. За ними ATS рахує роки досвіду.'],
      datesMixed: ['Дати роботи', 'Дати в різних форматах (%s). Використовуйте один, напр. 03.2021 – 06.2023.'],
      datesOk: ['Дати роботи', 'Дати повні й в одному форматі.'],
      bulletsFew: ['Опис обов’язків', 'Замало пунктів у: %s. Додайте 2–5 пунктів з обов’язками й досягненнями.'],
      bulletsOk: ['Опис обов’язків', 'Кожна посада має щонайменше 2 пункти.'],
      numbersNo: ['Конкретні результати', 'Жоден пункт не містить чисел. Додайте вимірювані результати, напр. «обслуговування 120 клієнтів щодня».'],
      numbersOk: ['Конкретні результати', 'Опис містить числа й вимірювані результати.'],
      eduMissing: ['Освіта', 'Немає освіти. Додайте школу чи університет — багато вакансій цього вимагають.'],
      eduOk: ['Освіта', 'Освіту заповнено.'],
      skillsNone: ['Навички', 'Немає навичок. Це головне джерело ключових слів для ATS — додайте щонайменше 5.'],
      skillsFew: ['Навички', 'Лише %n. Додайте щонайменше 5, найкраще так, як у оголошенні.'],
      skillsOk: ['Навички', 'Вказано %n навичок.'],
      langsMissing: ['Мови', 'Немає мов. Вкажіть рідну та іноземні з рівнем (напр. B2).'],
      langsOk: ['Мови', 'Мови заповнено.'],
      lengthShort: ['Довжина CV', 'CV дуже коротке (%n слів). Розширте опис досвіду й навичок.'],
      lengthLong: ['Довжина CV', 'CV довге (%n слів). Скоротіть старші посади — рекрутер читає CV близько 30 секунд.'],
      lengthOk: ['Довжина CV', '%n слів — добре.'],
      emoji: ['Спеціальні символи', 'У тексті є емодзі чи символи (%s). ATS часто їх губить — видаліть.'],
      emojiOk: ['Спеціальні символи', 'Немає емодзі та незвичних символів.'],
      kwNone: ['Ключові слова з оголошення', 'Вставте нижче текст оголошення, і я перевірю, скільки ключових слів є у CV.'],
      kwScore: ['Ключові слова з оголошення', 'CV містить %p% ключових слів з оголошення (%f з %t).'],
      kwLow: ['Ключові слова з оголошення', 'CV містить лише %p% ключових слів з оголошення (%f з %t). Додайте відсутні там, де це правда.'],
      layoutMulti: ['Макет файлу', 'Обраний шаблон має колонки. Для онлайн-форм завантажуйте «PDF для ATS» або Word — одна колонка й справжній текст.'],
      layoutOk: ['Макет файлу', 'Шаблон має одну колонку. Для онлайн-форм найкраще «PDF для ATS» або Word.'],
      headings: ['Заголовки розділів', 'Застосунок використовує стандартні заголовки, які ATS розпізнає.'],
      photoEn: ['Фото', 'CV англійською зазвичай без фото (Велика Британія, США, Ірландія) — подумайте, чи його прибрати.'],
      consentPl: ['Згода RODO', 'Польські роботодавці зазвичай вимагають згоди RODO — увімкніть її в розділі «Згода на обробку даних».'],
      consentOk: ['Згода RODO', 'Згоду RODO додано.'],
      scoreGood: 'Дуже добре — CV готове для систем ATS.',
      scoreMid: 'Непогано — виправте пункти, позначені помаранчевим.',
      scoreLow: 'CV потребує змін — почніть з пунктів, позначених червоним.',
    },
    en: {
      name: ['Full name', 'Add your full name — the ATS builds the candidate profile from it.'],
      email: ['Email address', 'No valid email address. Without it a recruiter cannot reply.'],
      phone: ['Phone number', 'Add a phone number with the country code, e.g. +44 7700 900123.'],
      headline: ['Job title under your name', 'Add the job title you are applying for — ATS and recruiters match CVs by title.'],
      location: ['City', 'Add your city — many job ads filter candidates by location.'],
      summaryOk: ['Professional summary', 'Good length (%n words).'],
      summaryShort: ['Professional summary', 'Too short (%n words). Write 2–4 sentences on your experience and strengths, using skills from the ad.'],
      summaryLong: ['Professional summary', 'Too long (%n words). Cut it to 2–4 sentences — keep details for the experience section.'],
      summaryMissing: ['Professional summary', 'No summary. It is the first thing a recruiter reads and where an ATS looks for keywords.'],
      expMissing: ['Experience', 'No experience. Add jobs, internships, volunteering or placements.'],
      expOk: ['Experience', '%n job(s) with a title and company.'],
      datesMissing: ['Employment dates', 'Dates missing for: %s. An ATS uses them to count years of experience.'],
      datesMixed: ['Employment dates', 'Dates use different formats (%s). Use one, e.g. 03/2021 – 06/2023.'],
      datesOk: ['Employment dates', 'Dates are complete and in one format.'],
      bulletsFew: ['Responsibilities', 'Too few bullet points for: %s. Add 2–5 points with duties and achievements.'],
      bulletsOk: ['Responsibilities', 'Every job has at least 2 bullet points.'],
      numbersNo: ['Measurable results', 'No bullet point contains a number. Add measurable results, e.g. "served 120 customers a day".'],
      numbersOk: ['Measurable results', 'The description includes numbers and measurable results.'],
      eduMissing: ['Education', 'No education. Add your school or university — many ads require it.'],
      eduOk: ['Education', 'Education is filled in.'],
      skillsNone: ['Skills', 'No skills. They are the main source of ATS keywords — add at least 5.'],
      skillsFew: ['Skills', 'Only %n. Add at least 5, ideally named as in the job ad.'],
      skillsOk: ['Skills', '%n skills listed.'],
      langsMissing: ['Languages', 'No languages. Add your native and foreign languages with a level (e.g. B2).'],
      langsOk: ['Languages', 'Languages are filled in.'],
      lengthShort: ['CV length', 'The CV is very short (%n words). Expand your experience and skills.'],
      lengthLong: ['CV length', 'The CV is long (%n words). Shorten older jobs — recruiters skim a CV in about 30 seconds.'],
      lengthOk: ['CV length', '%n words — fine.'],
      emoji: ['Special characters', 'The text contains emoji or symbols (%s). ATS often lose them — remove them.'],
      emojiOk: ['Special characters', 'No emoji or unusual symbols.'],
      kwNone: ['Keywords from the job ad', 'Paste the job ad below and I will check how many of its keywords are in your CV.'],
      kwScore: ['Keywords from the job ad', 'Your CV contains %p% of the job ad keywords (%f of %t).'],
      kwLow: ['Keywords from the job ad', 'Your CV contains only %p% of the job ad keywords (%f of %t). Add the missing ones where they are true.'],
      layoutMulti: ['File layout', 'The chosen template has columns. For online forms, download "PDF for ATS" or Word — one column and real text.'],
      layoutOk: ['File layout', 'The template has one column. For online forms, "PDF for ATS" or Word is still the safest choice.'],
      headings: ['Section headings', 'The app uses standard headings ("Experience", "Education"…) that an ATS recognises.'],
      photoEn: ['Photo', 'English-language CVs usually have no photo (UK, US, Ireland) — consider removing it.'],
      consentPl: ['GDPR clause', 'Polish employers usually require the GDPR (RODO) clause — turn it on in the consent section.'],
      consentOk: ['GDPR clause', 'The GDPR clause is included.'],
      scoreGood: 'Very good — your CV is ready for ATS.',
      scoreMid: 'Not bad — fix the points marked in orange.',
      scoreLow: 'Your CV needs work — start with the points marked in red.',
    },
  };

  const MULTI_COLUMN = ['modern', 'bold', 'infographic', 'compact'];
  const wordCount = (s) => (String(s || '').match(/[\p{L}\p{N}]+/gu) || []).length;
  const datePattern = (s) => {
    const v = tr(s).toLowerCase();
    if (!v) return '';
    if (/^\d{1,2}\.\d{4}$/.test(v)) return 'MM.RRRR';
    if (/^\d{1,2}\/\d{4}$/.test(v)) return 'MM/RRRR';
    if (/^\d{1,2}-\d{4}$/.test(v)) return 'MM-RRRR';
    if (/^\d{4}$/.test(v)) return 'RRRR';
    if (/^\d{4}-\d{2}$/.test(v)) return 'RRRR-MM';
    if (/\p{L}/u.test(v) && /\d{4}/.test(v)) return 'miesiąc RRRR';
    return '';
  };
  const EMOJI = /[\p{Extended_Pictographic}☀-➿⭐⭕]/gu;

  // ctx: { doc, uiLang, certSection, adText }
  function check(state, ctx) {
    const S = T[ctx.uiLang] || T.pl;
    const items = [];
    const add = (status, weight, key, vars = {}) => {
      const [title, text] = S[key];
      const fill = (x) => x.replace(/%(\w)/g, (_, k) => (vars[k] ?? ''));
      items.push({ status, weight, title: fill(title), text: fill(text) });
    };

    add(tr(state.fullName).split(/\s+/).length >= 2 ? 'ok' : 'fail', 3, 'name');
    add(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(tr(state.email)) ? 'ok' : 'fail', 3, 'email');
    add((tr(state.phone).match(/\d/g) || []).length >= 9 ? 'ok' : 'warn', 2, 'phone');
    add(tr(state.title) ? 'ok' : 'warn', 2, 'headline');
    add(tr(state.location) ? 'ok' : 'warn', 1, 'location');

    const sw = wordCount(state.summary);
    if (!sw) add('warn', 2, 'summaryMissing');
    else if (sw < 20) add('warn', 2, 'summaryShort', { n: sw });
    else if (sw > 120) add('warn', 2, 'summaryLong', { n: sw });
    else add('ok', 2, 'summaryOk', { n: sw });

    const jobs = filled(state.experience, ['role', 'company']);
    if (!jobs.length) {
      add('fail', 3, 'expMissing');
    } else {
      add(jobs.every((j) => tr(j.role) && tr(j.company)) ? 'ok' : 'warn', 3, 'expOk', { n: jobs.length });
      const label = (j) => tr(j.role) || tr(j.company);
      const noDates = jobs.filter((j) => !tr(j.start) || !tr(j.end)).map(label);
      const patterns = new Set(jobs.flatMap((j) => [j.start, j.end]).map(datePattern).filter(Boolean));
      if (noDates.length) add('warn', 2, 'datesMissing', { s: noDates.join(', ') });
      else if (patterns.size > 1) add('warn', 2, 'datesMixed', { s: [...patterns].join(', ') });
      else add('ok', 2, 'datesOk');
      const few = jobs.filter((j) => bulletsOf(j.description).length < 2).map(label);
      add(few.length ? 'warn' : 'ok', 2, few.length ? 'bulletsFew' : 'bulletsOk', { s: few.join(', ') });
      const hasNumbers = jobs.some((j) => /\d/.test(j.description || ''));
      add(hasNumbers ? 'ok' : 'warn', 1, hasNumbers ? 'numbersOk' : 'numbersNo');
    }

    add(filled(state.education, ['school', 'degree']).length ? 'ok' : 'warn', 2,
      filled(state.education, ['school', 'degree']).length ? 'eduOk' : 'eduMissing');

    const skills = filled(state.skills, ['name']);
    if (!skills.length) add('fail', 3, 'skillsNone');
    else if (skills.length < 5) add('warn', 3, 'skillsFew', { n: skills.length });
    else add('ok', 3, 'skillsOk', { n: skills.length });

    const langs = filled(state.languages, ['name']).length;
    add(langs ? 'ok' : 'warn', 1, langs ? 'langsOk' : 'langsMissing');

    const blocks = cvBlocks(state, ctx.doc, ctx.certSection);
    const text = plainText(blocks);
    const words = wordCount(text);
    if (words < 180) add('warn', 1, 'lengthShort', { n: words });
    else if (words > 1000) add('warn', 1, 'lengthLong', { n: words });
    else add('ok', 1, 'lengthOk', { n: words });

    const emoji = [...new Set(text.match(EMOJI) || [])];
    add(emoji.length ? 'warn' : 'ok', 1, emoji.length ? 'emoji' : 'emojiOk', { s: emoji.slice(0, 6).join(' ') });

    let keywords = { found: [], missing: [] };
    const kws = keywordsFromAd(ctx.adText, skills.map((s) => tr(s.name)));
    if (kws.length) {
      keywords = matchKeywords(kws, text);
      const pct = Math.round((keywords.found.length / kws.length) * 100);
      add(pct >= 60 ? 'ok' : pct >= 35 ? 'warn' : 'fail', 4, pct >= 60 ? 'kwScore' : 'kwLow',
        { p: pct, f: keywords.found.length, t: kws.length });
    } else {
      add('info', 0, 'kwNone');
    }

    add('info', 0, MULTI_COLUMN.includes(state.template) ? 'layoutMulti' : 'layoutOk');
    add('ok', 0, 'headings');
    if (state.photo && state.docLang === 'en') add('warn', 1, 'photoEn');
    if (state.docLang === 'pl') add(state.consentEnabled && tr(state.consent) ? 'ok' : 'warn', 1, state.consentEnabled && tr(state.consent) ? 'consentOk' : 'consentPl');

    const scored = items.filter((i) => i.weight > 0 && i.status !== 'info');
    const max = scored.reduce((n, i) => n + i.weight, 0);
    const got = scored.reduce((n, i) => n + i.weight * (i.status === 'ok' ? 1 : i.status === 'warn' ? 0.4 : 0), 0);
    const score = max ? Math.round((got / max) * 100) : 0;
    const warns = items.filter((i) => i.status === 'warn').length;
    const fails = items.filter((i) => i.status === 'fail').length;
    // "Very good" only when almost nothing is left to fix, whatever the number says.
    const level = score >= 90 && !fails && warns <= 1 ? 'good' : score >= 60 ? 'mid' : 'low';
    const verdict = { good: S.scoreGood, mid: S.scoreMid, low: S.scoreLow }[level];
    const order = { fail: 0, warn: 1, info: 2, ok: 3 };
    items.sort((a, b) => order[a.status] - order[b.status]);
    return { score, level, verdict, items, keywords, text };
  }

  return { cvBlocks, letterBlocks, plainText, check, keywordsFromAd, matchKeywords, MULTI_COLUMN };
})();
