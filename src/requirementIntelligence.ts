import { fixtureByHash, type RegisteredFixture, type ScheduleItem } from './fixtureRegistry.ts';
import {
  extractionVersion,
  matchedFixture,
  isCurrentExtraction,
  effectiveField,
} from './extractionIntelligence.ts';
import { globalRules, versions } from './requirementRules.ts';
import { planBreakdown } from './planBreakdown.ts';
import { applyBankPolicies } from './policyRubric.ts';
import type { CaseRecord, DocumentVersion, Family } from './model.ts';
import type { Applicability, Citation, DynamicRubric, PlanRow } from './rubricTypes.ts';

type Input = { doc: DocumentVersion; fixture: RegisteredFixture };
type Columns = Record<Family, Citation[]>;
const columns = (): Columns => ({ Global: [], LC: [], Bank: [] });
const names: Record<string, string> = {
  applicant: 'Applicant',
  beneficiary: 'Beneficiary',
  goods: 'Goods description',
  signed: 'Signature',
  shipmentDate: 'Shipment date',
  portLoading: 'Departure',
  portDischarge: 'Destination',
  amount: 'Invoice amount',
  coverage: 'Insurance coverage',
  crateMark: 'Crate mark',
};
const label = (key: string) =>
  names[key] ??
  key[0].toUpperCase() + key.slice(1).replace(/[A-Z]/g, (letter) => ' ' + letter.toLowerCase());

function sourceRow(input: Input, key: string) {
  const original = input.doc.extraction?.fields.find((f) => f.key === key);
  const field = original && effectiveField(original);
  if (
    !field ||
    field.normalisedValue == null ||
    field.reviewStatus === 'Needs review' ||
    field.sourceHash !== input.doc.contentHash ||
    field.sourceDocument.id !== input.doc.id ||
    field.sourceDocument.version !== input.doc.version
  )
    return;
  return {
    label: field.label,
    raw: String(field.normalisedValue),
    value: field.extractedValue,
    location: field.location,
  };
}
function lc(input: Input, key: string, role: string, reason: string): Citation {
  const row = sourceRow(input, key);
  if (!row) throw new Error('Source row unavailable: ' + key);
  return {
    id:
      input.doc.id +
      '-' +
      (input.fixture.requirementSpecs?.find((s) => s.anchor === key)?.clause ?? key),
    version: input.doc.version,
    family: 'LC',
    clause: row.label,
    edition: input.fixture.reference + ' · file v' + input.doc.version,
    role,
    reason,
    text: row.value,
    document: { id: input.doc.id, version: input.doc.version },
    hash: input.doc.contentHash,
    anchor: key,
    page: row.location.page,
  };
}
function global(key: keyof typeof globalRules, reason: string): Citation {
  const rule = globalRules[key];
  return {
    id: 'global-' + key,
    version: 1,
    family: 'Global',
    ...rule,
    edition: rule.edition + ' · demo profile ' + versions.global,
    role: 'Interprets',
    reason,
  };
}
function creditedInputs(c: CaseRecord) {
  const inputs: Input[] = [];
  const unverified: DocumentVersion[] = [];
  for (const doc of c.documents) {
    const f = matchedFixture(doc);
    if (f && isCurrentExtraction(doc)) inputs.push({ doc, fixture: f });
    else unverified.push(doc);
  }
  return { inputs, unverified };
}
function appearsToAffectBasis(doc: DocumentVersion, c: CaseRecord) {
  const name = doc.name ?? '';
  return (
    doc.kind === 'LC' ||
    ['lc', 'amendment'].includes(matchedFixture(doc)?.type ?? '') ||
    /amendment|letter[ _-]*of[ _-]*credit|(?:^|[^a-z])(?:lc|amd)(?:[^a-z]|$)/i.test(name) ||
    c.documentHistory?.some(
      (old) =>
        old.id === doc.id && ['lc', 'amendment'].includes(fixtureByHash(old.contentHash)?.type ?? ''),
    )
  );
}

function basisFor(c: CaseRecord, inputs: Input[], unverified: DocumentVersion[]) {
  const credits = inputs.filter((i) => i.fixture.type === 'lc');
  const amendments = inputs.filter((i) => i.fixture.type === 'amendment');
  const notes: string[] = [];
  const citations: Citation[] = [];
  let reason = '';
  const credit = credits[0];
  const possibleChanges = unverified.filter(
    (doc) => !doc.pendingAmendment && appearsToAffectBasis(doc, c),
  );
  for (const d of unverified.filter((d) => d.pendingAmendment))
    notes.push(
      'Pending amendment verification · ' +
        d.name +
        '. The previously verified credit terms remain operative.',
    );
  if (credits.length > 1) reason = 'Multiple issued credits are active. Identify the operative version.';
  else if (possibleChanges.length)
    reason =
      'A possible credit or amendment is unverified. Review the effect of ' +
      possibleChanges.map((doc) => doc.name).join(', ') +
      '.';
  else if (!credit)
    reason = amendments.length
      ? 'An amendment is present without its issued credit.'
      : 'Upload a recognised issued credit to establish the documentary scope.';
  else if (c.tradeRef && c.tradeRef !== credit.fixture.caseRef)
    reason = 'The registered credit and the case reference conflict.';

  if (unverified.length)
    notes.push(unverified.length + ' unverified file(s) excluded from source evidence.');
  const removed = new Map<string, Input>();
  for (const input of credits)
    if (sourceRow(input, 'reference'))
      citations.push(
        lc(
          input,
          'reference',
          'Identifies submitted credit',
          'This received file identifies an issued credit.',
        ),
      );
  if (credit && !reason) {
    const specs = credit.fixture.requirementSpecs ?? [];
    const essentials = [
      'reference',
      'requirements',
      'currency',
      'amount',
      'latestShipment',
      'expiry',
      ...specs.map((s) => s.anchor),
    ];
    if (
      !specs.length ||
      sourceRow(credit, 'reference')?.raw !== credit.fixture.caseRef ||
      essentials.some((key) => !sourceRow(credit, key)) ||
      specs.some(
        (s) => !s.expectedFields.length || !s.issuer || sourceRow(credit, s.anchor)?.raw !== s.text,
      ) ||
      !Number.isFinite(Number(sourceRow(credit, 'amount')?.raw))
    )
      reason = 'A required credit term or schedule clause is incomplete. Verify the operative terms.';
    else {
      const sequences = new Set<number>();
      for (const item of amendments.toSorted(
        (a, b) => (a.fixture.amendment?.sequence ?? 0) - (b.fixture.amendment?.sequence ?? 0),
      )) {
        const am = item.fixture.amendment;
        const verifiedTerms =
          am &&
          [am.anchor, am.statusAnchor, 'authority'].every((key) => {
            const term = sourceRow(item, key);
            return !!term && term.raw === item.fixture.rows.find((row) => row.key === key)?.raw;
          });
        if (
          !am ||
          am.caseRef !== credit.fixture.caseRef ||
          sourceRow(item, 'lcRef')?.raw !== credit.fixture.caseRef ||
          !verifiedTerms
        ) {
          reason = 'Amendment identity, authority or terms cannot be established.';
          break;
        }
        const proposed = am.status === 'proposed';
        citations.push(
          lc(
            item,
            am.statusAnchor,
            proposed ? 'Proposal only' : 'Amendment status',
            'Status recorded in the submitted amendment.',
          ),
          lc(
            item,
            'authority',
            'Authority evidence',
            'Identifies the authority and acceptance evidence recorded in this synthetic file.',
          ),
        );
        if (proposed) {
          citations.push(
            lc(
              item,
              am.anchor,
              'Proposes change',
              'The applicant requested this change. The filed proposal records no operative amendment.',
            ),
          );
          notes.push(
            item.fixture.reference + ' is a proposal. The request does not change the schedule.',
          );
          continue;
        }
        if (
          am.status !== 'effective' ||
          !Number.isInteger(am.sequence) ||
          sequences.has(am.sequence) ||
          am.sequence !== sequences.size + 1 ||
          !am.removes.length ||
          am.removes.some((t) => !specs.some((s) => s.type === t))
        ) {
          reason = 'The effective amendment sequence or scope is unresolved.';
          break;
        }
        sequences.add(am.sequence);
        citations.push(
          lc(
            item,
            am.anchor,
            'Amends schedule',
            'This effective amendment changes the cited documentary condition.',
          ),
        );
        for (const type of am.removes) removed.set(type, item);
        notes.push(item.fixture.reference + ' is effective for this synthetic presentation.');
      }
    }
  }
  const state: DynamicRubric['state'] = reason
    ? !credit && !amendments.length && !possibleChanges.length
      ? 'Undetermined'
      : 'Needs review'
    : 'Established';
  return {
    credit,
    state,
    reason: reason || 'Plan derived from the received credit and its effective amendments.',
    notes,
    citations,
    removed,
  };
}

export function resolveCondition(
  test: ScheduleItem['conditionTest'],
  raw: string | undefined,
): Applicability {
  if (!test || test.operator !== '>' || !raw?.trim() || !Number.isFinite(Number(raw)))
    return 'Needs review';
  return Number(raw) > test.value ? 'Applicable' : 'Not applicable';
}
function applicability(
  spec: ScheduleItem,
  credit: Input,
  removed: boolean,
  present: boolean,
): Applicability {
  if (removed) return 'Not applicable';
  if (spec.classification === 'Optional') return present ? 'Applicable' : 'If presented';
  if (spec.classification !== 'Conditional') return 'Applicable';
  const test = spec.conditionTest;
  const raw = test && sourceRow(credit, test.field)?.raw;
  return resolveCondition(test, raw);
}

function fieldPlan(key: string, spec: ScheduleItem, credit: Input) {
  const anchors: string[] = [];
  const take = (key: string) => {
    const r = sourceRow(credit, key);
    if (r) anchors.push(key);
    return r?.value;
  };
  let expected: string | undefined;
  let criterion = 'Inspect the stated field in the evidence required by the schedule clause.';
  switch (key) {
    case 'applicant':
    case 'beneficiary':
    case 'goods':
    case 'quantity':
    case 'unitPrice':
    case 'currency':
    case 'portLoading':
    case 'portDischarge':
      expected = take(key);
      criterion = 'Compare the stated value with the referenced credit term in context.';
      break;
    case 'amount':
      expected = take('amount');
      take('requirements');
      criterion =
        'Compare the invoice total with the credit ceiling and its express no-excess condition.';
      break;
    case 'shipmentDate':
      expected = take('latestShipment');
      criterion = 'Check that the documented shipment date is on or before the credit deadline.';
      break;
    case 'coverage': {
      const percent = take('insurancePercent');
      expected = percent ? 'At least ' + percent + ' of the presented invoice value' : undefined;
      criterion =
        'Calculate the cover from the presented invoice value and compare it with the insurance certificate.';
      break;
    }
    case 'originals':
    case 'copies':
      expected = spec[key]?.toString();
      criterion = 'Count the specified items in the presented certificate set.';
      break;
    case 'condition':
      expected = 'Clean on-board notation';
      criterion = 'Inspect the transport notation required by this clause.';
      break;
    case 'signed':
      expected = 'Signature on the invoice';
      criterion = 'Inspect the signature called for in the credit schedule.';
      break;
    default:
      expected = 'Present and legible; the credit gives no fixed literal.';
      break;
  }
  return {
    anchors,
    expected: expected ?? 'Expected value needs source review.',
    criterion,
    unresolved: expected === undefined,
  };
}

function documentaryRows(credit: Input, inputs: Input[], removed: Map<string, Input>): PlanRow[] {
  const result: PlanRow[] = [];
  for (const spec of credit.fixture.requirementSpecs ?? []) {
    const amendment = removed.get(spec.type);
    const presented = inputs.some(
      (i) => i.fixture.caseRef === credit.fixture.caseRef && i.fixture.type === spec.type,
    );
    const applies = applicability(spec, credit, !!amendment, presented);
    const refs = columns();
    refs.LC.push(
      lc(
        credit,
        spec.anchor,
        spec.classification === 'Optional' ? 'Lists optional item' : 'Creates obligation',
        'The submitted LC identifies the document, its issuer and its particulars.',
      ),
    );
    if (spec.conditionTest && sourceRow(credit, spec.conditionTest.field))
      refs.LC.push(lc(credit, spec.conditionTest.field, 'Resolves condition', spec.condition));
    if (amendment) {
      refs.LC.push(
        lc(
          amendment,
          amendment.fixture.amendment!.anchor,
          'Removes obligation',
          'The operative amendment deletes this schedule item.',
        ),
        lc(
          amendment,
          'authority',
          'Supports effectiveness',
          'The fixture records the issuing authority and beneficiary acceptance.',
        ),
      );
      refs.Global.push(global('amendment', 'Context for determining which amendment terms govern.'));
    }
    const id = 'doc.' + spec.type;
    const blockers =
      applies === 'Needs review' ? ['Resolve the condition against a legible credit term.'] : [];
    const document: PlanRow = {
      id,
      version: 1,
      kind: 'Document',
      label: spec.name,
      group: spec.type,
      classification: spec.classification,
      applicability: applies,
      applicableWhen: amendment
        ? 'Withdrawn by ' + amendment.fixture.reference + '.'
        : spec.condition ||
          (spec.classification === 'Optional' ? 'When presented.' : 'The schedule clause is operative.'),
      expected: spec.name + ' issued by ' + spec.issuer,
      criterion: 'Establish document identity and the issuer specified in the schedule.',
      evidence: spec.name + ' and its issuer identification',
      prerequisites: ['effective-credit'],
      blockers,
      sources: refs,
    };
    result.push({ ...document, expectedProvider: spec.expectedProvider });
    for (const key of spec.expectedFields) {
      const field = fieldPlan(key, spec, credit);
      const sources = { Global: [...refs.Global], LC: [...refs.LC], Bank: [] as Citation[] };
      sources.LC.push(
        ...field.anchors.map((anchor) =>
          lc(credit, anchor, 'Supplies expected value', 'Credit term used in this planned comparison.'),
        ),
      );
      sources.Global.push(
        global('consistency', 'Guides the contextual reading of this documentary field.'),
      );
      if (spec.type === 'invoice' && key === 'goods')
        sources.Global.push(global('goods', 'Guides comparison of the invoice description.'));
      if (spec.type === 'invoice' && key === 'currency') {
        sources.Global.push(global('currency', 'Guides the invoice currency check.'));
        if (sourceRow(credit, 'currency')?.raw === 'USD')
          sources.Global.push(
            global('dollar', 'Guides interpretation if the invoice uses a dollar symbol.'),
          );
      }
      const fieldBlockers = [...blockers];
      if (applies === 'Applicable' && !presented)
        fieldBlockers.push('Await ' + spec.name + ' before checking this field.');
      if (field.unresolved) fieldBlockers.push('Verify the expected value in the credit.');
      if (
        applies === 'Applicable' &&
        key === 'coverage' &&
        !inputs.some((i) => i.fixture.type === 'invoice' && i.fixture.caseRef === credit.fixture.caseRef)
      )
        fieldBlockers.push('Await the invoice value for the coverage calculation.');
      result.push({
        ...document,
        id: id + '.' + key,
        kind: 'Field',
        label: label(key),
        expected: field.expected,
        criterion: field.criterion,
        evidence: spec.name + ' · ' + label(key),
        prerequisites: key === 'coverage' ? [id, 'doc.invoice.amount'] : [id],
        blockers: fieldBlockers,
        sources,
      });
    }
  }
  return result;
}

function consistencyAndTimingChecks(credit: Input, inputs: Input[]): PlanRow[] {
  const common = {
    kind: 'Documentary control' as const,
    group: 'presentation',
    version: 1,
    classification: 'Mandatory' as const,
    applicability: 'Applicable' as const,
    applicableWhen: 'Examination of a presentation under the operative credit.',
  };
  const alignment = global(
    'consistency',
    'The demo Global profile plans a consistency check across related documentary data.',
  );
  alignment.role = 'Defines comparison';
  const rows: PlanRow[] = [
    {
      ...common,
      id: 'check.consistency',
      label: 'Cross-document consistency',
      expected: 'Compatible data across the presented documents and credit',
      criterion: alignment.text,
      evidence: 'Related data points in the credit and submitted evidence',
      prerequisites: ['related-documentary-data'],
      blockers: inputs.some((i) => !['lc', 'amendment'].includes(i.fixture.type))
        ? []
        : ['Await related presentation evidence.'],
      sources: { Global: [alignment], LC: [], Bank: [] },
    },
  ];
  for (const key of ['expiry', 'presentationDays']) {
    const term = sourceRow(credit, key);
    if (!term) continue;
    const expiry = key === 'expiry';
    const refs = columns();
    refs.LC.push(
      lc(credit, key, 'Defines timing', 'The operative credit supplies the time limit for this check.'),
    );
    if (expiry)
      refs.Global.push(global('expiry', 'Guides interpretation of the credit expiry for presentation.'));
    rows.push({
      ...common,
      id: 'check.' + key,
      label: expiry ? 'Presentation expiry' : 'Presentation period',
      expected: expiry ? term.value : term.raw + ' calendar days after shipment',
      criterion: expiry
        ? 'Compare the evidenced presentation date to the credit expiry and review any applicable exception.'
        : 'Compare the evidenced presentation date and shipment date using the stated credit period.',
      evidence: expiry ? 'Dated presentation record' : 'Dated presentation record and shipment evidence',
      prerequisites: expiry ? ['presentation-date'] : ['presentation-date', 'shipment-date'],
      blockers: [
        'A documentary presentation date must be evidenced. A file upload timestamp cannot establish it.',
      ],
      sources: refs,
    });
  }
  return rows;
}

export function buildRubric(c: CaseRecord, at = c.history.at(-1)?.at ?? c.openedAt): DynamicRubric {
  const { inputs, unverified } = creditedInputs(c);
  const basis = basisFor(c, inputs, unverified);
  const credit = basis.state === 'Established' ? basis.credit : undefined;
  const rows = credit ? documentaryRows(credit, inputs, basis.removed) : [];
  if (credit) rows.push(...consistencyAndTimingChecks(credit, inputs));
  const policyApplications = credit ? applyBankPolicies(c, {
    credit: credit.doc, evidence: inputs.filter((i) => i.fixture.caseRef === credit.fixture.caseRef), rows,
  }) : [];
  const planned = planBreakdown(rows);
  const bankRequiredDocuments = planned.required.filter((row) => row.bankRequiredDocument).length;
  const uncertain = rows.some((r) => r.applicability === 'Needs review');
  const signature = JSON.stringify([
    versions,
    extractionVersion,
    c.tradeRef,
    basis.state,
    basis.reason,
    policyApplications,
    ...inputs
      .filter((i) => ['lc', 'amendment'].includes(i.fixture.type))
      .map((i) =>
        i.doc.extraction!.fields.map((f) => [
          f.key,
          f.humanCorrectedValue ?? f.normalisedValue,
          f.reviewStatus,
        ]),
      ),
    c.documents.map((d) => [d.id, d.version, d.contentHash, d.fixtureId, d.caseRef, d.name]),
  ]);
  return {
    caseId: c.id,
    caseRevision: c.revision,
    generatedAt: at,
    version: 1,
    signature,
    ruleVersions: { ...versions },
    state: uncertain ? 'Needs review' : basis.state,
    reason: uncertain ? 'A conditional requirement needs a verified trigger.' : basis.reason,
    creditRef: credit?.fixture.caseRef ?? null,
    notes: basis.notes,
    basis: basis.citations,
    policyApplications,
    rows,
    counts: {
      requiredDocuments:
        credit && !uncertain
          ? planned.required.length - bankRequiredDocuments
          : null,
      ...(bankRequiredDocuments ? { bankRequiredDocuments } : {}),
      expectedFields: credit && !uncertain ? planned.fields.length : null,
      ...planned.counts,
    },
  };
}

export function syncRubric(c: CaseRecord, at?: string) {
  const next = buildRubric(c, at);
  if (c.rubric?.signature === next.signature) return false;
  if (c.rubric) {
    (c.rubricHistory ??= []).push(c.rubric);
    next.version = c.rubric.version + 1;
  }
  for (const row of next.rows) row.version = next.version;
  c.rubric = next;
  c.requirements = next.rows.filter((r) => r.kind === 'Document');
  return true;
}
