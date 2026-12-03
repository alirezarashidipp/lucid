import assert from 'node:assert/strict';
import { openReportFromHistory } from './report-history.mjs';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import fixtures from '../src/generated/file-fixtures.json' with { type: 'json' };

const browser = await chromium.launch(
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? { channel: 'chrome' }
    : {},
);
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const origin = process.env.LUCID_PREVIEW_URL ?? 'http://127.0.0.1:4173';
const errors = [],
  external = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(origin).origin)
    external.push(r.url());
});
const plan = page.getByRole('region', { name: 'Dynamic Rubric' });
const metrics = plan.getByRole('region', { name: 'Examination plan', exact: true });
const overview = plan.getByRole('region', { name: 'AI Requirement Summary' });
const story = overview.getByRole('region', { name: 'Transaction overview' });
const tabs = page.getByRole('tablist', { name: 'AI Intelligence views' });
const extractionTab = tabs.getByRole('tab', { name: 'Extraction Intelligence' });
const requirementsTab = tabs.getByRole('tab', { name: 'Requirement Intelligence' });
const readiness = page.getByRole('heading', { name: 'Engine readiness', exact: true, includeHidden: true });
const navigate = (name) => page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
async function upload(id, newCase = false) {
  await navigate('Submit Everything');
  if (newCase) {
    await navigate('Case file');
    await page.getByRole('button', { name: 'Start new case' }).click();
  }
  await page.getByText('Buyer', { exact: true }).first().click();
  const f = fixtures.find((d) => d.fixtureId === id);
  await page
    .getByLabel('Choose document files')
    .setInputFiles(fileURLToPath(new URL('../' + f.path, import.meta.url)));
  await page.locator('.register strong').filter({ hasText: f.filename }).first().waitFor();
  await page.getByRole('button', { name: 'Continue to analysis' }).click();
  await requirementsTab.click();
  await plan.getByRole('heading', { name: 'What should exist?' }).waitFor();
}
async function counts(numbers, total) {
  assert.equal(await plan.locator('.examination-total strong').innerText(), String(total));
  assert.deepEqual(await plan.locator('.rubric-summary strong').allTextContents(), numbers.map(String));
  assert.equal(await plan.locator('.examination-total small').innerText(), numbers[0] + ' Document Checks + ' + numbers[1] + ' Field Checks');
  assert.equal(await metrics.locator('.rubric-summary button, .rubric-summary [aria-expanded]').count(), 0);
  assert.equal(await metrics.getByText('How this rubric was calculated', { exact: true }).count(), 0);
  assert.equal(await plan.getByRole('heading', { name: 'Consistency & Timing Checks', exact: true }).count(), 0);
  assert.equal(await plan.getByRole('button', { name: /^Consistency & Timing Checks/ }).count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}
async function close() {
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
}
try {
  await page.goto(origin + '/#analyse');
  await page.getByRole('tabpanel', { name: 'Extraction Intelligence' })
    .getByRole('heading', { name: 'AI Processing Centre' }).waitFor();
  const dataTab = tabs.getByRole('tab', { name: 'Extracted Data' });
  assert.deepEqual(await tabs.getByRole('tab').allTextContents(), ['Extraction Intelligence', 'Extracted Data', 'Requirement Intelligence']);
  assert.equal(await extractionTab.getAttribute('aria-selected'), 'true');
  assert.ok(await plan.isHidden());
  assert.equal(await readiness.count(), 0);
  await extractionTab.press('ArrowRight');
  await page.getByRole('tabpanel', { name: 'Extracted Data' }).waitFor();
  await dataTab.press('ArrowRight');
  await plan.getByText('Undetermined', { exact: true }).waitFor();
  assert.equal(await requirementsTab.getAttribute('aria-selected'), 'true');
  assert.ok(await requirementsTab.evaluate((button) => document.activeElement === button));
  assert.equal(await page.getByRole('tabpanel').count(), 1);
  await requirementsTab.press('Home');
  assert.ok(await plan.isHidden());
  assert.equal(await extractionTab.getAttribute('aria-selected'), 'true');
  await extractionTab.press('End');
  await counts([0, 0], 0);
  assert.equal(await metrics.getByRole('button', { name: 'Basis evidence' }).count(), 0);
  assert.ok(await overview.isVisible());
  assert.match(await story.innerText(), /No readable transaction details/);
  assert.match(await overview.innerText(), /required documents and expected fields are still undetermined/);
  assert.doesNotMatch(await plan.innerText(), /Record operative basis|Second monetary review|Internal bank controls/i);
  assert.equal(await metrics.getByRole('button', { name: 'Explain these numbers', includeHidden: true }).count(), 0);
  assert.equal(await page.getByRole('navigation').getByRole('link').count(), 4);
  await upload('01-lc', true);
  await counts([5, 18], 23);
  assert.equal(await plan.locator('.rubric-head').getByText('Established', { exact: true }).count(), 0);
  const cards = metrics.locator('article.plan-metric');
  assert.equal(await cards.count(), 2);
  assert.deepEqual(await cards.locator('small').allTextContents(), [
    'Are the required documents available?', 'Does the information meet the requirements?',
  ]);
  const desktop = await cards.evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().top));
  assert.equal(new Set(desktop).size, 1);
  await page.setViewportSize({ width: 390, height: 844 });
  const compact = await cards.evaluateAll((buttons) => buttons.map((button) => {
    const { top, left, right } = button.getBoundingClientRect();
    return { top, fits: left >= 0 && right <= innerWidth && button.scrollWidth <= button.clientWidth };
  }));
  assert.ok(compact.every((card, i) => card.fits && (i === 0 || card.top > compact[i - 1].top)));
  assert.equal(await metrics.getByRole('button', { name: 'Basis evidence', includeHidden: true }).count(), 0);
  await plan.getByRole('button', { name: 'LC sources for Commercial Invoice', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Open submitted source' }).waitFor();
  await close();
  await page.setViewportSize({ width: 1440, height: 900 });
  console.log('Examination plan verified in a desktop row and compact stack, with static counts and linked credit evidence.');
  const perfect = await overview.innerText();
  assert.match(perfect, /5 mandatory documents/);
  assert.match(perfect, /seller is expected to supply all 5/);
  assert.match(perfect, /18 expected fields/);
  assert.match(perfect, /23 examination checks/);
  assert.match(perfect, /credit terms and the applicable global rules/);
  assert.match(await story.innerText(), /supply of 500 units of Industrial Hydraulic Pump Assemblies/);
  assert.match(await story.innerText(), /by 5 December 2026/);
  assert.doesNotMatch(await story.innerText(), /invoiced|records shipment/);
  await upload('01-invoice');
  assert.match(await story.innerText(), /On 2 December 2026, Nordwerk Maschinenbau GmbH invoiced Alderbrook Industrial Supplies Ltd/);
  assert.match(await story.innerText(), /totalling USD 248,500/);
  assert.doesNotMatch(await story.innerText(), /records shipment|3 December 2026\./);
  await upload('01-bl');
  await counts([5, 18], 23);
  const transaction = await story.locator('p').innerText();
  assert.match(transaction, /bill of lading records shipment from Hamburg, Germany to Felixstowe, United Kingdom on 3 December 2026/);
  await story.getByText('Source documents (3)', { exact: true }).click();
  await story.getByRole('button', { name: 'Commercial_Invoice.pdf', exact: true }).click();
  const sourcePreview = page.getByRole('dialog', { name: 'Document preview' });
  await sourcePreview.getByRole('heading', { name: 'Commercial_Invoice.pdf' }).waitFor();
  await sourcePreview.getByRole('link', { name: 'Download original' }).waitFor();
  await sourcePreview.getByRole('button', { name: 'Close preview' }).click();
  await page.reload();
  await requirementsTab.click();
  assert.equal(await story.locator('p').innerText(), transaction);
  await upload('01-po');
  assert.match(await story.locator('p').innerText(), /purchase order PO-26-0118, dated 2 November 2026/);
  await story.getByText('Source documents (4)', { exact: true }).waitFor();
  console.log('Transaction overview verified with an issued credit, invoice and bill of lading added in sequence, an original-file preview and a refresh.');
  await upload('02-lc', true);
  await counts([4, 16], 20);
  assert.match(await story.innerText(), /Bronze Marine Gate Valves/);
  assert.doesNotMatch(await story.innerText(), /Nordwerk|Hydraulic Pump/);
  assert.equal(await plan.getByRole('columnheader', { name: 'Expected Provider' }).count(), 1);
  await plan.getByRole('row').filter({ has: page.getByRole('button', { name: 'Bill of Lading', exact: true }) })
    .getByRole('cell', { name: 'Seller', exact: true }).waitFor();
  await plan.getByRole('button', { name: 'LC sources for Bill of Lading', exact: true }).click();
  const citation = page.getByRole('dialog');
  await citation.getByText(/D02/).first().waitFor();
  await citation.getByRole('button', { name: 'Open submitted source' }).click();
  await page
    .getByRole('dialog', { name: 'Document preview' })
    .getByRole('link', { name: 'Download original' })
    .waitFor();
  await page.getByRole('button', { name: 'Close preview' }).click();
  await close();
  const invoiceFields = plan.getByRole('button', { name: 'Field checks for Commercial Invoice' });
  await invoiceFields.click();
  await plan.getByRole('button', { name: 'Applicant', exact: true }).click();
  const applicant = page.getByRole('dialog', { name: 'Buyer name (Applicant)', exact: true });
  for (const wording of ['Buyer name (Applicant)', 'Required by the effective LC', 'Commercial Invoice required', 'How we check this']) {
    await applicant.getByText(wording, { exact: true }).waitFor();
  }
  await close();
  assert.equal(await plan.locator('.field-row').first().getByRole('cell').count(), 6);
  await requirementsTab.press('ArrowLeft');
  await dataTab.press('ArrowLeft');
  await page.getByRole('tabpanel', { name: 'Extraction Intelligence' }).waitFor();
  assert.equal(await readiness.count(), 0);
  await requirementsTab.click();
  assert.equal(await invoiceFields.getAttribute('aria-expanded'), 'true');
  await plan.getByRole('button', { name: 'Global sources for Currency', exact: true }).click();
  await page.getByRole('dialog').getByText('ISBP 821 · C7', { exact: true }).waitFor();
  await close();
  await plan.getByRole('button', { name: 'Bank sources for Commercial Invoice', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByText(/No internal policy/)
    .waitFor();
  await close();
  console.log(
    'Sea LC: 4 required documents, 16 fields, 20 examination checks. Clickable local, Global and empty source cells verified.',
  );
  await upload('02-packing');
  await counts([5, 18], 23);
  const optional = await overview.innerText();
  assert.match(optional, /4 mandatory documents/);
  assert.match(optional, /seller is expected to supply all 4/);
  assert.match(optional, /18 expected fields/);
  assert.match(optional, /23 examination checks\./);
  await page.setViewportSize({ width: 1280, height: 800 });
  await upload('04-lc', true);
  await counts([5, 19], 24);
  const mixed = await overview.innerText();
  assert.match(mixed, /seller is expected to supply 2 documents/);
  assert.match(mixed, /provider is unspecified for 3 documents/);
  await plan.getByRole('button', { name: 'Air Waybill', exact: true }).waitFor();
  await plan.getByRole('row').filter({ has: page.getByRole('button', { name: 'Air Waybill', exact: true }) })
    .getByRole('cell', { name: 'Unspecified', exact: true }).waitFor();
  assert.equal(
    await plan.getByRole('button', { name: 'Insurance Certificate', exact: true }).count(),
    0,
  );
  console.log('Air LC: 5 required documents, 19 fields, 24 examination checks. No insurance obligation.');
  await upload('05-lc', true);
  await counts([4, 16], 20);
  await page.getByRole('button', { name: 'Record readiness' }).click();
  await upload('05-amendment-proposed');
  await counts([4, 16], 20);
  assert.match(await overview.innerText(), /4 mandatory documents/);
  await upload('05-amendment-effective');
  await counts([3, 14], 17);
  assert.match(await overview.innerText(), /3 mandatory documents/);
  await plan.getByRole('button', { name: 'Insurance Certificate', exact: true }).click();
  await page.getByRole('dialog').getByText('Not applicable', { exact: true }).waitFor();
  await close();
  assert.equal(await plan.getByRole('button', { name: /Record operative basis|Second monetary review/ }).count(), 0);
  await page.getByRole('button', { name: 'Record readiness' }).click();
  await page.getByRole('region', { name: 'Examination workspace' }).waitFor();
  await page.reload();
  await openReportFromHistory(page, 1);
  await page.getByText('Recorded Dynamic Rubric', { exact: true }).click();
  await counts([4, 16], 20);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    'Proposed/effective amendments and immutable report versions verified. Zero page errors or external requests.',
  );
} finally {
  await browser.close();
}
