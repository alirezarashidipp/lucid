import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import registry from '../src/generated/file-fixtures.json' with { type: 'json' };
import { createCase } from '../src/model.ts';
import { identifyFile, receiveFiles, removeDocument } from '../src/uploads.js';
import { recordReadiness, reportIsCurrent } from '../src/engines.ts';
import { allStatuses, exportSnapshot, withRecordedReview } from '../src/explainableIntelligence.ts';
import { invoiceExcess } from '../src/invoiceExcess.ts';
import { findingCauses, confirmationLinks } from '../src/findingPresentation.ts';
import { publicationSections } from '../src/reportPublication.js';

const at = '2026-12-15T11:00:00.000Z';
const later = '2026-12-15T11:10:00.000Z';
async function add(c, ids, time = at) {
  const items = await Promise.all(
    ids.map(async (id) => {
      const f = registry.find((f) => f.fixtureId === id);
      const bytes = await readFile(new URL('../' + f.path, import.meta.url));
      return identifyFile(new File([bytes], f.filename));
    }),
  );
  receiveFiles(c, items, 'Seller', null, time, () => {});
}
async function transaction(prefix, ids) {
  const c = createCase('REPORT-' + prefix, at);
  await add(
    c,
    ids ??
      registry
        .filter((f) => f.fixtureId.startsWith(prefix + '-') && !f.supplementary)
        .map((f) => f.fixtureId),
  );
  return c;
}
const find = (r, id) => {
  const row = r.examination.rows.find((f) => f.requirement.id === id);
  assert.ok(row, id);
  return row;
};
const prerequisite = (report, id) => {
  assert.ok(!report.examination.rows.some((row) => row.requirement.id === id), id + ' appeared as a finding');
  const pending = report.examination.prerequisites.find((row) => row.requirement.id === id);
  assert.ok(pending?.isPrerequisite, id);
  assert.equal(pending.status, undefined);
  return pending;
};
const stages = (f) => f.replay.map((s) => s.stage);
test('an apparent invoice excess requires comparable currencies and the cited file version', async () => {
  const report = recordReadiness(await transaction('06'), at);
  const finding = find(report, 'doc.invoice.amount');
  assert.equal(invoiceExcess(finding, report), 'USD 9,500');
  const invoice = report.extraction.documents.find((d) => d.fixtureId === '06-invoice');
  const currency = invoice.fields.find((f) => f.key === 'currency');
  currency.reviewStatus = 'Needs review';
  assert.equal(invoiceExcess(finding, report), null);
  Object.assign(currency, { reviewStatus: 'Reviewed', humanCorrectedValue: 'EUR' });
  assert.equal(invoiceExcess(finding, report), null);
  currency.humanCorrectedValue = 'USD';
  invoice.document.version++;
  assert.equal(invoiceExcess(finding, report), null);
});
const matrix = [
  [[23, 0, 0, 0, 0, 0], 3],
  [[17, 2, 0, 0, 0, 0], 7],
  [[17, 0, 3, 0, 0, 0], 3],
  [[23, 0, 0, 1, 0, 0], 3],
  [[17, 1, 0, 0, 0, 0], 5],
  [[18, 1, 1, 1, 0, 0], 7],
];
for (const [i, [counts, prerequisiteCount]] of matrix.entries()) {
  const prefix = '0' + (i + 1);
  test(
    'sample ' +
      prefix +
      ' reconciles every count, source and evidence pointer against the uploaded files',
    async () => {
      const c = await transaction(prefix);
      const report = recordReadiness(c, at);
      const e = report.examination;
      assert.deepEqual(
        allStatuses.map((s) => e.counts[s]),
        counts,
      );
      assert.ok(!Object.hasOwn(e.counts, 'Not Evaluated'));
      assert.equal(e.prerequisites.length, prerequisiteCount);
      assert.equal(e.rows.length + e.prerequisites.length, report.rubric.rows.length);
      const checkIds = [...e.rows, ...e.prerequisites].map((row) => row.requirement.id).sort();
      assert.deepEqual(checkIds, report.rubric.rows.map((row) => row.id).sort());
      assert.deepEqual(
        report.findingRefs,
        e.rows.map(({ id, version }) => ({ id, version })),
      );
      for (const status of allStatuses)
        assert.equal(e.counts[status], e.rows.filter((r) => r.status === status).length);
      for (const f of e.rows) {
        assert.deepEqual(Object.keys(f.sources), ['Global', 'LC', 'Bank']);
        assert.ok(Object.values(f.sources).some((list) => list.length));
        assert.ok(Object.values(f.answers).every((v) => v && !v.includes('undefined')));
        assert.deepEqual(Object.keys(f.answers), ['what', 'where', 'why', 'whatIf', 'next']);
        for (const cite of f.sources.LC) {
          const src = report.extraction.documents.find(
            (d) =>
              d.document.id === cite.document.id &&
              d.document.version === cite.document.version &&
              d.hash === cite.hash,
          );
          const field = src.fields.find((f) => f.key === cite.anchor);
          assert.equal(field.extractedValue, cite.text);
          assert.equal(field.location.page, cite.page);
        }
        for (const proof of f.evidence) {
          const src = report.extraction.documents.find(
            (d) =>
              d.document.id === proof.document.id &&
              d.document.version === proof.document.version &&
              d.hash === proof.hash,
          );
          assert.ok(src);
          if (proof.fieldKey) {
            const field = src.fields.find((f) => f.key === proof.fieldKey);
            assert.equal(field.printedValue, proof.printed);
            assert.equal(field.extractedValue, proof.read);
            assert.deepEqual(field.location, proof.location);
          }
        }
        for (const step of f.replay) assert.ok(step.refs.length && Number.isFinite(Date.parse(step.at)));
        assert.ok(!stages(f).includes('Human Review'));
      }
    },
  );
}
test('invoice and shipment differences explain the exact term and observed evidence', async () => {
  const c = await transaction('03');
  const r = recordReadiness(c, at),
    invoice = find(r, 'doc.invoice.amount'),
    ship = find(r, 'doc.bl.shipmentDate');
  assert.match(invoice.answers.why, /USD 5,000/);
  assert.match(invoice.answers.whatIf, /205,500/);
  assert.match(ship.answers.why, /4 calendar day/);
  assert.match(ship.answers.whatIf, /05 December/);
  assert.equal(ship.cause.state, 'possible');
  assert.deepEqual(stages(ship), [
    'Document',
    'Extraction',
    'Requirement',
    'Rule Evaluation',
    'Finding',
  ]);
});
test('a missing document produces a finding and its dependent coverage remains a decision prerequisite until supplied', async () => {
  const c = await transaction('02');
  const old = recordReadiness(c, at),
    original = JSON.stringify(old);
  assert.equal(find(old, 'doc.insurance').status, 'Missing');
  assert.deepEqual(stages(find(old, 'doc.insurance')), ['Requirement', 'Rule Evaluation', 'Finding']);
  const coverage = prerequisite(old, 'doc.insurance.coverage');
  assert.match(coverage.explanation, /parent document|Insurance Certificate/i);
  assert.ok(!stages(coverage).includes('Rule Evaluation'));
  await add(c, ['02-insurance'], later);
  const updated = recordReadiness(c, later);
  assert.equal(find(updated, 'doc.insurance.coverage').status, 'Passed');
  assert.equal(updated.version, old.version + 1);
  assert.equal(recordReadiness(c, later), updated);
  assert.equal(JSON.stringify(c.reports[0]), original);
  const exported = exportSnapshot(old);
  exported.report.examination.rows.length = 0;
  assert.equal(JSON.stringify(old), original);
});
test('ambiguous handwriting and the known wrong reading retain source and hypothesis', async () => {
  const multi = recordReadiness(await transaction('04'), at).examination.rows.find(
    (f) => f.status === 'Uncertain',
  );
  assert.equal(multi.evidence[0].fieldKey, 'crateMark');
  assert.equal(multi.cause.state, 'possible');
  const c = await transaction('06'),
    r = recordReadiness(c, at);
  const wrong = find(r, 'doc.invoice.amount');
  assert.equal(wrong.status, 'Uncertain');
  assert.match(wrong.evidence[0].printed, /248,500/);
  assert.match(wrong.evidence[0].read, /258500/);
  assert.equal(find(r, 'doc.bl.shipmentDate').status, 'Discrepancy');
});
test('unknown files and absent credit do not imply documentary obligations; effective amendment changes applicability', async () => {
  const c = await transaction('05', ['05-invoice']);
  let r = recordReadiness(c, at);
  assert.equal(r.examination.trade.credit, null);
  assert.deepEqual(r.examination.rows, []);
  assert.equal(r.rubric.counts.examinationChecks, 0);
  await add(c, ['05-lc', '05-amendment-proposed']);
  assert.equal(find(recordReadiness(c, at), 'doc.insurance').status, 'Missing');
  await add(c, ['05-amendment-effective']);
  r = recordReadiness(c, at);
  assert.equal(find(r, 'doc.insurance').status, 'Not Applicable');
  assert.ok(r.examination.counts['Not Applicable'] > 0);
  assert.ok(find(r, 'doc.insurance').sources.LC.some((s) => s.role === 'Removes obligation'));
  const lone = await transaction('02', ['02-lc']);
  const unknown = await identifyFile(new File(['unregistered'], 'invoice.pdf'));
  receiveFiles(lone, [unknown], 'Buyer', null, at, () => {});
  const possible = find(recordReadiness(lone, at), 'doc.invoice');
  assert.equal(possible.status, 'Uncertain');
  assert.equal(possible.evidence.length, 1);
  assert.equal(stages(possible).includes('Extraction'), false);
});
test('a stored receipt-based result cannot supply the formal presentation date', async () => {
  const c = await transaction('01');
  const initial = recordReadiness(c, at);
  const [invoice] = c.documents.filter((doc) => doc.fixtureId === '01-invoice');
  for (const id of ['check.expiry', 'check.presentationDays']) {
    c.findings.push({
      id, version: 1, submissionRevision: c.revision, requirement: prerequisite(initial, id).requirement,
      status: 'Passed', observed: invoice.receivedAt, explanation: 'Date from the upload receipt.',
      evidence: [{ document: { id: invoice.id, version: invoice.version }, locator: 'Upload receipt' }],
    });
  }
  const current = recordReadiness(c, later);
  for (const id of ['check.expiry', 'check.presentationDays']) {
    const pending = prerequisite(current, id);
    assert.match(pending.explanation, /presentation date/i);
    assert.equal(pending.recordedFinding, undefined);
  }
});

test('versioned upstream finding is reused only for its own evidence and submission', async () => {
  const c = await transaction('03'),
    r = recordReadiness(c, at);
  const row = find(r, 'doc.invoice.amount'),
    print = row.evidence[0];
  c.findings.push({
    id: 'compared',
    version: 1,
    submissionRevision: c.revision,
    requirement: row.requirement,
    status: 'Uncertain',
    observed: 'Amount pending independent confirmation',
    explanation: 'Recorded amount review.',
    evidence: [{ document: print.document, locator: print.fieldKey }],
    cause: {
      state: 'confirmed',
      text: 'Issuer confirmed a transcription error.',
      actorId: c.analyst.id,
      confirmedAt: at,
      evidence: [{ document: print.document, locator: print.fieldKey }],
    },
  });
  assert.equal(reportIsCurrent(c), false);
  const second = recordReadiness(c, later);
  const imported = find(second, 'doc.invoice.amount');
  assert.deepEqual(imported.recordedFinding, { id: 'compared', version: 1 });
  assert.equal(imported.cause.state, 'confirmed');
  assert.equal(imported.issueType, 'Uncertain evidence');
  assert.equal(imported.confirmedRootCause.actorId, c.analyst.id);
  assert.equal(imported.confirmedRootCause.evidence[0].hash, print.hash);
  assert.equal(confirmationLinks(second, imported.confirmedRootCause.evidence[0])[0].fieldKey, print.fieldKey);
  const legacy = { ...imported };
  delete legacy.confirmedRootCause;
  assert.deepEqual(findingCauses(second, legacy).confirmed, imported.confirmedRootCause);
  const publication = publicationSections(second).flatMap((section) => section.lines);
  assert.ok(publication.includes('Confirmed root cause · Issuer confirmed a transcription error.'));
  assert.ok(publication.some((line) => line.startsWith('Confirmation evidence · ' + print.name)));
  assert.deepEqual(stages(imported), ['Document', 'Extraction', 'Requirement', 'Finding']);
  c.decisions.push({
    id: 'dec1',
    scope: 'Document examination',
    actorId: 'analyst',
    outcome: 'Hold',
    reason: 'Clarification requested',
    report: { id: r.id, version: r.version },
    decidedAt: later,
  });
  const annotated = withRecordedReview(r, c.decisions);
  const review = find(annotated, 'doc.invoice.amount').replay.at(-1);
  assert.equal(review.stage, 'Human Review');
  assert.equal(review.at, later);
  assert.match(review.detail, /Clarification requested/);
  assert.deepEqual(exportSnapshot(annotated).report.examination.reviews, c.decisions);
  assert.equal(find(r, 'doc.invoice.amount').replay.at(-1).stage, 'Finding');
  assert.equal(withRecordedReview(second, c.decisions), second);
  removeDocument(
    c,
    c.documents.find((d) => d.id === print.document.id),
    later,
  );
  const next = prerequisite(recordReadiness(c, later), 'doc.invoice.amount');
  assert.ok(!next.recordedFinding && !stages(next).includes('Human Review'));
});
