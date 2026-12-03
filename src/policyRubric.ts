import catalogue from '../knowledge-base/bank-policies/general-policies.json' with { type: 'json' };
import type { CasePolicy, PolicyDefinition } from './bankPolicies.ts';
import type { CaseRecord, DocumentVersion } from './model.ts';
import type { Citation, PlanRow, PolicyApplication } from './rubricTypes.ts';
import { fieldOf, normalise, unreliable, type ExtractedField } from './extractionIntelligence.ts';
import { documentFieldOptions } from './fixtureRegistry.ts';

interface Policy extends PolicyDefinition {
  scope: PolicyApplication['scope'];
  approvalStatus: 'Active' | 'Pending Review';
  approvedBy: string | null;
  approvedAt?: string | null;
  sourceDocument: CasePolicy['sourceDocument'];
  key?: string;
  declaredConflict?: string;
}

const generalPolicies = catalogue.policies as Policy[];
const documentTypes = documentFieldOptions();
const normalText = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
const words = (value: string) => normalText(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const displayName = (value: string) => value
  .replace(/([a-z])([A-Z])/g, '$1 $2').split(/[-_\s]+/)
  .map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
const policyKey = (p: Policy) => p.scope + '.' + encodeURIComponent(p.key ?? p.id);
const monetaryCurrency = (value: string) => /^([A-Z]{3})\s+/.exec(value.trim())?.[1];

function policyCitation(policy: Policy, reason: string): Citation {
  const roles = {
    document: 'Requires documentary evidence', field: 'Requires a field check',
    guidance: 'Guides examiner interpretation', 'human-review': 'Requires examiner review',
  };
  return {
    id: 'policy.' + policyKey(policy) + '.' + encodeURIComponent(policy.version),
    version: 1, family: 'Bank', clause: policy.sourceReference,
    edition: policy.name + ' · ' + policy.id + ' · v' + policy.version,
    role: roles[policy.effect], reason, text: policy.instruction,
    policyId: policy.id, policyName: policy.name, policyScope: policy.scope,
    policyVersion: policy.version, approvedBy: policy.approvedBy ?? undefined,
    approvedAt: policy.approvedAt ?? undefined, policySource: structuredClone(policy.sourceDocument),
  };
}

function linkSource(row: PlanRow, citation: Citation) {
  const sources = row.sources[citation.family];
  if (!sources.some((source) => source.id === citation.id)) sources.push(citation);
}

function flagConflict(row: PlanRow, message: string, sources: Citation[]) {
  const conflicts = row.policyConflicts ??= [];
  if (!conflicts.includes(message)) conflicts.push(message);
  const references = row.policyConflictSources ??= [];
  for (const source of sources) {
    if (!references.some((ref) => ref.id === source.id)) references.push(source);
    linkSource(row, { ...source, role: 'Conflicting source', reason: message });
  }
}

function addConflict(app: PolicyApplication, message: string) {
  if (!app.conflicts.includes(message)) app.conflicts.push(message);
}

function documentName(type: string, rows: PlanRow[]) {
  return rows.find((row) => row.kind === 'Document' && row.group === type)?.label
    ?? documentTypes.get(type)?.title ?? displayName(type);
}

function matchingRows(type: string, key: string | undefined, rows: PlanRow[]) {
  if (!type) return [];
  return rows.filter((row) => {
    if (row.applicability !== 'Applicable' || (row.policyDocumentType ?? row.group) !== type) return false;
    if (!key) return row.kind === 'Document';
    return row.kind === 'Field' && (row.policyFieldKey === key || row.id === 'doc.' + type + '.' + key);
  });
}

// An expected literal uses the same number/date normalisation as the extraction.
// Retain an explicit monetary currency when comparing typed instructions.
export function policyFieldMatches(field: ExtractedField, expected: string, currency?: string) {
  const value = normalise(expected, field.dataType);
  if (value === null || field.normalisedValue === null) return undefined;
  const expectedCurrency = field.dataType === 'money' && monetaryCurrency(expected);
  if (expectedCurrency && !currency) return undefined;
  if (expectedCurrency && expectedCurrency !== currency) return false;
  if (typeof value === 'string' && typeof field.normalisedValue === 'string')
    return normalText(value) === normalText(field.normalisedValue);
  return value === field.normalisedValue;
}

function creditComparison(policy: Policy, target: PlanRow | undefined, credit: DocumentVersion) {
  if (!target || !policy.expectedValue) return;
  const key = policy.fieldKey!;
  // Insurance coverage depends on the presented invoice and a credit percentage.
  // The percentage itself cannot be compared with a fixed monetary amount.
  if (key === 'coverage') return;
  const literal = policy.expectedValue;
  const citation = target.sources.LC.find((s) => s.role === 'Supplies expected value');
  const term = citation?.anchor && fieldOf(credit, citation.anchor);
  if (term && !unreliable(term)) {
    const currency = fieldOf(credit, 'currency')?.extractedValue;
    const same = policyFieldMatches(term, literal, currency);
    if (same === undefined) return;
    // Amount and shipment date are ceilings in these credits. An earlier date
    // or smaller amount can meet both rules, but warrants its own Bank check.
    if (key === 'amount' || key === 'shipmentDate') {
      const requested = normalise(literal, term.dataType);
      const explicitCurrency = term.dataType === 'money' && monetaryCurrency(literal);
      const conflict = !!(explicitCurrency && currency && explicitCurrency !== currency)
        || (requested !== null && term.normalisedValue !== null && requested > term.normalisedValue);
      return { equivalent: false, conflict, sources: [citation!] };
    }
    const sources = [citation!];
    if (policy.documentType === 'invoice' && key === 'currency')
      sources.push(...target.sources.Global.filter((s) => s.id === 'global-currency'));
    if (policy.documentType === 'invoice' && key === 'goods')
      sources.push(...target.sources.Global.filter((s) => s.id === 'global-goods'));
    return { equivalent: same, conflict: !same, sources };
  }
  if (key === 'originals' || key === 'copies') {
    const count = normalise(literal, 'number');
    if (count === null) return;
    const same = count === Number(target.expected);
    return { equivalent: same, conflict: !same, sources: target.sources.LC };
  }
}

type RowDefinition = Pick<PlanRow, 'id' | 'kind' | 'label' | 'expected' | 'group' | 'prerequisites'>;

function bankRow(policy: Policy, source: Citation, definition: RowDefinition): PlanRow {
  return {
    ...definition, version: 1, classification: 'Mandatory', applicability: 'Applicable',
    applicableWhen: source.reason, criterion: policy.instruction, evidence: policy.expectedEvidence,
    blockers: [], sources: { Global: [], LC: [], Bank: [source] }, bankOnly: true,
    policyDocumentType: policy.documentType || undefined,
    policyFieldKey: policy.fieldKey, policyExpectedValue: policy.expectedValue,
  };
}

function eligiblePolicies(c: CaseRecord): Policy[] {
  const approved = (c.bankPolicies ?? []).filter((p) =>
    p.caseId === c.id && p.scope === 'Case-Specific' && p.approvalStatus === 'Active' &&
    p.approvedBy === c.analyst.id && p.approvedAt && Number.isFinite(Date.parse(p.approvedAt)),
  );
  return [...generalPolicies.filter((p) => p.approvalStatus === 'Active'), ...approved];
}

interface PolicyContext {
  credit: DocumentVersion;
  evidence: { doc: DocumentVersion; fixture: { type: string } }[];
  rows: PlanRow[];
}

function applicableInstruction(policy: Policy, context: PolicyContext) {
  const { credit, evidence, rows } = context;
  const { documentType: type, fieldKey: key, effect } = policy;
  if ((effect === 'document' && !type) || (effect === 'field' && (!key || !type))) return;

  const parent = matchingRows(type, undefined, rows)[0];
  const target = key ? matchingRows(type, key, rows)[0] : parent;
  const presented = evidence.some((input) => input.fixture.type === type);
  if (effect !== 'document' && type && !target && !parent && !presented) return;
  if (policy.scope === 'General' && effect === 'guidance' && type && !target) return;

  let reason = 'The operative credit is ' + credit.caseRef + '. ';
  if (policy.goodsMatch) {
    const goods = fieldOf(credit, 'goods');
    const phrase = words(policy.goodsMatch);
    if (!phrase || !goods || unreliable(goods) ||
      !(' ' + words(goods.extractedValue) + ' ').includes(' ' + phrase + ' ')) return;
    reason += 'Its goods description “' + goods.extractedValue + '” matches “' + policy.goodsMatch + '”. ';
  }
  const name = documentName(type, rows);
  const subject = key ? name + ' · ' + (target && !target.bankOnly ? target.label : displayName(key)) : name;
  reason += policy.scope === 'General' ? policy.applicability :
    'The assigned examiner approved this ' + (type ? 'instruction for ' + subject : 'case-wide instruction') + '.';
  if (policy.scope === 'Case-Specific' && !policy.goodsMatch)
    reason += ' The recorded applicability condition is “' + policy.applicability + '”.';
  const app: PolicyApplication = {
    policyId: policy.id, name: policy.name, scope: policy.scope, effect, applicability: policy.applicability,
    expectedEvidence: policy.expectedEvidence, documentType: type, fieldKey: key, expectedValue: policy.expectedValue,
    reason, impact: '', rowIds: [], conflicts: [], source: policyCitation(policy, reason),
  };
  return { app, parent, target, subject };
}

function requireDocument(policy: Policy, app: PolicyApplication, rows: PlanRow[]) {
  const type = policy.documentType;
  const name = documentName(type, rows);
  const existing = matchingRows(type, undefined, rows).find((r) =>
    r.bankRequiredDocument || r.classification !== 'Optional');
  if (existing) {
    app.impact = 'Adds a Bank source to the required ' + name + ' document check.';
    return existing;
  }
  const optional = rows.find((r) => r.kind === 'Document' && r.group === type && r.classification === 'Optional' &&
    (r.applicability === 'Applicable' || r.applicability === 'If presented'));
  if (optional) {
    // Keep the LC's optional classification and the same finding ID across receipt.
    // While absent, the Bank is the sole source of the presence obligation.
    if (optional.applicability === 'If presented') optional.bankOnly = true;
    optional.bankRequiredDocument = true;
    optional.policyDocumentType = type;
    optional.applicability = 'Applicable';
    optional.applicableWhen = 'Optional under the LC. The Bank requires this document under ' + policy.sourceReference + '.';
    app.impact = 'Requires ' + name + ' under Bank policy. The LC lists it as optional. One document check covers both sources.';
    return optional;
  }
  const listed = rows.find((r) => r.kind === 'Document' && r.group === type);
  const row = bankRow(policy, app.source, {
    id: 'bank.doc.' + type, kind: 'Document', label: name, expected: policy.expectedEvidence,
    group: listed ? 'bank.doc.' + type : type, prerequisites: ['effective-credit'],
  });
  row.bankRequiredDocument = true;
  rows.push(row);
  app.impact = 'Requires an additional document check for ' + name + '.';
  if (listed) app.impact += ' The LC schedule records its separate condition as ' + listed.applicability + '.';
  return row;
}

function requireField(policy: Policy, app: PolicyApplication, context: PolicyContext,
  parent: PlanRow | undefined, subject: string) {
  const key = policy.fieldKey!;
  const targets = matchingRows(policy.documentType, key, context.rows);
  const creditRow = targets.find((r) => !r.bankOnly);
  const relation = creditComparison(policy, creditRow, context.credit);
  let row = targets.find((r) =>
    r.bankOnly && normalText(r.policyExpectedValue ?? '') === normalText(policy.expectedValue ?? ''));
  if (creditRow && (!policy.expectedValue || relation?.equivalent)) row = creditRow;
  if (row) app.impact = 'Adds a Bank source to the existing ' + subject + ' field check.';
  else {
    const expected = policy.expectedValue ?? 'A present, legible ' + displayName(key) + ' field';
    row = bankRow(policy, app.source, {
      id: 'bank.field.' + policyKey(policy), kind: 'Field', label: displayName(key) + ' · ' + policy.name,
      expected, group: parent?.group ?? policy.documentType, prerequisites: [parent?.id ?? 'submitted-' + policy.documentType],
    });
    context.rows.push(row);
    app.impact = 'Adds a Bank field check for ' + subject + '. Expected ' + expected + '.';
  }
  if (relation?.conflict && creditRow) {
    const references = relation.sources.map((s) => s.family + ' ' + s.clause).join(' and ');
    const message = 'Source conflict for ' + subject + '. Bank policy ' + policy.id + ' requires “' +
      policy.expectedValue + '”. The credit check expects “' + creditRow.expected + '” under ' + references + '.';
    addConflict(app, message);
    flagConflict(row, message, [app.source, ...relation.sources]);
    flagConflict(creditRow, message, [app.source, ...relation.sources]);
  }
  return row;
}

function applyInstruction(policy: Policy, context: PolicyContext) {
  const instruction = applicableInstruction(policy, context);
  if (!instruction) return;
  const { app, parent, target, subject } = instruction;
  let row = target;
  switch (policy.effect) {
    case 'document':
      row = requireDocument(policy, app, context.rows);
      break;
    case 'field':
      row = requireField(policy, app, context, parent, subject);
      break;
    case 'guidance':
      app.impact = row ? 'Adds examiner guidance to the existing ' + subject + ' check.'
        : 'Provides examiner guidance ' + (subject ? 'for ' + subject : 'across this case') + '.';
      break;
    case 'human-review':
      if (!row) {
        row = bankRow(policy, app.source, {
          id: 'bank.review.' + policyKey(policy), kind: 'Documentary control', label: policy.name,
          expected: policy.expectedEvidence, group: 'presentation', prerequisites: ['effective-credit'],
        });
        context.rows.push(row);
      }
      row.policyHumanReview = true;
      app.impact = 'Requires the assigned examiner to review ' + (subject || 'this presentation') + '.';
      break;
  }
  if (row) {
    linkSource(row, app.source);
    app.rowIds.push(row.id);
  }
  if (policy.declaredConflict) {
    addConflict(app, policy.declaredConflict);
    if (row) flagConflict(row, policy.declaredConflict, [app.source]);
  }
  return app;
}

function differentBankLiterals(left: Policy, right: Policy, { credit, evidence }: PolicyContext) {
  if (left.documentType !== right.documentType || left.fieldKey !== right.fieldKey) return false;
  const key = left.fieldKey!;
  const doc = evidence.find((input) => input.fixture.type === left.documentType)?.doc;
  const sample = fieldOf(doc, key) ?? fieldOf(credit, key === 'shipmentDate' ? 'latestShipment' : key);
  const type = sample?.dataType ?? 'text';
  const a = normalise(left.expectedValue!, type), b = normalise(right.expectedValue!, type);
  if (a === null || b === null) return false;
  if (type === 'money') {
    const one = monetaryCurrency(left.expectedValue!), two = monetaryCurrency(right.expectedValue!);
    if (one && two && one !== two) return true;
  }
  return normalText(String(a)) !== normalText(String(b));
}

function checkPolicyConflicts(applications: Map<Policy, PolicyApplication>, context: PolicyContext) {
  const fields = [...applications.keys()].filter((p) => p.effect === 'field' && p.expectedValue);
  for (const [index, first] of fields.entries()) {
    for (const second of fields.slice(index + 1)) {
      if (!differentBankLiterals(first, second, context)) continue;
      const left = applications.get(first)!, right = applications.get(second)!;
      const subject = documentName(first.documentType, context.rows) + ' · ' + displayName(first.fieldKey!);
      const message = 'Bank policy conflict for ' + subject + '. ' + first.id + ' v' + first.version +
        ' requires “' + first.expectedValue + '”. ' + second.id + ' v' + second.version + ' requires “' + second.expectedValue + '”.';
      for (const app of [left, right]) {
        addConflict(app, message);
        for (const id of app.rowIds) flagConflict(context.rows.find((r) => r.id === id)!, message, [left.source, right.source]);
      }
    }
  }
}

export function applyBankPolicies(c: CaseRecord, context: PolicyContext): PolicyApplication[] {
  const policies = eligiblePolicies(c);
  const applications = new Map<Policy, PolicyApplication>();
  // A field or guidance can depend on a Bank-required document in the same examination.
  const effects: Policy['effect'][] = ['document', 'field', 'guidance', 'human-review'];
  for (const effect of effects) {
    for (const policy of policies.filter((p) => p.effect === effect)) {
      const application = applyInstruction(policy, context);
      if (application) applications.set(policy, application);
    }
  }
  checkPolicyConflicts(applications, context);
  return policies.flatMap((p) => applications.get(p) ?? []);
}
