import { appendEvent } from './model.ts';
import { recordReadiness, reportIsCurrent } from './engines.ts';
import { evidenceAddress, normalise, isCurrentExtraction } from './extractionIntelligence.ts';
import { receiveFiles, removeDocument } from './uploads.js';
import { baseline, issueTypeFor, potentialRootCauseFor, currentRootCause } from './findingCauses.ts';
export { baseline, issueTypeFor, currentRootCause };

export const challengeAction = 'I Believe This Is Not Required';
export const legacyResponses = [
  'Document Unavailable',
  'Will Provide Later',
  challengeAction,
  'Provide Alternative Evidence',
];
export const examinerActions = [
  'Confirm Finding',
  'Dismiss Finding with Reason',
  'Correct Extracted Value',
  'Review Justification',
  'Accept Challenge with Verified Basis',
  'Reject Challenge',
  'Request Further Information',
  'Escalate',
  'Challenge Finding',
  'Confirm Root Cause',
];
export const acceptChallenge = examinerActions[4];
export const causeCategories = ['Documentary discrepancy', 'Extraction error', 'Missing evidence', 'Other verified cause'];
export const fileActions = [
  'Upload Supporting Documents',
  'Replace Submitted Document',
  'Withdraw Submitted Document',
];
const dispositions = ['Confirm Finding', 'Dismiss Finding with Reason', 'Complete Manual Check'];
const taskKinds = ['Request Further Information', 'Escalate', 'Challenge Finding'];
const ref = ({ id, version }) => ({ id, version });
const fail = (message) => {
  throw new Error(message);
};
const requireText = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) fail(label + ' is required.');
  return value.trim();
};
export function assignedExaminer(c) {
  return { role: 'Examiner', id: c.analyst.id };
}
function manifestFile(report, document, hash) {
  return document && report.examination.files.find((file) =>
    file.id === document.id && file.version === document.version && file.hash === hash);
}
function findingSourceLinks(row) {
  const citations = Object.values(row.sources).flat();
  return [...row.evidence, ...citations.filter((s) => s.document).map((s) => ({
    document: s.document, hash: s.hash, fieldKey: s.anchor, locator: s.page ? 'Page ' + s.page : s.clause,
  }))];
}
function sourceFiles(report, row) {
  const files = new Set();
  for (const link of findingSourceLinks(row)) {
    const file = manifestFile(report, link.document, link.hash);
    if (file) files.add(file);
  }
  return files;
}
export function linkedReviewEvidence(report, row) {
  const files = sourceFiles(report, row);
  const currentBasis = baseline(report, row);
  for (const event of report.reviewEvents ?? []) {
    if (event.caseId !== report.caseId || event.requirement?.id !== row.requirement.id) continue;
    if (event.basis !== currentBasis &&
        !['Upload Supporting Documents', 'Upload Missing Document'].includes(event.kind)) continue;
    for (const proof of event.evidence) {
      const file = manifestFile(report, proof, proof.hash);
      if (file) files.add(file);
    }
  }
  return [...files];
}
export function correctionTargets(report, row) {
  const targets = [];
  function add(link, fieldKey) {
    if (!fieldKey) return;
    const document = manifestFile(report, link.document, link.hash);
    if (!document || targets.some((t) => t.document.id === document.id && t.fieldKey === fieldKey)) return;
    const extraction = report.extraction?.documents.find((d) =>
      d.document.id === document.id && d.document.version === document.version && d.hash === document.hash);
    if (extraction?.fields.some((f) => f.key === fieldKey)) targets.push({ document, fieldKey });
  }
  for (const e of row.evidence) add(e, e.fieldKey);
  for (const s of row.sources.LC) if (s.role === 'Supplies expected value') add(s, s.anchor);
  return targets;
}
function requiresEvidence(row) {
  return row.isPrerequisite || row.status === 'Not Evaluated';
}
function awaitsDocument(row) {
  return row?.kind === 'Document' && (row.status === 'Missing' || (row.bankOnly && row.status === 'Bank Policy Exception'));
}
export function reviewActionsFor(report, row, decided = report.examination.reviews?.some((d) => d.outcome !== 'Hold')) {
  if (decided) {
    const choices = [];
    if (awaitsDocument(row)) choices.push('Upload Missing Document');
    if (correctionTargets(report, row).length) choices.push('Correct Extracted Value');
    return choices;
  }
  const events = (report.reviewEvents ?? []).filter((e) => e.requirement?.id === row.requirement.id);
  const requests = openRequests(events);
  const problem = ['Missing', 'Discrepancy', 'Uncertain', 'Bank Policy Exception'].includes(row.status);
  const choices = [];
  const canCorrect = (['Discrepancy', 'Uncertain'].includes(row.status) ||
      requests.some((e) => e.kind === 'Challenge Finding')) && correctionTargets(report, row).length > 0 &&
      (row.status !== 'Uncertain' || row.evidence.some((e) => e.fieldKey));
  if (row.status === 'Uncertain') choices.push(canCorrect ? 'Correct Extracted Value' : 'Request Further Information');
  if (awaitsDocument(row)) choices.push('Upload Missing Document');
  if (requiresEvidence(row)) {
    const manual = row.kind === 'Documentary control' && report.rubric?.state === 'Established';
    choices.push(manual ? 'Complete Manual Check' : 'Request Further Information');
  }
  if (!requiresEvidence(row)) choices.push('Confirm Finding');
  if (['Discrepancy', 'Uncertain'].includes(row.status)) choices.push('Dismiss Finding with Reason');
  if (canCorrect && row.status !== 'Uncertain') choices.push('Correct Extracted Value');
  if (problem) choices.push('Confirm Root Cause');
  choices.push('Challenge Finding');
  if (!choices.includes('Request Further Information')) choices.push('Request Further Information');
  if (row.status !== 'Not Applicable') choices.push('Escalate');
  if (events.some((e) => legacyResponses.includes(e.kind))) choices.push('Review Justification');
  if (openChallenges(events).length) choices.push(acceptChallenge, 'Reject Challenge');
  if (requests.length) {
    if (row.status === 'Passed' || row.status === 'Not Applicable') choices.unshift('Close Follow-up');
    else choices.push('Close Follow-up');
  }
  return choices;
}
export function reviewReasonRequired(kind, row) {
  if (kind === 'Upload Missing Document' || kind === 'Upload Supporting Documents') return false;
  if (kind === 'Confirm Finding') return row?.policyHumanReview || ['Missing', 'Discrepancy', 'Uncertain', 'Bank Policy Exception'].includes(row?.status);
  return true;
}
export function currentDisposition(report, row) {
  const decision = report.reviewEvents?.findLast(
    (e) => e.requirement?.id === row.requirement.id && dispositions.includes(e.kind),
  );
  if (
    decision &&
    decision.basis === baseline(report, row) &&
    decision.evidence.every((p) =>
      report.examination.files.some(
        (f) => f.id === p.id && f.version === p.version && f.hash === p.hash,
      ),
    )
  )
    return decision;
}
export function openChallenges(events) {
  return events.filter(
    (e) =>
      e.kind === challengeAction &&
      !events.some(
        (r) => r.responseTo === e.id && [acceptChallenge, 'Reject Challenge'].includes(r.kind),
      ),
  );
}
export function openRequests(events) {
  return events.filter(
    (e) =>
      taskKinds.includes(e.kind) &&
      !events.some((r) => r.responseTo === e.id && r.kind === 'Close Follow-up'),
  );
}
export function acceptanceBarriers(report) {
  const result = [];
  if (report.rubric?.state !== 'Established')
    result.push({ label: 'Establish the operative credit and amendment basis.' });
  for (const doc of report.examination.files.filter((d) => d.pendingAmendment))
    result.push({ label: 'Verify the submitted amendment · ' + doc.name, document: doc });
  for (const row of report.examination.rows) {
    if (row.status === 'Passed' && row.policyHumanReview) {
      const review = currentDisposition(report, row);
      if (review?.kind !== 'Confirm Finding' || !review.reason?.trim() || !review.evidence.length)
        result.push({ label: 'Bank policy requires examiner confirmation · ' + row.title, finding: row, policyReview: true });
    }
    if (['Passed', 'Not Applicable'].includes(row.status)) continue;
    const d = currentDisposition(report, row);
    const cleared =
      row.status === 'Not Evaluated'
        ? d?.kind === 'Complete Manual Check'
        : row.status !== 'Missing' &&
          d?.kind === 'Dismiss Finding with Reason' &&
          d.evidence.length > 0;
    if (!cleared) result.push({ label: row.title + ' · ' + row.status, finding: row });
  }
  for (const prerequisite of report.examination.prerequisites ?? []) {
    const completed = currentDisposition(report, prerequisite);
    if (completed?.kind === 'Complete Manual Check' && completed.reason?.trim() && completed.evidence.length) continue;
    result.push({ label: prerequisite.title + ' · ' + prerequisite.explanation, prerequisite, requirementId: prerequisite.requirement.id });
  }
  const listedConflicts = new Set();
  for (const policy of report.rubric?.policyApplications ?? []) {
    const finding = report.examination.rows.find((row) => policy.rowIds.includes(row.requirement.id));
    const prerequisite = !finding && report.examination.prerequisites?.find((row) => policy.rowIds.includes(row.requirement.id));
    for (const conflict of policy.conflicts) {
      if (listedConflicts.has(conflict)) continue;
      listedConflicts.add(conflict);
      result.push({ label: 'Policy conflict · ' + policy.policyId + ' · ' + conflict, finding, ...(prerequisite && { prerequisite }), policyConflict: true });
    }
  }
  const events = report.reviewEvents ?? [];
  for (const item of [...openChallenges(events), ...openRequests(events)])
    result.push({ label: item.kind + ' · ' + (item.requirement?.id ?? 'Case'), event: item, requirementId: item.requirement?.id });
  return result;
}
export function blockers(report) {
  return acceptanceBarriers(report).map((item) => item.label);
}
function selectedEvidence(c, refs = []) {
  const selected = [];
  for (const r of refs) {
    const doc = c.documents.find(
      (d) => d.id === r.id && d.version === r.version && d.contentHash === r.hash,
    );
    if (!doc) fail('Select evidence from the active version of this case.');
    if (selected.some((p) => p.id === doc.id)) continue;
    selected.push({ ...ref(doc), hash: doc.contentHash, name: doc.name });
  }
  return selected;
}
function attachFindingLocations(proofs, row) {
  const links = findingSourceLinks(row);
  for (const proof of proofs) {
    const locations = [];
    for (const link of links) {
      if (link.document.id !== proof.id || link.document.version !== proof.version || link.hash !== proof.hash) continue;
      if (!locations.some((l) => l.fieldKey === link.fieldKey && l.locator === link.locator))
        locations.push({ fieldKey: link.fieldKey, locator: link.locator });
    }
    if (locations.length) proof.locations = locations;
  }
}
function requireEvidence(proofs) {
  if (!proofs.length) fail('Select supporting document evidence.');
}
function audit(c, type, at, actor, report, id) {
  appendEvent(c, type, at, ref(report));
  Object.assign(c.history.at(-1), { actorId: actor.id, actorRole: actor.role, actionId: id });
}
function decide(c, report, row, cmd, actor, at, proofs, reason) {
  const { id, kind } = cmd;

  const previous = c.decisions.filter(
    (d) => d.report.id === report.id && d.report.version === report.version,
  );
  if (
    previous.some((d) => d.outcome !== 'Hold') ||
    (previous.at(-1)?.outcome === 'Hold' && kind === 'HOLD')
  )
    fail('A decision has already been recorded for this version.');
  const unresolved = blockers(report);
  if (kind === 'ACCEPT' && unresolved.length)
    fail('Resolve the outstanding blockers before ACCEPT. ' + unresolved.join(' / '));
  requireText(reason, 'Decision reason');
  if (kind === 'REJECT') requireEvidence(proofs);
  c.decisions.push({
    id,
    caseId: c.id,
    actorId: actor.id,
    scope: 'Document examination',
    outcome: { ACCEPT: 'Accept', HOLD: 'Hold', REJECT: 'Reject' }[kind],
    reason,
    evidence: proofs,
    report: ref(report),
    rubricVersion: report.rubric.version,
    decidedAt: at,
    elapsedMs: Date.parse(at) - Date.parse(c.openedAt),
    findingRefs: row?.isPrerequisite ? [] : row ? [ref(row)] : report.findingRefs,
    ...(row?.isPrerequisite && { prerequisite: ref(row.requirement) }),
    blockers: unresolved,
  });
  audit(c, 'Examination decision recorded', at, actor, report, id);
  return;
}
function resolveResponse(events, report, row, cmd, event) {
  const { kind, at, evidence: proofs } = event;

  const input = events.find((e) => e.id === cmd.responseTo && e.requirement?.id === row.requirement.id);
  if (!input) fail('Select the original response or follow-up for this requirement.');
  if (kind === 'Review Justification' && !legacyResponses.includes(input.kind))
    fail('Select a party justification.');
  if ([acceptChallenge, 'Reject Challenge'].includes(kind) && !openChallenges(events).includes(input))
    fail('Select an unresolved challenge.');
  if (kind === 'Close Follow-up' && !openRequests(events).includes(input))
    fail('Select an open request or escalation.');
  if (kind === acceptChallenge) {
    const source = row.sources.LC.find(
      (s) =>
        ['Removes obligation', 'Resolves condition', 'Lists optional item'].includes(s.role) &&
        proofs.some(
          (p) => p.id === s.document?.id && p.version === s.document.version && p.hash === s.hash,
        ),
    );
    if (report.rubric.state !== 'Established' || row.status !== 'Not Applicable' || !source)
      fail('Select the verified effective amendment that changes this requirement.');
  }
  if (kind === 'Close Follow-up') requireEvidence(proofs);
  event.responseTo = input.id;
  event.party = input.party;
  event.elapsedMs = Date.parse(at) - Date.parse(input.at);
}
function correctField(c, cmd, event) {
  const doc = c.documents.find(
    (d) =>
      d.id === cmd.document?.id &&
      d.version === cmd.document.version &&
      d.contentHash === cmd.document.hash,
  );
  const field = doc?.extraction?.fields.find((f) => f.key === cmd.fieldKey);
  if (!doc || !isCurrentExtraction(doc) || !field)
    fail('Select a verified field from the active source.');
  const value = normalise(requireText(cmd.value, 'Corrected value'), field.dataType);
  if (value === null) fail('Enter a valid ' + field.dataType + ' value.');
  if (
    !['Uncertain', 'Unreadable'].includes(field.confidenceStatus) &&
    value !== normalise(field.printedValue, field.dataType)
  )
    fail('The correction must match the printed value on this synthetic source.');
  if (
    value === (field.humanCorrectedValue ?? field.normalisedValue) &&
    field.reviewStatus !== 'Needs review'
  )
    fail('The effective value is unchanged.');
  event.evidence = [
    { ...event.evidence.find((p) => p.id === doc.id), ...ref(doc), name: doc.name, hash: doc.contentHash,
      fieldKey: field.key, locator: evidenceAddress(field.location) },
    ...event.evidence.filter((p) => p.id !== doc.id),
  ];
  event.correction = {
    fieldKey: field.key,
    original: field.extractedValue,
    normalised: field.normalisedValue,
    previous: field.humanCorrectedValue,
    value,
    printed: field.printedValue,
  };
  event.causeCode =
    field.confidenceStatus === 'Uncertain' || field.confidenceStatus === 'Unreadable'
      ? 'Ambiguous source clarified'
      : 'Extraction error';
  event.party = doc.submittedBy;
  field.humanCorrectedValue = value;
  field.reviewStatus = 'Reviewed';
  c.revision++;
}
function completeManualCheck(c, report, row, cmd, event) {
  const proofs = event.evidence;

  if (
    !requiresEvidence(row) ||
    row.kind !== 'Documentary control' ||
    report.rubric.state !== 'Established'
  )
    fail('This check requires its own prerequisite before it can be completed.');
  requireEvidence(proofs);
  const check = row.requirement.id;
  if (['check.expiry', 'check.presentationDays'].includes(check)) {
    const primary = sourceFiles(report, row);
    const separateRecord = proofs.some((proof) => {
      const doc = c.documents.find((d) => d.id === proof.id);
      return doc && !doc.fixtureId && !doc.pendingAmendment &&
        !primary.has(manifestFile(report, doc, doc.contentHash));
    });
    if (!separateRecord)
      fail('Attach a separate dated examination record and select it as evidence.');
    const date = normalise(requireText(cmd.manualValue, 'Evidenced presentation date'), 'date');
    if (typeof date !== 'string') fail('Enter the presentation date from the dated record.');
    if (check === 'check.expiry' && date > normalise(row.expected, 'date'))
      fail('The evidenced presentation falls after the credit expiry.');
    if (check === 'check.presentationDays') {
      const shipping = report.examination.rows.find(
        (r) => r.requirement.id.endsWith('.shipmentDate') && ['Passed', 'Discrepancy'].includes(r.status),
      );
      const shipped = shipping && normalise(shipping.observed, 'date');
      const days = (Date.parse(date) - Date.parse(shipped)) / 86400000;
      if (!Number.isFinite(days) || days < 0 || days > Number.parseInt(row.expected, 10))
        fail('The evidenced dates do not establish a presentation within the stated period.');
    }
    event.presentationDate = date;
  }
}
function recordEvidence(c, cmd, event, storeBlob) {
  const { kind, at } = event;
  if (kind === 'Withdraw Submitted Document' || kind === 'Replace Submitted Document') {
    const [proof] = selectedEvidence(c, [cmd.document ?? {}]);
    const current = c.documents.find((doc) => doc.id === proof.id);
    event.party = current.submittedBy;
    event.evidence = [proof];
    if (kind === 'Withdraw Submitted Document') {
      removeDocument(c, current, at);
      return;
    }
    if (cmd.files?.length !== 1) fail('Choose exactly one replacement document.');
    const [receipt] = receiveFiles(c, cmd.files, current.submittedBy, current, at, storeBlob);
    const next = c.documents.find(
      (doc) => doc.id === current.id && doc.version === current.version + 1,
    );
    if (!next) fail(receipt.status);
    event.evidence.push({ ...ref(next), hash: next.contentHash, name: next.name });
    return;
  }
  if (!cmd.files?.length) fail('Attach a document.');
  for (const item of cmd.files) {
    const [receipt] = receiveFiles(c, [item], cmd.submittedBy, null, at, storeBlob);
    if (receipt.status === 'Duplicate skipped') continue;
    const doc = c.documents.find((d) => d.contentHash === item.hash);
    if (!doc) fail(receipt.status);
    event.evidence.push({ ...ref(doc), hash: doc.contentHash, name: doc.name });
  }
  if (!event.evidence.length) fail('These documents are already in this case.');
  event.party = cmd.submittedBy;
}

export function applyReview(c, actor, cmd, at, storeBlob) {
  if (actor?.role !== 'Examiner' || actor.id !== c.analyst.id)
    fail('Only the assigned examiner can record an action on this case.');
  const { kind, id } = cmd;
  if (!id || cmd.caseId !== c.id) fail('Open the current case before recording an action.');
  if (
    c.reviewEvents?.some((e) => e.id === id && e.actor.id === actor.id) ||
    c.decisions.some((d) => d.id === id && d.actorId === actor.id)
  )
    return;
  const report = c.reports.at(-1);
  if (
    !report?.examination ||
    !reportIsCurrent(c) ||
    cmd.reportVersion !== report.version ||
    cmd.sequence !== c.history.length
  )
    fail('This report has changed. Refresh and review the current version.');
  const fileAction = kind === 'Upload Missing Document' || fileActions.includes(kind);
  const row = report.examination.rows.find((r) => r.requirement.id === cmd.requirementId)
    ?? report.examination.prerequisites?.find((r) => r.requirement.id === cmd.requirementId);
  const proofs = fileAction ? [] : selectedEvidence(c, cmd.evidence);
  if (row && proofs.length) attachFindingLocations(proofs, row);
  const reason = typeof cmd.reason === 'string' ? cmd.reason.trim() : '';
  if (reason.length > 3000) fail('Use 3,000 characters or fewer.');
  const events = c.reviewEvents ?? [];
  if (['ACCEPT', 'HOLD', 'REJECT'].includes(kind)) {
    return decide(c, report, row, cmd, actor, at, proofs, reason);
  }
  if (!fileAction && ![...examinerActions, 'Complete Manual Check', 'Close Follow-up'].includes(kind))
    fail('Unknown examiner action.');
  const decided = c.decisions.some(
    (d) => d.report.id === report.id && d.report.version === report.version && d.outcome !== 'Hold');
  if (
    decided &&
    !(
      kind === 'Correct Extracted Value' ||
      (fileAction &&
        kind !== 'Withdraw Submitted Document' &&
        cmd.files?.some((item) => !c.documents.some((d) => d.contentHash === item.hash)))
    )
  )
    fail(
      'This examination is decided. New documentary evidence or a source correction opens another version.',
    );
  if (!row && (cmd.requirementId != null || !fileActions.includes(kind))) fail('Select a finding in this report.');
  if (kind === 'Upload Missing Document' && !awaitsDocument(row))
    fail('This action requires a missing document.');
  if (!fileActions.includes(kind) && !reviewActionsFor(report, row, decided).includes(kind))
    fail('This action is unavailable for the current finding.');
  if (reviewReasonRequired(kind, row)) requireText(reason, 'Examiner reason');
  if (kind === 'Confirm Finding' && row.policyHumanReview) {
    requireEvidence(proofs);
    const linked = row.evidence.length ? row.evidence : findingSourceLinks(row);
    if (linked.length && !linked.some((link) => proofs.some((proof) =>
      link.document.id === proof.id && link.document.version === proof.version && link.hash === proof.hash)))
      fail('Select supporting evidence linked to this finding.');
  }
  const explicitCause = kind === 'Confirm Root Cause' || !!cmd.causeCode || !!cmd.confirmedRootCause;
  if (explicitCause) {
    if (!['Confirm Root Cause', 'Confirm Finding', 'Dismiss Finding with Reason'].includes(kind) ||
        !['Missing', 'Discrepancy', 'Uncertain', 'Bank Policy Exception'].includes(row?.status))
      fail('Confirm a cause only on a problem finding.');
    if (!causeCategories.includes(cmd.causeCode)) fail('Select a cause category.');
    requireText(reason, 'Examiner reason');
    requireEvidence(proofs);
  }
  const causeText = kind === 'Confirm Root Cause'
    ? requireText(cmd.confirmedRootCause, 'Confirmed root cause')
    : reason;
  if (explicitCause && causeText.length > 3000) fail('Use 3,000 characters or fewer for the cause.');
  const event = {
    id,
    sequence: events.length + 1,
    caseId: c.id,
    kind,
    actor: { ...actor },
    at,
    report: ref(report),
    resultReport: { id: report.id, version: report.version + 1 },
    rubricVersion: report.rubric.version,
    requirement: row?.requirement ?? null,
    finding: row && !row.isPrerequisite ? ref(row) : null,
    status: row?.status ?? null,
    issueType: row ? issueTypeFor(row) : null,
    potentialRootCause: row ? potentialRootCauseFor(row) : null,
    confirmedRootCause: explicitCause ? {
      text: causeText, category: cmd.causeCode, reason, actorId: actor.id,
      confirmedAt: at, evidence: structuredClone(proofs),
    } : null,
    basis: row ? baseline(report, row) : '',
    evidence: proofs,
    reason,
    elapsedMs: Date.parse(at) - Date.parse(report.createdAt),
  };
  if (fileAction) recordEvidence(c, cmd, event, storeBlob);
  if (['Review Justification', acceptChallenge, 'Reject Challenge', 'Close Follow-up'].includes(kind)) {
    resolveResponse(events, report, row, cmd, event);
  }
  if (kind === 'Correct Extracted Value') {
    if (!correctionTargets(report, row).some((t) => t.fieldKey === cmd.fieldKey &&
        t.document.id === cmd.document?.id && t.document.version === cmd.document.version &&
        t.document.hash === cmd.document.hash)) fail('Select a field linked to this finding.');
    correctField(c, cmd, event);
  }
  if (kind === 'Complete Manual Check') {
    completeManualCheck(c, report, row, cmd, event);
  }
  if (explicitCause) event.causeCode = cmd.causeCode;
  (c.reviewEvents ??= []).push(event);
  audit(c, 'Review action recorded', at, actor, report, id);
  recordReadiness(c, at);
  const history = c.history.at(-1);
  if (history.type === 'Readiness recorded')
    Object.assign(history, { actorId: actor.id, actorRole: actor.role, actionId: id });
}
