import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import registry from '../src/generated/file-fixtures.json' with { type: 'json' };
import legacy from '../src/generated/legacy-case06.json' with { type: 'json' };
import { fixtureByHash } from '../src/fixtureRegistry.ts';
import { identifyFile, receiveFiles } from '../src/uploads.js';
import { createCase } from '../src/model.ts';
import { recordReadiness, reportIsCurrent } from '../src/engines.ts';
import { transactionStory } from '../src/transactionStory.ts';
import { withRecordedReview } from '../src/explainableIntelligence.ts';
import {
  assignedExaminer,
  applyReview,
  blockers,
  acceptanceBarriers,
  openChallenges,
  currentDisposition,
  legacyResponses,
  examinerActions,
  acceptChallenge,
  challengeAction,
  reviewActionsFor,
  linkedReviewEvidence,
  currentRootCause,
} from '../src/humanReview.js';

const at = '2026-12-14T10:00:00.000Z';
const latest = (c) => c.reports.at(-1);
const row = (c, id) => latest(c).examination.rows.find((r) => r.requirement.id === id);
const prerequisite = (c, id) => latest(c).examination.prerequisites.find((r) => r.requirement.id === id);
const proof = (c, id) =>
  latest(c).examination.files.find((f) => c.documents.find((d) => d.id === f.id)?.fixtureId === id);
async function file(id) {
  const f = registry.find((x) => x.fixtureId === id);
  return identifyFile(new File([await readFile(new URL('../' + f.path, import.meta.url))], f.filename));
}
async function sample(id) {
  const c = createCase('REVIEW-' + id, at);
  const fs = await Promise.all(
    registry
      .filter((f) => f.fixtureId.startsWith(id + '-') && !f.supplementary)
      .map((f) => file(f.fixtureId)),
  );
  receiveFiles(c, fs, 'Seller', null, at, () => {});
  recordReadiness(c, at);
  return c;
}
function action(c, role, kind, opts = {}) {
  const cmd = {
    id: crypto.randomUUID(),
    caseId: c.id,
    sequence: c.history.length,
    reportVersion: latest(c).version,
    requirementId: 'doc.insurance',
    kind,
    ...opts,
  };
  applyReview(
    c,
    role === 'Examiner' ? assignedExaminer(c) : { role, id: role.toLowerCase() },
    cmd,
    new Date(Date.parse(at) + 1000 * (c.history.length + 1)).toISOString(),
    () => {},
  );
  return cmd;
}
test('only the assigned examiner can receive missing documents and provenance stays separate', async () => {
  const c = await sample('02');
  const original = JSON.stringify(latest(c));
  const files = [await file('02-insurance')];
  for (const role of ['Buyer', 'Seller']) {
    for (const kind of [
      'Upload Missing Document',
      'Upload Supporting Documents',
      'Replace Submitted Document',
      'Withdraw Submitted Document',
      ...legacyResponses,
    ])
      assert.throws(() => action(c, role, kind, { files }), /Only the assigned examiner/);
  }
  for (const kind of legacyResponses)
    assert.throws(
      () => action(c, 'Examiner', kind, { reason: 'An external claim.' }),
      /Unknown examiner action/,
    );
  assert.throws(() => action(c, 'Examiner', 'Upload Missing Document', { files }), /supplier/);
  assert.equal(JSON.stringify(latest(c)), original);
  assert.equal(latest(c).examination.counts.Missing, 2);
  action(c, 'Examiner', 'Upload Missing Document', { submittedBy: 'Seller', files });
  assert.equal(latest(c).examination.counts.Missing, 1);
  assert.equal(row(c, 'doc.insurance.coverage').status, 'Passed');
  assert.deepEqual(c.reviewEvents[0].actor, assignedExaminer(c));
  assert.equal(c.reviewEvents[0].party, 'Seller');
  assert.equal(proof(c, '02-insurance').submittedBy, 'Seller');
  assert.ok(
    c.history.every((event) => event.actorRole === 'Examiner' && event.actorId === c.analyst.id),
  );
  assert.equal(JSON.stringify(c.reports[0]), original);
});
test('only assigned examiner can correct; Case 06 retains the source, machine observation, rubric and independent blockers', async () => {
  const c = await sample('06'),
    doc = proof(c, '06-invoice'),
    id = 'doc.invoice.amount';
  const opts = {
    requirementId: id,
    document: doc,
    fieldKey: 'amount',
    value: 'USD 248,500.00',
    reason: 'Compared the highlighted figure on the original invoice.',
  };
  const first = latest(c),
    snapshot = JSON.stringify(first);
  const invoiceStory = () => transactionStory(c, c.rubric).parts.find((p) => p.doc.id === doc.id).text;
  assert.match(invoiceStory(), /invoice total awaits verification/);
  assert.doesNotMatch(invoiceStory(), /258,?500|248,?500/);
  for (const role of ['Buyer', 'Seller'])
    for (const kind of [...examinerActions, 'ACCEPT', 'REJECT', 'HOLD'])
      assert.throws(() => action(c, role, kind, opts), /Only the assigned examiner/);
  assert.throws(
    () => applyReview(c, { role: 'Examiner', id: 'someone-else' }, {}, at, () => {}),
    /Only the assigned examiner/,
  );
  assert.throws(
    () => action(c, 'Examiner', 'Correct Extracted Value', { ...opts, value: 'xyz' }),
    /valid money/,
  );
  assert.throws(
    () => action(c, 'Examiner', 'Correct Extracted Value', { ...opts, value: '258400' }),
    /printed value/,
  );
  action(c, 'Examiner', 'Correct Extracted Value', opts);
  assert.match(invoiceStory(), /totalling USD 248,500/);
  assert.doesNotMatch(invoiceStory(), /awaits verification|258,?500/);
  const corrected = row(c, id);
  assert.equal(corrected.status, 'Passed');
  assert.match(corrected.observed, /248,500/);
  assert.equal(corrected.evidence[0].read, '258500');
  assert.equal(corrected.evidence[0].corrected, 248500);
  assert.equal(row(c, 'doc.bl.shipmentDate').status, 'Discrepancy');
  assert.equal(row(c, 'doc.insurance').status, 'Missing');
  assert.equal(latest(c).examination.counts.Passed, 19);
  assert.equal(latest(c).examination.counts.Uncertain, 0);
  const correction = c.reviewEvents[0];
  assert.equal(correction.causeCode, 'Extraction error');
  assert.equal(correction.evidence[0].hash, doc.hash);
  assert.equal(correction.correction.printed, 'USD 248,500.00');
  assert.equal(correction.correction.normalised, 258500);
  assert.equal(correction.correction.previous, null);
  assert.equal(snapshot, JSON.stringify(first));
  assert.equal(first.rubric.signature, latest(c).rubric.signature);
  assert.ok(corrected.replay.some((s) => s.stage === 'Human Review' && s.refs.includes(correction.id)));
  action(c, 'Examiner', 'Upload Missing Document', {
    submittedBy: 'Seller',
    files: [await file('06-insurance')],
  });
  assert.equal(row(c, 'doc.insurance.coverage').status, 'Passed');
  assert.equal(row(c, 'doc.bl.shipmentDate').status, 'Discrepancy');
  assert.equal(
    legacy.every((f) => fixtureByHash(f.sha256).fixtureId === f.fixtureId),
    true,
  );
});
test('historical challenges retain their author and can still be resolved by the assigned examiner', async () => {
  const c = await sample('05');
  const req = row(c, 'doc.insurance');
  // Previously saved reports may have an outstanding participant response.
  function savedClaim(party) {
    const report = latest(c);
    const claim = {
      id: crypto.randomUUID(),
      caseId: c.id,
      sequence: (c.reviewEvents?.length ?? 0) + 1,
      kind: challengeAction,
      actor: { id: party.toLowerCase(), role: party },
      at,
      party,
      report: { id: report.id, version: report.version },
      resultReport: { id: report.id, version: report.version + 1 },
      requirement: req.requirement,
      finding: { id: req.id, version: req.version },
      rubricVersion: report.rubric.version,
      reason: 'The applicant reported an amendment.',
      evidence: [],
    };
    (c.reviewEvents ??= []).push(claim);
    recordReadiness(c, at);
    return claim;
  }
  const claim = savedClaim('Buyer');
  action(c, 'Examiner', 'Review Justification', {
    reason: 'Logged for independent verification.',
    responseTo: claim.id,
  });
  assert.equal(row(c, 'doc.insurance').status, 'Missing');
  action(c, 'Examiner', 'Upload Supporting Documents', {
    submittedBy: 'Buyer',
    files: [await file('05-amendment-proposed')],
  });
  assert.equal(row(c, 'doc.insurance').status, 'Missing');
  const reason = 'Checked the amendment against the issuing bank evidence.';
  assert.throws(
    () =>
      action(c, 'Examiner', acceptChallenge, {
        responseTo: claim.id,
        reason,
        evidence: [proof(c, '05-amendment-proposed')],
      }),
    /verified effective amendment/,
  );
  action(c, 'Examiner', 'Reject Challenge', {
    responseTo: claim.id,
    reason: 'The uploaded proposal has no operative authority.',
  });
  assert.equal(openChallenges(c.reviewEvents).length, 0);
  const claim2 = savedClaim('Seller');
  action(c, 'Examiner', 'Upload Supporting Documents', {
    submittedBy: 'Buyer',
    files: [await file('05-amendment-effective')],
  });
  assert.equal(row(c, 'doc.insurance').status, 'Not Applicable');
  assert.throws(
    () =>
      action(c, 'Examiner', acceptChallenge, {
        responseTo: claim2.id,
        reason,
        evidence: [proof(c, '05-lc')],
      }),
    /verified effective amendment/,
  );
  action(c, 'Examiner', acceptChallenge, {
    responseTo: claim2.id,
    reason,
    evidence: [proof(c, '05-amendment-effective')],
  });
  assert.equal(openChallenges(c.reviewEvents).length, 0);
  assert.equal(c.reviewEvents.at(-1).party, 'Seller');
  assert.ok(c.reviewEvents.at(-1).elapsedMs > 0);
});
test('confirm, dismiss, request, escalate and decisions preserve independent AI opinion and enforce current evidence', async () => {
  const c = await sample('03'),
    id = 'doc.bl.shipmentDate',
    evidence = [proof(c, '03-bl')];
  const cmd = action(c, 'Examiner', 'Confirm Finding', {
    requirementId: id,
    reason: 'Carrier date verified.',
    causeCode: 'Documentary discrepancy',
    evidence,
  });
  applyReview(c, assignedExaminer(c), cmd, at, () => {});
  assert.equal(c.reviewEvents.length, 1);
  assert.throws(
    () => action(c, 'Examiner', 'Dismiss Finding with Reason', { requirementId: id }),
    /reason/,
  );
  action(c, 'Examiner', 'Dismiss Finding with Reason', {
    requirementId: id,
    reason: 'Further context requested.',
  });
  assert.equal(row(c, id).status, 'Discrepancy');
  assert.ok(blockers(latest(c)).some((b) => b.includes('Shipment date')));
  const request = action(c, 'Examiner', 'Request Further Information', {
    requirementId: id,
    reason: 'Ask the carrier for a dated response.',
  });
  const escalated = action(c, 'Examiner', 'Escalate', {
    requirementId: id,
    reason: 'Refer to senior examiner.',
  });
  assert.ok(blockers(latest(c)).some((s) => s.startsWith('Escalate')));
  for (const q of [request, escalated])
    action(c, 'Examiner', 'Close Follow-up', {
      requirementId: id,
      reason: 'Response inspected.',
      responseTo: q.id,
      evidence,
    });
  assert.throws(() => action(c, 'Examiner', 'ACCEPT'), /blockers/);
  assert.throws(() => action(c, 'Examiner', 'REJECT', { reason: 'Differences remain.' }), /evidence/);
  assert.throws(() => action(c, 'Examiner', 'REJECT', { evidence }), /reason/);
  action(c, 'Examiner', 'HOLD', { reason: 'Awaiting carrier information.' });
  const scheduled = latest(c).rubric.rows.find((x) => x.id === id).expected;
  assert.equal(scheduled, '05 December 2026');
  action(c, 'Examiner', 'REJECT', {
    reason: 'The late shipment remains material.',
    evidence,
    requirementId: id,
  });
  const reviewed = withRecordedReview(latest(c), c.decisions);
  assert.deepEqual(
    reviewed.examination.reviews.map((d) => d.outcome),
    ['Hold', 'Reject'],
  );
  assert.equal(c.decisions.at(-1).evidence[0].hash, evidence[0].hash);
  assert.throws(() => action(c, 'Examiner', 'HOLD', { reason: 'Retry' }), /already/);
  assert.throws(
    () => action(c, 'Examiner', 'Confirm Finding', { reason: 'Stale revision', reportVersion: 1 }),
    /changed/,
  );
});
test('ACCEPT requires manual completion of open controls with evidence and a verified basis', async () => {
  const c = await sample('01');
  const memo = await identifyFile(
    new File(
      ['The documents were formally presented on 07 December 2026.'],
      'examination-memo.txt',
    ),
  );
  action(c, 'Examiner', 'Upload Supporting Documents', {
    submittedBy: 'Examination desk',
    files: [memo],
  });
  const supporting = latest(c).examination.files.find((f) => f.hash === memo.hash);
  assert.throws(() => action(c, 'Examiner', 'ACCEPT'), /blockers/);
  for (const r of latest(c).examination.prerequisites) {
    const options = {
      requirementId: r.requirement.id,
      reason: 'Examiner verified the supporting examination record for ' + r.title + '.',
    };
    assert.throws(() => action(c, 'Examiner', 'Complete Manual Check', options), /evidence/);
    action(c, 'Examiner', 'Complete Manual Check', {
      ...options,
      manualValue: '2026-12-07',
      evidence: [supporting],
    });
    assert.equal(currentDisposition(latest(c), prerequisite(c, r.requirement.id)).kind, 'Complete Manual Check');
  }
  assert.deepEqual(blockers(latest(c)), []);
  assert.throws(() => action(c, 'Examiner', 'ACCEPT'), /Decision reason/);
  action(c, 'Examiner', 'ACCEPT', { reason: 'Document examination complete.' });
  assert.equal(c.decisions[0].outcome, 'Accept');
});

test('context controls commands and allows a documented optional challenge on a passed finding', async () => {
  const c = await sample('06');
  const actions = (id) => reviewActionsFor(latest(c), row(c, id) ?? prerequisite(c, id));
  const passed = 'doc.invoice.applicant', amount = 'doc.invoice.amount';
  assert.equal(actions('doc.insurance')[0], 'Upload Missing Document');
  assert.equal(actions(amount)[0], 'Correct Extracted Value');
  assert.equal(actions('doc.bl.shipmentDate')[0], 'Confirm Finding');
  assert.equal(actions('doc.insurance.coverage')[0], 'Request Further Information');
  assert.equal(actions('check.expiry')[0], 'Complete Manual Check');
  for (const denied of ['Confirm Root Cause', 'Correct Extracted Value', 'Upload Missing Document', 'Dismiss Finding with Reason']) {
    assert.ok(!actions(passed).includes(denied));
    assert.throws(() => action(c, 'Examiner', denied, { requirementId: passed, reason: 'Optional review.' }),
      /unavailable|requires a missing document/);
  }
  assert.throws(() => action(c, 'Examiner', 'Confirm Finding', { requirementId: amount }), /Examiner reason/);
  action(c, 'Examiner', 'Confirm Finding', { requirementId: passed });
  assert.throws(() => action(c, 'Examiner', 'Confirm Finding', {
    requirementId: passed, reason: 'Checked.', causeCode: 'Extraction error',
  }), /problem finding/);
  assert.throws(() => action(c, 'Examiner', 'Challenge Finding', { requirementId: passed }), /Examiner reason/);
  const challenge = action(c, 'Examiner', 'Challenge Finding', {
    requirementId: passed, reason: 'Please verify the spelling against the issued credit.',
  });
  assert.equal(row(c, passed).status, 'Passed');
  assert.equal(actions(passed)[0], 'Close Follow-up');
  assert.ok(actions(passed).includes('Correct Extracted Value'));
  assert.ok(blockers(latest(c)).some((b) => b.includes('Challenge Finding')));
  action(c, 'Examiner', 'Close Follow-up', { requirementId: passed, responseTo: challenge.id,
    reason: 'Checked both originals.', evidence: linkedReviewEvidence(latest(c), row(c, passed)) });
  assert.ok(!actions(passed).includes('Close Follow-up'));
});

test('confirmation keeps the AI hypothesis and each examiner cause revision with its evidence', async () => {
  const c = await sample('03'), id = 'doc.bl.shipmentDate';
  const first = latest(c);
  const ai = row(c, id).cause.text;
  const memo = await identifyFile(new File(['Synthetic carrier evidence'], 'carrier-note.txt'));
  action(c, 'Examiner', 'Upload Supporting Documents', { submittedBy: 'Seller', files: [memo], requirementId: undefined });
  const external = latest(c).examination.files.find((file) => file.hash === memo.hash);
  const evidence = [...linkedReviewEvidence(latest(c), row(c, id)), external];
  const command = { requirementId: id, evidence, causeCode: 'Documentary discrepancy',
    confirmedRootCause: 'The carrier recorded a revised sailing date.',
    reason: 'Checked the signed carrier note against the transport original.' };
  for (const missing of ['reason', 'causeCode', 'confirmedRootCause', 'evidence'])
    assert.throws(() => action(c, 'Examiner', 'Confirm Root Cause', { ...command, [missing]: undefined }),
      /required|evidence|category/);
  action(c, 'Examiner', 'Confirm Root Cause', command);
  const confirmed = latest(c), event = c.reviewEvents.at(-1);
  assert.equal(event.issueType, 'Documentary discrepancy');
  assert.deepEqual(event.potentialRootCause, { source: 'AI simulation', text: ai });
  assert.equal(event.confirmedRootCause.actorId, c.analyst.id);
  assert.equal(event.confirmedRootCause.text, command.confirmedRootCause);
  assert.ok(event.confirmedRootCause.evidence.find((p) => p.name === 'Bill_of_Lading.pdf')
    .locations.some((l) => l.fieldKey === 'shipmentDate' && l.locator === 'Page 1'));
  assert.ok(event.confirmedRootCause.evidence.find((p) => p.name === 'Issued_LC.pdf')
    .locations.some((l) => l.fieldKey && l.locator === 'Page 1'));
  assert.equal(event.confirmedRootCause.evidence.find((p) => p.hash === memo.hash).locations, undefined);
  assert.deepEqual(row(c, id).potentialRootCause, event.potentialRootCause);
  assert.deepEqual(row(c, id).confirmedRootCause, event.confirmedRootCause);
  assert.ok(linkedReviewEvidence(confirmed, row(c, id)).some((p) => p.hash === memo.hash));
  assert.ok(!linkedReviewEvidence(confirmed, row(c, 'doc.invoice.amount')).some((p) => p.hash === memo.hash));
  const foreign = { ...confirmed, reviewEvents: [{ ...event, caseId: 'another-case' }] };
  assert.ok(!linkedReviewEvidence(foreign, row(c, id)).some((p) => p.hash === memo.hash));
  assert.ok(!linkedReviewEvidence(confirmed, { ...row(c, id), observed: 'Different shipment date' })
    .some((p) => p.hash === memo.hash));
  const updated = 'The carrier confirmed a delay while the cargo awaited loading.';
  action(c, 'Examiner', 'Confirm Root Cause', { ...command, confirmedRootCause: updated, reason: 'Rechecked the signed explanation.' });
  assert.equal(currentRootCause(latest(c), row(c, id)).text, updated);
  assert.equal(currentRootCause(latest(c), { ...row(c, id), observed: 'Different shipment date' }), null);
  const legacy = structuredClone(confirmed);
  const old = legacy.reviewEvents.at(-1);
  old.kind = 'Confirm Finding';
  delete old.confirmedRootCause;
  const legacyRow = legacy.examination.rows.find((r) => r.requirement.id === id);
  assert.equal(currentRootCause(legacy, legacyRow).actorId, c.analyst.id);
  old.kind = 'Correct Extracted Value';
  assert.equal(currentRootCause(legacy, legacyRow), null);
  assert.equal(confirmed.examination.rows.find((r) => r.requirement.id === id).confirmedRootCause.text, command.confirmedRootCause);
  assert.equal(first.examination.rows.find((r) => r.requirement.id === id).confirmedRootCause, null);
  action(c, 'Examiner', 'Withdraw Submitted Document', {
    document: external, requirementId: undefined, reason: 'Superseded carrier note.',
  });
  assert.equal(currentRootCause(latest(c), row(c, id)), null);
  assert.equal(row(c, id).confirmedRootCause, null);
  assert.equal(row(c, id).potentialRootCause.text, ai);
});

test('field correction retains automatic and additional proof and rejects unrelated or stale field targets', async () => {
  const c = await sample('06'), id = 'doc.invoice.amount';
  const memo = await identifyFile(new File(['Synthetic evidence'], 'desk-evidence.txt'));
  action(c, 'Examiner', 'Upload Supporting Documents', { requirementId: id, files: [memo], submittedBy: 'Examination desk' });
  const evidence = linkedReviewEvidence(latest(c), row(c, id));
  assert.equal(evidence.length, 3);
  assert.ok(evidence.some((p) => p.hash === memo.hash));
  const command = { requirementId: id, document: proof(c, '06-invoice'), fieldKey: 'amount', value: '248500',
    reason: 'Read the printed invoice total and checked the attached record.', evidence };
  assert.throws(() => action(c, 'Examiner', 'Correct Extracted Value', { ...command, fieldKey: 'signed' }), /linked/);
  assert.throws(() => action(c, 'Examiner', 'Correct Extracted Value', { ...command, document: { ...command.document, version: 2 } }), /linked/);
  action(c, 'Examiner', 'Correct Extracted Value', command);
  const event = c.reviewEvents.at(-1);
  assert.equal(event.evidence[0].fieldKey, 'amount');
  assert.deepEqual(event.evidence.map((p) => p.hash).sort(), evidence.map((p) => p.hash).sort());
  assert.equal(event.issueType, 'Uncertain evidence');
  assert.ok(event.potentialRootCause?.text);
  assert.equal(event.confirmedRootCause, null);
  assert.equal(row(c, id).status, 'Passed');
});

test('unverified amendment retains the verified schedule; examiner replacement and withdrawal archive the original and re-evaluate', async () => {
  const c = await sample('05');
  const unverified = await identifyFile(
    new File(['Alleged change, awaiting verification.'], 'Amendment-copy.txt'),
  );
  action(c, 'Examiner', 'Upload Supporting Documents', { submittedBy: 'Buyer', files: [unverified] });
  assert.equal(row(c, 'doc.insurance').status, 'Missing');
  assert.equal(latest(c).rubric.state, 'Established');
  assert.ok(blockers(latest(c)).some((s) => s.includes('Verify the submitted amendment')));
  const old = latest(c).examination.files.find((d) => d.hash === unverified.hash);
  const actual = await file('05-amendment-effective');
  const opts = {
    document: old,
    reason: 'Replace the unverified copy with the received operative original.',
    files: [actual],
  };
  assert.throws(
    () => action(c, 'Seller', 'Replace Submitted Document', opts),
    /Only the assigned examiner/,
  );
  action(c, 'Examiner', 'Replace Submitted Document', opts);
  assert.equal(row(c, 'doc.insurance').status, 'Not Applicable');
  const amendment = proof(c, '05-amendment-effective');
  assert.equal(amendment.id, old.id);
  assert.equal(amendment.version, old.version + 1);
  assert.equal(amendment.submittedBy, 'Buyer');
  action(c, 'Examiner', 'Withdraw Submitted Document', {
    document: amendment,
    reason: 'Demonstrate following the surviving credit terms.',
  });
  assert.equal(row(c, 'doc.insurance').status, 'Missing');
  assert.ok(c.documentHistory.some((d) => d.contentHash === old.hash));
  assert.ok(c.documentHistory.some((d) => d.contentHash === amendment.hash));
});
test('timing checks require formal presentation evidence and never substitute an upload date', async () => {
  const c = await sample('01'),
    reason = 'Record inspected.';
  assert.throws(
    () =>
      action(c, 'Examiner', 'Complete Manual Check', {
        requirementId: 'check.expiry',
        reason,
        evidence: [proof(c, '01-lc'), proof(c, '01-invoice')],
        manualValue: '2026-12-07',
      }),
    /separate dated/,
  );
  for (const id of ['check.expiry', 'check.presentationDays']) {
    assert.equal(row(c, id), undefined);
    const barrier = acceptanceBarriers(latest(c)).find((item) => item.requirementId === id);
    assert.equal(barrier.prerequisite, prerequisite(c, id));
    assert.match(barrier.label, /presentation date/i);
    assert.doesNotMatch(barrier.label, /Not Evaluated/i);
    assert.throws(() => action(c, 'Examiner', 'Dismiss Finding with Reason', { requirementId: id,
      reason, evidence: [proof(c, '01-lc')] }), /unavailable/);
  }
  const receipt = await identifyFile(new File(['Synthetic presentation record'], 'desk-record.txt'));
  action(c, 'Examiner', 'Upload Supporting Documents', { submittedBy: 'Buyer', files: [receipt] });
  const evidence = [latest(c).examination.files.find((d) => d.hash === receipt.hash)];
  assert.throws(
    () =>
      action(c, 'Examiner', 'Complete Manual Check', {
        requirementId: 'check.expiry',
        reason,
        evidence,
      }),
    /Evidenced presentation date/,
  );
  assert.throws(
    () =>
      action(c, 'Examiner', 'Complete Manual Check', {
        requirementId: 'check.expiry',
        reason,
        evidence,
        manualValue: '2030-01-01',
      }),
    /after the credit expiry/,
  );
  assert.throws(
    () =>
      action(c, 'Examiner', 'Complete Manual Check', {
        requirementId: 'check.presentationDays',
        reason,
        evidence,
        manualValue: '2026-11-01',
      }),
    /within the stated period/,
  );
});

test('a dismissal retains the machine finding and loses clearance when its cited evidence is withdrawn', async () => {
  const c = await sample('03'),
    id = 'doc.bl.shipmentDate';
  const letter = await identifyFile(
    new File(['Synthetic independent carrier clarification.'], 'carrier-response.txt'),
  );
  action(c, 'Examiner', 'Upload Supporting Documents', { submittedBy: 'Buyer', files: [letter] });
  const doc = latest(c).examination.files.find((f) => f.hash === letter.hash);
  action(c, 'Examiner', 'Dismiss Finding with Reason', {
    requirementId: id,
    reason: 'Independent carrier clarification reviewed.',
    evidence: [doc],
  });
  assert.equal(row(c, id).status, 'Discrepancy');
  assert.equal(currentDisposition(latest(c), row(c, id)).kind, 'Dismiss Finding with Reason');
  assert.ok(!blockers(latest(c)).some((b) => b.includes('Shipment date')));
  action(c, 'Examiner', 'Withdraw Submitted Document', {
    document: doc,
    reason: 'Withdraw the superseded clarification.',
  });
  assert.equal(currentDisposition(latest(c), row(c, id)), undefined);
  assert.ok(blockers(latest(c)).some((b) => b.includes('Shipment date')));
});

test('upgrading an old report preserves its completed manual review and the remaining decision blockers', async () => {
  const c = await sample('01');
  const memo = await identifyFile(new File(['The documents were presented on 07 December 2026.'], 'dated-record.txt'));
  action(c, 'Examiner', 'Upload Supporting Documents', { submittedBy: 'Examination desk', files: [memo] });
  const supporting = latest(c).examination.files.find((file) => file.hash === memo.hash);
  action(c, 'Examiner', 'Complete Manual Check', { requirementId: 'check.expiry', manualValue: '2026-12-07',
    evidence: [supporting], reason: 'Checked the separate dated record against the credit expiry.' });

  const archived = latest(c);
  const exam = archived.examination;
  exam.engineVersion = '1.0';
  for (const { isPrerequisite, ...record } of exam.prerequisites) {
    exam.rows.push({ ...record, status: 'Not Evaluated' });
    archived.findingRefs.push({ id: record.id, version: record.version });
  }
  exam.counts['Not Evaluated'] = exam.prerequisites.length;
  delete exam.prerequisites;
  for (const events of [c.reviewEvents, archived.reviewEvents]) {
    const completion = events.findLast((event) => event.kind === 'Complete Manual Check');
    completion.status = 'Not Evaluated';
    const basis = JSON.parse(completion.basis);
    basis[2] = completion.status;
    completion.basis = JSON.stringify(basis);
  }
  const saved = structuredClone(archived);
  const audit = structuredClone(c.reviewEvents);
  assert.equal(reportIsCurrent(c), false);
  const current = recordReadiness(c, at);
  assert.equal(current.version, archived.version + 1);
  assert.equal(recordReadiness(c, at), current);
  assert.deepEqual(archived, saved);
  assert.deepEqual(c.reviewEvents, audit);
  assert.ok(!JSON.stringify(current.examination).includes('Not Evaluated'));
  assert.equal(currentDisposition(current, prerequisite(c, 'check.expiry')).kind, 'Complete Manual Check');
  const pendingIds = acceptanceBarriers(current).map((item) => item.requirementId);
  assert.deepEqual(pendingIds.sort(), ['check.consistency', 'check.presentationDays']);
  assert.throws(() => action(c, 'Examiner', 'ACCEPT', { reason: 'Attempt without completing the other checks.' }), /blockers/);
});
