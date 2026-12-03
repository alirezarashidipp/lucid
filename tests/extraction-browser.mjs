import assert from 'node:assert/strict';
import { openReportFromHistory } from './report-history.mjs';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import registry from '../src/generated/file-fixtures.json' with { type: 'json' };

const origin = process.env.LUCID_PREVIEW_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch(
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? { channel: 'chrome' }
    : {},
);
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [],
  remote = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (req) => {
  if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== new URL(origin).origin)
    remote.push(req.url());
});
const centre = page.getByRole('region', { name: 'AI Processing Centre' });
const queue = centre.getByRole('region', { name: 'Document queue' });
const inputs = page.getByLabel('Choose document files');
const fields = centre.getByRole('region', { name: 'Extracted fields' });
const summary = centre.getByRole('region', { name: 'AI Extraction Summary' });
const extractionTab = page.getByRole('tab', { name: 'Extraction Intelligence' });
const requirementsTab = page.getByRole('tab', { name: 'Requirement Intelligence' });
const dataTab = page.getByRole('tab', { name: 'Extracted Data' });
const data = page.getByRole('tabpanel', { name: 'Extracted Data' });
const dataSummary = data.getByRole('region', { name: 'AI Extraction Summary' });
const fixture = (id) => registry.find((f) => f.fixtureId === id);
async function intake(ids, beforeAnalysis) {
  await page.goto(origin + '/?case=' + crypto.randomUUID() + '#submit');
  await page.getByText('Seller', { exact: true }).first().click();
  await inputs.setInputFiles(
    ids.map((id) => fileURLToPath(new URL('../' + fixture(id).path, import.meta.url))),
  );
  await page
    .locator('.register strong')
    .filter({ hasText: fixture(ids.at(-1)).filename })
    .waitFor();
  if (beforeAnalysis) await beforeAnalysis();
  await page.getByRole('button', { name: 'Continue to analysis' }).click();
  await centre.getByRole('heading', { name: 'AI Processing Centre' }).waitFor();
}
async function choose(id, key) {
  await queue
    .getByRole('button')
    .filter({ hasText: fixture(id).filename })
    .click();
  await fields.locator('button[data-field="' + key + '"]').click();
}
async function complete() {
  await centre.getByText('Document Processing Complete', { exact: true }).waitFor();
  const p = centre.getByRole('progressbar');
  assert.equal(await p.getAttribute('aria-valuenow'), await p.getAttribute('aria-valuemax'));
}
async function fieldDetails() {
  return fields.locator('.proc-field-detail dt').evaluateAll((labels) =>
    Object.fromEntries(labels.map((label) => [label.textContent, label.nextElementSibling.textContent])),
  );
}
try {
  await page.goto(origin + '/#analyse');
  await centre.getByText('No documents received').waitFor();
  assert.equal(await summary.count(), 0);
  await dataTab.click();
  await dataSummary.getByText('Upload a document to see its extracted fields here.').waitFor();
  // Record short-lived stages when the page paints them, independently of the test driver's polling interval.
  let playback;
  await intake(['04-handwriting'], async () => {
    playback = await page.evaluateHandle(() => {
      const stages = new Map();
      const fieldCounts = new Set();
      const observer = new MutationObserver(() => {
        const panel = document.querySelector('[aria-label="AI Processing Centre"]');
        if (!panel) return;
        const count = panel.querySelectorAll('button[data-field]').length;
        fieldCounts.add(count);
        const sweep = panel.querySelector('.scan-sweep');
        if (sweep && getComputedStyle(sweep).animationName !== 'none' && sweep.getBoundingClientRect().height > 0)
          stages.set(sweep.classList.item(1), count);
      });
      observer.observe(document.body, { subtree: true, attributes: true, childList: true });
      return { stages, fieldCounts, observer };
    });
  });
  await complete();
  const observed = await playback.evaluate(({ stages, fieldCounts, observer }) => {
    observer.disconnect();
    return { stages: Object.fromEntries(stages), fieldCounts: [...fieldCounts] };
  });
  await playback.dispose();
  for (const operation of ['classify', 'ocr', 'handwriting', 'extract'])
    assert.equal(observed.stages[operation], 0, 'Animated stage: ' + operation);
  assert.deepEqual(observed.fieldCounts, [0, 1, 2, 3, 4, 5]);
  assert.match(await summary.innerText(), /one document from Seller/);
  assert.match(await summary.innerText(), /Review the credit and any amendments/);
  await centre.getByRole('button', { name: 'Replay processing' }).click();
  await centre.getByRole('button', { name: 'Pause processing' }).click();
  assert.equal(await summary.count(), 0);

  const multimodal = registry.filter((f) => f.caseRef === 'LC-2026-0004' && !f.supplementary);
  await page.clock.install();
  await intake(multimodal.map((f) => f.fixtureId));
  await centre.getByRole('button', { name: 'Pause processing' }).click();
  const progress = centre.getByRole('progressbar');
  const stopped = await progress.getAttribute('aria-valuenow');
  assert.ok(Number(stopped) < Number(await progress.getAttribute('aria-valuemax')));
  assert.equal(await centre.getByRole('button', { name: /^(Fast Mode|Reduced Motion)$/ }).count(), 0);
  await requirementsTab.click();
  await page.getByRole('heading', { name: 'What should exist?' }).waitFor();
  assert.ok(await centre.isHidden());
  await extractionTab.click();
  assert.equal(await progress.getAttribute('aria-valuenow'), stopped);
  await centre.getByRole('button', { name: 'Resume processing' }).click();
  await page.waitForFunction(
    (before) => Number(document.querySelector('.proc-progress').getAttribute('aria-valuenow')) > before,
    Number(stopped),
  );
  await requirementsTab.click();
  const hiddenProgress = page.locator('.proc-progress');
  const beforeReading = await hiddenProgress.getAttribute('aria-valuenow');
  await page.clock.runFor(1600);
  assert.equal(await hiddenProgress.getAttribute('aria-valuenow'), beforeReading);
  await extractionTab.click();
  await page.waitForFunction(
    (before) => Number(document.querySelector('.proc-progress').getAttribute('aria-valuenow')) > before,
    Number(beforeReading),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await complete();
  assert.equal(await queue.locator('.proc-doc').count(), 11);
  assert.match(await queue.locator('.queue-totals').innerText(), /95 fields linked/);
  await choose('04-handwriting', 'crateMark');
  assert.match(await fields.locator('.proc-field-detail').innerText(), /Undetermined/);
  assert.match(await fields.locator('.proc-field-detail').innerText(), /Uncertain · 52%/);
  assert.match(await fields.locator('.proc-field-detail').innerText(), /Needs review/);
  assert.equal(await centre.locator('.source-mark').getAttribute('data-field'), 'crateMark');
  await requirementsTab.click();
  await extractionTab.click();
  assert.equal(await centre.locator('.source-mark').getAttribute('data-field'), 'crateMark');
  assert.match(await fields.locator('.proc-field-detail').innerText(), /Uncertain · 52%/);
  assert.ok(
    await centre.locator('.source-page img').evaluate((img) => img.complete && img.naturalWidth === 800),
  );
  await choose('04-packing', 'quantity');
  assert.equal(await centre.locator('.native-mark').getAttribute('data-anchor'), 'B10');
  assert.equal(await centre.locator('.native-mark').textContent(), '240');
  await choose('04-application', 'amount');
  assert.equal(await centre.locator('.native-mark').getAttribute('data-anchor'), 'p13');
  assert.match(await centre.locator('.native-mark').textContent(), /147,600/);
  await choose('04-text', 'body');
  assert.equal(await centre.locator('.native-mark').getAttribute('data-anchor'), 'l12');
  await choose('04-scan', 'received');
  assert.match(await fields.locator('.proc-field-detail').innerText(), /2026-12-01/);
  await choose('04-po', 'goods');
  await centre.locator('.source-page img').waitFor();
  await centre.locator('.proc-log summary').click();
  assert.equal(
    await centre.locator('.proc-log li').count(),
    Number(await progress.getAttribute('aria-valuemax')),
  );
  assert.equal(
    await centre.locator('.proc-log li').filter({ hasText: 'Handwriting · resolve strokes' }).count(),
    1,
  );
  console.log(
    'Case 04 · 11 documents, 95 linked fields, scan and photo previews, ambiguous mark, worksheet cell, Word paragraph and text line verified.',
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await intake(['06-invoice', '06-lc', '06-insurance']);
  await complete();
  assert.ok(await centre.getByRole('button', { name: 'Replay processing' }).isDisabled());
  assert.equal(await centre.locator('.scan-sweep').count(), 0);
  await choose('06-invoice', 'amount');
  await centre.locator('canvas').waitFor();
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.source-page canvas');
    return canvas?.width > 800 && canvas.getContext('2d').getImageData(0, 0, 1, 1).data[3] > 0;
  });
  const expectedAmountDetail = {
    'Source transcription': 'USD 248,500.00',
    Normalised: '258500',
    'Human correction': 'None recorded',
    'Confidence · simulated': 'High · 92%',
    Review: 'Unreviewed',
    Source: 'Page 1 · v1',
  };
  assert.deepEqual(await fieldDetails(), expectedAmountDetail);
  assert.equal(await fields.locator('button[data-field="amount"] strong').textContent(), '258500');
  const box = fixture('06-invoice').rows.find((r) => r.key === 'amount').location.box;
  const actual = await centre
    .locator('.source-mark')
    .evaluate((el) =>
      [el.style.left, el.style.top, el.style.width, el.style.height].map((s) => parseFloat(s) / 100),
    );
  actual.forEach((n, i) => assert.ok(Math.abs(n - box[i]) < 0.00001));
  await page.reload();
  await complete();
  await choose('06-invoice', 'amount');
  assert.deepEqual(await fieldDetails(), expectedAmountDetail);
  await choose('06-insurance', 'originals');
  await centre.getByRole('button', { name: 'Next source page' }).click();
  await centre.getByText('Page 2 / 2', { exact: true }).waitFor();
  await fields.locator('button[data-field="originals"]').click();
  await centre.getByText('Page 1 / 2', { exact: true }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole('button', { name: 'Record readiness' }).click();
  const recorded = page.getByRole('region', { name: 'Examination workspace' });
  await recorded.waitFor();
  await openReportFromHistory(page, await recorded.getAttribute('data-report-version'));
  await page.getByText('Recorded extraction', { exact: true }).click();
  await page.getByText('Commercial Invoice · 12 fields · 0 needing review', { exact: true }).waitFor();
  await page.getByRole('navigation').getByRole('link', { name: 'Submit Everything' }).click();
  await inputs.setInputFiles({
    name: 'Commercial_Invoice.pdf',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('A different byte stream'),
  });
  await page.locator('.register small').filter({ hasText: 'Unverified file' }).waitFor();
  await page.getByRole('button', { name: 'Continue to analysis' }).click();
  await complete();
  await queue.getByRole('button').filter({ hasText: 'Unverified' }).click();
  assert.equal(await fields.locator('button[data-field]').count(), 0);
  await fields.getByText('Unverified document', { exact: true }).waitFor();
  assert.match(await summary.innerText(), /One file was unverified and contributed no extracted fields/);
  await dataTab.click();
  assert.match(await dataSummary.innerText(), /from 3 of 4 documents/);
  assert.match(await dataSummary.innerText(), /The recorded source is Seller\. 1 file is unverified/);
  const unknown = data.locator('details').filter({ hasText: 'Unverified · 0 fields' });
  await unknown.locator('summary').click();
  assert.equal(await unknown.locator('tbody tr').count(), 0);
  await unknown.getByText('Unverified file. No fields were extracted.').waitFor();

  await intake(['01-packing'], async () => {
    for (const [supplier, id] of [['Buyer', '01-lc'], ['Bank', '01-invoice']]) {
      await page.locator('.parties').getByText(supplier, { exact: true }).click();
      await inputs.setInputFiles(fileURLToPath(new URL('../' + fixture(id).path, import.meta.url)));
      await page.locator('.register strong').filter({ hasText: fixture(id).filename }).waitFor();
    }
  });
  await dataTab.click();
  assert.match(await dataSummary.innerText(), /46 fields from 3 documents/);
  assert.deepEqual(await data.locator('.data-totals p').allTextContents(), [
    '1 file · 12 fields', '1 file · 26 fields', '1 file · 8 fields',
  ]);
  const buyerFile = data.getByRole('region', { name: 'Buyer files' }).locator('details');
  await buyerFile.locator('summary').click();
  assert.match(await buyerFile.innerText(), /Issued_LC.pdf/);
  assert.deepEqual(await buyerFile.locator('dd').allTextContents(), [fixture('01-lc').issuer, 'Maya Chen', '1']);
  assert.deepEqual(await buyerFile.getByRole('columnheader').allTextContents(), ['Field Name', 'Extracted Value', 'Confidence', 'Source Evidence']);
  assert.ok(await buyerFile.locator('tbody tr').evaluateAll((rows) => rows.every((row) => row.cells.length === 4)));
  await buyerFile.locator('tbody tr').first().getByRole('button').first().click();
  const evidence = page.getByRole('dialog', { name: 'Field source evidence' });
  await evidence.locator('canvas').waitFor();
  assert.equal(await evidence.locator('.source-mark').getAttribute('data-field'), 'reference');
  await evidence.getByRole('button', { name: 'Close evidence' }).click();
  const sellerFile = data.getByRole('region', { name: 'Seller files' }).locator('details');
  await sellerFile.locator('summary').click();
  await sellerFile.locator('tbody tr').first().getByRole('button').last().click();
  await evidence.locator('.native-mark').waitFor();
  assert.match(await evidence.locator('.native-mark').innerText(), /LC-2026-0001/);
  await evidence.getByRole('button', { name: 'Close evidence' }).click();
  await requirementsTab.click();
  await dataTab.click();
  assert.ok(await sellerFile.locator('table').isVisible());
  assert.equal(await page.getByRole('tabpanel').count(), 1);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const perfect = registry.filter((f) => f.caseRef === 'LC-2026-0001' && !f.supplementary);
  const suppliedBy = (party) => perfect.filter((f) => f.path.includes('/' + party.toLowerCase() + '/'));
  await intake(suppliedBy('Seller').map((f) => f.fixtureId), async () => {
    for (const party of ['Bank', 'Buyer']) {
      await page.locator('.parties').getByText(party, { exact: true }).click();
      const docs = suppliedBy(party);
      await inputs.setInputFiles(docs.map((f) => fileURLToPath(new URL('../' + f.path, import.meta.url))));
      await page.locator('.register strong').filter({ hasText: docs.at(-1).filename }).waitFor();
    }
  });
  await complete();
  assert.deepEqual(await summary.locator('dd').allTextContents(), ['7', '3', '106']);
  assert.match(await summary.innerText(), /7 documents from Buyer, Seller and Bank/);
  assert.match(await summary.innerText(), /all 77 extracted fields/);
  assert.match(await summary.innerText(), /compare the submitted documents with the requirements/);
  await dataTab.click();
  assert.match(await dataSummary.innerText(), /77 fields from 7 documents\. The 3 recorded sources are Bank, Buyer and Seller\./);
  await dataSummary.getByText('Simulated AI summary', { exact: true }).waitFor();
  console.log('Extracted Data: supplier totals, receipt actor and issuer, unknown file, PDF and spreadsheet anchors verified.');
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
  console.log(
    'Case 06 · original PDF, exact amount box, independent erroneous reading, page navigation, saved report, reduced motion and same-name unknown upload verified. No external requests or page errors.',
  );
} finally {
  await browser.close();
}
