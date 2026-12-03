import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { buildBankPolicyAssets } from '../scripts/generate-bank-policies.mjs';
import { syncExtractions } from '../src/extractionIntelligence.ts';
import { fixtureByHash } from '../src/fixtureRegistry.ts';
import bankEvidence from '../src/generated/bank-evidence-fixtures.json' with { type: 'json' };
import bankPolicies from '../src/generated/bank-policy-fixtures.json' with { type: 'json' };
import tradeFiles from '../src/generated/file-fixtures.json' with { type: 'json' };
import { createCase } from '../src/model.ts';
import { identifyFile, receiveFiles } from '../src/uploads.js';

const root = new URL('../', import.meta.url);
const stamp = '2026-12-02T12:00:00Z';

async function firstPdfPage(bytes) {
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
  try {
    const pdf = await task.promise;
    assert.equal(pdf.numPages, 1);
    const page = await pdf.getPage(1);
    const { items } = await page.getTextContent();
    const { width, height } = page.getViewport({ scale: 1 });
    return { items: items.filter((item) => item.str?.trim()), width, height };
  } finally {
    await task.destroy();
  }
}

async function readPolicyText(path, bytes) {
  if (path.endsWith('.pdf')) {
    const { items } = await firstPdfPage(bytes);
    return items.map((item) => item.str).join(' ');
  }
  if (path.endsWith('.docx')) {
    const members = unzipSync(bytes);
    assert.match(strFromU8(members['[Content_Types].xml']), /wordprocessingml\.document\.main/);
    assert.match(strFromU8(members['_rels/.rels']), /Target="word\/document\.xml"/);
    const xml = strFromU8(members['word/document.xml']);
    return Array.from(xml.matchAll(/<w:t [^>]*>([^<]*)<\/w:t>/g), (match) => match[1]).join(' ');
  }
  return bytes.toString('utf8');
}

test('bank samples regenerate independently and every recognised policy field is grounded in the original', async () => {
  const generated = await buildBankPolicyAssets();
  for (const [path, content] of generated) {
    const shipped = await readFile(new URL(path, root));
    if (path.endsWith('.json')) assert.deepEqual(JSON.parse(shipped), JSON.parse(content), path);
    else assert.deepEqual(shipped, Buffer.from(content), path);
  }
  assert.equal(bankPolicies.length, 3);
  assert.equal(new Set(bankPolicies.map((entry) => entry.sha256)).size, 3);
  const credits = tradeFiles.filter((file) => file.type === 'lc');
  const matches = {};
  for (const { sha256, path, policy } of bankPolicies) {
    const bytes = await readFile(new URL(path, root));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, path);
    assert.equal(fixtureByHash(sha256), undefined, 'Policy bytes do not identify trade evidence');
    const printed = await readPolicyText(path, bytes);
    for (const value of [policy.name, policy.id, 'Version ' + policy.version, policy.applicability,
      policy.instruction, policy.expectedEvidence, policy.sourceReference, 'SAMPLE — SYNTHETIC BANK POLICY']) {
      assert.ok(printed.includes(value), path + ' / ' + value);
    }
    assert.ok(policy.applicability.includes(policy.goodsMatch));
    matches[policy.effect] = credits
      .filter((credit) => credit.rows.find((r) => r.key === 'goods').value.includes(policy.goodsMatch))
      .map((credit) => credit.caseRef);
  }
  assert.deepEqual(matches, { document: ['LC-2026-0001'], 'human-review': ['LC-2026-0004'], guidance: [] });
});

test('the independent certificate enters through normal intake with its printed identity and field locations', async () => {
  assert.equal(bankEvidence.length, 1);
  const [fixture] = bankEvidence;
  const industrial = bankPolicies.find((entry) => entry.policy.effect === 'document').policy;
  assert.equal(fixture.type, industrial.documentType);
  assert.equal(fixture.title, industrial.expectedEvidence);
  assert.ok(fixture.supplementary);
  assert.equal(fixture.caseRef, 'LC-2026-0001');
  assert.ok(fixture.path.startsWith('supplementary-documents/01-perfect-case/seller/'));
  const bytes = await readFile(new URL(fixture.path, root));
  const known = await identifyFile(new File([bytes], 'Renamed inspection evidence', { type: fixture.mime }));
  const altered = await identifyFile(new File([bytes, 'altered'], fixture.filename, { type: fixture.mime }));
  assert.equal(known.hash, fixture.sha256);
  assert.equal(known.fixture.fixtureId, fixture.fixtureId);
  assert.equal(altered.fixture, null);

  const submission = createCase('CERT', stamp);
  const stored = new Map();
  const receipt = receiveFiles(submission, [known], 'Seller', null, stamp, (hash, blob) => stored.set(hash, blob));
  assert.equal(receipt[0].status, 'Recognised sample');
  assert.deepEqual(Buffer.from(await stored.get(fixture.sha256).arrayBuffer()), bytes);
  assert.equal(submission.tradeRef, fixture.caseRef);
  syncExtractions(submission, stamp);
  const [document] = submission.documents;
  assert.equal(document.issuer, fixture.issuer);
  assert.equal(document.submittedBy, 'Seller');
  assert.equal(document.extraction.classification, fixture.title);
  assert.equal(document.extraction.fields.length, fixture.rows.length);

  const { items, width, height } = await firstPdfPage(bytes);
  const printed = items.map((item) => item.str);
  for (const value of ['SAMPLE — SYNTHETIC DOCUMENT', fixture.issuer, fixture.reference, fixture.title]) {
    assert.ok(printed.includes(value), value);
  }
  for (const field of document.extraction.fields) {
    assert.deepEqual(field.sourceDocument, { id: document.id, version: 1 });
    assert.equal(field.sourceHash, fixture.sha256);
    assert.equal(field.location.page, 1);
    const item = items.find((part) => part.str === field.extractedValue);
    assert.ok(item, field.key);
    const [x, y, w, h] = field.location.box;
    const left = item.transform[4] / width;
    const right = (item.transform[4] + item.width) / width;
    const top = (height - item.transform[5] - item.height) / height;
    const bottom = (height - item.transform[5]) / height;
    assert.ok(x >= 0 && y >= 0 && x + w <= 1 && y + h <= 1, field.key);
    assert.ok(x <= left && y <= top && x + w >= right && y + h >= bottom, field.key);
  }
});
