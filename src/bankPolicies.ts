import catalogue from '../knowledge-base/bank-policies/general-policies.json' with { type: 'json' };
import { appendEvent, type CaseRecord, type ReviewActor } from './model.ts';
import { prepareAnalysis, recordReadiness } from './engines.ts';
import { identifyPolicyFile, policyByHash } from './policyFiles.ts';
export { identifyPolicyFile };

export interface PolicyDefinition {
  id: string;
  name: string;
  version: string;
  applicability: string;
  instruction: string;
  expectedEvidence: string;
  sourceReference: string;
  effect: 'document' | 'field' | 'guidance' | 'human-review';
  documentType: string;
  fieldKey?: string;
  goodsMatch?: string;
  expectedValue?: string;
  declaredConflict?: string;
}
export interface PolicySource {
  kind: 'file' | 'text';
  name: string;
  hash?: string;
  mime?: string;
  text?: string;
}
export interface CasePolicy extends PolicyDefinition {
  key: string;
  caseId: string;
  scope: 'Case-Specific';
  recognised: boolean;
  sourceDocument: PolicySource;
  approvalStatus: 'Pending Review' | 'Active';
  receivedAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
}
export const generalCatalogue = catalogue;
type Receipt = Awaited<ReturnType<typeof identifyPolicyFile>>;

function requireExaminer(c: CaseRecord, actor: ReviewActor) {
  if (actor?.role !== 'Examiner' || actor.id !== c.analyst.id)
    throw Error('Only the assigned examiner can change policies for this case.');
}
function policyEvent(c: CaseRecord, policy: CasePolicy, at: string, type: 'Bank policy received' | 'Bank policy activated') {
  appendEvent(c, type, at);
  const event = c.history.at(-1)!;
  event.policyKey = policy.key;
  event.policyId = policy.id;
  event.policyVersion = policy.version;
  return event;
}
export function receiveCasePolicies(
  c: CaseRecord, actor: ReviewActor, files: Receipt[], freeText: string, at: string,
  storeBlob: (hash: string, bytes: Blob) => void,
) {
  requireExaminer(c, actor);
  if (freeText.length > 6000) throw Error('Use 6,000 characters or fewer for the examination instructions.');
  if (files.some((file) => c.documents.some((doc) => doc.contentHash === file.hash)))
    throw Error('This file is already recorded as an active trade document in this case.');
  const existing = c.bankPolicies ?? [];
  const hashes = new Set(existing.map((p) => p.sourceDocument.hash));
  let added = 0;
  function receive(sourceDocument: PolicySource, definition?: PolicyDefinition) {
    const key = crypto.randomUUID();
    const manual: PolicyDefinition = {
      id: 'CASE-' + key.slice(0, 8).toUpperCase(), name: '', version: '1.0', effect: 'guidance',
      applicability: '', instruction: sourceDocument.text ?? '', expectedEvidence: '',
      sourceReference: '', documentType: '',
    };
    const policy: CasePolicy = {
      ...(definition ?? manual), key, caseId: c.id, scope: 'Case-Specific', recognised: !!definition,
      sourceDocument, approvalStatus: 'Pending Review', receivedAt: at, approvedBy: null, approvedAt: null,
    };
    (c.bankPolicies ??= []).push(policy);
    policyEvent(c, policy, at, 'Bank policy received');
    added++;
  }
  for (const { file, hash, mime } of files) {
    if (hashes.has(hash)) continue;
    const definition = policyByHash(hash)?.policy as PolicyDefinition | undefined;
    storeBlob(hash, file.slice(0, file.size, mime));
    receive({ kind: 'file', name: file.name, hash, mime }, definition);
    hashes.add(hash);
  }
  if (freeText.trim() && !existing.some((p) => p.sourceDocument.text === freeText))
    receive({ kind: 'text', name: 'Additional examination instructions', text: freeText });
  return added;
}

function reviewedDefinition(input: PolicyDefinition): PolicyDefinition {
  const required = (value: string, label: string) => {
    if (typeof value !== 'string' || !value.trim()) throw Error(label + ' is required before activation.');
    return value.trim();
  };
  if (!['document', 'field', 'guidance', 'human-review'].includes(input.effect))
    throw Error('Choose the effect this policy has on the examination.');
  const result: PolicyDefinition = {
    id: required(input.id, 'Policy ID'), name: required(input.name, 'Policy name'),
    version: required(input.version, 'Version'), applicability: required(input.applicability, 'Applicability'),
    instruction: required(input.instruction, 'Policy instruction'), expectedEvidence: required(input.expectedEvidence, 'Expected evidence'),
    sourceReference: required(input.sourceReference, 'Source reference'), effect: input.effect,
    documentType: input.documentType?.trim() ?? '',
  };
  if (result.effect !== 'guidance' && !result.documentType) throw Error('Specify the document type this policy concerns.');
  if (result.effect === 'field' && !input.fieldKey?.trim()) throw Error('Specify the field this policy checks.');
  for (const key of ['fieldKey', 'goodsMatch', 'expectedValue', 'declaredConflict'] as const)
    if (input[key]?.trim()) result[key] = input[key]!.trim();
  return result;
}

export function activateCasePolicy(c: CaseRecord, actor: ReviewActor, key: string, input: PolicyDefinition, at: string) {
  requireExaminer(c, actor);
  const policy = c.bankPolicies?.find((p) => p.key === key && p.caseId === c.id);
  if (!policy || policy.approvalStatus !== 'Pending Review') throw Error('Select a pending policy from this case.');
  const fixture = policy.sourceDocument.hash && policyByHash(policy.sourceDocument.hash);
  // Registered clauses retain their printed terms. A reviewer may separately identify a conflict.
  const definition = reviewedDefinition(fixture ? { ...fixture.policy as PolicyDefinition, declaredConflict: input.declaredConflict } : input);
  const sameId = (p: {id: string}) => p.id.toLowerCase() === definition.id.toLowerCase();
  if (generalCatalogue.policies.some(sameId) || c.bankPolicies?.some((p) => p.key !== key && p.approvalStatus === 'Active' && sameId(p)))
    throw Error('An active policy already uses this Policy ID.');
  Object.assign(policy, definition, { approvalStatus: 'Active', approvedBy: actor.id, approvedAt: at });
  const event = policyEvent(c, policy, at, 'Bank policy activated');
  if (c.reports.length) {
    const report = recordReadiness(c, at);
    event.report = {id: report.id, version: report.version};
  } else {
    prepareAnalysis(c, at);
  }
}
