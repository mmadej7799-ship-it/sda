// "PDF for ATS": a text PDF (real, selectable text with an embedded font) in a
// single column, built in the browser with jsPDF from CVAts blocks. Unlike the
// design PDF it reads in order for applicant tracking systems.
window.CVAtsPdf = (() => {
  'use strict';

  // Bundled copy first, the CDN as a fallback.
  const JSPDF_SOURCES = ['vendor/jspdf.umd.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
  const FONT_FILES = { normal: 'cvsans-regular.ttf', bold: 'cvsans-bold.ttf' };

  let libPromise;
  const loadScript = (src) => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
  function loadLib() {
    libPromise ||= (async () => {
      for (const src of JSPDF_SOURCES) {
        if (window.jspdf?.jsPDF) break;
        try { await loadScript(src); } catch (_) { /* try the next source */ }
      }
      if (!window.jspdf?.jsPDF) throw new Error('jsPDF failed to load');
      return window.jspdf.jsPDF;
    })().catch((e) => { libPromise = null; throw e; });
    return libPromise;
  }

  let fontPromise;
  function loadFonts(base) {
    const toBase64 = (buf) => {
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    };
    fontPromise ||= Promise.all(Object.values(FONT_FILES).map((f) => fetch(base + f)
      .then((r) => { if (!r.ok) throw new Error(`font ${f}: ${r.status}`); return r.arrayBuffer(); })
      .then(toBase64)))
      .catch((e) => { fontPromise = null; throw e; });
    return fontPromise;
  }

  const PT = 0.3528; // mm per point
  const PAGE_W = 210;
  const PAGE_H = 297;
  const M = 18;
  const BOTTOM = 16;
  const W = PAGE_W - 2 * M;
  const TEXT = '#1e293b';
  const GREY = '#475569';
  const LIGHT = '#64748b';

  // opts: { accent, lang, title, author, subject, keywords, fontBase }
  async function build(blocks, opts) {
    const [JsPDF, [regular, bold]] = await Promise.all([loadLib(), loadFonts(opts.fontBase || 'fonts/')]);
    const doc = new JsPDF({ unit: 'mm', format: 'a4', compress: true });
    doc.addFileToVFS(FONT_FILES.normal, regular);
    doc.addFileToVFS(FONT_FILES.bold, bold);
    doc.addFont(FONT_FILES.normal, 'CVSans', 'normal');
    doc.addFont(FONT_FILES.bold, 'CVSans', 'bold');
    doc.setProperties({
      title: opts.title || '', subject: opts.subject || '', author: opts.author || '',
      keywords: opts.keywords || '', creator: 'Kreator CV',
    });
    if (opts.lang) doc.setLanguage(opts.lang);

    let y = M;
    const ensure = (h) => {
      if (y + h > PAGE_H - BOTTOM) { doc.addPage(); y = M; }
    };
    const style = (size, weight = 'normal', color = TEXT) => {
      doc.setFont('CVSans', weight);
      doc.setFontSize(size);
      doc.setTextColor(color);
    };
    // Spreads the words of one line across `width`. jsPDF's own justify does not
    // space words correctly with an embedded Unicode font, so words are placed
    // one by one; a line that would get very wide gaps stays left-aligned.
    const justifyLine = (line, x, baseline, width) => {
      const words = line.split(' ').filter(Boolean);
      const total = words.reduce((n, w) => n + doc.getTextWidth(w), 0);
      const gap = words.length > 1 ? (width - total) / (words.length - 1) : 0;
      if (words.length < 2 || gap > doc.getTextWidth(' ') * 3.2) {
        doc.text(line, x, baseline);
        return;
      }
      let cx = x;
      words.forEach((w) => { doc.text(w, cx, baseline); cx += doc.getTextWidth(w) + gap; });
    };

    // Writes wrapped text; returns nothing, advances y.
    const write = (text, { size = 10.5, weight = 'normal', color = TEXT, indent = 0, lh = 1.32, after = 0, align = 'left', justify = false } = {}) => {
      style(size, weight, color);
      const step = size * PT * lh;
      const lines = doc.splitTextToSize(String(text), W - indent);
      lines.forEach((line, n) => {
        ensure(step);
        const x = align === 'right' ? M + W : M + indent;
        const baseline = y + size * PT * 0.82;
        if (justify && n < lines.length - 1) justifyLine(line, x, baseline, W - indent);
        else doc.text(line, x, baseline, { align });
        y += step;
      });
      y += after;
    };

    blocks.forEach((b, i) => {
      switch (b.type) {
        case 'name':
          write(b.text || ' ', { size: 22, weight: 'bold', color: opts.accent, lh: 1.15, after: 0.5 });
          break;
        case 'title':
          write(b.text, { size: 12.5, color: opts.accent, after: 0.5 });
          break;
        case 'contact':
          write(b.items.join('  |  '), { size: 9.5, color: GREY, after: 2 });
          break;
        case 'heading': {
          ensure(16);
          y += 3.5;
          write(b.text.toUpperCase(), { size: 10.5, weight: 'bold', color: opts.accent, lh: 1.2 });
          doc.setDrawColor(opts.accent);
          doc.setLineWidth(0.3);
          doc.line(M, y + 0.2, M + W, y + 0.2);
          y += 2.6;
          break;
        }
        case 'para':
          write(b.text, { after: 2, justify: opts.justify });
          break;
        case 'entry': {
          ensure(12);
          write(b.title, { weight: 'bold', lh: 1.3 });
          const meta = [b.sub, b.date].filter(Boolean).join('  |  ');
          if (meta) write(meta, { size: 10, color: GREY });
          b.bullets.forEach((t) => {
            style(10.5);
            const lines = doc.splitTextToSize(t, W - 5);
            const st = 10.5 * PT * 1.3;
            lines.forEach((line, n) => {
              ensure(st);
              style(10.5);
              if (n === 0) doc.text('•', M + 1.2, y + 10.5 * PT * 0.82);
              if (opts.justify && n < lines.length - 1) justifyLine(line, M + 5, y + 10.5 * PT * 0.82, W - 5);
              else doc.text(line, M + 5, y + 10.5 * PT * 0.82);
              y += st;
            });
          });
          y += blocks[i + 1]?.type === 'entry' ? 2.4 : 0.6;
          break;
        }
        case 'list':
          write(b.items.join(', '), { after: 1 });
          break;
        case 'date':
          y += 4;
          write(b.text, { align: 'right', after: 5 });
          break;
        case 'address':
          b.lines.forEach((l, n) => write(l, { weight: n < 1 ? 'bold' : 'normal', lh: 1.3 }));
          y += 5;
          break;
        case 'subject':
          write(b.text, { weight: 'bold', after: 4 });
          break;
        case 'closing':
          y += 3;
          write(b.text, { after: 7 });
          break;
        case 'signature':
          write(b.text, { weight: 'bold' });
          break;
        case 'small':
          y += 5;
          write(b.text, { size: 7.5, color: LIGHT, lh: 1.25, justify: opts.justify });
          break;
        default:
          break;
      }
      if (b.type === 'para' && blocks[i - 1]?.type !== 'heading') y += 0.5;
    });
    return doc.output('blob');
  }

  return { build };
})();
