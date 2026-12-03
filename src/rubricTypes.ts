import type { Family, IntakeSupplier, Ref, Requirement } from './model.ts';
import type { Classification } from './fixtureRegistry.ts';
import type { CasePolicy } from './bankPolicies.ts';

export type Applicability = 'Applicable' | 'If presented' | 'Not applicable' | 'Needs review';
export interface Citation extends Ref {
  family: Family;
  clause: string;
  edition: string;
  role: string;
  reason: string;
  text: string;
  document?: Ref;
  hash?: string;
  anchor?: string;
  page?: number;
  url?: string;
  policyId?: string;
  policyName?: string;
  policyScope?: 'General' | 'Case-Specific';
  policyVersion?: string;
  approvedBy?: string;
  approvedAt?: string;
  policySource?: CasePolicy['sourceDocument'];
}
export interface PlanRow extends Requirement {
  kind: 'Document' | 'Field' | 'Documentary control' | 'Bank control';
  group: string;
  expectedProvider?: IntakeSupplier;
  classification: Classification;
  applicability: Applicability;
  criterion: string;
  evidence: string;
  blockers: string[];
  sources: Record<Family, Citation[]>;
  bankOnly?: boolean;
  bankRequiredDocument?: boolean;
  policyDocumentType?: string;
  policyFieldKey?: string;
  policyExpectedValue?: string;
  policyHumanReview?: boolean;
  policyConflicts?: string[];
  policyConflictSources?: Citation[];
}
export interface PolicyApplication {
  policyId: string;
  name: string;
  scope: 'General' | 'Case-Specific';
  effect: CasePolicy['effect'];
  applicability: string;
  expectedEvidence: string;
  documentType: string;
  fieldKey?: string;
  expectedValue?: string;
  reason: string;
  impact: string;
  rowIds: string[];
  conflicts: string[];
  source: Citation;
}
export interface DynamicRubric {
  caseId: string;
  caseRevision: number;
  generatedAt: string;
  version: number;
  signature: string;
  ruleVersions: { engine: string; global: string; bank: string };
  state: 'Established' | 'Undetermined' | 'Needs review';
  reason: string;
  creditRef: string | null;
  notes: string[];
  basis: Citation[];
  rows: PlanRow[];
  policyApplications?: PolicyApplication[];
  counts: {
    requiredDocuments: number | null;
    bankRequiredDocuments?: number;
    expectedFields: number | null;
  } & ({
    documentChecks: number;
    fieldChecks: number;
    consistencyAndTimingChecks: number;
    examinationChecks: number;
  } | {
    plannedControls: number;
    bankControls: number;
  });
}
