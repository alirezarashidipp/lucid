import assert from 'node:assert/strict';
import { openReportFromHistory } from './report-history.mjs';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import registry from '../src/generated/file-fixtures.json' with { type: 'json' };

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = process.env.LUCID_PREVIEW_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch(
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? { channel: 'chrome' }
    : {},
);
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const rows = page.locator('.register > li');
const files = page.getByLabel('Choose document files');
const folder = page.getByLabel('Choose document folder');
const waitCount = async (n) => {
  await page.waitForFunction((count) => document.querySelectorAll('.register > li').length === count, n);
};
const clickRole = (role) => page.getByText(role, { exact: true }).first().click();
const report = async () => {
  await page.getByRole('button', { name: 'Continue to analysis' }).click();
  await page.getByRole('button', { name: 'Record readiness' }).click();
  await page.getByRole('region', { name: 'Examination workspace' }).waitFor();
};
const sample = (id, type) => registry.find((d) => d.fixtureId === id + '-' + type);
const path = (d) => resolve(root, d.path);
async function originalPreview(name) {
  await page.getByRole('button', { name: 'Preview ' + name, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('link', { name: 'Download original' }).waitFor();
  assert.equal(await dialog.getByText(/Simulated readings/).count(), 0);
  return dialog;
}

async function caseAudit() {
  await page.getByRole('navigation').getByRole('link', { name: 'Case file' }).click();
  const tools = page.locator('.case-tools');
  if (await tools.getAttribute('open') === null) await tools.locator('summary').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    tools.getByRole('button', { name: 'Export case audit' }).click(),
  ]);
  const audit = JSON.parse(await readFile(await download.path(), 'utf8')).case;
  await page.getByRole('navigation').getByRole('link', { name: 'Submit Everything' }).click();
  return audit;
}
try {
  await page.goto(origin);
  await page.getByRole('heading', { name: 'Submission details' }).waitFor();
  for (const lc of registry.filter((d) => d.type === 'lc')) {
    await page.getByRole('navigation').getByRole('link', { name: 'Case file' }).click();
    await page.getByRole('button', { name: 'Start new case' }).click();
    await clickRole('Buyer');
    const base = registry.filter((d) => d.caseFolder === lc.caseFolder && !d.supplementary);
    const buyers = base.filter((d) => !d.path.includes('/seller/')),
      sellers = base.filter((d) => d.path.includes('/seller/'));
    await files.setInputFiles(buyers.map(path));
    await waitCount(buyers.length);
    await clickRole('Seller');
    await folder.setInputFiles(dirname(path(sellers[0])));
    await waitCount(base.length);
    assert.equal(await rows.filter({ hasText: 'Unverified file' }).count(), 0);
    const dialog = await originalPreview(lc.filename);
    assert.match(await dialog.innerText(), /Harrowmere Trade Bank/);
    await dialog.getByRole('button', { name: 'Close preview' }).click();
    if (lc.fixtureId === '04-lc') {
      for (const type of ['application', 'scan', 'handwriting', 'packing', 'po', 'text']) {
        const d = sample('04', type);
        const v = await originalPreview(d.filename);
        if (d.mime === 'text/plain')
          assert.match(await v.locator('pre').innerText(), /SAMPLE — SYNTHETIC DOCUMENT/);
        else
          assert.ok(
            await v.locator('img').evaluate(async (img) => {
              await img.decode();
              return img.naturalWidth > 0;
            }),
          );
        await v.getByRole('button', { name: 'Close preview' }).click();
      }
    }
    const compliantReads = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    assert.ok(compliantReads);
    console.log('Manual multi-file and folder intake passed:', lc.caseFolder, base.length, 'files');
  }

  await page.getByRole('navigation').getByRole('link', { name: 'Case file' }).click();
  await page.getByRole('button', { name: 'Start new case' }).click();
  await clickRole('Seller');
  const known = sample('06', 'invoice');
  const bytes = await readFile(path(known));
  const renamed = { name: 'Renamed-invoice.bin', mimeType: 'application/octet-stream', buffer: bytes };
  await files.setInputFiles(renamed);
  await waitCount(1);
  await page.reload();
  await waitCount(1);
  const beforeAnalysis = await caseAudit();
  assert.equal(beforeAnalysis.documents[0].fixtureId, known.fixtureId);
  assert.equal(beforeAnalysis.documents[0].extraction, undefined);
  assert.equal(beforeAnalysis.documents[0].readings, undefined);
  assert.equal(beforeAnalysis.rubric, undefined);
  await originalPreview(renamed.name);
  await page.getByRole('button', { name: 'Close preview' }).click();
  await report();
  await page.getByRole('heading', { name: 'Credit basis pending', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Submit Everything', exact: true }).click();
  const knownPreview = await originalPreview(renamed.name);
  assert.equal(await knownPreview.locator('table').count(), 0);
  await knownPreview.getByRole('button', { name: 'Close preview' }).click();
  const analysed = await caseAudit();
  assert.equal(analysed.documents[0].extraction.fields.find((field) => field.key === 'amount').extractedValue, '258500');
  await files.setInputFiles(path(known));
  await page.getByText(/Duplicate skipped/).waitFor();
  assert.equal(await rows.count(), 1);
  await page.getByText('Total received · 1 document', { exact: true }).waitFor();
  await files.setInputFiles(path(sample('02', 'lc')));
  await page.getByText(/Different trade — start a new case/).waitFor();
  assert.equal(await rows.count(), 1);

  const dt = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['Evidence from the buyer'], 'local-note.txt', { type: 'text/plain' }));
    return transfer;
  });
  await clickRole('Buyer');
  await page.locator('.drop-area').dispatchEvent('drop', { dataTransfer: dt });
  await dt.dispose();
  await waitCount(2);
  const unknown = await originalPreview('local-note.txt');
  assert.equal(await unknown.locator('pre').innerText(), 'Evidence from the buyer');
  assert.equal(await unknown.locator('table').count(), 0);
  await unknown.getByRole('button', { name: 'Close preview' }).click();
  await page.getByRole('button', { name: 'Replace local-note.txt' }).click();
  await page.getByLabel('Choose replacement file').setInputFiles(path(sample('06', 'lc')));
  await rows.filter({ hasText: 'Issued_LC.pdf' }).filter({ hasText: 'v2' }).waitFor();
  assert.deepEqual(await page.locator('.supplier-receipt b').allTextContents(), ['1', '1', '0']);
  assert.equal(await page.locator('#declared-ref, #case-note').count(), 0);
  await report();
  await page.getByRole('heading', { name: 'LC-2026-0006', exact: true }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'LC-2026-0006', exact: true }).waitFor();
  const creditReportVersion = await page.locator('.exam-workspace').getAttribute('data-report-version');
  await page.getByRole('link', { name: 'Submit Everything', exact: true }).click();
  await page.getByRole('button', { name: 'Remove Issued_LC.pdf' }).click();
  await waitCount(1);
  assert.deepEqual(await page.locator('.supplier-receipt b').allTextContents(), ['0', '1', '0']);
  await openReportFromHistory(page, creditReportVersion);
  await page.getByRole('heading', { name: 'Credit clauses available' }).waitFor();
  await page.getByRole('navigation').getByRole('link', { name: 'Interactive Report & Decision' }).click();
  await page.getByRole('heading', { name: 'Credit basis pending', exact: true }).waitFor();
  await openReportFromHistory(page, creditReportVersion);
  await page.getByRole('heading', { name: 'Credit clauses available' }).waitFor();
  await page.getByText('Submitted documents', { exact: true }).click();
  await page.getByRole('button', { name: 'Issued_LC.pdf · v2' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Download original' }).waitFor();
  await page.getByRole('button', { name: 'Close preview' }).click();
  assert.deepEqual(errors, []);
  console.log(
    'Renaming, one-file readiness, duplicate and foreign cases, drop, preview, replacement, optional field removal, document removal and report history passed.',
  );
} finally {
  await browser.close();
}
