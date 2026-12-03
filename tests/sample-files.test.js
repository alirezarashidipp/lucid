import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { unzipSync, strFromU8 } from 'fflate';
import { cases, documentMark } from '../scripts/sample-transactions.mjs';
import { escapeXml } from '../scripts/sample-office.mjs';

const root = new URL('../', import.meta.url);
const registry = JSON.parse(await readFile(new URL('src/generated/file-fixtures.json', root), 'utf8'));

test('invoice and credit issue dates in the transaction overview match the printed headers', async () => {
  for (const doc of registry.filter((d) => d.type === 'lc' || d.type === 'invoice')) {
    const bytes = await readFile(new URL(doc.path, root));
    const loading = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
    try {
      const pdf = await loading.promise;
      const firstPage = await pdf.getPage(1);
      const content = await firstPage.getTextContent();
      const words = content.items.map((item) => item.str?.trim()).filter(Boolean);
      const label = words.indexOf('Issue date');
      assert.ok(label > 0, doc.path);
      assert.equal(doc.issueDate, words[label - 1], doc.path);
    } finally {
      await loading.destroy();
    }
  }
});

test('shipped file bytes have their registered digests, readable formats and grounded source addresses', async () => {
  for (const d of registry) {
    const bytes = await readFile(new URL(d.path, root));
    const ext = extname(d.filename);
    assert.equal(bytes.length, d.size, d.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), d.sha256, d.path);
    for (const r of d.rows) {
      const [x, y, w, h] = r.location.box;
      assert.ok(
        x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1.001 && y + h <= 1.001,
        d.fixtureId + '.' + r.key,
      );
    }
    const preview = await readFile(new URL('public' + d.previewUrl, root));
    if (ext === '.pdf') {
      const pdf = await PDFDocument.load(bytes);
      assert.equal(pdf.getPageCount(), d.fixtureId === '06-insurance' ? 2 : 1);
      assert.ok(pdf.getPage(0).getWidth() >= 595);
      assert.equal(pdf.getSubject(), documentMark);
      assert.ok(pdf.getTitle().includes(d.reference));
    } else if (ext === '.xlsx' || ext === '.docx') {
      const zip = unzipSync(bytes);
      const content = strFromU8(zip[ext === '.xlsx' ? 'xl/worksheets/sheet1.xml' : 'word/document.xml']);
      assert.ok(zip['[Content_Types].xml'] && zip['_rels/.rels']);
      assert.ok(content.includes(documentMark));
      for (const r of d.rows) {
        if (ext === '.xlsx') {
          const cell = content.match(
            new RegExp('<c r="' + r.location.cell + '"[^>]*>([\\s\\S]*?)</c>'),
          )?.[1];
          assert.ok(cell?.includes('>' + escapeXml(r.value) + '<'), d.fixtureId + ' ' + r.location.cell);
        } else {
          const paragraphs = [...content.matchAll(/<w:p>([\s\S]*?)<\/w:p>/g)];
          assert.ok(
            paragraphs[r.location.paragraph - 1]?.[1].includes('>' + escapeXml(r.value) + '<'),
            d.fixtureId + ' paragraph ' + r.location.paragraph,
          );
        }
      }
    } else if (ext === '.txt') {
      const lines = bytes.toString('utf8').split(/\r?\n/);
      assert.ok(lines.includes(documentMark));
      for (const r of d.rows) assert.ok(lines[r.location.line - 1].endsWith(r.value));
    } else {
      assert.deepEqual(bytes, preview);
      if (ext === '.png') {
        assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
        assert.equal(bytes.readUInt32BE(16), 800);
        assert.equal(bytes.readUInt32BE(20), 1100);
      } else {
        assert.equal(ext, '.jpg');
        assert.equal(bytes.readUInt16BE(0), 0xffd8);
        assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9);
      }
    }
  }
});
