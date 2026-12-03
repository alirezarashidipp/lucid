import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createCase } from '../src/model.ts';
import { recordReadiness } from '../src/engines.ts';
import { identifyFile, receiveFiles, removeDocument } from '../src/uploads.js';
import registry from '../src/generated/file-fixtures.json' with { type: 'json' };

const root = new URL('../', import.meta.url);
const stamp = '2026-11-29T13:00:00Z';
const documents = (id, baseOnly = false) =>
  registry.filter((d) => d.fixtureId.startsWith(id + '-') && (!baseOnly || !d.supplementary));
const doc = (id, type) => documents(id).find((d) => d.type === type);
const field = (d, key) => d.rows.find((r) => r.key === key);
const file = async (fixture, name = fixture.filename) =>
  new File([await readFile(new URL(fixture.path, root))], name, { type: fixture.mime });
const receive = (c, items, party = 'Buyer', target = null) =>
  receiveFiles(c, items, party, target, stamp, () => {});

test('six independent trades have exactly three role folders, unique terms and registered files only', async () => {
  const folders = await readdir(new URL('sample-cases/', root));
  assert.deepEqual(folders.sort(), [
    '01-perfect-case',
    '02-missing-documents',
    '03-discrepancies',
    '04-multimodal-documents',
    '05-requirement-challenge',
    '06-complex-ai-error',
  ]);
  const credits = registry.filter((d) => d.type === 'lc');
  for (const key of ['amount', 'reference', 'applicant', 'beneficiary', 'goods'])
    assert.equal(new Set(credits.map((d) => field(d, key).raw)).size, 6, key);
  assert.equal(new Set(credits.map((d) => d.requirementSpecs.map((s) => s.text).join('|'))).size, 6);
  for (const folder of folders) {
    assert.deepEqual((await readdir(new URL('sample-cases/' + folder, root))).sort(), [
      'bank',
      'buyer',
      'seller',
    ]);
    for (const role of ['bank', 'buyer', 'seller']) {
      const prefix = 'sample-cases/' + folder + '/' + role + '/';
      assert.deepEqual(
        (await readdir(new URL(prefix, root))).sort(),
        registry
          .filter((d) => d.path.startsWith(prefix))
          .map((d) => d.filename)
          .sort(),
      );
    }
  }
  assert.equal(registry.length, 49);
  assert.equal(new Set(registry.map((d) => d.sha256)).size, 49);
});

test('initial packages and supplemental evidence actually encode the six intended scenarios', () => {
  const missing = (id) =>
    doc(id, 'lc').requiredTypes.filter((type) => !documents(id, true).some((d) => d.type === type));
  assert.deepEqual(missing('01'), []);
  assert.equal(field(doc('01', 'lc'), 'amount').raw, field(doc('01', 'invoice'), 'amount').raw);
  assert.ok(field(doc('01', 'bl'), 'shipmentDate').raw <= field(doc('01', 'lc'), 'latestShipment').raw);
  assert.deepEqual(missing('02'), ['insurance', 'origin']);
  assert.ok(
    Number(field(doc('03', 'invoice'), 'amount').raw) > Number(field(doc('03', 'lc'), 'amount').raw),
  );
  assert.ok(field(doc('03', 'bl'), 'shipmentDate').raw > field(doc('03', 'lc'), 'latestShipment').raw);
  assert.equal(field(doc('04', 'handwriting'), 'crateMark').uncertain, true);
  for (const type of ['application', 'scan', 'po', 'text']) assert.ok(doc('04', type));
  assert.deepEqual(missing('05'), ['insurance']);
  assert.match(field(doc('05', 'text'), 'body').raw, /verify the effective bank amendment/);
  assert.deepEqual(
    documents('05')
      .filter((d) => d.amendment)
      .map((d) => [d.amendment.status, d.supplementary]),
    [
      ['proposed', true],
      ['effective', true],
    ],
  );
  assert.deepEqual(missing('06'), ['insurance']);
  const amount = field(doc('06', 'invoice'), 'amount');
  assert.equal(amount.raw, '248500');
  assert.equal(amount.mockValue, '258500');
  assert.ok(field(doc('06', 'bl'), 'shipmentDate').raw > field(doc('06', 'lc'), 'latestShipment').raw);
});

test('byte matching survives renaming and a filename collision yields zero mock readings', async () => {
  const real = doc('01', 'invoice');
  const known = await identifyFile(await file(real, 'renamed.bin'));
  const unknown = await identifyFile(new File(['my local file'], real.filename));
  assert.equal(known.fixture.fixtureId, real.fixtureId);
  assert.equal(unknown.fixture, null);
  const c = createCase('C', stamp);
  receive(c, [known, unknown]);
  assert.equal(c.documents.length, 2);
  assert.equal(c.documents[1].readings, undefined);
  assert.equal(c.sources.length, 0);
  assert.equal(c.requirements.length, 0);
  assert.equal(recordReadiness(c, stamp).documentRefs.length, 2);
});

test('shared case tracks submitting party, issuer, duplicates, foreign files and historical versions', async () => {
  const c = createCase('C', stamp);
  const invoice = await identifyFile(await file(doc('02', 'invoice')));
  const lc = await identifyFile(await file(doc('02', 'lc')));
  const foreign = await identifyFile(await file(doc('03', 'invoice')));
  receive(c, [invoice], 'Seller');
  const r1 = recordReadiness(c, stamp);
  assert.equal(r1.lcClauseRefs.length, 0);
  assert.match(receive(c, [invoice, foreign])[0].status, /Duplicate/);
  assert.equal(c.documents.length, 1);
  receive(c, [lc], 'Buyer');
  const old = c.documents[1];
  assert.equal(old.extraction, undefined);
  assert.equal(old.readings, undefined);
  assert.equal(c.sources.length, 0);
  const r2 = recordReadiness(c, stamp);
  assert.equal(old.submittedBy, 'Buyer');
  assert.match(old.issuer, /Bank/);
  assert.ok(r2.lcClauseRefs.length);
  assert.match(receive(c, [foreign], 'Buyer', old)[0].status, /Different trade/);
  assert.equal(c.documents[1], old);
  const unknown = await identifyFile(new File(['an amended file'], 'Issued_LC.pdf'));
  receive(c, [unknown], 'Seller', old);
  assert.equal(c.documents[1].id, old.id);
  assert.equal(c.documents[1].version, 2);
  assert.equal(c.documentHistory[0], old);
  assert.throws(() => removeDocument(c, old, stamp), /changed in another tab/);
  const latest = recordReadiness(c, stamp);
  assert.equal(latest.sourceRefs.length, 0);
  assert.equal(latest.lcClauseRefs.length, 0);
  assert.ok(r2.sourceRefs.length);
  assert.ok(c.sources.some((s) => s.document.id === old.id));
  removeDocument(c, c.documents[1], stamp);
  assert.equal(c.documents.length, 1);
  assert.equal(c.documentHistory.length, 2);
});
