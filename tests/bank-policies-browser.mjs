import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import policyFixtures from '../src/generated/bank-policy-fixtures.json' with { type: 'json' };
import bankEvidence from '../src/generated/bank-evidence-fixtures.json' with { type: 'json' };
import tradeFixtures from '../src/generated/file-fixtures.json' with { type: 'json' };
import { openReportFromHistory, readReportFromAudit, waitForReportVersion } from './report-history.mjs';

const root = new URL('../', import.meta.url);
const pathFor = (file) => fileURLToPath(new URL(file.path, root));
const [certificate] = bankEvidence;
const { title } = certificate;
const industrial = policyFixtures.find((file) => file.policy.documentType === certificate.type);
const policyName = basename(industrial.path);
const originals = tradeFixtures.filter((file) => file.caseRef === certificate.caseRef && !file.supplementary);
const origin = process.env.LUCID_PREVIEW_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch(
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? { channel: 'chrome' }
    : {},
);
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const errors = [];
const external = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('request', (request) => {
  if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(origin).origin)
    external.push(request.url());
});
const policyPanel = page.getByRole('region', { name: 'Bank Policies & Examination Instructions', exact: true });
const card = policyPanel.getByRole('article').filter({ hasText: industrial.policy.name });
const plan = page.getByRole('region', { name: 'Dynamic Rubric', exact: true });
const workspace = page.getByRole('region', { name: 'Examination workspace' });
const inspect = workspace.getByRole('button', { name: 'Inspect ' + title, exact: true });
const result = workspace.getByRole('row').filter({ has: page.getByRole('button', { name: 'Inspect ' + title, exact: true }) });
const drawer = page.getByRole('dialog', { name: 'Finding details' });
const navigate = (label) => page.getByRole('navigation').getByRole('link', { name: label, exact: true }).click();

async function openPolicyPanel() {
  await navigate('Submit Everything');
  const toggle = policyPanel.getByRole('button', { name: 'Bank Policies & Examination Instructions' });
  if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
  await policyPanel.getByRole('heading', { name: 'Case-Specific Bank Policies' }).waitFor();
}

async function checkPlan(documentCount) {
  await page.getByRole('button', { name: 'Continue to analysis' }).click();
  await page.getByRole('tab', { name: 'Requirement Intelligence', exact: true }).click();
  await plan.getByRole('heading', { name: 'What should exist?' }).waitFor();
  assert.deepEqual(await plan.locator('.rubric-summary strong').allTextContents(), [String(documentCount), '18']);
  assert.equal(await plan.locator('.examination-total strong').innerText(), String(documentCount + 18));
}

async function recordReport(version) {
  await page.getByRole('button', { name: 'Record readiness', exact: true }).click();
  await waitForReportVersion(page, version);
  return readReportFromAudit(page);
}

async function checkOriginal(button, dialogName, fixture) {
  await button.click();
  const preview = page.getByRole('dialog', { name: dialogName, exact: true });
  await preview.getByRole('heading', { name: basename(fixture.path), exact: true }).waitFor();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    preview.getByRole('link', { name: 'Download original' }).click(),
  ]);
  assert.equal(await download.failure(), null);
  assert.deepEqual(await readFile(await download.path()), await readFile(pathFor(fixture)));
  await preview.getByRole('button', { name: 'Close preview' }).click();
}

async function checkBankSource(container) {
  await container.getByText(industrial.policy.sourceReference, { exact: true }).waitFor();
  assert.match(await container.innerText(), /Case-Specific/);
  await checkOriginal(container.getByRole('button', { name: policyName, exact: true }), 'Policy source preview', industrial);
}

const originalResults = (report) => report.examination.rows
  .filter((row) => !row.bankOnly).map((row) => [row.requirement.id, row.status]).sort();

try {
  await page.goto(origin + '/?case=' + crypto.randomUUID() + '#submit');
  assert.equal(originals.length, 7);
  for (const supplier of ['Bank', 'Buyer', 'Seller']) {
    const batch = originals.filter((file) => file.path.split('/').at(-2) === supplier.toLowerCase());
    await page.locator('.parties').getByText(supplier, { exact: true }).click();
    await page.getByLabel('Choose document files').setInputFiles(batch.map(pathFor));
    await page.locator('.register').getByText(batch.at(-1).filename, { exact: true }).waitFor();
  }
  await page.getByText('Total received · 7 documents', { exact: true }).waitFor();
  await checkPlan(5);
  const baseline = await recordReport(1);
  assert.equal(baseline.rubric.counts.examinationChecks, 23);
  assert.equal(baseline.examination.trade.credit, certificate.caseRef);
  assert.deepEqual(baseline.examination.files.map((file) => file.hash).sort(), originals.map((file) => file.sha256).sort());
  assert.equal(baseline.examination.counts['Bank Policy Exception'], 0);
  assert.equal(await inspect.count(), 0);
  const liveReport = await context.newPage();
  liveReport.on('pageerror', (error) => errors.push(error.message));
  const reportUrl = new URL(page.url());
  reportUrl.hash = 'file-review';
  await liveReport.goto(reportUrl.href);
  await waitForReportVersion(liveReport, 1);
  const liveCheck = liveReport.getByRole('row').filter({has: liveReport.getByRole('button', {name: 'Inspect ' + title, exact: true})});

  await openPolicyPanel();
  await policyPanel.getByRole('button', { name: 'View General Policies' }).click();
  await policyPanel.getByText('Invoice currency review', { exact: true }).waitFor();
  await policyPanel.getByRole('button', { name: 'Hide General Policies' }).click();
  await policyPanel.getByLabel('Choose policy files', { exact: true }).setInputFiles(pathFor(industrial));
  await policyPanel.getByRole('button', { name: 'Submit for review' }).click();
  await card.getByText('Pending Review', { exact: true }).waitFor();
  await page.getByText('Total received · 7 documents', { exact: true }).waitFor();
  assert.equal(await page.locator('.register').getByText(policyName, { exact: true }).count(), 0);
  await checkPlan(5);
  assert.deepEqual(await recordReport(1), baseline);
  console.log('Seven original documents, 23 baseline checks and unchanged report v1 while the industrial policy awaits review.');

  await openPolicyPanel();
  await card.getByRole('button', { name: 'Review policy' }).click();
  await card.getByText(industrial.policy.instruction, { exact: true }).waitFor();
  await card.getByRole('button', { name: 'Activate policy' }).click();
  await card.getByText('Active', { exact: true }).waitFor();
  await waitForReportVersion(liveReport, 2);
  await liveCheck.getByText('Bank Policy Exception', {exact:true}).waitFor();
  await checkPlan(6);
  await plan.getByRole('button', { name: 'Bank sources for ' + title, exact: true }).click();
  const basis = page.getByRole('dialog', { name: 'Bank source contribution' });
  await checkBankSource(basis);
  await basis.getByRole('button', { name: 'Close', exact: true }).click();
  const activated = await recordReport(2);
  assert.equal(activated.rubric.counts.examinationChecks, 24);
  assert.deepEqual(activated.rubric.basis, baseline.rubric.basis);
  assert.deepEqual(activated.lcClauseRefs, baseline.lcClauseRefs);
  assert.deepEqual(activated.examination.trade, baseline.examination.trade);
  assert.deepEqual(activated.examination.files, baseline.examination.files);
  assert.deepEqual(originalResults(activated), originalResults(baseline));
  const exception = activated.examination.rows.find((row) => row.bankOnly);
  assert.equal(exception.status, 'Bank Policy Exception');
  assert.equal(activated.examination.counts['Bank Policy Exception'], 1);
  assert.equal(activated.examination.counts.Missing, baseline.examination.counts.Missing);
  assert.equal(activated.examination.counts.Discrepancy, baseline.examination.counts.Discrepancy);
  assert.deepEqual(exception.sources.LC, []);
  assert.deepEqual(exception.sources.Global, []);
  assert.equal(exception.sources.Bank[0].policySource.hash, industrial.sha256);
  assert.equal(await result.locator('.rep-badge').innerText(), 'Bank Policy Exception');
  await result.getByRole('button', { name: 'Bank sources for ' + title, exact: true }).click();
  await checkBankSource(drawer);
  console.log('Activation produced report v2 with 24 checks, the original credit and one bank exception. Both Bank links opened the submitted PDF.');

  await drawer.getByLabel('Finding action').selectOption('Upload Missing Document');
  await drawer.getByLabel('Document supplier').selectOption('Seller');
  await drawer.getByLabel('Attach evidence').setInputFiles(pathFor(certificate));
  await drawer.getByRole('button', { name: 'Record action' }).click();
  await waitForReportVersion(page, 3);
  await waitForReportVersion(liveReport, 3);
  await liveCheck.getByText('Passed', {exact:true}).waitFor();
  await liveReport.close();
  await drawer.locator('.drawer-head').getByText('Passed', { exact: true }).waitFor();
  await drawer.getByRole('region', { name: 'Observed value and evidence' })
    .getByRole('button', { name: new RegExp(certificate.filename) }).click();
  const evidence = drawer.getByRole('region', { name: 'Selected original evidence' });
  await evidence.getByRole('heading', { name: certificate.filename + ' · v1', exact: true }).waitFor();
  await evidence.getByLabel('Original PDF page 1').waitFor();
  await checkOriginal(evidence.getByRole('button', { name: 'Open original document' }), 'Document preview', certificate);
  await drawer.getByRole('button', { name: 'Close finding' }).click();
  const resolved = await readReportFromAudit(page);
  const passed = resolved.examination.rows.find((row) => row.requirement.id === exception.requirement.id);
  assert.equal(passed.status, 'Passed');
  assert.ok(passed.evidence.some((item) => item.hash === certificate.sha256));
  assert.equal(resolved.examination.files.length, 8);
  assert.equal(resolved.examination.files.find((file) => file.hash === certificate.sha256)?.submittedBy, 'Seller');
  assert.deepEqual(resolved.lcClauseRefs, baseline.lcClauseRefs);
  assert.deepEqual(originalResults(resolved), originalResults(baseline));
  assert.equal(resolved.rubric.counts.examinationChecks, 24);
  assert.equal(resolved.examination.counts['Bank Policy Exception'], 0);
  assert.equal(resolved.reviewEvents.at(-1).kind, 'Upload Missing Document');
  assert.equal(resolved.reviewEvents.at(-1).requirement.id, exception.requirement.id);

  await page.reload();
  await waitForReportVersion(page, 3);
  assert.equal(await result.locator('.rep-badge').innerText(), 'Passed');
  assert.deepEqual(await readReportFromAudit(page), resolved);
  await openReportFromHistory(page, 1);
  assert.equal(await inspect.count(), 0);
  assert.deepEqual(await readReportFromAudit(page), baseline);
  await openReportFromHistory(page, 2);
  assert.equal(await result.locator('.rep-badge').innerText(), 'Bank Policy Exception');
  await result.getByRole('button', { name: 'Bank sources for ' + title, exact: true }).click();
  await checkBankSource(drawer);
  await drawer.getByRole('button', { name: 'Close finding' }).click();
  assert.deepEqual(await readReportFromAudit(page), activated);

  await navigate('Submit Everything');
  await page.getByText('Total received · 8 documents', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Continue to analysis' }).click();
  await page.getByRole('tab', { name: 'Extraction Intelligence', exact: true }).click();
  const centre = page.getByRole('region', { name: 'AI Processing Centre' });
  await centre.getByRole('region', { name: 'Document queue' }).getByRole('button')
    .filter({ hasText: certificate.filename }).click();
  await centre.locator('button[data-field="inspectionDate"]').click();
  await centre.locator('.source-mark[data-field="inspectionDate"]').waitFor();
  assert.match(await centre.getByLabel('Selected field detail').innerText(), /02 December 2026/);

  await page.goto(origin + '/?case=' + crypto.randomUUID() + '#submit');
  const originalCredit = originals.find((entry) => entry.type === 'lc');
  await page.locator('.parties').getByText('Bank', { exact:true }).click();
  await page.getByLabel('Choose document files').setInputFiles(pathFor(originalCredit));
  await page.locator('.register').getByText(originalCredit.filename, {exact:true}).waitFor();
  await checkPlan(5);
  const independent = await recordReport(1);
  assert.equal(independent.rubric.counts.examinationChecks, 23);
  assert.ok(!independent.rubric.policyApplications.some((p) => p.policyId === industrial.policy.id));
  await openPolicyPanel();
  await policyPanel.getByLabel('Choose policy files', {exact:true}).setInputFiles(pathFor(industrial));
  await policyPanel.getByRole('button', {name:'Submit for review'}).click();
  await card.getByText('Pending Review', {exact:true}).waitFor();
  await navigate('Case file');
  await page.getByText('Saved cases & reset', {exact:true}).click();
  await page.getByRole('button', {name:'Reset Demo',exact:true}).click();
  await page.getByRole('button', {name:'Confirm reset this case'}).click();
  await page.getByRole('heading', {name:'Submission details'}).waitFor();
  await page.goto(reportUrl.href);
  await waitForReportVersion(page, 3);
  await result.getByRole('button', {name:'Bank sources for ' + title,exact:true}).click();
  await checkBankSource(drawer);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log('The certificate resolved the finding in v3. Its evidence and both historical reports survived refresh. A separate case retained its own approval state, and resetting it preserved the original case’s shared policy bytes.');
} finally {
  await browser.close();
}
