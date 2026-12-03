import assert from 'node:assert/strict';
import { readReportFromAudit, openReportFromHistory, waitForReportVersion } from './report-history.mjs';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { chromium } from 'playwright';
import registry from '../src/generated/file-fixtures.json' with { type: 'json' };

const origin = process.env.LUCID_PREVIEW_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch(
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? { channel: 'chrome' }
    : {},
);
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [],
  remote = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(origin).origin)
    remote.push(r.url());
});
const panel = page.getByRole('region', { name: 'Examination workspace' });
const table = panel.getByRole('table');
const drawer = page.getByRole('dialog', { name: 'Finding details' });
const upload = page.getByLabel('Choose document files');
const nav = page.getByRole('navigation');
const title = 'Commercial Invoice · Invoice amount';
async function openCase(prefix) {
  await page.goto(origin + '/?case=' + crypto.randomUUID() + '#submit');
  const files = registry.filter((f) => f.fixtureId.startsWith(prefix + '-') && !f.supplementary);
  for (const supplier of ['Bank', 'Buyer', 'Seller']) {
    const batch = files.filter((file) => file.path.split('/').at(-2) === supplier.toLowerCase());
    if (!batch.length) continue;
    await page.getByText(supplier, { exact: true }).first().click();
    await upload.setInputFiles(batch.map((file) => fileURLToPath(new URL('../' + file.path, import.meta.url))));
    await page.locator('.register strong').filter({ hasText: batch.at(-1).filename }).waitFor();
  }
  await nav.getByRole('link', { name: 'Interactive Report & Decision' }).click();
  await panel.getByRole('heading', { name: files[0].caseRef }).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Examination record', exact: true, includeHidden: true }).count(), 0);
}
const close = () => drawer.getByRole('button', { name: 'Close finding' }).click();
async function download(name) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    panel.getByRole('button', { name, exact: true }).click(),
  ]);
  assert.equal(await file.failure(), null);
  return readFile(await file.path());
}
try {
  const expected = drawer.getByRole('region', { name: 'Expected value and basis' });
  const observed = drawer.getByRole('region', { name: 'Observed value and evidence' });
  const assessment = drawer.getByRole('region', { name: 'AI Assessment' });
  const nextAction = drawer.getByRole('region', { name: 'Next Action' });
  const status = drawer.locator('.drawer-head .rep-badge');
  const original = drawer.getByRole('region', { name: 'Selected original evidence' });
  const applicant = table.getByRole('button', { name: 'Inspect Commercial Invoice · Buyer Name (Applicant)', exact: true });
  const sources = drawer.locator('details.finding-sources');
  const sourceToggle = sources.locator('summary').first();
  const review = drawer.locator('details.review-actions');

  await openCase('01');
  await panel.getByRole('searchbox').fill('Buyer Name');
  assert.equal(await table.locator('tbody tr').count(), 1);
  await applicant.click();
  await drawer.getByRole('heading', { name: 'Buyer Name (Applicant)', exact: true }).waitFor();
  assert.match(await drawer.locator('.drawer-head small').innerText(), /Commercial Invoice · Report v1/);
  assert.equal(await status.innerText(), 'Passed');
  for (const card of [expected, observed])
    assert.equal(await card.locator('strong').first().innerText(), 'Alderbrook Industrial Supplies Ltd');
  assert.match(await expected.innerText(), /LC identifies this company as the buyer and requires its name on the commercial invoice/);
  assert.match(await observed.innerText(), /Found in the buyer name field of the commercial invoice/);
  assert.match(await observed.innerText(), /Supplied by Seller/);
  assert.match(await assessment.innerText(), /buyer name on the commercial invoice matches the buyer identified in the LC/);
  assert.match(await nextAction.innerText(), /No corrective action required for this check/);
  assert.equal(await sourceToggle.innerText(), 'Detailed rule sources');
  assert.equal(await sources.getAttribute('open'), null);
  assert.equal(await review.getAttribute('open'), null);
  assert.equal(await drawer.getByLabel('Finding action').isVisible(), false);
  assert.equal(await drawer.getByText('Finding explanation', { exact: true }).count(), 0);
  if (process.env.LUCID_APPLICANT_SCREENSHOT)
    await drawer.screenshot({ path: process.env.LUCID_APPLICANT_SCREENSHOT });
  for (const family of ['LC', 'Global']) {
    await expected.getByRole('button', { name: 'View ' + family + ' basis' }).click();
    assert.notEqual(await sources.getAttribute('open'), null);
    assert.match(await drawer.locator('.rep-tabs button[aria-pressed=true]').innerText(), new RegExp(family));
    assert.ok(await sources.locator('.rep-citation').first().isVisible());
    await sourceToggle.press('Enter');
    assert.equal(await sources.getAttribute('open'), null);
  }
  assert.equal(await expected.getByRole('button', { name: 'View Bank basis' }).count(), 0);
  for (const [card, name] of [[expected, 'Issued_LC.pdf'], [observed, 'Commercial_Invoice.pdf']]) {
    await card.getByRole('button', { name: new RegExp(name + '.*Page 1') }).click();
    await original.getByRole('heading', { name: name + ' · v1', exact: true }).waitFor();
    assert.equal(await original.locator('.source-mark').getAttribute('data-field'), 'applicant');
  }
  await close();
  console.log('Case 01 · buyer name, assessment, next action, contributing rules and both original applicant fields verified.');

  await openCase('03');
  await applicant.click();
  assert.equal(await expected.locator('strong').first().innerText(), 'Merrow Process Engineering Ltd');
  assert.equal(await observed.locator('strong').first().innerText(), 'Merrow Process Engineering Ltd');
  await close();
  assert.deepEqual(await table.getByRole('columnheader').allTextContents(), [
    'Requirement / Check',
    'Expected',
    'Observed',
    'Global rules',
    'LC terms',
    'Bank policies',
    'Result',
    'Action',
  ]);
  assert.deepEqual(await panel.locator('.stat strong').allTextContents(), ['17', '0', '3', '0']);
  const row = table.locator('tbody tr').filter({
    has: page.getByRole('button', { name: 'Inspect Commercial Invoice · Currency', exact: true }),
  });
  assert.match(await row.innerText(), /Passed/);
  for (const family of ['Global', 'LC', 'Bank']) {
    await row.getByRole('button', { name: new RegExp('^' + family + ' sources') }).click();
    assert.notEqual(await sources.getAttribute('open'), null);
    assert.match(await assessment.innerText(), /The currency on the commercial invoice matches the LC\./);
    assert.match(
      await drawer.locator('.rep-tabs button[aria-pressed=true]').innerText(),
      new RegExp(family),
    );
    const refs = drawer.locator('.rep-citation');
    assert.ok((await refs.count()) > 0);
    assert.match(await refs.first().innerText(), /Why it applies/);
    if (family === 'Bank') {
      assert.equal(await refs.count(), 1);
      assert.match(await refs.innerText(), /General · GEN-INV-CURRENCY-01/);
      await refs.locator('.policy-source-text summary').click();
      assert.match(await refs.locator('.policy-source-text p').innerText(), /INV-01 §1/);
    }
    await close();
  }
  await table.getByRole('button', { name: 'Bank sources for Commercial Invoice', exact: true }).click();
  assert.match(await drawer.innerText(), /No Bank source contributes/);
  await close();
  assert.equal(await table.getByText('Consistency & Timing Checks', { exact: true }).count(), 0);
  assert.doesNotMatch(await table.innerText(), /Record operative basis|Second monetary review/);
  await panel.getByRole('button', { name: 'Filter Discrepancy', exact: true }).click();
  assert.equal(await table.locator('tbody tr').count(), 3);
  await panel.getByRole('searchbox').fill('invoice amount');
  assert.equal(await table.locator('tbody tr').count(), 1);
  await table.getByRole('button', { name: 'LC sources for ' + title, exact: true }).click();
  const clause = drawer.locator('.rep-citation').filter({ hasText: 'Supplies expected value' }).first();
  await clause.getByRole('button', { name: /View clause on page/ }).click();
  await drawer.locator('.source-page canvas').waitFor();
  assert.equal(await drawer.locator('.source-mark').getAttribute('data-field'), 'amount');
  assert.match(await expected.innerText(), /effective LC states “USD 205,500\.00”/);
  await expected.getByRole('button', { name: 'View Global basis' }).click();
  assert.match(await drawer.locator('.rep-tabs button[aria-pressed=true]').innerText(), /Global/);
  await expected.getByRole('button', { name: /Issued_LC.pdf.*Page 1/ }).click();
  await original.getByRole('heading', { name: 'Issued_LC.pdf · v1' }).waitFor();
  assert.equal(await original.locator('.source-mark').getAttribute('data-field'), 'amount');
  assert.match(await observed.innerText(), /Supplied by Seller/);
  assert.match(await observed.innerText(), /uses the “Invoice amount” field/);
  await observed.getByRole('button', { name: /Commercial_Invoice.pdf.*Page 1.*Invoice amount/i }).click();
  await original.getByRole('heading', { name: 'Commercial_Invoice.pdf · v1' }).waitFor();
  await drawer.getByRole('region', { name: 'Selected original evidence' }).locator('canvas').waitFor();
  await page.waitForFunction(() => document.querySelector('.finding-drawer canvas')?.width > 800);
  assert.equal(await drawer.locator('.source-mark').getAttribute('data-field'), 'amount');
  assert.match(await observed.innerText(), /210,500/);
  assert.match(await drawer.locator('.rep-compare').innerText(), /205,500[\s\S]*210,500/);
  assert.equal(await status.innerText(), 'Discrepancy');
  assert.equal(await assessment.locator(':scope > p').innerText(), 'The invoice exceeds the credit ceiling by USD 5,000.');
  assert.notEqual(await review.getAttribute('open'), null);
  assert.ok(await review.getByText('Needs review', { exact: true }).isVisible());
  assert.match(await nextAction.innerText(), /Verify invoice amount/i);
  await assessment.getByText('What could change this assessment?', { exact: true }).click();
  assert.match(await assessment.locator('.assessment-detail').innerText(), /at or below USD 205,500\.00/);
  assert.match(await assessment.locator('.rep-cause').innerText(), /Potential root cause[\s\S]*AI simulation · hypothesis/);
  assert.equal(await drawer.getByRole('region', { name: 'Confirmed root cause', exact: true }).count(), 0);
  assert.equal(await drawer.getByRole('heading', { name: 'AI Decision Replay' }).count(), 0);
  assert.equal(await drawer.getByRole('button', { name: 'Replay steps' }).count(), 0);
  if (process.env.LUCID_DRAWER_SCREENSHOT)
    await page.screenshot({ path: process.env.LUCID_DRAWER_SCREENSHOT });
  await close();
  assert.equal(await panel.getByRole('button', { name: 'Export JSON', exact: true }).count(), 0);
  assert.equal(await panel.getByRole('button', { name: 'Print', exact: true }).count(), 0);
  const recorded = await readReportFromAudit(page);
  assert.equal(recorded.version, 1);
  assert.equal(recorded.examination.rows.length, 20);
  assert.equal(recorded.rubric.counts.examinationChecks, 20);
  assert.equal(recorded.examination.counts.Discrepancy, 3);
  assert.equal(recorded.examination.files.length, 7);
  const pdfBytes = await download('Save as PDF');
  const pdf = await PDFDocument.load(pdfBytes);
  assert.ok(pdf.getPageCount() > 1);
  assert.match(pdf.getTitle(), /LUCID.+v1/);
  // Read the actual downloaded bytes in Chromium with the installed browser PDF reader.
  for (const module of ['pdf.mjs', 'pdf.worker.mjs']) {
    await page.route(origin + '/report-test/' + module, (route) =>
      route.fulfill({
        path: fileURLToPath(new URL('../node_modules/pdfjs-dist/build/' + module, import.meta.url)),
        contentType: 'text/javascript',
      }),
    );
  }
  const text = await page.evaluate(async (encoded) => {
    const pdfjs = await import('/report-test/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = '/report-test/pdf.worker.mjs';
    const data = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const reader = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;
    const pages = [];
    try {
      for (let n = 1; n <= reader.numPages; n++) {
        const content = await (await reader.getPage(n)).getTextContent();
        pages.push(content.items.map((item) => item.str).join(' '));
      }
    } finally {
      await reader.destroy();
    }
    return pages.join(' ');
  }, pdfBytes.toString('base64'));
  assert.doesNotMatch(text, /Not Evaluated|AI Decision Replay|Record operative basis|Second monetary review/);
  assert.doesNotMatch(text, /Consistency & Timing Checks/);
  for (const [label, count] of [['Total Examination Checks', 20], ['Document Checks', 4], ['Field Checks', 16]])
    assert.match(text, new RegExp(label + ' [^0-9]*' + count + '\\b'));
  for (const phrase of [
    'LC-2026-0003',
    'Passed 17',
    '205,500',
    '210,500',
    'Submission manifest',
    'Acceptance blockers',
    'Presentation expiry',
    'Applicable bank policies',
    'GEN-INV-CURRENCY-01',
    'Bill of Lading',
    'USD 5,000',
  ])
    assert.ok(text.includes(phrase), phrase);
  await page.emulateMedia({ media: 'print' });
  assert.ok(await page.locator('.report-print').isVisible());
  assert.equal(await panel.isVisible(), false);
  const printHeadings = await page.locator('.report-print h2').allTextContents();
  assert.equal(printHeadings.length, recorded.examination.rows.length + 4);
  assert.ok(printHeadings.includes('Applicable bank policies'));
  assert.match(await page.locator('.report-print').innerText(), /Bill of Lading/);
  const printed = await PDFDocument.load(await page.pdf({ format: 'A4' }));
  assert.ok(printed.getPageCount() > 1);
  await page.emulateMedia({ media: 'screen' });
  await panel.getByRole('searchbox').fill('');
  await panel.getByLabel('Filter results').selectOption('All');
  if (process.env.LUCID_REPORT_SCREENSHOT) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: process.env.LUCID_REPORT_SCREENSHOT });
  }
  await nav.getByRole('link', { name: 'Submit Everything' }).click();
  await page.getByRole('button', { name: 'Remove Commercial_Invoice.pdf', exact: true }).click();
  await page
    .getByRole('button', { name: 'Remove Commercial_Invoice.pdf', exact: true })
    .waitFor({ state: 'detached' });
  await nav.getByRole('link', { name: 'Interactive Report & Decision' }).click();
  await waitForReportVersion(page, 2);
  assert.equal(await applicant.count(), 0);
  const revised = await readReportFromAudit(page);
  assert.ok(revised.examination.prerequisites.some((p) => p.title === title));
  for (const [check, status] of [
    ['Commercial Invoice', 'Missing'],
    ['Bill of Lading · Shipment date', 'Discrepancy'],
  ]) {
    const checkRow = table.locator('tbody tr').filter({
      has: page.getByRole('button', { name: 'Inspect ' + check, exact: true }),
    });
    assert.equal(await checkRow.locator('.rep-badge').innerText(), status);
  }
  await page.reload();
  await openReportFromHistory(page, 1);
  assert.match(await panel.innerText(), /Historical version/);
  await panel.getByRole('button', { name: 'Inspect ' + title, exact: true }).click();
  await drawer.locator('.rep-evidence').first().click();
  await page.waitForFunction(() => document.querySelector('.finding-drawer canvas')?.width > 800);
  assert.match(await drawer.locator('.rep-compare').innerText(), /210,500/);
  assert.equal(await drawer.locator('.source-mark').getAttribute('data-field'), 'amount');
  await close();
  console.log(
    'Case 03 · source-family links, assessment, possible cause, counterfactual, credit and invoice highlights, search, case audit, PDF, print layout and archived evidence after removal verified.',
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCase('02');
  assert.deepEqual(await panel.locator('.stat strong').allTextContents(), ['17', '2', '0', '0']);
  await panel.getByRole('button', { name: 'Filter Missing', exact: true }).click();
  await table.getByRole('button', { name: 'Inspect Insurance Certificate', exact: true }).click();
  assert.match(await observed.innerText(), /No document location is linked/);
  assert.equal(await observed.getByRole('button').count(), 0);
  await close();
  assert.equal(await panel.getByLabel('Filter results').getByRole('option', { name: 'Not Evaluated' }).count(), 0);
  const missing = await readReportFromAudit(page);
  assert.ok(missing.examination.prerequisites.some((p) => /Insurance Certificate · .*coverage/i.test(p.title)));
  await panel.getByRole('searchbox').fill('none of these findings');
  await panel.getByRole('button', { name: 'Clear filters' }).click();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
  console.log(
    'Case 02 · two missing documents, dependent check details, laptop width and clearing filters verified. No page errors or external requests.',
  );
} finally {
  await browser.close();
}
