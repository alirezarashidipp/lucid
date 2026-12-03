import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withRecordedReview } from '../src/explainableIntelligence.ts';

export async function readReportFromAudit(page) {
  const version = Number(await page.locator('.exam-workspace').getAttribute('data-report-version'));
  const auditPage = await page.context().newPage();
  try {
    const url = new URL(page.url());
    url.hash = 'case-file';
    await auditPage.goto(url.href);
    await auditPage.getByText('Saved cases & reset', { exact: true }).click();
    const [download] = await Promise.all([
      auditPage.waitForEvent('download'),
      auditPage.getByRole('button', { name: 'Export case audit' }).click(),
    ]);
    const audit = JSON.parse(await readFile(await download.path(), 'utf8'));
    const report = audit.case.reports.find((entry) => entry.version === version);
    assert.ok(report, 'Expected recorded report version ' + version);
    return withRecordedReview(report, audit.case.decisions);
  } finally {
    await auditPage.close();
  }
}

export function waitForReportVersion(page, version) {
  return page.locator(`.exam-workspace[data-report-version="${version}"]`).waitFor();
}

export async function openReportFromHistory(page, version) {
  await page.getByRole('navigation').getByRole('link', { name: 'Case file', exact: true }).click();
  await page.getByText('Case history', { exact: true }).click();
  await page.getByRole('link', { name: 'Open report v' + version, exact: true }).click();
  await waitForReportVersion(page, version);
}
