import { mkdir, mkdtemp, readFile, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import { cases, packageTypes, documentData, documentMark } from './sample-transactions.mjs';
import { spreadsheet, textFile, wordForm } from './sample-office.mjs';
import { sourcePage } from './sample-layouts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const registryPath = 'src/generated/file-fixtures.json';
const previous = existsSync(join(root, registryPath))
  ? JSON.parse(await readFile(join(root, registryPath), 'utf8'))
  : [];
const staged = await mkdtemp(join(root, '.sample-build-'));
const mime = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain',
};
const fonts = {
  regular: (await readFile(join(root, 'public/assets/inter-latin.woff2'))).toString('base64'),
  hand: (
    await readFile(join(root, 'node_modules/@fontsource/caveat/files/caveat-latin-400-normal.woff2'))
  ).toString('base64'),
};
const localChrome =
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe');
const browser = await chromium.launch(localChrome ? { channel: 'chrome' } : {});
const registry = [];
const caseFolder = process.argv.find((arg) => arg.startsWith('--case='))?.slice(7);
const fixedDate = new Date('2026-11-01T00:00:00Z');

async function makePdf(page, d) {
  const printed = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: false });
  const pdf = await PDFDocument.load(printed, { updateMetadata: false });
  if (pdf.getPageCount() !== 1) throw Error('Unexpected page count for ' + d.fixtureId);
  if (d.type === 'insurance' && d.rows.some((row) => row.key === 'originals')) {
    await page.locator('.copy-status').evaluate((el) => {
      el.textContent = 'Certified copy';
    });
    await page.locator('.sheet-number').evaluate((el) => {
      el.textContent = '2 of 2';
    });
    const copy = await PDFDocument.load(
      await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: false }),
    );
    if (copy.getPageCount() !== 1) throw Error('Unexpected certificate copy pagination');
    const [copyPage] = await pdf.copyPages(copy, [0]);
    pdf.addPage(copyPage);
  }
  pdf.setTitle(d.title + ' — ' + d.reference);
  pdf.setAuthor(d.issuer);
  pdf.setSubject(documentMark);
  // Keep the original producer metadata so regenerated evidence retains its registered SHA-256.
  pdf.setCreator('LUCID synthetic document desk');
  pdf.setProducer('LUCID');
  pdf.setCreationDate(fixedDate);
  pdf.setModificationDate(fixedDate);
  return Buffer.from(await pdf.save());
}
async function render(page, s, type) {
  const d = documentData(s, type);
  const ext = extname(d.filename);
  let bytes;
  if (ext === '.xlsx') bytes = spreadsheet(d, s);
  if (ext === '.docx') bytes = wordForm(d, s);
  if (ext === '.txt') bytes = textFile(d, s);
  await page.setContent(sourcePage(d, s, fonts));
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  if (['lc', 'invoice', 'po'].includes(type)) {
    d.issueDate = (await page.locator('.date b').innerText()).trim();
  }
  const { boxes, signatureBottom, footerTop } = await page.evaluate(() => {
    const boxes = {};
    for (const el of document.querySelectorAll('[data-row]')) {
      const r = el.getBoundingClientRect();
      boxes[el.dataset.row] = [r.x / 800, r.y / 1100, r.width / 800, r.height / 1100].map((n) =>
        Number(n.toFixed(6)),
      );
    }
    return {
      boxes,
      signatureBottom: document.querySelector('.signature').getBoundingClientRect().bottom,
      footerTop: document.querySelector('.foot').getBoundingClientRect().top,
    };
  });
  if (signatureBottom + 4 >= footerTop)
    throw Error('Content overflows ' + d.fixtureId + ' at ' + signatureBottom);
  for (const row of d.rows) {
    const box = boxes[row.key];
    if (
      !box ||
      !box[2] ||
      !box[3] ||
      box[0] < 0 ||
      box[1] < 0 ||
      box[0] + box[2] > 1.001 ||
      box[1] + box[3] > 1.001
    )
      throw Error('Missing or invalid source location: ' + d.fixtureId + '.' + row.key);
    row.location = { ...row.location, page: 1, box };
  }
  const imageType = ext === '.png' ? 'png' : 'jpeg';
  const screenshot = await page.screenshot({
    type: imageType,
    ...(imageType === 'jpeg' ? { quality: 89 } : {}),
  });
  if (ext === '.pdf') bytes = await makePdf(page, d);
  if (ext === '.jpg' || ext === '.png') bytes = screenshot;
  if (!bytes?.byteLength) throw Error('No writer for ' + d.filename);
  const path = [
    d.supplementary ? 'supplementary-documents' : 'sample-cases',
    s.folder,
    d.party === 'Issuing bank' ? 'bank' : d.party === 'Buyer' ? 'buyer' : 'seller',
    d.filename,
  ].join('/');
  const previewHash = createHash('sha256').update(screenshot).digest('hex').slice(0, 16);
  const previewName = d.fixtureId + '-' + previewHash + (imageType === 'jpeg' ? '.jpg' : '.png');
  await writeFile(join(staged, 'public', 'evidence-previews', previewName), screenshot);
  await mkdir(dirname(join(staged, path)), { recursive: true });
  await writeFile(join(staged, path), bytes);
  registry.push({
    ...d,
    path,
    previewUrl: '/evidence-previews/' + previewName,
    previewWidth: 800,
    previewHeight: 1100,
    mime: mime[ext],
    size: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
}
try {
  await mkdir(join(staged, 'public', 'evidence-previews'), { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 800, height: 1100 },
    deviceScaleFactor: 1,
    locale: 'en-GB',
    timezoneId: 'UTC',
  });
  if (caseFolder && !cases.some((s) => s.folder === caseFolder)) throw Error('Unknown case folder');
  const keep = previous.filter((doc) => caseFolder && !doc.path.split('/').includes(caseFolder));
  for (const s of cases.filter((s) => !caseFolder || s.folder === caseFolder)) {
    for (const type of packageTypes(s)) await render(page, s, type);
    console.log(s.folder + ' generated');
  }
  const current = new Set([...keep, ...registry].map((doc) => doc.path));
  const obsolete = previous.filter((doc) => !current.has(doc.path));
  const previousHashes = new Map(previous.map((doc) => [doc.path, doc.sha256]));
  for (const doc of registry) {
    const destination = join(root, doc.path);
    if (!existsSync(destination)) continue;
    const actual = createHash('sha256')
      .update(await readFile(destination))
      .digest('hex');
    if (actual !== doc.sha256 && actual !== previousHashes.get(doc.path))
      throw Error('Preserve or move the existing file before generating this document: ' + doc.path);
  }
  // Retire only registered files whose bytes still match. User-modified files stay on disk.
  for (const doc of obsolete) {
    if (!/^(sample-cases|supplementary-documents)\/[\w-]+\/(buyer|seller|bank)\/[\w.-]+$/.test(doc.path))
      throw Error('Invalid registered path');
    const candidate = join(root, doc.path);
    if (
      existsSync(candidate) &&
      createHash('sha256')
        .update(await readFile(candidate))
        .digest('hex') !== doc.sha256
    )
      throw Error('Preserve or move the modified obsolete document before regeneration: ' + doc.path);
  }
  for (const doc of registry) {
    for (const path of [doc.path, 'public' + doc.previewUrl]) {
      await mkdir(dirname(join(root, path)), { recursive: true });
      await rename(join(staged, path), join(root, path));
    }
  }
  for (const doc of obsolete) if (existsSync(join(root, doc.path))) await unlink(join(root, doc.path));
  // Saved cases and archived reports still refer to earlier preview URLs.
  await writeFile(join(staged, 'registry.json'), JSON.stringify([...keep, ...registry], null, 2) + '\n');
  await mkdir(dirname(join(root, registryPath)), { recursive: true });
  await rename(join(staged, 'registry.json'), join(root, registryPath));
  console.log(registry.length + ' documents and matching SHA-256 fixtures written.');
} finally {
  await browser.close();
  if (dirname(staged) === dirname(join(root, 'placeholder')))
    await rm(staged, { recursive: true, force: true });
}
