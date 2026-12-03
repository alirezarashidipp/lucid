import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import registry from '../src/generated/file-fixtures.json' with { type: 'json' };
import { createCase } from '../src/model.ts';
import { identifyFile, receiveFiles, removeDocument } from '../src/uploads.js';
import { buildRubric, resolveCondition, syncRubric } from '../src/requirementIntelligence.ts';
import { recordReadiness, reportIsCurrent } from '../src/engines.ts';
import { acceptanceBarriers } from '../src/humanReview.js';
import { syncExtractions } from '../src/extractionIntelligence.ts';
import { transactionStory } from '../src/transactionStory.ts';

const at = '2026-12-15T11:00:00Z';
const fresh = () => createCase('EX-TEST', at);
async function submit(c, id, name) {
  const fixture = registry.find((f) => f.fixtureId === id);
  const bytes = await readFile(new URL('../' + fixture.path, import.meta.url));
  const item = await identifyFile(new File([bytes], name ?? fixture.filename));
  receiveFiles(c, [item], 'Seller', null, at, () => {});
  syncExtractions(c, at);
  return c.documents.at(-1);
}
function row(r, id) {
  const item = r.rows.find((x) => x.id === id);
  assert.ok(item, id);
  return item;
}

test('opening a saved desk-policy rubric appends one current report and preserves its original audit', async () => {
  const c = fresh();
  await submit(c, '01-lc');
  const previous = recordReadiness(c, at);
  const legacy = c.rubric;
  legacy.ruleVersions.engine = '1.1';
  legacy.signature = JSON.stringify(['previous rubric', legacy.ruleVersions]);
  legacy.counts = { requiredDocuments: 5, expectedFields: 18, plannedControls: 28, bankControls: 2 };
  const template = row(legacy, 'check.consistency');
  for (const [id, label] of [['bank.basis', 'Record operative basis'], ['bank.amount', 'Second monetary review']]) {
    legacy.rows.push({ ...template, id, label, kind: 'Bank control', group: 'internal' });
  }
  const request = { id: 'old-request', kind: 'Request Further Information', requirement: { id: 'bank.amount', version: 1 }, reason: 'Awaiting second review.' };
  c.reviewEvents = [request];
  previous.rubric = structuredClone(legacy);
  previous.reviewEvents = structuredClone(c.reviewEvents);
  const saved = structuredClone(previous);
  assert.equal(reportIsCurrent(c), false);
  assert.ok(acceptanceBarriers(previous).some((item) => item.event?.id === request.id));
  const current = recordReadiness(c, at);
  assert.equal(current.version, previous.version + 1);
  assert.equal(current.rubric.counts.examinationChecks, 23);
  assert.ok(current.examination.rows.every((finding) => finding.kind !== 'Bank control'));
  assert.ok(acceptanceBarriers(current).every((item) => item.event?.id !== request.id));
  assert.deepEqual(c.reviewEvents, [request]);
  assert.deepEqual(c.rubricHistory.at(-1), saved.rubric);
  assert.deepEqual(c.reports[0], saved);
  assert.equal(reportIsCurrent(c), true);
  assert.equal(recordReadiness(c, at), current);
  assert.equal(c.reports.length, 2);
});

test('the transaction story distinguishes a purchase order, credit deadline, invoice date and documented shipment', async () => {
  const c = fresh();
  const story = () => transactionStory(c, buildRubric(c));
  const po = await submit(c, '01-po');
  assert.match(story().parts[0].text, /On 2 November 2026, Alderbrook Industrial Supplies Ltd ordered 500 units.*from Nordwerk Maschinenbau GmbH for USD 248,500/);
  removeDocument(c, po, at);
  const credit = await submit(c, '01-lc');
  const planned = story().parts[0].text;
  assert.match(planned, /issued on 23 November 2026 for USD 248,500/);
  assert.match(planned, /calls for shipment from Hamburg, Germany to Felixstowe, United Kingdom by 5 December 2026/);
  assert.match(planned, /supply of 500 units of Industrial Hydraulic Pump Assemblies by Nordwerk Maschinenbau GmbH to Alderbrook Industrial Supplies Ltd/);
  assert.doesNotMatch(planned, /invoiced|ordered|records shipment|2 December 2026/);
  const invoice = await submit(c, '01-invoice', 'Received from counterparty.pdf');
  const bill = await submit(c, '01-bl');
  const full = story().parts;
  assert.deepEqual(full.map((p) => p.doc), [invoice, credit, bill]);
  assert.match(full[0].text, /On 2 December 2026, Nordwerk Maschinenbau GmbH invoiced Alderbrook Industrial Supplies Ltd for 500 units.*totalling USD 248,500/);
  assert.match(full[2].text, /records shipment from Hamburg, Germany to Felixstowe, United Kingdom on 3 December 2026/);
  const returnedOrder = await submit(c, '01-po');
  const linkedOrder = story().parts.find((p) => p.doc.id === returnedOrder.id);
  assert.match(linkedOrder.text, /purchase order PO-26-0118, dated 2 November 2026/);
  removeDocument(c, returnedOrder, at);
  removeDocument(c, bill, at);
  assert.equal(story().parts.length, 2);
  assert.doesNotMatch(story().parts.map((p) => p.text).join(' '), /on 3 December|records shipment/);
  removeDocument(c, credit, at);
  assert.deepEqual(story().parts.map((p) => p.doc.name), ['Received from counterparty.pdf']);
  assert.doesNotMatch(story().parts[0].text, /23 November|shipment by|5 December/);
});

test('trade narration excludes unsupported evidence, conflicting trade references and unverified credit terms', async () => {
  const c = fresh();
  const unknown = await identifyFile(new File(['unregistered'], 'Alderbrook sale 31 Dec 2026.pdf'));
  receiveFiles(c, [unknown], 'Buyer', null, at, () => {});
  c.submission.note = 'Sold the goods yesterday';
  syncExtractions(c, at);
  const story = () => transactionStory(c, buildRubric(c));
  assert.deepEqual(story().parts, []);
  assert.match(story().message, /No readable transaction details/);
  const lc = await submit(c, '04-lc');
  const possibleAmendment = await identifyFile(new File(['unknown change'], 'amendment.pdf'));
  receiveFiles(c, [possibleAmendment], 'Bank', null, at, () => {});
  assert.deepEqual(story().parts, []);
  assert.match(story().message, /operative credit terms are awaiting review/);
  const air = await submit(c, '04-awb');
  assert.deepEqual(story().parts.map((p) => p.doc.id), [air.id]);
  assert.match(story().parts[0].text, /air dispatch from Paris CDG, France to London Heathrow, United Kingdom on 3 December 2026/);
  const destination = air.extraction.fields.find((field) => field.key === 'portDischarge');
  destination.reviewStatus = 'Needs review';
  assert.doesNotMatch(story().parts[0].text, /London Heathrow/);
  const other = fresh();
  c.documents.push(await submit(other, '03-invoice'));
  assert.deepEqual(story().parts, []);
  assert.match(story().message, /conflicting trades/);
  c.documents.pop();
  removeDocument(c, lc, at);
  air.version++;
  assert.deepEqual(story().parts, []);
});

test('the narrative attributes differing amounts and dates to the individual documents, and can use a supporting document alone', async () => {
  const c = fresh();
  const packing = await submit(c, '03-packing');
  assert.match(transactionStory(c, buildRubric(c)).parts[0].text, /packing list records 500 units of Precision Gear Drive Modules/);
  removeDocument(c, packing, at);
  await submit(c, '03-lc');
  await submit(c, '03-invoice');
  await submit(c, '03-bl');
  const [invoice, credit, shipment] = transactionStory(c, buildRubric(c)).parts;
  assert.match(invoice.text, /totalling USD 210,500/);
  assert.match(credit.text, /for USD 205,500 and calls for shipment by 5 December 2026/);
  assert.match(shipment.text, /on 9 December 2026/);
});
test('actual uploaded sea and air credits produce distinct schedules, fields and counts', async () => {
  const sea = fresh(),
    air = fresh();
  await submit(sea, '02-lc');
  await submit(air, '04-lc', 'renamed.bin');
  const a = buildRubric(sea),
    b = buildRubric(air);
  assert.deepEqual(a.counts, {
    requiredDocuments: 4,
    expectedFields: 16,
    documentChecks: 4,
    fieldChecks: 16,
    consistencyAndTimingChecks: 3,
    examinationChecks: 20,
  });
  assert.deepEqual(b.counts, {
    requiredDocuments: 5,
    expectedFields: 19,
    documentChecks: 5,
    fieldChecks: 19,
    consistencyAndTimingChecks: 3,
    examinationChecks: 24,
  });
  assert.deepEqual(
    b.rows.filter((r) => r.kind === 'Document').map((r) => r.group),
    ['invoice', 'awb', 'quality', 'inspection', 'handwriting'],
  );
  assert.equal(row(a, 'doc.bl.shipmentDate').expected, '05 December 2026');
  assert.equal(
    row(a, 'doc.insurance.coverage').expected,
    'At least 110% of the presented invoice value',
  );
  assert.equal(row(b, 'doc.awb.flight').expected.includes('no fixed literal'), true);
  assert.ok(!b.rows.some((r) => r.group === 'insurance'));
  assert.equal(row(a, 'doc.packing').classification, 'Optional');
  assert.equal(row(a, 'doc.packing').applicability, 'If presented');
  await submit(sea, '02-packing');
  const provided = buildRubric(sea);
  assert.deepEqual(provided.counts, {
    requiredDocuments: 4,
    expectedFields: 18,
    documentChecks: 5,
    fieldChecks: 18,
    consistencyAndTimingChecks: 3,
    examinationChecks: 23,
  });
});
test('all rows have traceable columns, independent catalogue versions and planning criteria', async () => {
  const c = fresh();
  const credit = await submit(c, '03-lc');
  const r = buildRubric(c);
  for (const item of r.rows) {
    assert.deepEqual(Object.keys(item.sources), ['Global', 'LC', 'Bank']);
    assert.ok(item.criterion && item.expected && item.evidence);
    assert.ok(Array.isArray(item.blockers) && item.prerequisites.length);
    for (const [family, sources] of Object.entries(item.sources))
      for (const s of sources) {
        assert.equal(s.family, family);
        assert.ok(s.edition && s.role && s.reason && s.text && s.clause && s.version > 0);
        if (family === 'LC') {
          assert.equal(s.hash, credit.contentHash);
          assert.equal(s.document.id, credit.id);
          assert.ok(s.anchor && s.page);
        }
      }
  }
  const quantity = row(r, 'doc.packing');
  assert.equal(quantity.classification, 'Conditional');
  assert.equal(quantity.applicability, 'Applicable');
  assert.ok(quantity.sources.LC.some((s) => s.anchor === 'quantity' && s.text === '500'));
  assert.match(
    row(r, 'doc.invoice.currency')
      .sources.Global.map((s) => s.clause)
      .join(' '),
    /ISBP 821 · C7/,
  );
  assert.equal(r.ruleVersions.bank, '1.1');
  assert.ok(r.rows.every((item) => !['bank.basis', 'bank.amount'].includes(item.id)));
  assert.equal(row(r, 'check.consistency').sources.Global[0].role, 'Defines comparison');
  assert.ok(r.rows.filter((r) => r.kind === 'Document').every((r) => !r.sources.Bank.length));
  assert.equal(c.findings.length, 0);
});
test('the quantity clause is strict at its boundary and illegible terms need review', () => {
  const test = registry
    .find((f) => f.fixtureId === '03-lc')
    .requirementSpecs.find((s) => s.type === 'packing').conditionTest;
  assert.equal(resolveCondition(test, '400'), 'Not applicable');
  assert.equal(resolveCondition(test, '401'), 'Applicable');
  for (const raw of [undefined, ' ', '4?1']) assert.equal(resolveCondition(test, raw), 'Needs review');
});
test('a changed file cannot establish scope using a remembered fixture identity or filename', async () => {
  const c = fresh();
  const original = await submit(c, '02-lc');
  c.documentHistory = [structuredClone(original)];
  original.contentHash = 'changed-bytes';
  original.kind = 'Unverified';
  original.name = 'replacement.pdf';
  original.version++;
  const plan = buildRubric(c);
  assert.equal(plan.state, 'Needs review');
  assert.equal(plan.counts.requiredDocuments, null);
  assert.match(plan.reason, /replacement.pdf/);
  assert.deepEqual(plan.basis, []);
});
test('invoice, manual assertion, cargo evidence and an amendment alone cannot establish documentary obligations', async () => {
  const c = fresh();
  c.submission.note = 'Insurance is mandatory for this cargo.';
  await submit(c, '04-awb');
  await submit(c, '04-invoice');
  let plan = buildRubric(c);
  assert.equal(plan.state, 'Undetermined');
  assert.equal(plan.counts.requiredDocuments, null);
  assert.deepEqual(plan.rows, []);
  assert.equal(plan.counts.examinationChecks, 0);
  const noCredit = fresh();
  await submit(noCredit, '05-amendment-effective');
  plan = buildRubric(noCredit);
  assert.equal(plan.state, 'Needs review');
  assert.equal(plan.rows.filter((r) => r.kind === 'Document').length, 0);
});
test('unverified possible amendments and conflicting credits suspend documentary certainty', async () => {
  const c = fresh();
  await submit(c, '02-lc');
  const unknown = await identifyFile(new File(['not registered'], '01-amendment.pdf'));
  receiveFiles(c, [unknown], 'Buyer', null, at, () => {});
  let plan = buildRubric(c);
  assert.equal(plan.state, 'Needs review');
  assert.equal(plan.counts.expectedFields, null);
  assert.equal(plan.rows.length, 0);
  removeDocument(c, c.documents.at(-1), at);
  const other = fresh();
  await submit(other, '04-lc');
  c.documents.push(other.documents[0]);
  plan = buildRubric(c);
  assert.equal(plan.state, 'Needs review');
  assert.match(plan.reason, /Multiple/);
});
test('only an active effective amendment changes the plan; prior reports preserve sources and applicability', async () => {
  const c = fresh();
  const credit = await submit(c, '05-lc');
  const original = recordReadiness(c, at);
  await submit(c, '05-amendment-proposed');
  const proposal = recordReadiness(c, at);
  assert.equal(proposal.rubric.counts.requiredDocuments, 4);
  assert.match(proposal.rubric.notes.join(' '), /proposal/);
  assert.ok(proposal.rubric.basis.some((s) => s.anchor === 'change' && s.role === 'Proposes change'));
  assert.equal(proposal.rubric.generatedAt, at);
  assert.equal(proposal.rubric.caseRevision, c.revision);
  const am = await submit(c, '05-amendment-effective');
  const effective = recordReadiness(c, at);
  const insurance = row(effective.rubric, 'doc.insurance');
  assert.deepEqual(effective.rubric.counts, {
    requiredDocuments: 3,
    expectedFields: 14,
    documentChecks: 3,
    fieldChecks: 14,
    consistencyAndTimingChecks: 3,
    examinationChecks: 17,
  });
  assert.equal(insurance.applicability, 'Not applicable');
  assert.deepEqual(row(effective.rubric, 'doc.insurance.coverage').blockers, []);
  assert.deepEqual(new Set(insurance.sources.LC.map((s) => s.document.id)), new Set([credit.id, am.id]));
  assert.equal(recordReadiness(c, at), effective);
  removeDocument(c, am, at);
  const restored = recordReadiness(c, at);
  assert.equal(row(restored.rubric, 'doc.insurance').applicability, 'Applicable');
  assert.equal(row(effective.rubric, 'doc.insurance').applicability, 'Not applicable');
  assert.equal(row(original.rubric, 'doc.insurance').applicability, 'Applicable');
  assert.equal(c.rubricHistory.length, 3);
});
test('legacy reports remain intact when a saved case acquires its first phase 03 rubric', async () => {
  const c = fresh();
  await submit(c, '01-lc');
  const old = recordReadiness(c, at);
  delete old.rubric;
  delete c.rubric;
  assert.ok(syncRubric(c));
  const updated = recordReadiness(c, at);
  assert.equal(c.reports.length, 2);
  assert.equal(c.reports[0].rubric, undefined);
  assert.equal(updated.rubric.version, 1);
  assert.equal(c.requirements.length, 5);
});
