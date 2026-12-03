import test from 'node:test';
import assert from 'node:assert/strict';
import { createCase, saveSubmission } from '../src/model.ts';
import { checkReadiness, recordReadiness, requirementReadiness } from '../src/engines.ts';
import { stages, caseFileTab, viewFromHash, archivedReportVersion } from '../src/workflow.js';

const at = '2026-11-29T10:00:00.000Z';
const make = () => createCase('LC-TEST', at);

test('three public stages support direct routes and unknown fragments fall back to intake', () => {
  assert.deepEqual(
    stages.map((s) => s.name),
    ['Submit Everything', 'AI Intelligence', 'Interactive Report & Decision'],
  );
  for (const stage of stages) assert.equal(viewFromHash('#' + stage.id), stage);
  assert.equal(viewFromHash('#case-file'), caseFileTab);
  assert.equal(viewFromHash('#file-review/12'), stages[2]);
  assert.equal(archivedReportVersion('#file-review/12'), 12);
  assert.equal(archivedReportVersion('#file-review'), null);
  assert.equal(archivedReportVersion('#file-review/0'), null);
  assert.equal(viewFromHash('#dashboard'), stages[0]);
});
test('each case starts independently with two parties, an examiner and empty evidence', () => {
  const c = make(),
    other = make();
  saveSubmission(c, 'Seller', 'Shipping note', 0, at);
  assert.deepEqual(other.submission, { party: null, note: '' });
  assert.deepEqual(
    c.parties.map((p) => p.role),
    ['Buyer', 'Seller'],
  );
  assert.equal(c.history.at(-1).actorId, c.analyst.id);
});
test('all four readiness engines leave an unsupported documentary basis undetermined', () => {
  const c = make();
  saveSubmission(c, 'Buyer', 'Insurance is required', 0, at);
  const steps = checkReadiness(c);
  assert.deepEqual(
    steps.map((s) => s.engine),
    [
      'Requirement Intelligence',
      'Extraction Intelligence',
      'Gap & Discrepancy Intelligence',
      'Explainable Intelligence',
    ],
  );
  assert.match(steps[0].output, /awaits a sourced letter of credit/);
  assert.equal(c.requirements.length + c.findings.length + c.decisions.length, 0);
});
test('a clause without its received document version cannot establish the LC basis', () => {
  const c = make();
  c.sources.push({
    id: 's1',
    version: 1,
    family: 'LC',
    clause: 'A',
    text: 'Demo',
    document: { id: 'd1', version: 2 },
    locator: 'Page 1',
  });
  c.documents.push({ id: 'd1', version: 1, kind: 'LC' });
  assert.match(requirementReadiness(c).output, /awaits/);
  c.documents[0].version = 2;
  assert.match(requirementReadiness(c).output, /1 linked LC clause/);
  const snapshot = recordReadiness(c, at);
  assert.deepEqual(snapshot.lcClauseRefs, [{ id: 's1', version: 1 }]);
  c.documents[0].kind = 'Invoice';
  assert.match(requirementReadiness(c).output, /awaits/);
});
test('edits and readiness retries are idempotent and previous reports keep their submission', () => {
  const c = make();
  saveSubmission(c, 'Buyer', ' First ', 0, at);
  saveSubmission(c, 'Buyer', 'First', 0, at);
  const old = recordReadiness(c, at);
  assert.equal(recordReadiness(c, at), old);
  saveSubmission(c, 'Seller', 'Second', 1, at);
  const current = recordReadiness(c, at);
  assert.equal(old.submission.note, 'First');
  assert.equal(current.version, 2);
  assert.equal(current.revision, 2);
  assert.deepEqual(
    c.history.map((e) => e.sequence),
    [1, 2, 3, 4, 5],
  );
  assert.deepEqual(c.history.at(-1).report, { id: current.id, version: 2 });
});
test('stale conflicting edits and invalid submission data leave the case untouched', () => {
  const c = make();
  saveSubmission(c, 'Seller', 'First edit', 0, at);
  const snapshot = structuredClone(c);
  for (const [party, note, revision] of [
    ['Buyer', 'Stale edit', 0],
    ['Other', 'x', 1],
    ['Buyer', 'a'.repeat(501), 1],
  ]) {
    assert.throws(() => saveSubmission(c, party, note, revision, at));
  }
  assert.deepEqual(c, snapshot);
});
