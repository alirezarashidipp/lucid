import type { ConfirmedRootCause, PotentialRootCause, Report, ReviewEvidence } from './model.ts';
import type { ExplainedFinding } from './explainableIntelligence.ts';

export function issueTypeFor(row: Pick<ExplainedFinding, 'kind' | 'status'>) {
  switch (row.status) {
    case 'Bank Policy Exception': return 'Internal bank policy exception';
    case 'Missing': return row.kind === 'Document' ? 'Missing document' : 'Missing information';
    case 'Discrepancy': return 'Documentary discrepancy';
    case 'Uncertain': return 'Uncertain evidence';
    case 'Not Evaluated': return row.kind === 'Bank control' ? 'Pending bank control' : 'Pending examination';
    default: return null;
  }
}

export function potentialRootCauseFor(row: ExplainedFinding, suggestion?: string): PotentialRootCause | null {
  if (suggestion) return { source: 'AI simulation', text: suggestion };
  if (row.potentialRootCause) return row.potentialRootCause;
  if (row.cause?.state !== 'possible') return null;
  return { source: row.recordedFinding ? 'Recorded finding' : 'AI simulation', text: row.cause.text };
}

export function baseline(report: Report, row: ExplainedFinding) {
  const values = row.evidence.map((e) => [
    e.document.id, e.document.version, e.hash, e.fieldKey, e.read, e.corrected,
  ]);
  const clauses = Object.values(row.sources).flat().map((s) => [s.id, s.version, s.text]);
  const manifest = ['Bank control', 'Documentary control'].includes(row.kind)
    ? [report.documentRefs, (report.extraction?.documents ?? []).flatMap((doc) =>
        doc.fields.filter((f) => f.humanCorrectedValue != null)
          .map((f) => [doc.document.id, f.key, f.humanCorrectedValue]))]
    : null;
  const basis: unknown[] = [row.expected, row.observed, row.status, values, clauses, manifest];
  if (row.policyHumanReview || row.policyConflicts?.length) basis.push(!!row.policyHumanReview, row.policyConflicts ?? []);
  if (row.policyHumanReview && row.kind === 'Document') {
    const reviewedFiles = new Set(row.evidence.map((e) => e.document.id));
    basis.push((report.extraction?.documents ?? []).filter((doc) => reviewedFiles.has(doc.document.id))
      .flatMap((doc) => doc.fields.filter((field) => field.humanCorrectedValue != null)
        .map((field) => [doc.document.id, field.key, field.humanCorrectedValue])));
  }
  return JSON.stringify(basis);
}

// Archived corrections used causeCode to classify a change to a reading. Only an
// explicit examiner attestation can establish a confirmed cause.
export function currentRootCause(report: Report, row: ExplainedFinding): ConfirmedRootCause | null {
  const files = report.examination?.files ?? [];
  const action = report.reviewEvents?.findLast((e) =>
    e.caseId === report.caseId && e.requirement?.id === row.requirement.id && e.actor.role === 'Examiner' &&
    (e.kind === 'Confirm Root Cause' ||
      (['Confirm Finding', 'Dismiss Finding with Reason'].includes(e.kind) && !!e.causeCode)));
  if (action && action.basis === baseline(report, row) && action.reason?.trim() && action.evidence.length &&
      action.evidence.every((p) => files.some((f) => f.id === p.id && f.version === p.version && f.hash === p.hash))) {
    return action.confirmedRootCause ?? {
      text: action.reason, category: action.causeCode ?? null, reason: action.reason, actorId: action.actor.id,
      confirmedAt: action.at, evidence: action.evidence,
    };
  }
  const recorded = row.cause;
  if (recorded?.state !== 'confirmed') return null;
  const evidence: ReviewEvidence[] = [];
  for (const proof of recorded.evidence) {
    const observed = row.evidence.find((e) => e.document.id === proof.document.id &&
      e.document.version === proof.document.version && [e.fieldKey, e.locator].includes(proof.locator));
    if (!observed || !files.some((f) => f.id === observed.document.id &&
      f.version === observed.document.version && f.hash === observed.hash)) return null;
    evidence.push({ ...observed.document, hash: observed.hash, name: observed.name,
      locator: observed.locator, fieldKey: observed.fieldKey });
  }
  if (!evidence.length) return null;
  return { text: recorded.text, category: null, actorId: recorded.actorId, confirmedAt: recorded.confirmedAt, evidence };
}
