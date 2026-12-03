import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import tradeFiles from '../src/generated/file-fixtures.json' with { type: 'json' };
import bankEvidence from '../src/generated/bank-evidence-fixtures.json' with { type: 'json' };
import policyFiles from '../src/generated/bank-policy-fixtures.json' with { type: 'json' };
import { createCase } from '../src/model.ts';
import { identifyFile, receiveFiles, removeDocument } from '../src/uploads.js';
import { identifyPolicyFile, receiveCasePolicies, activateCasePolicy } from '../src/bankPolicies.ts';
import { recordReadiness } from '../src/engines.ts';

const at = '2026-12-15T11:00:00Z';
const fresh = () => createCase('C-POLICY', at);
const actor = (c) => ({ id: c.analyst.id, role: 'Examiner' });
const blobs = () => {};
const findings = (report, id) => report.examination.rows.find((row) => row.requirement.id === id);
const application = (report, id) => report.rubric.policyApplications.find((app) => app.policyId === id);

async function submit(c, fixtureId) {
  const fixture = [...tradeFiles, ...bankEvidence].find((f) => f.fixtureId === fixtureId);
  const bytes = await readFile(new URL('../' + fixture.path, import.meta.url));
  const file = await identifyFile(new File([bytes], fixture.filename));
  receiveFiles(c, [file], 'Seller', null, at, blobs);
  return c.documents.at(-1);
}

function reviewed(c, id, overrides) {
  const definition = {
    id, name: id + ' instruction', version: '2.1', applicability: 'This presentation',
    instruction: 'Review the additional instruction.', expectedEvidence: 'Referenced source evidence',
    sourceReference: id + ' §1', effect: 'guidance', documentType: '', ...overrides,
  };
  receiveCasePolicies(c, actor(c), [], id + ': ' + definition.instruction, at, blobs);
  activateCasePolicy(c, actor(c), c.bankPolicies.at(-1).key, definition, at);
  return c.bankPolicies.at(-1);
}

test('only applicable approved policy sources enter the plan, including guidance without a target row', async () => {
  const c = fresh();
  reviewed(c, 'CASE-GUIDE', {declaredConflict: 'Check the conflicting wording in § 2 with the examiner.'});
  reviewed(c, 'OTHER-GOODS', {effect: 'document', documentType: 'inspection', goodsMatch: 'Wheat'});
  reviewed(c, 'ALIEN', {documentType: 'invoice'});
  c.bankPolicies.at(-1).caseId = 'OTHER';
  reviewed(c, 'OTHER-ACTOR', {documentType: 'invoice'});
  c.bankPolicies.at(-1).approvedBy = 'different-examiner';
  receiveCasePolicies(c, actor(c), [], 'Pending instruction', at, blobs);
  await submit(c, '01-invoice');
  assert.deepEqual(recordReadiness(c, at).rubric.policyApplications, []);
  await submit(c, '01-lc');
  const report = recordReadiness(c, at);
  assert.deepEqual(report.rubric.policyApplications.map((p) => p.policyId), ['GEN-INV-CURRENCY-01', 'CASE-GUIDE']);
  assert.equal(report.rubric.counts.examinationChecks, 23);
  const guide = application(report, 'CASE-GUIDE');
  assert.deepEqual(guide.rowIds, []);
  assert.deepEqual(guide.conflicts, ['Check the conflicting wording in § 2 with the examiner.']);
  const citedRows = report.rubric.rows.filter((row) => row.sources.Bank.length);
  assert.deepEqual(citedRows.map((r) => r.id), ['doc.invoice.currency']);
  const general = citedRows[0].sources.Bank[0];
  assert.equal(general.policyScope, 'General');
  assert.ok(general.policySource.text.includes(general.policyId));
  assert.equal(findings(report, 'doc.invoice.currency').status, 'Passed');
});

test('activation and real matching certificate bytes create distinct, immutable report outcomes', async () => {
  const c = fresh();
  await submit(c, '01-lc');
  const original = recordReadiness(c, at);
  const fixture = policyFiles.find((file) => file.policy.id === 'HTB-IND-04');
  const bytes = await readFile(new URL('../' + fixture.path, import.meta.url));
  const receipt = await identifyPolicyFile(new File([bytes], 'renamed policy.pdf'));
  receiveCasePolicies(c, actor(c), [receipt], '', at, blobs);
  assert.equal(application(recordReadiness(c, at), fixture.policy.id), undefined);
  activateCasePolicy(c, actor(c), c.bankPolicies[0].key, fixture.policy, at);
  const unsatisfied = recordReadiness(c, at);
  const app = application(unsatisfied, fixture.policy.id);
  assert.deepEqual(app.rowIds, ['bank.doc.independent-inspection']);
  assert.deepEqual([unsatisfied.rubric.counts.requiredDocuments, unsatisfied.rubric.counts.bankRequiredDocuments], [5, 1]);
  assert.equal(unsatisfied.rubric.counts.examinationChecks, 24);
  const result = findings(unsatisfied, app.rowIds[0]);
  assert.equal(result.status, 'Bank Policy Exception');
  assert.deepEqual(result.sources.Global, []);
  assert.deepEqual(result.sources.LC, []);
  assert.equal(result.sources.Bank[0].policyId, fixture.policy.id);
  assert.equal(result.sources.Bank[0].policyScope, 'Case-Specific');
  assert.equal(result.sources.Bank[0].approvedBy, c.analyst.id);
  assert.equal(result.sources.Bank[0].policySource.hash, fixture.sha256);
  assert.equal(result.sources.Bank[0].clause, fixture.policy.sourceReference);
  assert.ok(app.reason.includes('Industrial Hydraulic Pump Assemblies'));
  const unknown = await identifyFile(new File(['unregistered independent inspection'], 'Independent_Inspection_Certificate.pdf'));
  receiveFiles(c, [unknown], 'Seller', null, at, blobs);
  assert.equal(findings(recordReadiness(c, at), app.rowIds[0]).status, 'Bank Policy Exception');
  const certificate = await submit(c, '01-independent-inspection');
  const accepted = recordReadiness(c, at);
  const passed = findings(accepted, app.rowIds[0]);
  assert.equal(passed.status, 'Passed');
  assert.equal(passed.evidence[0].hash, certificate.contentHash);
  assert.deepEqual(passed.evidence[0].document, {id: certificate.id, version: certificate.version});
  assert.equal(recordReadiness(c, at), accepted);
  removeDocument(c, certificate, at);
  assert.equal(findings(recordReadiness(c, at), app.rowIds[0]).status, 'Bank Policy Exception');
  assert.equal(findings(unsatisfied, app.rowIds[0]).status, 'Bank Policy Exception');
  assert.equal(findings(accepted, app.rowIds[0]).status, 'Passed');
  assert.equal(application(original, fixture.policy.id), undefined);
});

test('conflicting Bank field literals preserve the LC result and identify the opposing sources', async () => {
  const c = fresh();
  await submit(c, '01-lc');
  await submit(c, '01-invoice');
  const field = {effect: 'field', documentType: 'invoice', fieldKey: 'currency'};
  reviewed(c, 'USD-POLICY', {...field, expectedValue: 'USD'});
  reviewed(c, 'EUR-POLICY', {...field, expectedValue: 'EUR', declaredConflict: 'Examiner notes a conflict with § 5.'});
  const report = recordReadiness(c, at);
  const eur = application(report, 'EUR-POLICY'), usd = application(report, 'USD-POLICY');
  assert.deepEqual(usd.rowIds, ['doc.invoice.currency']);
  assert.equal(report.rubric.counts.fieldChecks, 19);
  assert.equal(findings(report, usd.rowIds[0]).status, 'Passed');
  const exception = findings(report, eur.rowIds[0]);
  assert.equal(exception.status, 'Bank Policy Exception');
  assert.equal(exception.observed, 'USD');
  assert.equal(exception.expected, 'EUR');
  assert.ok(exception.evidence.some((s) => s.fieldKey === 'currency'));
  assert.ok(eur.conflicts.some((s) => s.includes('Global UCP 600') && s.includes('LC')));
  assert.ok(eur.conflicts.includes('Examiner notes a conflict with § 5.'));
  const pair = eur.conflicts.find((s) => s.includes('USD-POLICY') && s.includes('EUR-POLICY'));
  assert.ok(pair && usd.conflicts.includes(pair));
  const bankRow = report.rubric.rows.find((r) => r.id === eur.rowIds[0]);
  assert.deepEqual(new Set(bankRow.policyConflictSources.map((s) => s.family)), new Set(['Global', 'LC', 'Bank']));
  assert.ok(bankRow.sources.LC.some((s) => s.document && s.anchor === 'currency' && s.role === 'Conflicting source'));
  assert.ok(bankRow.sources.Bank.some((s) => s.policyId === 'USD-POLICY'));
});

test('policy evidence distinguishes an absent prerequisite, an uncertain reading and a missing field', async () => {
  const c = fresh();
  await submit(c, '06-lc');
  const field = {effect: 'field', documentType: 'invoice', fieldKey: 'amount', expectedValue: 'USD 248,500'};
  reviewed(c, 'AMOUNT', field);
  const before = recordReadiness(c, at);
  const id = application(before, 'AMOUNT').rowIds[0];
  assert.equal(findings(before, id), undefined);
  const pending = before.examination.prerequisites.find((row) => row.requirement.id === id);
  assert.ok(pending?.isPrerequisite);
  assert.match(pending.explanation, /source document|invoice/i);
  assert.ok(pending.sources.Bank.some((source) => source.policyId === 'AMOUNT'));
  // A fixed amount below a credit ceiling can satisfy both criteria.
  assert.deepEqual(application(before, 'AMOUNT').conflicts, []);
  await submit(c, '06-invoice');
  const uncertain = recordReadiness(c, at);
  assert.equal(findings(uncertain, id).status, 'Uncertain');
  reviewed(c, 'EXTRA-FIELD', {effect: 'field', documentType: 'invoice', fieldKey: 'inspectionNumber'});
  const report = recordReadiness(c, at);
  const extra = findings(report, application(report, 'EXTRA-FIELD').rowIds[0]);
  assert.equal(extra.status, 'Bank Policy Exception');
  assert.match(extra.observed, /No located inspectionNumber/);
  assert.equal(extra.evidence.length, 1);
});

test('a Bank mandate for an optional LC document keeps one stable check and both source roles', async () => {
  const c = fresh();
  await submit(c, '02-lc');
  reviewed(c, 'PACK', {effect: 'document', documentType: 'packing', expectedEvidence: 'Packing List'});
  const missing = recordReadiness(c, at);
  assert.deepEqual(application(missing, 'PACK').rowIds, ['doc.packing']);
  const packing = missing.rubric.rows.find((r) => r.id === 'doc.packing');
  assert.equal(packing.classification, 'Optional');
  assert.equal(packing.bankRequiredDocument, true);
  assert.equal(findings(missing, packing.id).status, 'Bank Policy Exception');
  assert.ok(packing.sources.LC.some((s) => s.role === 'Lists optional item'));
  assert.ok(packing.sources.Bank.some((s) => s.role === 'Requires documentary evidence'));
  assert.deepEqual([missing.rubric.counts.documentChecks, missing.rubric.counts.fieldChecks, missing.rubric.counts.examinationChecks], [5, 16, 21]);
  const file = await submit(c, '02-packing');
  const supplied = recordReadiness(c, at);
  assert.deepEqual(application(supplied, 'PACK').rowIds, [packing.id]);
  assert.equal(findings(supplied, packing.id).status, 'Passed');
  assert.equal(supplied.rubric.rows.filter((r) => r.group === 'packing' && r.kind === 'Document').length, 1);
  assert.deepEqual([supplied.rubric.counts.documentChecks, supplied.rubric.counts.fieldChecks, supplied.rubric.counts.examinationChecks], [5, 18, 23]);
  for (const report of [missing, supplied])
    assert.deepEqual([report.rubric.counts.requiredDocuments, report.rubric.counts.bankRequiredDocuments], [4, 1]);
  removeDocument(c, file, at);
  assert.equal(findings(recordReadiness(c, at), packing.id).status, 'Bank Policy Exception');
});

test('the application trigger follows reviewed goods on the operative LC and its prior report retains its evidence', async () => {
  const c = fresh();
  const lc = await submit(c, '01-lc');
  const policy = policyFiles.find((file) => file.policy.id === 'HTB-IND-04').policy;
  reviewed(c, policy.id, policy);
  const original = recordReadiness(c, at);
  assert.ok(application(original, policy.id));
  const goods = lc.extraction.fields.find((f) => f.key === 'goods');
  goods.reviewStatus = 'Needs review';
  assert.equal(application(recordReadiness(c, at), policy.id), undefined);
  goods.reviewStatus = 'Reviewed';
  goods.humanCorrectedValue = 'Calibration Kits';
  assert.equal(application(recordReadiness(c, at), policy.id), undefined);
  goods.humanCorrectedValue = 'Industrial Hydraulic Pump Assemblies';
  assert.ok(application(recordReadiness(c, at), policy.id));
  assert.ok(application(original, policy.id));
});

test('an explicit examiner review attaches to the matching check even after its documentary comparison passes', async () => {
  const c = fresh();
  await submit(c, '04-lc');
  await submit(c, '04-quality');
  const baseline = recordReadiness(c, at);
  const fixture = policyFiles.find((file) => file.policy.id === 'HTB-MED-02');
  reviewed(c, fixture.policy.id, fixture.policy);
  const report = recordReadiness(c, at);
  const app = application(report, fixture.policy.id);
  assert.deepEqual(app.rowIds, ['doc.quality']);
  assert.equal(report.rubric.counts.examinationChecks, baseline.rubric.counts.examinationChecks);
  const current = findings(report, 'doc.quality');
  assert.equal(current.status, 'Passed');
  assert.equal(current.policyHumanReview, true);
  assert.equal(findings(baseline, 'doc.quality').policyHumanReview, undefined);
  assert.match(current.sources.Bank[0].text, /batch identifier/);
});
