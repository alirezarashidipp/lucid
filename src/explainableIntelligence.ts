import type { CaseRecord, Decision, Finding, FindingCause, Ref, Report, Status } from './model.ts';
import type { PlanRow, DynamicRubric } from './rubricTypes.ts';
import { observeReport, type Evidence } from './reportObservations.ts';
import { matchedFixture, isCurrentExtraction, effectiveField } from './extractionIntelligence.ts';
import { issueTypeFor, potentialRootCauseFor } from './findingCauses.ts';

export const explanationVersion = '1.1';
type ResultStatus = Exclude<Status, 'Not Evaluated'>;
export const mainStatuses: ResultStatus[] = ['Passed', 'Missing', 'Discrepancy', 'Uncertain'];
export const allStatuses: ResultStatus[] = [...mainStatuses, 'Not Applicable', 'Bank Policy Exception'];
export interface ReplayStep {
  stage: 'Document' | 'Extraction' | 'Requirement' | 'Rule Evaluation' | 'Finding' | 'Human Review';
  at: string;
  detail: string;
  refs: string[];
}
export interface ExplainedFinding extends Finding {
  recordedFinding?: Ref;
  title: string;
  group: string;
  kind: PlanRow['kind'];
  bankOnly?: boolean;
  policyHumanReview?: boolean;
  policyConflicts?: string[];
  expected: string;
  observed: string;
  criterion: string;
  sources: PlanRow['sources'];
  evidence: Evidence[];
  evaluatedAt: string;
  answers: { what: string; where: string; why: string; whatIf: string; next: string };
  cause: FindingCause;
  replay: ReplayStep[];
}
export type DecisionPrerequisite = Omit<ExplainedFinding, 'status' | 'cause'> & { isPrerequisite: true };
export interface Examination {
  inputFindings: string;
  reviews?: Decision[];
  engineVersion: string;
  trade: {
    credit: string | null;
    buyer: string | null;
    seller: string | null;
    goods: string | null;
    amount: string | null;
  };
  files: {
    id: string;
    version: number;
    name: string;
    hash: string;
    pendingAmendment?: boolean;
    issuer: string;
    submittedBy: string;
    receivedAt: string;
  }[];
  basis: string;
  rows: ExplainedFinding[];
  prerequisites?: DecisionPrerequisite[];
  counts: Record<ResultStatus, number> & Partial<Record<'Not Evaluated', number>>;
}
export function explainReport(c: CaseRecord, plan: DynamicRubric, report: Report, at: string): Examination {
  const files = c.documents.map((d) => ({
    id: d.id,
    version: d.version,
    name: d.name,
    hash: d.contentHash,
    pendingAmendment: d.pendingAmendment,
    issuer: d.issuer,
    submittedBy: d.submittedBy,
    receivedAt: d.receivedAt,
  }));
  const lc = c.documents.find(
    (d) =>
      plan.creditRef &&
      d.caseRef === plan.creditRef &&
      isCurrentExtraction(d) &&
      matchedFixture(d)?.type === 'lc',
  );
  const term = (key: string) => {
    const field = lc?.extraction?.fields.find((f) => f.key === key);
    if (!field || field.reviewStatus === 'Needs review') return null;
    return effectiveField(field).extractedValue;
  };
  const trade = {
    credit: plan.creditRef,
    buyer: term('applicant'),
    seller: term('beneficiary'),
    goods: term('goods'),
    amount: term('amount'),
  };
  const counts = Object.fromEntries(allStatuses.map((s) => [s, 0])) as Record<ResultStatus, number>;
  const manifest =
    'Submission revision ' +
    c.revision +
    ' · ' +
    files.length +
    (files.length === 1 ? ' active file' : ' active files');
  const rows: ExplainedFinding[] = [];
  const prerequisites: DecisionPrerequisite[] = [];
  for (const { row, observation: o } of observeReport(c, plan)) {
    const parent = plan.rows.find((r) => r.kind === 'Document' && r.group === row.group);
    const title = row.kind === 'Field' ? (parent?.label ?? row.group) + ' · ' + row.label : row.label;
    const requirement = { id: row.id, version: row.version };
    const id = c.id + '.' + row.id;
    const replay: ReplayStep[] = [];
    // Each reference identifies an actual input or an operation performed for this snapshot.
    const step = (stage: ReplayStep['stage'], time: string, detail: string, refs: string[]) =>
      replay.push({ stage, at: time, detail, refs });
    const address = (e: Evidence) => e.name + ' · v' + e.document.version + ' · ' + e.locator;
    const distinctDocs = [...new Map(o.evidence.map((e) => [e.document.id, e])).values()];
    if (distinctDocs.length)
      step(
        'Document',
        distinctDocs
          .map((e) => e.receivedAt)
          .sort()
          .at(-1)!,
        distinctDocs.map((e) => e.name + ' · v' + e.document.version).join(' / '),
        distinctDocs.map((e) => e.document.id + '@' + e.document.version + ' ' + e.hash),
      );
    const extracted = o.evidence.filter((e) => e.extractedAt);
    if (extracted.length)
      step(
        'Extraction',
        extracted
          .map((e) => e.extractedAt!)
          .sort()
          .at(-1)!,
        extracted.map((e) => address(e) + (e.read ? ' · ' + e.read : '')).join(' / '),
        extracted.map(
          (e) => e.document.id + '@' + e.document.version + '#' + (e.fieldKey ?? 'classification'),
        ),
      );
    const citations = Object.values(row.sources).flat();
    step('Requirement', plan.generatedAt, row.expected, [
      row.id + '@' + row.version,
      ...citations.map(
        (s) => s.family + ' ' + s.clause + ' · ' + s.edition + ' · ' + s.id + '@' + s.version,
      ),
    ]);
    if (o.executed)
      step('Rule Evaluation', at, o.reason, [
        row.id + '@' + row.version,
        ...(o.status === 'Missing' || (o.status === 'Bank Policy Exception' && !o.evidence.length) ? [manifest] : []),
      ]);
    if (o.status) step('Finding', at, o.status + ' · ' + o.observed, [
      o.recordedFinding
        ? o.recordedFinding.id + '@' + o.recordedFinding.version
        : id + '@' + report.version,
    ]);
    for (const action of report.reviewEvents ?? []) {
      if (action.actor.role !== 'Examiner') continue;
      const associated =
        action.requirement?.id === row.id ||
        (action.correction &&
          action.evidence.some((proof) =>
            o.evidence.some(
              (e) =>
                e.document.id === proof.id && e.hash === proof.hash && e.fieldKey === proof.fieldKey,
            ),
          ));
      if (associated)
        step(
          'Human Review',
          action.at,
          action.kind +
            ' · ' +
            action.actor.id +
            ' · reviewed v' +
            action.report.version +
            '. ' +
            action.reason,
          [action.id],
        );
    }
    const where = o.evidence.length ? o.evidence.map(address).join(' / ') : manifest + '.';
    const what = o.status ? title + ' · ' + o.status + '. ' + o.observed + '.' : o.reason;
    const details = {
      id,
      version: report.version,
      recordedFinding: o.recordedFinding,
      requirement,
      title,
      group: row.group,
      kind: row.kind,
      ...(row.bankOnly && { bankOnly: true }),
      ...(row.policyHumanReview && { policyHumanReview: true }),
      ...(row.policyConflicts?.length && { policyConflicts: [...row.policyConflicts] }),
      expected: row.expected,
      observed: o.observed,
      criterion: row.criterion,
      sources: structuredClone(row.sources),
      evidence: o.evidence,
      evaluatedAt: at,
      explanation: o.reason,
      answers: { what, where, why: o.reason, whatIf: o.whatIf, next: o.next },
      replay,
    };
    if (o.status === null) {
      prerequisites.push({ ...details, isPrerequisite: true });
      continue;
    }
    counts[o.status]++;
    let cause: FindingCause = o.possibleCause
      ? { state: 'possible', text: o.possibleCause }
      : {
          state: 'unknown',
          text:
            o.status === 'Passed' || o.status === 'Not Applicable'
              ? 'No causal investigation recorded.'
              : 'The recorded evidence does not establish an underlying cause.',
        };
    const recorded = o.recordedCause;
    if (
      recorded?.state === 'possible' ||
      (recorded?.state === 'confirmed' &&
        recorded.actorId === c.analyst.id &&
        Date.parse(recorded.confirmedAt) <= Date.parse(at) &&
        recorded.evidence.length > 0 &&
        recorded.evidence.every((ref) =>
          o.evidence.some(
            (e) =>
              e.document.id === ref.document.id &&
              e.document.version === ref.document.version &&
              [e.locator, e.fieldKey].includes(ref.locator),
          ),
        ))
    )
      cause = structuredClone(recorded);
    const finding: ExplainedFinding = { ...details, status: o.status, cause };
    finding.issueType = issueTypeFor(finding);
    finding.potentialRootCause = potentialRootCauseFor(finding, o.possibleCause);
    rows.push(finding);
  }
  return {
    engineVersion: explanationVersion,
    inputFindings: findingSignature(c),
    trade,
    files,
    basis: plan.reason,
    prerequisites,
    counts,
    rows,
  };
}
export function findingSignature(c: CaseRecord) {
  return JSON.stringify(
    c.findings.filter((f) => f.submissionRevision === c.revision).map((f) => [f.id, f.version]),
  );
}
// Decisions are dated separately and remain bound to the report the examiner actually saw.
export function withRecordedReview(report: Report, decisions: Decision[]): Report {
  const examination = report.examination;
  if (!examination) return report;
  const reviews = decisions
    .filter(
      (d) =>
        d.scope === 'Document examination' &&
        d.report.id === report.id &&
        d.report.version === report.version &&
        !!d.actorId &&
        Date.parse(d.decidedAt) >= Date.parse(report.createdAt),
    )
    .toSorted((a, b) => Date.parse(a.decidedAt) - Date.parse(b.decidedAt));
  if (!reviews.length) return report;
  const steps: ReplayStep[] = reviews.map((d) => ({
    stage: 'Human Review',
    at: d.decidedAt,
    detail: 'Report-level documentary decision · ' + d.outcome + ' · ' + d.actorId + '. ' + d.reason,
    refs: [d.id, report.id + '@' + report.version],
  }));
  return {
    ...report,
    examination: {
      ...examination,
      reviews: structuredClone(reviews),
      rows: examination.rows.map((f) => ({ ...f, replay: [...f.replay, ...steps] })),
    },
  };
}
export function exportSnapshot(report: Report) {
  return { format: 'LUCID documentary examination', formatVersion: 1, report: structuredClone(report) };
}
