import assert from 'node:assert/strict';
import { openReportFromHistory, readReportFromAudit, waitForReportVersion } from './report-history.mjs';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import registry from '../src/generated/file-fixtures.json' with { type: 'json' };

const origin = process.env.LUCID_PREVIEW_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch(
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? { channel: 'chrome' }
    : {},
);
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => sessionStorage.setItem('lucid.review.identity', 'Seller'));
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [],
  external = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (r) => {
  if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== origin) external.push(r.url());
});
const panel = page.getByRole('region', { name: 'Examination workspace' }),
  drawer = page.getByRole('dialog', { name: 'Finding details' });
const caseFilePanel = page.getByRole('region', { name: 'Case file', exact: true });
const caseFile = page.getByRole('navigation').getByRole('link', { name: 'Case file', exact: true });
const choice = drawer.getByLabel('Finding action');
const f = (id) => registry.find((d) => d.fixtureId === id),
  path = (d) => fileURLToPath(new URL('../' + d.path, import.meta.url));
const upload = page.getByLabel('Choose document files');
const open = (name) => panel.getByRole('button', { name: 'Inspect ' + name, exact: true }).click();
const close = () => drawer.getByRole('button', { name: 'Close finding' }).click();
async function enterReport() {
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Interactive Report & Decision' })
    .click();
  await panel.getByRole('heading', { name: 'Examination findings' }).waitFor();
  assert.equal(await page.locator('summary').filter({ hasText: /Document examination decision|Manage documents/ }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Record decision', includeHidden: true }).count(), 0);
}
async function create(prefix) {
  const key = crypto.randomUUID();
  await page.goto(origin + '/?case=' + key + '#submit');
  await page.locator('.parties').getByText('Seller', { exact: true }).click();
  const items = registry.filter((d) => d.fixtureId.startsWith(prefix + '-') && !d.supplementary);
  await upload.setInputFiles(items.map(path));
  await page.waitForFunction(
    (n) => document.querySelectorAll('.register li').length === n,
    items.length,
  );
  await enterReport();
  return key;
}
async function action(kind, fill) {
  const v = Number(await panel.getAttribute('data-report-version'));
  await choice.selectOption(kind);
  if (fill) await fill();
  await drawer.getByRole('button', { name: 'Record action' }).click();
  await waitForReportVersion(page, v + 1);
}
const reason = (text) => drawer.getByLabel('Examiner reason').fill(text);
const evidenceGroup = drawer.getByRole('group', { name: 'Supporting evidence', exact: true });
const evidenceBox = (filename) => evidenceGroup.getByLabel(filename + ' · v1', { exact: true });
async function addProof(filename) {
  const box = evidenceBox(filename);
  if (!(await box.isVisible())) await evidenceGroup.getByText('Add supporting evidence', { exact: true }).click();
  await box.check();
}
async function verifyOptions(offered, excluded) {
  const options = await choice.locator('option').allTextContents();
  for (const kind of offered) assert.ok(options.includes(kind), 'Expected ' + kind);
  for (const kind of excluded) assert.ok(!options.includes(kind), 'Unexpected ' + kind);
}
async function verifyReasonRequired(control, record) {
  const reasonMissing = () => control.evaluate((input) => input.required && input.validity.valueMissing);
  assert.ok(await reasonMissing());
  if (await record.isEnabled()) await record.click();
  assert.ok(await reasonMissing(), 'The form must stay open until an examiner reason is entered');
}
async function desk() {
  await caseFile.click();
  const d = caseFilePanel.locator('.review-box').filter({ hasText: 'Document examination decision' });
  if ((await d.getAttribute('open')) === null) await d.locator('summary').first().click();
  return d;
}
async function addEvidence(pathname, supplier) {
  const v = Number(await panel.getAttribute('data-report-version'));
  await caseFile.click();
  const d = caseFilePanel
    .locator('.review-box')
    .filter({ has: page.getByText('Manage documents', { exact: true }) });
  if ((await d.getAttribute('open')) === null) await d.locator('summary').click();
  await d.getByLabel('Document supplier').selectOption(supplier);
  await d.getByLabel('Supporting files').setInputFiles(pathname);
  await d.getByRole('button', { name: 'Add documents' }).click();
  await caseFilePanel.getByRole('status').filter({ hasText: 'Report v' + (v + 1) }).waitFor();
  await enterReport();
  await waitForReportVersion(page, v + 1);
}
try {
  const key = await create('06');
  assert.equal(await panel.locator('summary').filter({ hasText: 'Review audit history' }).count(), 0);
  assert.equal(await page.locator('.analyst strong').innerText(), 'Maya Chen');
  assert.equal(await page.locator('.analyst small').innerText(), 'Document examiner');
  assert.equal(await panel.getByLabel('Review identity').count(), 0);
  assert.equal(await panel.getByLabel('Examiner demo code').count(), 0);
  const observer = await context.newPage();
  await observer.goto(page.url());
  await waitForReportVersion(observer, 1);
  const executive = panel.getByRole('region', { name: 'Executive explanation' });
  await panel.getByText('AI Executive Summary', { exact: true }).click();
  assert.match(await executive.innerText(), /Needs verification: Commercial Invoice · Invoice amount/);
  await panel
    .getByRole('button', { name: 'Open actions for Insurance Certificate', exact: true })
    .click();
  await verifyOptions(['Upload Missing Document', 'Request Further Information'], [
    'Correct Extracted Value', 'Complete Manual Check',
    'Will Provide Later',
    'Document Unavailable',
    'I Believe This Is Not Required',
    'Provide Alternative Evidence',
  ]);
  assert.equal(await choice.inputValue(), 'Upload Missing Document');
  await choice.selectOption('Confirm Finding');
  assert.ok(await evidenceBox(f('06-lc').filename).isChecked());
  assert.equal(await drawer.getByLabel('Cause category').count(), 0);
  await choice.selectOption('Upload Missing Document');
  assert.ok(await drawer.getByLabel('Document supplier').isVisible());
  assert.equal(await drawer.getByLabel('Cause category').count(), 0);
  assert.equal(await drawer.getByLabel('Corrected value').count(), 0);
  await close();
  await open('Commercial Invoice · Invoice amount');
  const review = drawer.locator('details.review-actions');
  const reviewToggle = review.locator(':scope > summary');
  assert.ok(await choice.isVisible());
  await verifyOptions(['Correct Extracted Value'], ['Upload Missing Document', 'Complete Manual Check']);
  assert.equal(await choice.inputValue(), 'Correct Extracted Value');
  assert.match(await reviewToggle.innerText(), /Needs review/);
  const observed = drawer.getByRole('region', { name: 'Observed value and evidence' });
  const assessment = drawer.getByRole('region', { name: 'AI Assessment' });
  assert.equal(await drawer.locator('.drawer-head .rep-badge').innerText(), 'Uncertain');
  assert.match(await assessment.innerText(), /Potential discrepancy · USD 9,500 above the credit ceiling/);
  assert.match(await drawer.getByRole('region', { name: 'Next Action' }).innerText(), /Inspect the marked original/);
  assert.match(await observed.innerText(), /Simulated reading\s+[^\n]*258,?500/);
  assert.match(await observed.innerText(), /Printed value\s+[^\n]*248,?500/);
  if (process.env.LUCID_REVIEW_REQUIRED_SCREENSHOT)
    await drawer.screenshot({ path: process.env.LUCID_REVIEW_REQUIRED_SCREENSHOT });
  await action('Correct Extracted Value', async () => {
    assert.equal(await drawer.getByLabel('Source field').inputValue(), 'amount');
    assert.ok(await evidenceBox(f('06-invoice').filename).isChecked());
    assert.equal(await drawer.getByLabel('Cause category').count(), 0);
    await addProof(f('06-po').filename);
    await drawer.getByLabel('Corrected value').fill('USD 248,500');
    await verifyReasonRequired(drawer.getByLabel('Examiner reason'), drawer.getByRole('button', { name: 'Record action' }));
    await reason('Examined the printed total at the highlighted box on page 1.');
  });
  assert.equal(await drawer.locator('.rep-badge').innerText(), 'Passed');
  assert.equal(await review.getAttribute('open'), null);
  assert.doesNotMatch(await assessment.innerText(), /Potential discrepancy|9,500 above/);
  assert.match(await drawer.getByRole('region', { name: 'Next Action' }).innerText(), /No corrective action required for this check/);
  assert.match(await observed.innerText(), /Examiner correction\s+248500/);
  assert.match(await drawer.locator('.rep-compare').innerText(), /248,500/);
  await drawer.locator('.rep-evidence').first().click();
  await page.waitForFunction(() => document.querySelector('.finding-drawer canvas')?.width > 800);
  assert.equal(await drawer.locator('.source-mark').getAttribute('data-field'), 'amount');
  await close();
  assert.ok((await panel.locator('tr.review-changed').count()) >= 1);
  assert.match(await panel.locator('.review-live').innerText(), /1 result changed/);
  assert.deepEqual(await panel.locator('.stat strong').allTextContents(), ['19', '1', '1', '0']);
  let r = await readReportFromAudit(page);
  assert.equal(r.reviewEvents.at(-1).correction.original, '258500');
  assert.equal(r.reviewEvents.at(-1).correction.value, 248500);
  for (const id of ['06-invoice', '06-po'])
    assert.ok(r.reviewEvents.at(-1).evidence.some((file) => file.hash === f(id).sha256));
  assert.ok(!r.reviewEvents.at(-1).evidence.some((file) => file.hash === f('06-packing').sha256));
  await observer.waitForFunction(
    () => document.querySelector('.stat.passed strong')?.textContent === '19',
  );
  await observer.getByRole('navigation').getByRole('link', { name: 'AI Intelligence', exact: true }).click();
  await observer.getByRole('tab', { name: 'Requirement Intelligence' }).click();
  const currentStory = await observer.getByRole('region', { name: 'Transaction overview' }).innerText();
  assert.match(currentStory, /totalling USD 248,500/);
  assert.match(currentStory, /for USD 249,000 and calls for shipment by 5 December 2026/);
  assert.match(currentStory, /on 9 December 2026/);
  assert.doesNotMatch(currentStory, /258,?500|invoice total awaits verification/);
  await observer.close();
  if (process.env.LUCID_REVIEW_SCREENSHOT) {
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: process.env.LUCID_REVIEW_SCREENSHOT });
  }
  const after = await panel.getAttribute('data-report-version');
  assert.match(await executive.innerText(), /19 of 25 checks passed/);
  assert.match(await executive.innerText(), /0 uncertain results/);
  await openReportFromHistory(page, 1);
  assert.match(await executive.innerText(), /1 uncertain result/);
  assert.match(await executive.innerText(), /Needs verification: Commercial Invoice · Invoice amount/);
  await panel.getByText('AI Executive Summary', { exact: true }).click();
  await open('Commercial Invoice · Invoice amount');
  assert.equal(await drawer.locator('.rep-badge').innerText(), 'Uncertain');
  await reviewToggle.click();
  assert.equal(await choice.count(), 0);
  assert.equal(await drawer.getByRole('button', { name: 'Record action' }).count(), 0);
  await close();
  await page.getByRole('navigation').getByRole('link', { name: 'Interactive Report & Decision' }).click();
  await waitForReportVersion(page, after);
  let d = await desk();
  assert.ok(
    await d
      .getByLabel('Decision', { exact: true })
      .locator('option')
      .filter({ hasText: 'ACCEPT' })
      .isDisabled(),
  );
  await d.getByLabel('Decision reason').fill('Await the insurance certificate.');
  await d.getByRole('button', { name: 'Record decision' }).click();
  await caseFilePanel.getByRole('status').filter({ hasText: 'HOLD recorded' }).waitFor();
  await page.reload();
  await caseFilePanel.locator('summary').filter({ hasText: /Document examination decision.*HOLD/ }).waitFor();
  await enterReport();
  r = await readReportFromAudit(page);
  assert.equal(r.examination.reviews.at(-1).outcome, 'Hold');
  assert.equal(r.reviewEvents.length, 1);
  await open('Bill of Lading · Shipment date');
  await verifyOptions(['Confirm Root Cause', 'Dismiss Finding with Reason'], ['Upload Missing Document', 'Complete Manual Check']);
  assert.equal(await choice.inputValue(), 'Confirm Finding');
  await choice.selectOption('Dismiss Finding with Reason');
  assert.ok(await evidenceBox(f('06-bl').filename).isChecked());
  await verifyReasonRequired(drawer.getByLabel('Examiner reason'), drawer.getByRole('button', { name: 'Record action' }));
  assert.equal(await drawer.getByLabel('Cause category').count(), 0);
  await action('Confirm Finding', async () => {
    assert.ok(await evidenceBox(f('06-bl').filename).isChecked());
    await addProof(f('06-packing').filename);
    await verifyReasonRequired(drawer.getByLabel('Examiner reason'), drawer.getByRole('button', { name: 'Record action' }));
    await reason('Shipment date confirmed on the carrier original.');
  });
  const verifiedCause = 'The carrier recorded loading after the LC deadline.';
  await action('Confirm Root Cause', async () => {
    assert.ok(await evidenceBox(f('06-packing').filename).isChecked());
    await drawer.getByLabel('Cause category').selectOption('Documentary discrepancy');
    await drawer.getByRole('textbox', { name: /^Confirmed root cause/i }).fill(verifiedCause);
    await verifyReasonRequired(drawer.getByLabel('Examiner reason'), drawer.getByRole('button', { name: 'Record action' }));
    await reason('Compared the dated on-board notation with the issued credit.');
  });
  const confirmedReport = await readReportFromAudit(page);
  const confirmedCause = drawer.getByRole('region', { name: 'Confirmed root cause', exact: true });
  assert.match(await confirmedCause.innerText(), /The carrier recorded loading after the LC deadline/);
  assert.match(await assessment.locator('.rep-cause').innerText(), /Potential root cause[\s\S]*hypothesis/);
  const confirmation = confirmedReport.reviewEvents.at(-1);
  const findingAcknowledgement = confirmedReport.reviewEvents.findLast((event) => event.kind === 'Confirm Finding');
  assert.equal(findingAcknowledgement.confirmedRootCause, null);
  assert.equal(confirmation.status, 'Discrepancy');
  assert.ok(confirmation.issueType);
  assert.ok(confirmation.potentialRootCause.text);
  assert.notEqual(confirmation.potentialRootCause.text, verifiedCause);
  assert.equal(confirmation.confirmedRootCause.text, verifiedCause);
  assert.equal(confirmation.confirmedRootCause.category, 'Documentary discrepancy');
  assert.equal(confirmation.confirmedRootCause.actorId, confirmation.actor.id);
  assert.ok(confirmation.confirmedRootCause.evidence.some((file) => file.hash === f('06-bl').sha256));
  const revisedCause = 'The original on-board notation places this shipment beyond the permitted date.';
  await action('Confirm Root Cause', async () => {
    assert.ok(await evidenceBox(f('06-packing').filename).isChecked());
    await drawer.getByLabel('Cause category').selectOption('Documentary discrepancy');
    const causeInput = drawer.getByRole('textbox', { name: /^Confirmed root cause/i });
    assert.equal(await causeInput.inputValue(), verifiedCause);
    await causeInput.fill(revisedCause);
    await verifyReasonRequired(drawer.getByLabel('Examiner reason'), drawer.getByRole('button', { name: 'Record action' }));
    await reason('Clarified the scope of the verified cause after checking the cited bill of lading.');
  });
  const amendedReport = await readReportFromAudit(page);
  const bothConfirmations = amendedReport.reviewEvents.filter((event) => event.kind === 'Confirm Root Cause');
  assert.deepEqual(bothConfirmations.map((event) => event.confirmedRootCause.text), [verifiedCause, revisedCause]);
  assert.notEqual(bothConfirmations[1].reason, bothConfirmations[0].reason);
  assert.ok((await confirmedCause.innerText()).includes(revisedCause));
  await close();
  await openReportFromHistory(page, confirmedReport.version);
  await open('Bill of Lading · Shipment date');
  assert.ok((await confirmedCause.innerText()).includes(verifiedCause));
  assert.ok(!(await confirmedCause.innerText()).includes(revisedCause));
  await confirmedCause.getByRole('button', { name: /Bill_of_Lading\.pdf/ }).first().click();
  await drawer.getByRole('region', { name: 'Selected original evidence' })
    .getByRole('heading', { name: 'Bill_of_Lading.pdf · v1' }).waitFor();
  assert.equal(await choice.count(), 0);
  await close();
  await page.getByRole('navigation').getByRole('link', { name: 'Interactive Report & Decision' }).click();
  await waitForReportVersion(page, amendedReport.version);
  await open('Bill of Lading · Shipment date');
  await action('Request Further Information', () => reason('Request a dated carrier reply.'));
  await action('Escalate', () => reason('Senior examiner to review late shipment.'));
  await close();
  d = await desk();
  await d.getByLabel('Decision', { exact: true }).selectOption('REJECT');
  await d.getByLabel('Decision reason').fill('Shipment is later than the effective credit deadline.');
  await d.getByRole('button', { name: 'Record decision' }).click();
  await d.getByRole('alert').filter({ hasText: 'evidence' }).waitFor();
  await d.getByLabel('Decision evidence').selectOption({ label: f('06-bl').filename + ' · v1' });
  await d.getByRole('button', { name: 'Record decision' }).click();
  await caseFilePanel.getByRole('status').filter({ hasText: 'REJECT recorded' }).waitFor();
  await enterReport();
  r = await readReportFromAudit(page);
  assert.equal(r.examination.reviews.at(-1).outcome, 'Reject');
  assert.equal(r.examination.reviews.at(-1).evidence[0].hash, f('06-bl').sha256);
  console.log(
    'Case 06 · status-specific defaults, preselected and supplemental proof, required reasons, correction 258500 → 248500, separate suggested and confirmed causes, revised cause, read-only historical evidence, HOLD and evidenced REJECT verified.',
  );
  const second = await create('05');
  await addEvidence(path(f('05-amendment-proposed')), 'Buyer');
  await open('Insurance Certificate');
  assert.equal(await drawer.locator('.rep-badge').innerText(), 'Missing');
  await close();
  await addEvidence(path(f('05-amendment-effective')), 'Bank');
  await open('Insurance Certificate');
  assert.equal(await drawer.locator('.rep-badge').innerText(), 'Not Applicable');
  assert.equal(await review.getAttribute('open'), null);
  await reviewToggle.click();
  await action('Confirm Finding', async () => {
    await addProof(f('05-amendment-effective').filename);
    await reason('Verified operative amendment and withdrawal clause.');
  });
  await close();
  r = await readReportFromAudit(page);
  assert.ok(r.reviewEvents.at(-1).evidence.some((file) => file.hash === f('05-amendment-effective').sha256));
  assert.ok(r.reviewEvents.every((event) => event.actor.role === 'Examiner'));
  await page.setViewportSize({ width: 1280, height: 800 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await caseFile.click();
  await page.getByRole('button', { name: 'Start new case' }).click();
  await page.getByRole('heading', { name: 'Submission details' }).waitFor();
  assert.equal(await page.locator('.register li').count(), 0);
  // Share one original across cases and check reset frees only unreferenced bytes.
  await page.locator('.parties').getByText('Buyer', { exact: true }).click();
  await upload.setInputFiles(path(f('05-lc')));
  await page.locator('.register li').waitFor();
  const chooser = page.getByLabel('Open saved case');
  const tools = page.locator('.case-tools');
  await caseFile.click();
  await tools.locator('summary').click();
  await chooser.selectOption(second);
  await panel.waitFor();
  await caseFile.click();
  await tools.locator('summary').click();
  await tools.getByRole('button', { name: 'Reset Demo', exact: true }).click();
  await tools.getByRole('button', { name: 'Cancel reset' }).click();
  assert.ok(await page.getByRole('heading', { name: 'Case file', exact: true }).isVisible());
  await tools.getByRole('button', { name: 'Reset Demo', exact: true }).click();
  await tools.getByRole('button', { name: 'Confirm reset this case' }).click();
  await page.getByRole('heading', { name: 'Submission details' }).waitFor();
  assert.equal(await page.locator('.register li').count(), 0);
  const storage = await page.evaluate(
    async ([shared, removed]) => {
      const req = indexedDB.open('lucid-foundation');
      const db = await new Promise((res) => (req.onsuccess = () => res(req.result)));
      return await Promise.all(
        [shared, removed].map(
          (hash) =>
            new Promise((res) => {
              const read = db.transaction('files').objectStore('files').get(hash);
              read.onsuccess = () => res(!!read.result);
            }),
        ),
      );
    },
    [f('05-lc').sha256, f('05-amendment-effective').sha256],
  );
  assert.deepEqual(storage, [true, false]);
  await caseFile.click();
  await tools.locator('summary').click();
  await chooser.selectOption(key);
  await panel.waitFor();
  assert.equal((await readReportFromAudit(page)).examination.reviews.at(-1).outcome, 'Reject');
  await create('01');
  await open('Commercial Invoice · Buyer Name (Applicant)');
  assert.equal(await review.getAttribute('open'), null);
  assert.equal(await choice.isVisible(), false);
  assert.match(await drawer.innerText(), /No corrective action required/);
  await reviewToggle.press('Enter');
  assert.equal(await choice.inputValue(), '');
  await verifyOptions(['Challenge Finding'], ['Confirm Root Cause', 'Upload Missing Document', 'Complete Manual Check']);
  await action('Challenge Finding', async () => {
    assert.equal(await drawer.getByLabel('Cause category').count(), 0);
    await verifyReasonRequired(drawer.getByLabel('Examiner reason'), drawer.getByRole('button', { name: 'Record action' }));
    await reason('Please verify the buyer name on the invoice against the issued credit.');
  });
  assert.equal(await drawer.locator('.rep-badge').innerText(), 'Passed');
  assert.ok(await choice.isVisible());
  assert.equal(await choice.inputValue(), 'Close Follow-up');
  assert.match(await drawer.getByRole('region', { name: 'Next Action' }).innerText(), /open follow-up/);
  assert.match(await reviewToggle.innerText(), /Open follow-up/);
  await close();
  await panel.getByRole('button', { name: 'Open actions for Commercial Invoice · Buyer Name (Applicant)', exact: true }).click();
  await action('Close Follow-up', async () => {
    await drawer.getByLabel('Original response').selectOption({ index: 1 });
    await addProof(f('01-lc').filename);
    await reason('Buyer name verified against the applicant recorded in the issued credit.');
  });
  assert.equal(await review.getAttribute('open'), null);
  await close();
  assert.equal(await panel.getByRole('button', { name: 'Open actions for Commercial Invoice · Buyer Name (Applicant)', exact: true }).count(), 0);
  const beforeUpload = Number(await panel.getAttribute('data-report-version'));
  d = await desk();
  assert.ok(await d.getByRole('option', { name: 'ACCEPT', exact: true }).isDisabled());
  const expiry = page.getByRole('button', { name: 'Review prerequisite for Presentation expiry', exact: true });
  assert.match(await d.getByRole('listitem').filter({ has: expiry }).innerText(), /formal presentation date/i);
  await d.getByRole('button', { name: 'Review prerequisite for Cross-document consistency', exact: true }).click();
  await drawer.getByText('Add supporting files to case', { exact: true }).click();
  await drawer.getByLabel('Document supplier').selectOption('Examination desk');
  await drawer.getByLabel('Supporting files', { exact: true }).setInputFiles(
    fileURLToPath(new URL('../docs/presenter-materials/Independent-desk-review.txt', import.meta.url)),
  );
  await drawer.getByRole('button', { name: 'Add documents', exact: true }).click();
  await caseFilePanel.locator('.review-live').filter({ hasText: 'Upload Supporting Documents recorded · Report v' + (beforeUpload + 1) }).waitFor({ state: 'attached' });
  assert.ok(await evidenceBox('Independent-desk-review.txt').isChecked());
  await close();
  await enterReport();
  const supplementalReport = await readReportFromAudit(page);
  const uploadEvent = supplementalReport.reviewEvents.at(-1);
  assert.equal(uploadEvent.kind, 'Upload Supporting Documents');
  assert.equal(uploadEvent.requirement.id, 'check.consistency');
  assert.ok(uploadEvent.evidence.some((file) => file.name === 'Independent-desk-review.txt'));
  const manual = supplementalReport.examination.prerequisites;
  assert.deepEqual(manual.map((row) => row.requirement.id), ['check.consistency', 'check.expiry', 'check.presentationDays']);
  for (const check of manual) {
    const summaryToggle = panel.getByText('AI Executive Summary', { exact: true });
    if (!(await executive.isVisible())) await summaryToggle.click();
    const prerequisiteAction = executive.getByRole('button', { name: 'Review prerequisite for ' + check.title, exact: true });
    if (!(await prerequisiteAction.isVisible())) await executive.getByText(/^Review acceptance blockers/).click();
    await prerequisiteAction.click();
    await verifyOptions(['Complete Manual Check'], ['Upload Missing Document', 'Correct Extracted Value']);
    assert.equal(await choice.inputValue(), 'Complete Manual Check');
    await action('Complete Manual Check', async () => {
      await addProof('Independent-desk-review.txt');
      if (['check.presentationDays', 'check.expiry'].includes(check.requirement.id))
        await drawer.getByLabel('Evidenced presentation date').fill('2026-12-07');
      await reason('Checked ' + check.title + ' against the identified record.');
    });
    assert.equal(await review.getAttribute('open'), null);
    assert.match(await drawer.getByRole('region', { name: 'Next Action' }).innerText(), /examiner completed this check/);
    await close();
  }
  d = await desk();
  await d.getByLabel('Decision', { exact: true }).selectOption('ACCEPT');
  await verifyReasonRequired(d.getByLabel('Decision reason'), d.getByRole('button', { name: 'Record decision' }));
  await d.getByLabel('Decision reason').fill('All documentary checks and the presentation reviews are complete.');
  await d.getByRole('button', { name: 'Record decision' }).click();
  await caseFilePanel.getByRole('status').filter({ hasText: 'ACCEPT recorded' }).waitFor();
  await enterReport();
  const accepted = await readReportFromAudit(page);
  assert.equal(accepted.examination.reviews.at(-1).outcome, 'Accept');
  await caseFile.click();
  await tools.locator('summary').click();
  const [auditFile] = await Promise.all([
    page.waitForEvent('download'),
    tools.getByRole('button', { name: 'Export case audit' }).click(),
  ]);
  const audit = JSON.parse(await readFile(await auditFile.path(), 'utf8')).case;
  assert.ok(audit.reports.length > 1);
  assert.equal(audit.decisions.at(-1).outcome, 'Accept');
  assert.ok(audit.history.some((h) => h.type === 'Examination decision recorded'));
  console.log(
    'Case 01 · optional Passed challenge, follow-up closure, finding-scoped upload and revalidation, manual checks, reasoned ACCEPT and case-wide audit export verified.',
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    'Case 05 · proposed/effective amendment, examiner confirmation citing the effective clause, new case, saved case reopening and scoped reset including shared original bytes verified.',
  );
} finally {
  await browser.close();
}
