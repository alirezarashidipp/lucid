import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { publicationSections } from './reportPublication.js';

// The PDF remains searchable for supported glyphs. Other scripts use the local browser's font rendering.
export async function reportPdf(report) {
  const pdf = await PDFDocument.create();
  pdf.setTitle('LUCID · ' + report.caseId + ' · v' + report.version);
  const regular = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d');
  const width = 595,
    height = 842,
    margin = 42,
    bodyWidth = width - 2 * margin;
  let page, y;
  const ink = rgb(0.12, 0.18, 0.18),
    green = rgb(0.08, 0.32, 0.3);
  function newPage() {
    page = pdf.addPage([width, height]);
    y = height - margin;
    page.drawText('LUCID   /   Documentary examination', {
      x: margin,
      y,
      size: 12,
      font: bold,
      color: green,
    });
    page.drawLine({
      start: { x: margin, y: y - 10 },
      end: { x: width - margin, y: y - 10 },
      thickness: 0.6,
      color: green,
    });
    y -= 33;
  }
  function measure(t, font, size) {
    try {
      return font.widthOfTextAtSize(t, size);
    } catch {
      ctx.font = (font === bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
      return ctx.measureText(t).width;
    }
  }
  async function line(t, font, size) {
    if (y < margin + 24) newPage();
    try {
      font.encodeText(t);
      page.drawText(t, { x: margin, y, font, size, color: ink });
    } catch {
      const span = Math.max(1, Math.ceil(measure(t, font, size) + 3)),
        h = size * 1.7;
      canvas.width = span * 3;
      canvas.height = Math.ceil(h * 3);
      ctx.scale(3, 3);
      ctx.fillStyle = '#233331';
      ctx.font = (font === bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
      ctx.fillText(t, 0, size * 1.15);
      const image = await pdf.embedPng(canvas.toDataURL('image/png'));
      page.drawImage(image, { x: margin, y: y - size * 0.55, width: span, height: h });
    }
    y -= size * 1.45;
  }
  async function paragraph(text, font, size) {
    let current = '';
    for (const word of text.split(/\s+/)) {
      const joined = current ? current + ' ' + word : word;
      if (measure(joined, font, size) <= bodyWidth) {
        current = joined;
        continue;
      }
      if (current) await line(current, font, size);
      current = '';
      for (const ch of word) {
        if (current && measure(current + ch, font, size) > bodyWidth) {
          await line(current, font, size);
          current = '';
        }
        current += ch;
      }
    }
    if (current) await line(current, font, size);
  }
  newPage();
  for (const section of publicationSections(report)) {
    if (y < margin + 80) newPage();
    await paragraph(section.heading, bold, 13);
    y -= 3;
    for (const text of section.lines) await paragraph(text, regular, 9);
    y -= 13;
  }
  const pages = pdf.getPages();
  pages.forEach((p, i) =>
    p.drawText('LUCID   |   v' + report.version + '   |   ' + (i + 1) + ' / ' + pages.length, {
      x: margin,
      y: 24,
      size: 8,
      font: regular,
      color: green,
    }),
  );
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}
