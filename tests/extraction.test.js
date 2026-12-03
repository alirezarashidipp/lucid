import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import registry from '../src/generated/file-fixtures.json' with { type: 'json' };
import { createCase } from '../src/model.ts';
import { receiveFiles, identifyFile, removeDocument } from '../src/uploads.js';
import { syncExtractions } from '../src/extractionIntelligence.ts';
import { groupExtractedData } from '../src/extractedData.js';
import { buildRubric, syncRubric } from '../src/requirementIntelligence.ts';
import { recordReadiness } from '../src/engines.ts';

const at = '2026-12-13T15:30:00.000Z';
const fresh = () => createCase('EX-04', at);
async function submit(c, id, name, target = null) {
  const fixture = registry.find((f) => f.fixtureId === id);
  const bytes = await readFile(new URL('../' + fixture.path, import.meta.url));
  const item = await identifyFile(new File([bytes], name ?? fixture.filename));
  receiveFiles(c, [item], 'Seller', target, at, () => {});
  syncExtractions(c, at);
  return c.documents.find((doc) => doc.contentHash === fixture.sha256);
}
const byKey = (doc, key) => doc.extraction.fields.find((f) => f.key === key);

test('data view uses active receipt versions and preserves unknown and internal suppliers', async () => {
  const c = fresh();
  const old = await submit(c, '06-invoice');
  const replacement = await submit(c, '06-lc', 'credit.pdf', old);
  delete replacement.submittedBy;
  c.history.at(-1).actorId = 'replacement-examiner';
  const desk = await submit(c, '06-packing');
  desk.submittedBy = 'Examination desk';
  desk.extraction.document.version++;
  const groups = groupExtractedData(c);
  assert.equal(groups.reduce((n, g) => n + g.files.length, 0), 2);
  const unassigned = groups.find((g) => g.supplier === 'Unassigned');
  assert.equal(unassigned.files[0].uploader, 'replacement-examiner');
  assert.equal(unassigned.fieldCount, replacement.extraction.fields.length);
  const internal = groups.find((g) => g.supplier === 'Examination desk');
  assert.equal(internal.fieldCount, 0);
  assert.equal(internal.files[0].status, 'Awaiting extraction');
  assert.equal(groups.find((g) => g.supplier === 'Seller').fieldCount, 0);
});

test('the eleven multimodal uploads carry separate values, evidence pointers, review state and counted operations', async () => {
  const c = fresh();
  for (const f of registry.filter((f) => f.caseRef === 'LC-2026-0004' && !f.supplementary)) {
    const doc = await submit(c, f.fixtureId),
      result = doc.extraction;
    assert.equal(result.status, 'Recognised');
    assert.equal(result.classification, f.title);
    assert.equal(result.fields.length, f.rows.length);
    assert.equal(result.events[0].operation, 'classify');
    assert.deepEqual(
      result.events.map((e) => e.sequence),
      result.events.map((_, i) => i + 1),
    );
    assert.deepEqual(
      result.events.filter((e) => e.operation === 'link').map((e) => e.fieldKey),
      result.fields.map((r) => r.key),
    );
    for (const p of result.fields) {
      assert.equal(p.sourceHash, f.sha256);
      assert.deepEqual(p.sourceDocument, { id: doc.id, version: doc.version });
      assert.equal(p.location.page, 1);
      assert.equal(p.location.box.length, 4);
      assert.equal(p.humanCorrectedValue, null);
    }
  }
  const get = (id) => c.documents.find((d) => d.fixtureId === '04-' + id);
  const hand = get('handwriting');
  assert.deepEqual(
    hand.extraction.events.slice(0, 6).map((e) => e.operation),
    ['classify', 'ocr', 'handwriting', 'multimodal', 'extract', 'normalise'],
  );
  const mark = byKey(hand, 'crateMark');
  assert.equal(mark.extractedValue, 'LK–?7');
  assert.equal(mark.normalisedValue, null);
  assert.equal(mark.confidenceScore, 52);
  assert.equal(mark.confidenceStatus, 'Uncertain');
  assert.equal(mark.reviewStatus, 'Needs review');
  assert.equal(byKey(get('packing'), 'quantity').location.cell, 'B10');
  assert.equal(byKey(get('application'), 'amount').location.paragraph, 13);
  assert.equal(byKey(get('text'), 'body').location.line, 12);
  assert.equal(byKey(get('scan'), 'received').normalisedValue, '2026-12-01');
  assert.equal(
    c.documents.reduce((n, d) => n + d.extraction.fields.length, 0),
    95,
  );
});
test('case 06 retains the injected money reading as well as the printed evidence, independently of the LC', async () => {
  const c = fresh();
  const invoice = await submit(c, '06-invoice', 'arbitrary-name.bin');
  const amount = byKey(invoice, 'amount');
  assert.deepEqual(
    [amount.printedValue, amount.extractedValue, amount.normalisedValue, amount.humanCorrectedValue],
    ['USD 248,500.00', '258500', 258500, null],
  );
  assert.equal(amount.reviewStatus, 'Unreviewed');
  assert.equal(amount.confidenceScore, 92);
  assert.equal(buildRubric(c).state, 'Undetermined');
  const lc = await submit(c, '06-lc');
  assert.equal(byKey(lc, 'amount').normalisedValue, 249000);
  assert.equal(buildRubric(c).state, 'Established');
  assert.equal(c.findings.length, 0);
});
test('effective terms depend on extracted credit and amendment evidence including certainty and provenance', async () => {
  const c = fresh();
  const lc = await submit(c, '05-lc');
  const am = await submit(c, '05-amendment-effective');
  syncRubric(c, at);
  assert.equal(c.rubric.counts.requiredDocuments, 3);
  const authority = byKey(am, 'authority'),
    old = authority.normalisedValue;
  authority.normalisedValue = 'Acceptance pending';
  syncRubric(c, at);
  assert.equal(c.rubric.state, 'Needs review');
  assert.equal(c.rubric.counts.requiredDocuments, null);
  authority.normalisedValue = old;
  syncRubric(c, at);
  assert.equal(c.rubric.counts.requiredDocuments, 3);
  byKey(lc, 'reference').reviewStatus = 'Needs review';
  assert.equal(buildRubric(c).state, 'Needs review');
  byKey(lc, 'reference').reviewStatus = 'Unreviewed';
  byKey(lc, 'reference').sourceHash = 'different';
  assert.equal(buildRubric(c).state, 'Needs review');
});
test('unverified bytes, legacy migration, replacement and historical snapshots preserve identity', async () => {
  const c = fresh();
  const old = await submit(c, '06-invoice');
  delete old.extraction;
  assert.equal(syncExtractions(c, at), true);
  assert.equal(syncExtractions(c, at), false);
  const report = recordReadiness(c, at);
  const item = await identifyFile(new File(['unknown'], 'Commercial_Invoice.pdf'));
  receiveFiles(c, [item], 'Seller', old, at, () => {});
  syncExtractions(c, at);
  const unknown = c.documents[0].extraction;
  assert.equal(unknown.document.version, 2);
  assert.equal(unknown.status, 'Unverified');
  assert.equal(unknown.classification, null);
  assert.deepEqual(unknown.fields, []);
  assert.equal(unknown.events.length, 1);
  assert.equal(
    report.extraction.documents[0].fields.find((f) => f.key === 'amount').normalisedValue,
    258500,
  );
  const next = recordReadiness(c, at);
  assert.equal(next.extraction.documents[0].fields.length, 0);
  assert.equal(recordReadiness(c, at), next);
  removeDocument(c, c.documents[0], at);
  assert.equal(recordReadiness(c, at).extraction.documents.length, 0);
  assert.equal(report.extraction.documents[0].hash, old.contentHash);
});
