import assert from 'node:assert/strict';
import { openReportFromHistory, readReportFromAudit } from './report-history.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = new URL(process.env.LUCID_PREVIEW_URL ?? 'http://127.0.0.1:4173').origin;
const statuses = ['Passed', 'Missing', 'Discrepancy', 'Uncertain', 'Not Applicable'];
// Presentation expectations from the six issued packages, independent of the fixture registry.
const cases = [
  ['01-perfect-case', 7, [23, 0, 0, 0, 0], [5, 18, 3, 23]],
  ['02-missing-documents', 5, [17, 2, 0, 0, 0], [5, 18, 3, 23]],
  ['03-discrepancies', 7, [17, 0, 3, 0, 0], [4, 16, 3, 20]],
  ['04-multimodal-documents', 11, [23, 0, 0, 1, 0], [5, 19, 3, 24]],
  ['05-requirement-challenge', 7, [17, 1, 0, 0, 0], [4, 16, 3, 20]],
  ['06-complex-ai-error', 6, [18, 1, 1, 1, 0], [5, 20, 3, 25]],
];
const browser = await chromium.launch(
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
    ? { channel: 'chrome' }
    : {},
);
const problems = [];
async function runCase(folder, count, expectedCounts, expectedPlan) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') problems.push(msg.text());
    });
    page.on('request', (req) => {
      if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== origin) problems.push(req.url());
    });
    const panel = page.getByRole('region', { name: 'Examination workspace' });
    const drawer = page.getByRole('dialog', { name: 'Finding details' });
    async function fits() {
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        page.url(),
      );
    }
    const capture = async (name) => {
      if (!process.env.LUCID_QA_SCREENSHOTS) return;
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: join(process.env.LUCID_QA_SCREENSHOTS, name + '.png') });
    };
    await page.goto(origin + '/?case=' + randomUUID() + '#submit');
    await page.getByRole('heading', { name: 'Submission details' }).waitFor();
    if (folder.startsWith('01')) {
      const submit = page.getByRole('button', { name: 'Save and continue' });
      const bounds = await submit.boundingBox();
      assert.ok(
        bounds.y + bounds.height <= page.viewportSize().height,
        'Initial intake action fits the laptop screen',
      );
      await capture('submit');
    }
    const manifest = [];
    for (const [party, dirs] of [
      ['Bank', ['bank']],
      ['Buyer', ['buyer']],
      ['Seller', ['seller']],
    ]) {
      const paths = [];
      for (const dir of dirs) {
        const base = join(root, 'sample-cases', folder, dir);
        for (const name of (await readdir(base)).sort()) paths.push(join(base, name));
      }
      await page.locator('.parties').getByText(party, { exact: true }).click();
      await page.getByLabel('Choose document files').setInputFiles(paths);
      for (const path of paths) {
        const hash = createHash('sha256')
          .update(await readFile(path))
          .digest('hex');
        manifest.push({ name: basename(path), hash, submittedBy: party });
      }
      await page.waitForFunction(
        (n) => document.querySelectorAll('.register > li').length === n,
        manifest.length,
      );
    }
    assert.equal(manifest.length, count);
    for (const supplier of ['Bank', 'Seller', 'Buyer']) {
      const card = page.locator('.party').filter({ has: page.getByText(supplier, { exact: true }) });
      assert.equal(Number(await card.locator('.supplier-receipt b').innerText()),
        manifest.filter((file) => file.submittedBy === supplier).length);
    }
    await page.getByText('Total received · ' + count + ' documents', { exact: true }).waitFor();
    await fits();
    await page.getByRole('button', { name: 'Continue to analysis' }).click();
    await page.getByRole('tabpanel', { name: 'Extraction Intelligence' }).waitFor();
    await page.getByRole('tab', { name: 'Requirement Intelligence' }).click();
    const rubric = page.getByRole('region', { name: 'Dynamic Rubric' });
    await rubric.getByRole('heading', { name: 'What should exist?' }).waitFor();
    const planTotals = await rubric.locator('.rubric-summary strong').allTextContents();
    planTotals.push(await rubric.locator('.examination-total strong').innerText());
    assert.deepEqual(planTotals, [expectedPlan[0], expectedPlan[1], expectedPlan[3]].map(String));
    await page.waitForFunction(() => window.scrollY < 4);
    const record = page.getByRole('button', { name: 'Record readiness' });
    const bounds = await record.boundingBox();
    assert.ok(
      bounds.y + bounds.height <= page.viewportSize().height,
      'Report action is visible on entering analysis',
    );
    await fits();
    if (folder.startsWith('01')) {
      await capture('requirements');
      const documentRows = rubric.locator('.documentary-table tbody tr');
      assert.equal(await documentRows.count(), 5);
      for (const row of await documentRows.all()) {
        assert.match(await row.getByRole('cell').nth(1).innerText(), /Mandatory/);
        await row.getByRole('cell', { name: 'Seller', exact: true }).waitFor();
      }
      await rubric.getByRole('button', { name: 'LC sources for Commercial Invoice', exact: true }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Open submitted source' }).waitFor();
      await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    }
    if (folder.startsWith('04')) {
      await page.getByRole('tab', { name: 'Extraction Intelligence' }).click();
      await page
        .getByRole('button', { name: /Handwritten_Shipping_Instruction.png/ })
        .first()
        .click();
      await page.locator('.proc-field[data-field=crateMark]').click();
      await page.locator('.source-mark[data-field=crateMark]').waitFor();
      await capture('processing');
    }
    await page.getByRole('button', { name: 'Record readiness' }).click();
    await panel.getByRole('heading', { name: 'LC-2026-00' + folder.slice(0, 2) }).waitFor();
    await fits();
    const report = await readReportFromAudit(page);
    assert.equal(report.version, 1);
    const exam = report.examination;
    assert.equal(report.rubric.counts.consistencyAndTimingChecks, expectedPlan[2]);
    assert.equal(report.rubric.counts.examinationChecks, expectedPlan[3]);
    assert.ok(exam.rows.every((row) => !['bank.basis', 'bank.amount'].includes(row.requirement.id)));
    for (const id of ['check.expiry', 'check.presentationDays'])
      assert.ok(exam.prerequisites.some((row) => row.requirement.id === id));
    assert.ok(!Object.hasOwn(exam.counts, 'Not Evaluated'));
    assert.equal(exam.prerequisites.length, expectedPlan[3] + expectedPlan[2] - exam.rows.length);
    const ordered = (entries) => entries.sort((a, b) => a.name.localeCompare(b.name));
    assert.deepEqual(
      ordered(exam.files.map(({ name, hash, submittedBy }) => ({ name, hash, submittedBy }))),
      ordered(manifest),
    );
    assert.deepEqual(
      statuses.map((s) => exam.counts[s]),
      expectedCounts,
    );
    assert.deepEqual(
      await panel.locator('.stat strong').allTextContents(),
      expectedCounts.slice(0, 4).map(String),
    );
    const rows = panel.locator('.examination-table tbody tr');
    assert.equal(await rows.count(), exam.rows.length);
    const badges = await rows.locator('.rep-badge').allTextContents();
    assert.deepEqual(
      statuses.map((s) => badges.filter((b) => b === s).length),
      expectedCounts,
    );
    for (const family of ['Global', 'LC', 'Bank']) {
      assert.equal(
        await rows.getByRole('button', { name: new RegExp('^' + family + ' sources for') }).count(),
        exam.rows.length,
      );
    }
    if (folder.startsWith('03')) {
      const tableRegion = panel.getByRole('region', { name: 'Findings table' });
      assert.ok(
        await tableRegion.evaluate((region) => {
          region.scrollTop = 240;
          const fixed =
            region.scrollTop > 0 &&
            Math.abs(
              region.querySelector('th').getBoundingClientRect().top -
                region.getBoundingClientRect().top,
            ) < 2;
          region.scrollTop = 0;
          return fixed;
        }),
        'Source and result headings remain in view within a long report',
      );
      for (const state of ['Passed', 'Discrepancy']) {
        const finding = exam.rows.find((r) => r.status === state);
        for (const family of ['Global', 'LC', 'Bank']) {
          await panel
            .getByRole('button', { name: family + ' sources for ' + finding.title, exact: true })
            .click();
          assert.equal(await drawer.locator('.rep-citation').count(), finding.sources[family].length);
          if (finding.sources[family].length) assert.match(await drawer.innerText(), /Why it applies/);
          else
            await drawer.getByText('No ' + family + ' source contributes', { exact: false }).waitFor();
          await drawer.getByRole('button', { name: 'Close finding' }).click();
        }
      }
      await capture('report');
    }
    await page.reload();
    await panel.waitFor();
    assert.deepEqual(await readReportFromAudit(page), report, folder + ' reopened snapshot');
    console.log(
      folder,
      '| files:',
      count,
      '| rubric:',
      planTotals.join(' / '),
      '| results:',
      expectedCounts.join(' / '),
    );
    for (const r of exam.rows.filter((r) => ['Uncertain', 'Discrepancy'].includes(r.status)))
      console.log(' ', r.status, r.title, '|', r.observed);
    if (folder.startsWith('02')) {
      const status = (rec, title) => rec.examination.rows.find((row) => row.title === title)?.status;
      const coverage = exam.prerequisites.find(
        (r) => r.title.startsWith('Insurance Certificate ·') && /coverage/i.test(r.title),
      ).title;
      assert.equal(status(report, 'Insurance Certificate'), 'Missing');
      assert.equal(status(report, coverage), undefined);
      let previous = report;
      const executive = panel.getByRole('region', { name: 'Executive explanation' });
      await panel.getByText('AI Executive Summary', { exact: true }).click();
      assert.match(await executive.innerText(), /Missing documents: Insurance Certificate, Certificate of Origin/);
      await executive.getByText(/Review acceptance blockers/).click();
      assert.match(await executive.innerText(), /Insurance Certificate/);
      assert.doesNotMatch(await executive.innerText(), /not evaluated/i);
      for (const [title, name] of [
        ['Insurance Certificate', 'Insurance_Certificate.pdf'],
        ['Certificate of Origin', 'Certificate_of_Origin.pdf'],
      ]) {
        await panel.getByRole('button', { name: 'Open actions for ' + title, exact: true }).click();
        await drawer.getByLabel('Finding action').selectOption('Upload Missing Document');
        await drawer.getByLabel('Document supplier').selectOption('Seller');
        await drawer
          .getByLabel('Attach evidence')
          .setInputFiles(join(root, 'supplementary-documents', folder, 'seller', name));
        await drawer.getByRole('button', { name: 'Record action' }).click();
        await panel
          .locator('.review-live')
          .filter({ hasText: 'Report v' + (previous.version + 1) })
          .waitFor({ state: 'attached' });
        await drawer.getByRole('button', { name: 'Close finding' }).click();
        const next = await readReportFromAudit(page);
        assert.match(await executive.innerText(), next.examination.counts.Missing
          ? /Missing documents: Certificate of Origin\./ : /No document is marked Missing/);
        assert.equal(next.examination.counts.Missing, previous.examination.counts.Missing - 1);
        assert.equal(status(next, title), 'Passed');
        assert.equal(status(next, coverage), 'Passed');
        if (title === 'Insurance Certificate')
          assert.equal(status(next, 'Certificate of Origin'), 'Missing');
        console.log('  After', name, ':', statuses.map((s) => next.examination.counts[s]).join(' / '));
        previous = next;
      }
      await page.reload();
      await openReportFromHistory(page, 1);
      assert.deepEqual(await readReportFromAudit(page), report);
      await openReportFromHistory(page, previous.version);
      assert.deepEqual(await readReportFromAudit(page), previous);
    }
  } finally {
    await context.close();
  }
}
try {
  for (const [folder, count, totals, plan] of cases) await runCase(folder, count, totals, plan);
  assert.deepEqual(problems, []);
  console.log(
    'All six complete initial reports verified against 43 on-disk files, attribution, actual findings, source columns and refresh.',
  );
} finally {
  await browser.close();
}
