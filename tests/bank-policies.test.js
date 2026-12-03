import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { zipSync } from 'fflate';
import policies from '../src/generated/bank-policy-fixtures.json' with { type: 'json' };
import trade from '../src/generated/file-fixtures.json' with { type: 'json' };
import { createCase } from '../src/model.ts';
import { identifyPolicyFile, receiveCasePolicies, activateCasePolicy } from '../src/bankPolicies.ts';
import { identifyFile, receiveFiles } from '../src/uploads.js';
import { recordReadiness, reportIsCurrent } from '../src/engines.ts';
import { assignedExaminer, acceptanceBarriers, applyReview } from '../src/humanReview.js';
import { exportSnapshot } from '../src/explainableIntelligence.ts';
import { publicationSections } from '../src/reportPublication.js';

const at = '2026-12-01T10:00:00Z';
const later = '2026-12-02T10:00:00Z';
const last = (c) => c.reports.at(-1);
const discard = () => {};
async function original(entry, name = entry.path.split('/').at(-1)) {
  return new File([await readFile(new URL('../' + entry.path, import.meta.url))], name);
}
async function addTrade(c, ids) {
  for (const id of ids) {
    const entry = trade.find((e) => e.fixtureId === id);
    const receipt = await identifyFile(await original(entry));
    receiveFiles(c, [receipt], entry.type === 'lc' ? 'Bank' : 'Seller', null, at, discard);
  }
  return recordReadiness(c, at);
}

test('policy receipts isolate original bytes, deduplicate renamed copies and enforce assigned examiner authority', async () => {
  const c = createCase('INTAKE', at);
  const actor = assignedExaminer(c);
  const other = { ...actor, id: 'another-examiner' };
  const source = policies.find((entry) => entry.policy.id === 'HTB-IND-04');
  const item = await identifyPolicyFile(await original(source, 'management-copy.bin'));
  assert.equal(item.hash, source.sha256);
  assert.equal(item.definition.id, source.policy.id);
  assert.throws(() => receiveCasePolicies(c, other, [item], '', at, discard), /assigned examiner/);
  const stored = new Map();
  const initialRevision = c.revision;
  assert.equal(receiveCasePolicies(c, actor, [item, item], '', at, (hash, blob) => stored.set(hash, blob)), 1);
  assert.deepEqual(new Uint8Array(await stored.get(item.hash).arrayBuffer()), new Uint8Array(await item.file.arrayBuffer()));
  assert.equal(c.bankPolicies[0].sourceDocument.name, 'management-copy.bin');
  assert.equal(c.documents.length, 0);
  assert.equal(c.revision, initialRevision);
  assert.equal(c.history.at(-1).policyId, source.policy.id);
  assert.equal(c.history.at(-1).actorId, actor.id);
  assert.equal(c.bankPolicies[0].approvalStatus, 'Pending Review');
  const key = c.bankPolicies[0].key;
  assert.throws(() => activateCasePolicy(c, other, key, item.definition, later), /assigned examiner/);
  assert.throws(() => activateCasePolicy(createCase('OTHER', at), actor, key, item.definition, later), /from this case/);
  activateCasePolicy(c, actor, key, { ...item.definition, instruction: 'Replace printed instruction' }, later);
  assert.equal(c.bankPolicies[0].instruction, source.policy.instruction);
  assert.equal(c.bankPolicies[0].approvedBy, actor.id);
  assert.equal(c.bankPolicies[0].approvedAt, later);
  assert.throws(() => activateCasePolicy(c, actor, key, item.definition, later), /pending policy/);
  const tradeIntake = receiveFiles(c, [await identifyFile(item.file)], 'Bank', null, later, discard);
  assert.match(tradeIntake[0].status, /policy|policies/i);
  assert.equal(c.documents.length, 0);
  await assert.rejects(identifyPolicyFile(await original(trade.find((f) => f.fixtureId === '01-lc'))), /trade document/i);
});

test('unknown policy formats and free text need a manual definition and never import executable policy terms from JSON', async () => {
  const c = createCase('MANUAL', at);
  const actor = assignedExaminer(c);
  const baseReport = await addTrade(c, ['01-lc']);
  const bytes = '{"approvalStatus":"Active","id":"BANK-X","documentType":"invoice"}';
  const item = await identifyPolicyFile(new File([bytes], 'unknown.json'));
  assert.equal(item.definition, null);
  const written = '  Examiner requests an additional review of the invoice.  ';
  assert.equal(receiveCasePolicies(c, actor, [item], written, at, discard), 2);
  assert.equal(receiveCasePolicies(c, actor, [item], written, at, discard), 0);
  const tradeReceipt = await identifyFile(item.file);
  assert.match(receiveFiles(c, [tradeReceipt], 'Bank', null, later, discard)[0].status, /Bank Policies/);
  const anotherCase = createCase('OTHER-INTAKE', at);
  receiveFiles(anotherCase, [tradeReceipt], 'Bank', null, at, discard);
  assert.throws(() => receiveCasePolicies(anotherCase, assignedExaminer(anotherCase), [item], '', later, discard), /active trade document/);
  assert.equal(last(c), baseReport);
  assert.ok(reportIsCurrent(c));
  assert.equal(c.bankPolicies[1].sourceDocument.text, written);
  const unknown = c.bankPolicies[0];
  assert.deepEqual([unknown.name, unknown.instruction, unknown.recognised, unknown.approvalStatus], ['', '', false, 'Pending Review']);
  assert.throws(() => activateCasePolicy(c, actor, unknown.key, unknown, later), /before activation/);
  const definition = { ...unknown, id: 'MAN-02', name: 'Invoice guidance', applicability: 'This credit', instruction: 'Review the invoice.',
    expectedEvidence: 'Invoice', sourceReference: 'Uploaded note, paragraph 1', effect: 'guidance', documentType: 'invoice' };
  activateCasePolicy(c, actor, unknown.key, definition, later);
  assert.equal(last(c).rubric.counts.examinationChecks, 23);
  assert.equal(last(c).rubric.policyApplications.find((p) => p.policyId === definition.id).source.policySource.hash, item.hash);
  assert.throws(() => activateCasePolicy(c, actor, c.bankPolicies[1].key, definition, later), /already uses/);
  await assert.rejects(identifyPolicyFile(new File(['{bad'], 'bad.json')), /valid JSON/);
  await assert.rejects(identifyPolicyFile(new File([zipSync({ 'a.txt': new Uint8Array([65]) })], 'wrong.docx')), /Word DOCX/);
  await assert.rejects(identifyPolicyFile(new File([new Uint8Array([255,0,255])], 'bad.txt')), /UTF-8/);
});

test('a policy-mandated review of a passing check needs a reason and linked documentary evidence', async () => {
  const c = createCase('MEDICAL', at);
  const actor = assignedExaminer(c);
  const baseReport = await addTrade(c, ['04-lc','04-quality','04-invoice']);
  const saved = JSON.stringify(exportSnapshot(baseReport));
  const entry = policies.find((p) => p.policy.id === 'HTB-MED-02');
  const receipt = await identifyPolicyFile(await original(entry));
  receiveCasePolicies(c, actor, [receipt], '', at, discard);
  activateCasePolicy(c, actor, c.bankPolicies[0].key, receipt.definition, later);
  const report = last(c);
  const row = report.examination.rows.find((r) => r.requirement.id === 'doc.quality');
  assert.equal(row.status, 'Passed');
  assert.ok(acceptanceBarriers(report).some((b) => b.finding === row && b.policyReview));
  const review = { id: crypto.randomUUID(), caseId: c.id, sequence: c.history.length, reportVersion: report.version,
    kind: 'Confirm Finding', requirementId: row.requirement.id, reason: 'Reviewed the batch identifier on the original certificate.' };
  const proof = report.examination.files.find((f) => f.id === row.evidence[0].document.id);
  const unrelated = report.examination.files.find((f) => f.name.includes('Invoice'));
  const credit = report.examination.files.find((f) => f.name === 'Issued_LC.pdf');
  assert.throws(() => applyReview(c, actor, {...review, reason: '', evidence: [proof]}, later, discard), /reason is required/i);
  assert.throws(() => applyReview(c, actor, review, later, discard), /supporting document evidence/i);
  assert.throws(() => applyReview(c, actor, {...review, evidence: [unrelated]}, later, discard), /linked to this finding/);
  assert.throws(() => applyReview(c, actor, {...review, evidence: [credit]}, later, discard), /linked to this finding/);
  applyReview(c, actor, {...review, evidence: [proof]}, later, discard);
  assert.ok(!acceptanceBarriers(last(c)).some((b) => b.policyReview));
  assert.equal(last(c).reviewEvents.at(-1).evidence[0].hash, proof.hash);
  assert.equal(JSON.stringify(exportSnapshot(baseReport)), saved);
  assert.match(JSON.stringify(publicationSections(last(c))), /HTB-MED-02/);
});

test('correcting the actual Case 06 invoice reading reopens a required review of that document', async () => {
  const c = createCase('REREAD', at);
  const actor = assignedExaminer(c);
  await addTrade(c, ['06-lc','06-invoice']);
  receiveCasePolicies(c, actor, [], 'Check the original invoice before sign-off.', at, discard);
  const pending = c.bankPolicies[0];
  activateCasePolicy(c, actor, pending.key, { ...pending, name: 'Review original invoice', sourceReference: 'Instruction 1',
    applicability: 'Invoices in this case', expectedEvidence: 'Commercial invoice', effect: 'human-review', documentType: 'invoice' }, later);
  const amount = last(c).examination.rows.find((r) => r.requirement.id === 'doc.invoice.amount');
  const source = amount.evidence.find((e) => e.fieldKey === 'amount');
  const proof = last(c).examination.files.find((f) => f.id === source.document.id);
  function act(kind, requirementId, details) {
    applyReview(c, actor, { id: crypto.randomUUID(), caseId: c.id, sequence: c.history.length,
      reportVersion: last(c).version, requirementId, kind, evidence: [proof], ...details }, later, discard);
  }
  act('Confirm Finding', 'doc.invoice', {reason: 'Checked the cited invoice identity and issuer.'});
  assert.ok(!acceptanceBarriers(last(c)).some((b) => b.policyReview));
  act('Correct Extracted Value', 'doc.invoice.amount', {reason: 'Verified the total printed on the invoice.',
    fieldKey: 'amount', document: proof, value: source.printed});
  assert.ok(acceptanceBarriers(last(c)).some((b) => b.policyReview && b.finding.requirement.id === 'doc.invoice'));
});

test('case-wide conflicts remain attributable in decisions, report exports and the printable report', async () => {
  const c = createCase('CONFLICT', at);
  const actor = assignedExaminer(c);
  const previous = await addTrade(c, ['01-lc','01-invoice']);
  receiveCasePolicies(c, actor, [], 'Escalate conflicting policy terms.', at, discard);
  const pending = c.bankPolicies[0];
  const conflict = 'An examiner identified an unresolved difference with the signed instruction.';
  activateCasePolicy(c, actor, pending.key, {...pending, name: 'Conflicting instructions', applicability: 'This case',
    expectedEvidence: 'Signed instruction', sourceReference: 'Examiner statement §1', declaredConflict: conflict}, later);
  const report = last(c);
  const barrier = acceptanceBarriers(report).filter((b) => b.policyConflict);
  assert.equal(barrier.length, 1);
  assert.ok(barrier[0].label.includes(conflict));
  assert.deepEqual(exportSnapshot(report).report.rubric.policyApplications.at(-1).conflicts, [conflict]);
  assert.ok(JSON.stringify(publicationSections(report)).includes(conflict));
  assert.ok(!JSON.stringify(previous).includes(conflict));
  assert.equal(report.rubric.counts.examinationChecks, previous.rubric.counts.examinationChecks);
});
