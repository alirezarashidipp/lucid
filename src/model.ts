import type { DynamicRubric } from './rubricTypes.ts';
import type { DocumentExtraction } from './extractionIntelligence.ts';
import type { Examination } from './explainableIntelligence.ts';
import type { CasePolicy } from './bankPolicies.ts';

export type Party = 'Buyer' | 'Seller';
export type IntakeSupplier = Party | 'Bank';
export type DocumentSupplier = IntakeSupplier | 'Examination desk';
export type Family = 'Global' | 'LC' | 'Bank';
export type Status =
  | 'Passed'
  | 'Missing'
  | 'Discrepancy'
  | 'Uncertain'
  | 'Not Evaluated'
  | 'Bank Policy Exception'
  | 'Not Applicable';
export type Ref = { id: string; version: number };
// Older audit entries can identify a trade party as their historical actor.
export type ReviewActor = { id: string; role: Party | 'Examiner' };
export interface ReviewEvidence extends Ref {
  hash: string;
  name: string;
  fieldKey?: string;
  locator?: string;
  locations?: { fieldKey?: string; locator: string }[];
}
export interface PotentialRootCause {
  source: 'AI simulation' | 'Recorded finding';
  text: string;
}
export interface ConfirmedRootCause {
  text: string;
  category: string | null;
  reason?: string;
  actorId: string;
  confirmedAt: string;
  evidence: ReviewEvidence[];
}
export interface CauseAssessment {
  // Optional on reports and review events saved by earlier versions.
  issueType?: string | null;
  potentialRootCause?: PotentialRootCause | null;
  confirmedRootCause?: ConfirmedRootCause | null;
}
export interface ReviewEvent extends CauseAssessment {
  id: string;
  caseId: string;
  sequence: number;
  kind: string;
  actor: ReviewActor;
  at: string;
  report: Ref;
  resultReport: Ref;
  rubricVersion: number;
  requirement: Ref | null;
  finding: Ref | null;
  status: Status | null;
  basis: string;
  reason: string;
  evidence: ReviewEvidence[];
  responseTo?: string;
  elapsedMs: number;
  party?: DocumentSupplier;
  causeCode?: string;
  independentReviewer?: string;
  presentationDate?: string;
  correction?: {
    fieldKey: string;
    original: string;
    normalised: string | number | null;
    previous: string | number | null;
    value: string | number;
    printed: string;
  };
}

export interface DocumentVersion extends Ref {
  alternativeFor?: string;
  pendingAmendment?: boolean;
  extraction?: DocumentExtraction;
  name: string;
  kind: string;
  issuer: string;
  submittedBy: DocumentSupplier;
  receivedAt: string;
  contentHash: string;
  fileRef: string;
  fixtureId?: string;
  previewUrl?: string;
  mime?: string;
  size?: number;
  caseRef?: string;
  readings?: {
    key: string;
    label: string;
    value: string;
    printed: string;
    confidence: number;
    locator: string;
  }[];
}
export interface Source extends Ref {
  family: Family;
  clause: string;
  text: string;
  document: Ref | null;
  locator: string;
}
export interface Requirement extends Ref {
  label: string;
  applicableWhen: string;
  expected: string;
  prerequisites: string[];
  sources: Record<Family, Ref[]>;
}
export type FindingCause =
  | { state: 'unknown' | 'possible'; text: string }
  | {
      state: 'confirmed';
      text: string;
      actorId: string;
      confirmedAt: string;
      evidence: { document: Ref; locator: string }[];
    };
export interface Finding extends Ref, CauseAssessment {
  cause?: FindingCause;
  submissionRevision?: number;
  requirement: Ref;
  status: Status;
  observed: string | null;
  evidence: { document: Ref; locator: string }[];
  explanation: string;
}
export interface EngineResult {
  engine: string;
  input: string;
  output: string;
}
export interface Report extends Ref {
  reviewEvents?: ReviewEvent[];
  examination?: Examination;
  extraction?: { engineVersion: string; documents: DocumentExtraction[] };
  caseId: string;
  kind: 'Readiness' | 'Examination';
  rubric?: DynamicRubric;
  revision: number;
  createdAt: string;
  documentRefs: Ref[];
  lcClauseRefs: Ref[];
  sourceRefs: Ref[];
  findingRefs: Ref[];
  steps: EngineResult[];
  submission: { party: IntakeSupplier | null; note: string; declaredRef?: string };
}
export interface Decision {
  evidence?: ReviewEvidence[];
  elapsedMs?: number;
  caseId?: string;
  rubricVersion?: number;
  findingRefs?: Ref[];
  prerequisite?: Ref;
  blockers?: string[];
  id: string;
  scope: 'Document examination';
  actorId: string;
  outcome: 'Accept' | 'Hold' | 'Reject';
  reason: string;
  report: Ref;
  decidedAt: string;
}
export interface HistoryEvent {
  sequence: number;
  type:
    | 'Case opened'
    | 'Submission updated'
    | 'Readiness recorded'
    | 'Document received'
    | 'Document replaced'
    | 'Review action recorded'
    | 'Examination decision recorded'
    | 'Bank policy received'
    | 'Bank policy activated'
    | 'Document removed';
  document?: Ref;
  policyKey?: string;
  policyId?: string;
  policyVersion?: string;
  actionId?: string;
  actorRole?: ReviewActor['role'];
  previousDocument?: Ref;
  at: string;
  actorId: string;
  revision: number;
  report: Ref | null;
}
export interface CaseRecord {
  bankPolicies?: CasePolicy[];
  reviewEvents?: ReviewEvent[];
  schemaVersion: 1;
  id: string;
  openedAt: string;
  revision: number;
  analyst: { id: string; name: string };
  parties: { role: Party; company: string | null }[];
  submission: Report['submission'];
  documents: DocumentVersion[];
  documentHistory?: DocumentVersion[];
  tradeRef?: string;
  sources: Source[];
  requirements: Requirement[];
  rubric?: DynamicRubric;
  rubricHistory?: DynamicRubric[];
  findings: Finding[];
  reports: Report[];
  decisions: Decision[];
  history: HistoryEvent[];
}

export function createCase(id: string, at: string): CaseRecord {
  return {
    schemaVersion: 1,
    id,
    openedAt: at,
    revision: 0,
    analyst: { id: 'examiner-mc', name: 'Maya Chen' },
    parties: [
      { role: 'Buyer', company: null },
      { role: 'Seller', company: null },
    ],
    submission: { party: null, note: '' },
    documents: [],
    sources: [],
    requirements: [],
    findings: [],
    reports: [],
    decisions: [],
    history: [
      { sequence: 1, type: 'Case opened', at, actorId: 'examiner-mc', actorRole: 'Examiner', revision: 0, report: null },
    ],
  };
}

export function appendEvent(
  c: CaseRecord,
  type: HistoryEvent['type'],
  at: string,
  report: Ref | null = null,
) {
  c.history.push({
    sequence: c.history.length + 1,
    type,
    at,
    actorId: c.analyst.id,
    actorRole: 'Examiner',
    revision: c.revision,
    report,
  });
}

export function saveSubmission(
  c: CaseRecord,
  party: IntakeSupplier | null,
  note: string,
  expectedRevision: number,
  at: string,
  declaredRef: string = c.submission.declaredRef ?? '',
) {
  if (party !== null && party !== 'Buyer' && party !== 'Seller' && party !== 'Bank')
    throw new Error('Unknown submission party.');
  const normalized = note.trim();
  if (normalized.length > 500) throw new Error('Use 500 characters or fewer.');
  const reference = declaredRef.trim();
  if (reference.length > 100) throw new Error('Use 100 characters or fewer for the trade reference.');
  if (
    party === c.submission.party &&
    normalized === c.submission.note &&
    reference === (c.submission.declaredRef ?? '')
  )
    return;
  if (c.revision !== expectedRevision)
    throw new Error('This case changed in another tab. Reload to review the latest details.');
  c.revision += 1;
  c.submission = { party, note: normalized, ...(reference ? { declaredRef: reference } : {}) };
  appendEvent(c, 'Submission updated', at);
}
