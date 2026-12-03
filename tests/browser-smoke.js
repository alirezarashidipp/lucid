// Run with playwright-cli run-code --filename=tests/browser-smoke.js against the local preview.
async (hostPage) => {
  const origin = await hostPage.evaluate(() => location.origin);
  const results = [];
  const browser = hostPage.context().browser();
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
    const context = await browser.newContext({ viewport });
    try {
      const page = await context.newPage();
      const errors = [];
      const remote = [];
      page.on('pageerror', err => errors.push(err.message));
      page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
      page.on('request', req => { if (!req.url().startsWith(origin + '/')) remote.push(req.url()); });
      const heading = name => page.getByRole('heading', { level: 1, name, exact: true }).waitFor();
      const navigate = name => page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
      const check = (ok, message) => { if (!ok) throw new Error(message); };
      const caseActionPanels = page.locator('summary').filter({ hasText: /Document examination decision|Manage documents/ });
      const fits = async () => {
        check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow');
      };
      await page.goto(origin + '/#case-file');
      await heading('Case file');
      const masthead = page.getByRole('banner');
      const marks = masthead.getByRole('group', { name: 'Organisations' });
      check(await masthead.getByRole('img', { name: 'HSBC', exact: true }).count() === 0, 'HSBC logo in masthead');
      const logo = marks.getByRole('img', { name: 'Capgemini', exact: true });
      check(await logo.evaluate(async (img) => {
        await img.decode();
        const box = img.getBoundingClientRect();
        return new URL(img.currentSrc).origin === location.origin && img.naturalWidth > 0 &&
          box.width > 0 && box.left >= 0 && box.right <= innerWidth;
      }), 'Capgemini logo did not render locally');
      const organisations = await marks.boundingBox();
      const product = await masthead.getByRole('link', {name:'LUCID home'}).boundingBox();
      const examiner = await masthead.locator('.analyst').boundingBox();
      check(product.x + product.width <= organisations.x && organisations.x + organisations.width <= examiner.x,
        'Product, organisation marks and examiner must not overlap');
      check(await page.getByRole('banner').getByRole('link', {name: 'Case file'}).getAttribute('aria-current') === 'page', 'Case file tab not selected');
      await fits();
      await page.reload();
      await heading('Case file');
      await navigate('Interactive Report & Decision');
      await heading('Interactive Report & Decision');
      await page.getByRole('heading', { name: 'No readiness record yet' }).waitFor();
      const archiveHeading = page.getByRole('heading', { name: 'Examination record', exact: true, includeHidden: true });
      check(await archiveHeading.count() === 0, 'The empty current report displayed an archive panel');
      check(await caseActionPanels.count() === 0, 'The empty current report displayed case actions');
      check(await page.getByRole('navigation').getByRole('link').count() === 4, 'Expected three stages and Case file');
      await navigate('Submit Everything');
      await heading('Submit Everything');
      check(await page.locator('.hero-art img').evaluate(async (img) => {
        await img.decode();
        return img.naturalWidth > 0 && new URL(img.currentSrc).origin === location.origin;
      }), 'Harbour artwork did not render locally');
      await fits();
      await page.getByText('Seller', { exact: true }).click();
      await navigate('Case file');
      await heading('Case file');
      await page.goBack();
      check(await page.locator('input[value="Seller"]').isChecked(), 'Draft was lost');
      await page.getByRole('button', { name: 'Save and continue' }).click();
      await heading('AI Intelligence');
      await fits();
      await page.getByRole('tabpanel', { name: 'Extraction Intelligence' })
        .getByRole('heading', { name: 'AI Processing Centre', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Record readiness' }).click();
      await heading('Interactive Report & Decision');
      await fits();
      await page.getByRole('heading', { name: 'Examination findings' }).waitFor();
      check(await page.locator('.examination-table tbody tr').count() === 0, 'An unsourced plan produced findings');
      check((await page.locator('.rep-no-results').innerText()).includes('issued credit'), 'Missing documentary basis explanation');
      check(await page.getByRole('button', { name: 'Clear filters' }).count() === 0, 'Empty scope offered a filter reset');
      check(await caseActionPanels.count() === 0, 'The current report displayed case actions');
      check(await archiveHeading.count() === 0, 'The current examination displayed an archive panel');

      await navigate('Submit Everything');
      await heading('Submit Everything');
      const otherTab = await context.newPage();
      await otherTab.goto(origin + '/#submit');
      await otherTab.getByText('Bank', { exact: true }).waitFor();
      await page.getByText('Bank', { exact: true }).click();
      await page.getByRole('button', { name: 'Save and continue' }).click();
      await page.getByRole('button', { name: 'Record readiness' }).click();
      await heading('Interactive Report & Decision');
      await page.locator('.exam-workspace[data-report-version="2"]').waitFor();
      await otherTab.getByText('Buyer', { exact: true }).click();
      await otherTab.getByRole('button', { name: 'Save and continue' }).click();
      await otherTab.getByRole('alert').filter({ hasText: 'changed in another tab' }).waitFor();
      await otherTab.close();

      await page.reload();
      await heading('Interactive Report & Decision');
      await page.locator('.exam-workspace[data-report-version="2"]').waitFor();
      check(await archiveHeading.count() === 0, 'The archive panel reappeared after refresh');
      check(await caseActionPanels.count() === 0, 'Case actions reappeared in the report after refresh');
      check(await page.locator('.rep-tools select').count() === 0, 'Unexpected report selector');
      await navigate('Case file');
      await page.getByText('Case history', { exact: true }).click();
      await page.getByRole('link', { name: 'Open report v2', exact: true }).click();
      await page.locator('dd').filter({ hasText: /^Bank$/ }).first().waitFor();
      await navigate('Case file');
      await page.getByText('Case history', { exact: true }).click();
      await page.getByRole('link', { name: 'Open report v1', exact: true }).click();
      await page.locator('dd').filter({ hasText: /^Seller$/ }).first().waitFor();
      await page.getByText('Engine observations', { exact: true }).click();
      await page.getByText('0 checks are explained in the recorded examination.', { exact: true }).waitFor();
      await page.reload();
      await page.locator('dd').filter({ hasText: /^Seller$/ }).first().waitFor();
      await navigate('Case file');
      await page.getByText('Case history', { exact: true }).click();
      check(await page.getByText('Readiness recorded', { exact: true }).count() === 2, 'Unexpected history');
      await page.goBack();
      await page.locator('.exam-workspace[data-report-version="1"]').waitFor();
      await navigate('AI Intelligence');
      await page.getByRole('button', { name: 'Record readiness' }).click();
      await heading('Interactive Report & Decision');
      await page.locator('.exam-workspace[data-report-version="2"]').waitFor();
      await page.goBack();
      await heading('AI Intelligence');
      check(!errors.length, 'Browser errors: ' + errors.join(', '));
      check(!remote.length, 'Unexpected external requests: ' + remote.join(', '));
      results.push({ viewport, outcome: 'passed', reportVersions: 2, browserErrors: errors.length, externalRequests: remote.length });
    } finally {
      await context.close();
    }
  }
  return results;
}
