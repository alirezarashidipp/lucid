import type { CaseRecord, DocumentVersion, FindingCause, Ref, Status } from './model.ts';
import type { DynamicRubric, PlanRow } from './rubricTypes.ts';
import { policyFieldMatches } from './policyRubric.ts';
import {
  evidenceAddress,
  fieldOf,
  isCurrentExtraction,
  matchedFixture,
  unreliable,
  type ExtractedField,
} from './extractionIntelligence.ts';
export { unreliable } from './extractionIntelligence.ts';

export interface Evidence {
  document: Ref;
  hash: string;
  name: string;
  locator: string;
  fieldKey?: string;
  location?: ExtractedField['location'];
  printed?: string;
  read?: string;
  corrected?: string | number | null;
  receivedAt: string;
  extractedAt?: string;
}
type ResultStatus = Exclude<Status, 'Not Evaluated'>;
interface Observation {
  status: ResultStatus | null;
  observed: string;
  reason: string;
  whatIf: string;
  next: string;
  evidence: Evidence[];
  executed: boolean;
  possibleCause?: string;
  recordedCause?: FindingCause;
  recordedFinding?: Ref;
}
function pointer(doc: DocumentVersion, field?: ExtractedField): Evidence {
  return {
    document: { id: doc.id, version: doc.version },
    hash: doc.contentHash,
    name: doc.name,
    receivedAt: doc.receivedAt,
    locator: field ? evidenceAddress(field.location) : 'Document identity',
    fieldKey: field?.key,
    printed: field?.printedValue,
    location: field && structuredClone(field.location),
    read: doc.extraction?.fields.find((f) => f.key === field?.key)?.extractedValue,
    corrected: field?.humanCorrectedValue,
    extractedAt:
      doc.extraction?.status === 'Recognised'
        ? doc.extraction.events.find((e) =>
            field ? e.operation === 'link' && e.fieldKey === field.key : e.operation === 'classify',
          )?.at
        : undefined,
  };
}
function answer(
  status: ResultStatus | null,
  observed: string,
  reason: string,
  whatIf: string,
  next: string,
  evidence: Evidence[] = [],
  possibleCause?: string,
): Observation {
  return {
    status,
    observed,
    reason,
    whatIf,
    next,
    evidence,
    executed: status !== null && status !== 'Not Applicable',
    possibleCause,
  };
}
function blocked(reason: string, needed: string, evidence: Evidence[] = []) {
  return answer(
    null,
    'Awaiting evidence',
    reason,
    'With ' + needed + ', this check can be evaluated.',
    'Obtain ' + needed + ' and record a new report.',
    evidence,
  );
}
function observeBankRequirement(row: PlanRow, candidates: DocumentVersion[]): Observation {
  const policy = row.sources.Bank.find((s) => s.role !== 'Conflicting source');
  const clause = policy?.clause ?? row.criterion;
  if (row.kind === 'Documentary control') {
    const evidence = candidates.map((d) => pointer(d, row.policyFieldKey ? fieldOf(d, row.policyFieldKey) : undefined));
    return answer(null, 'Examiner review required',
      'The Bank instruction requires a documented examiner review under ' + clause + '.',
      'A recorded review can provide the requested disposition.',
      'Review ' + row.evidence + ' and record the finding-specific action.', evidence);
  }
  if (candidates.length > 1)
    return answer('Uncertain', candidates.length + ' matching documents',
      'Multiple recognised documents could satisfy ' + clause + '.',
      'Identifying the operative document would establish the review basis.',
      'Identify the applicable document version.', candidates.map((d) => pointer(d)));
  const doc = candidates[0];
  if (!doc) {
    if (row.kind === 'Field') return blocked('The source document for the Bank field check is unavailable.', row.evidence);
    return answer('Bank Policy Exception', 'No matching document submitted',
      'The submission contains no recognised ' + row.label + ' for this credit. The Bank requires this evidence under ' + clause + '.',
      'A recognised document matching this credit and type would satisfy the policy presence check.',
      'Obtain ' + row.label + ' and record the updated submission.');
  }
  if (row.kind === 'Document')
    return answer('Passed', doc.extraction!.classification + ' issued by ' + doc.issuer,
      'The registered document type and credit reference match the Bank requirement under ' + clause + '.',
      'A replacement document must match the same policy and credit.',
      'Retain this document as evidence.', [pointer(doc)]);
  const key = row.policyFieldKey!;
  const field = fieldOf(doc, key);
  if (!field)
    return answer('Bank Policy Exception', 'No located ' + key + ' field',
      'The recognised document supplies no located reading for the field required under ' + clause + '.',
      'Located evidence of the field would allow the policy check to proceed.',
      'Obtain the field evidence specified in the Bank instruction.', [pointer(doc)]);
  const evidence = [pointer(doc, field)];
  if (unreliable(field))
    return answer('Uncertain', field.extractedValue || 'Unreadable',
      'The submitted field requires verification before checking ' + clause + '.',
      'A verified reading would allow the Bank comparison to proceed.',
      'Inspect the linked field on the original document.', evidence);
  const currency = field.dataType === 'money' && fieldOf(doc, 'currency');
  const expected = row.policyExpectedValue;
  const match = expected ? policyFieldMatches(field, expected, currency && !unreliable(currency) ? currency.extractedValue : undefined) : true;
  if (currency && expected && /^([A-Z]{3})\s+/.test(expected.trim())) evidence.push(pointer(doc, currency));
  if (match === undefined)
    return answer('Uncertain', field.extractedValue,
      'The policy expectation and the evidenced value require examiner interpretation under ' + clause + '.',
      'Comparable values would allow a determination.',
      'Inspect the expected value and its units against the linked evidence.', evidence);
  return answer(match ? 'Passed' : 'Bank Policy Exception', field.extractedValue,
    (match ? 'The located field satisfies ' : 'The supplied field differs from the requirement in ') + clause +
      '. Observed ' + field.extractedValue + '. Expected ' + row.expected + '.',
    'A replacement reading must be examined against the same Bank instruction.',
    match ? 'Retain the linked evidence for this check.' : 'Review the policy exception with the cited source and field.', evidence);
}
export function observeReport(c: CaseRecord, plan: DynamicRubric) {
  const docs = c.documents.filter(
    (d) =>
      isCurrentExtraction(d) &&
      d.extraction?.status === 'Recognised' &&
      d.extraction.caseRef === plan.creditRef,
  );
  const unknown = c.documents.filter(
    (d) =>
      !d.alternativeFor &&
      !d.pendingAmendment &&
      (!isCurrentExtraction(d) || d.extraction?.status === 'Unverified'),
  );
  const matching = (type: string) => docs.filter((d) => matchedFixture(d)?.type === type);
  const credit = matching('lc')[0];
  const rowName = (group: string) =>
    plan.rows.find((r) => r.kind === 'Document' && r.group === group)?.label ?? group;
  function evaluate(row: PlanRow): Observation {
    const name = rowName(row.group);
    if (row.applicability === 'Not applicable' || row.applicability === 'If presented')
      return answer(
        'Not Applicable',
        row.applicability,
        row.applicableWhen,
        'A change in the effective terms or submission can change applicability.',
        'Retain the cited basis with this version.',
      );
    if (row.applicability === 'Needs review')
      return answer(
        'Uncertain',
        'Condition unresolved',
        row.applicableWhen,
        'A verified trigger would determine whether the requirement applies.',
        'Verify the conditional term.',
      );
    if (row.kind === 'Bank control') return blocked(row.blockers[0] ?? row.criterion, row.evidence);
    if (row.kind === 'Documentary control')
      return blocked(
        row.prerequisites.includes('presentation-date')
          ? 'The formal presentation date has not been recorded for this check.'
          : row.blockers[0] ?? 'The examiner has not recorded the cross-document comparison.',
        row.evidence,
      );
    const candidates = matching(row.group);
    if (candidates.length > 1)
      return answer(
        'Uncertain',
        candidates.length + ' candidate documents',
        'Multiple submitted documents match this type.',
        'Identifying the operative document would establish a comparison basis.',
        'Identify the applicable document version.',
        candidates.map((d) => pointer(d)),
      );
    const doc = candidates[0];
    if (!doc) {
      if (row.kind === 'Field')
        return blocked('This check requires a recognised ' + name + ' for the operative credit.', name);
      if (unknown.length)
        return answer(
          'Uncertain',
          'Unclassified evidence present',
          'The manifest contains an unverified file that may affect document identification.',
          'Identifying the file could satisfy the presence check.',
          'Identify the unverified submission.',
          unknown.map((d) => pointer(d)),
        );
      return answer(
        'Missing',
        'No matching document submitted',
        'The operative schedule requires ' +
          name +
          ' and the recorded submission contains no recognised match.',
        'Submitting the required document would allow its identity and fields to be checked.',
        'Request ' + name + ' and record the updated submission.',
        [],
        'The ' +
          name +
          ' may have been omitted from this submission. Its issuance has not been established.',
      );
    }
    if (row.kind === 'Document') {
      const observed = doc.extraction!.classification + ' issued by ' + doc.issuer;
      const matches = observed === row.expected;
      return answer(
        matches ? 'Passed' : 'Discrepancy',
        observed,
        matches
          ? 'The registered document type and issuer match the schedule.'
          : 'The document identity or issuer differs from the schedule.',
        'Replacing this version would require checking the new document and issuer.',
        matches ? 'Retain this document as evidence.' : 'Verify the issuer against the cited clause.',
        [pointer(doc)],
      );
    }
    const key = row.id.split('.').at(-1)!;
    const field = fieldOf(doc, key);
    if (!field)
      return blocked(
        'The submitted document has no located extraction for ' + row.label + '.',
        'a legible ' + row.label + ' field',
        [pointer(doc)],
      );
    const evidence = [pointer(doc, field)];
    if (unreliable(field)) {
      const different = field.printedValue.trim() !== field.extractedValue.trim();
      return answer(
        'Uncertain',
        field.extractedValue || 'Unreadable',
        different
          ? 'The simulated reading differs from the source transcription on the submitted document.'
          : 'The field has no reliable normalised reading.',
        'A verified reading would allow the comparison to proceed.',
        'Inspect the marked original and refer the field for examiner review.',
        evidence,
        different
          ? 'The extraction may have misread the printed value.'
          : 'The original mark may be ambiguous or difficult to read.',
      );
    }
    const value = field.normalisedValue!;
    let pass: boolean;
    let comparison: string;
    let counterfactual =
      'If a replacement document supplies a different ' +
      row.label.toLowerCase() +
      ', compare that value against ' +
      row.expected +
      '.';
    if (key === 'coverage') {
      const invoices = matching('invoice'),
        invoice = invoices.length === 1 ? invoices[0] : undefined;
      const amount = fieldOf(invoice, 'amount'),
        percent = fieldOf(credit, 'insurancePercent');
      if (!invoice || !amount || !percent)
        return blocked(
          'The coverage calculation requires a unique presented invoice amount and a credit percentage.',
          'the invoice and coverage basis',
          evidence,
        );
      evidence.push(pointer(invoice, amount));
      if (unreliable(amount) || unreliable(percent))
        return blocked(
          'The invoice value or coverage percentage requires verification.',
          'a verified calculation basis',
          evidence,
        );
      const currency = fieldOf(doc, 'currency'),
        invoiced = fieldOf(invoice, 'currency');
      if (
        !currency ||
        !invoiced ||
        unreliable(currency) ||
        unreliable(invoiced) ||
        currency.normalisedValue !== invoiced.normalisedValue
      )
        return blocked(
          'The insurance and invoice currencies require reconciliation.',
          'a comparable currency basis',
          evidence,
        );
      evidence.push(pointer(doc, currency), pointer(invoice, invoiced));
      const minimum = Math.round(Number(amount.normalisedValue) * Number(percent.normalisedValue)) / 100;
      pass = Number(value) >= minimum;
      comparison =
        'Recorded coverage ' +
        field.extractedValue +
        ' against a minimum of ' +
        String(invoiced.normalisedValue) +
        ' ' +
        minimum.toLocaleString('en-US') +
        ' (' +
        percent.extractedValue +
        ' of ' +
        amount.extractedValue +
        ').';
      counterfactual =
        'With the same invoice, coverage of at least ' +
        String(invoiced.normalisedValue) +
        ' ' +
        minimum.toLocaleString('en-US') +
        ' would satisfy this amount check.';
    } else {
      const anchor = row.sources.LC.find((s) => s.role === 'Supplies expected value')?.anchor;
      const target = anchor && fieldOf(credit, anchor);
      if (target) {
        if (unreliable(target))
          return blocked(
            'The expected credit term requires verification.',
            'a verified credit term',
            evidence,
          );
        if (key === 'amount' || key === 'unitPrice') {
          const currency = fieldOf(doc, 'currency'),
            basisCurrency = fieldOf(credit, 'currency');
          if (
            !currency ||
            !basisCurrency ||
            unreliable(currency) ||
            currency.normalisedValue !== basisCurrency.normalisedValue
          )
            return blocked(
              'The money values require a common currency.',
              'a comparable currency basis',
              evidence,
            );
          evidence.push(pointer(doc, currency));
        }
        pass =
          key === 'amount'
            ? Number(value) <= Number(target.normalisedValue)
            : key === 'shipmentDate'
              ? String(value) <= String(target.normalisedValue)
              : value === target.normalisedValue;
        comparison =
          key === 'amount'
            ? 'Compare the invoiced amount with the credit ceiling.'
            : key === 'shipmentDate'
              ? 'Compare the evidenced shipment date with the latest permitted date.'
              : 'Compare the normalised field with the cited credit term.';
        if (key === 'amount') {
          const excess = Number(value) - Number(target.normalisedValue);
          comparison =
            excess > 0
              ? 'The invoice exceeds the credit ceiling by ' +
                fieldOf(doc, 'currency')?.extractedValue +
                ' ' +
                excess.toLocaleString('en-US') +
                '.'
              : 'The invoice is within the recorded credit ceiling.';
          counterfactual =
            'With the same credit terms, an evidenced invoice amount at or below ' +
            target.extractedValue +
            ' would satisfy the ceiling check.';
        } else if (key === 'shipmentDate') {
          const days =
            (Date.parse(String(value)) - Date.parse(String(target.normalisedValue))) / 86400000;
          comparison =
            days > 0
              ? 'Shipment is ' +
                days +
                (days === 1 ? ' calendar day' : ' calendar days') +
                ' after the permitted date.'
              : 'Shipment falls within the permitted date.';
          counterfactual =
            'A documented shipment on or before ' +
            target.extractedValue +
            ' would meet the recorded deadline.';
        } else
          counterfactual =
            'A legible value matching ' +
            target.extractedValue +
            ' would satisfy this literal comparison.';
      } else if (key === 'copies' || key === 'originals') {
        pass = String(value) === row.expected;
        comparison = 'Compare the stated document count with the number in the schedule.';
      } else if (key === 'signed' || row.expected.startsWith('Present and legible')) {
        pass = String(value).trim().length > 0;
        comparison = 'Check the presence of the legible field required by the schedule.';
      } else if (key === 'condition' && String(value).toLowerCase() === 'clean on board') {
        pass = true;
        comparison =
          'The transport document states the clean on-board notation specified by the credit.';
      } else
        return blocked(
          'The available evidence needs interpretation against the clause.',
          row.evidence,
          evidence,
        );
    }
    return answer(
      pass ? 'Passed' : 'Discrepancy',
      field.extractedValue,
      comparison + ' Observed ' + field.extractedValue + '. Expected ' + row.expected + '.',
      counterfactual,
      pass
        ? 'Retain the linked evidence for this check.'
        : 'Verify ' +
            row.label.toLowerCase() +
            ' against the cited clause and request clarification if the difference stands.',
      evidence,
      pass
        ? undefined
        : key === 'shipmentDate'
          ? 'The documented shipment may have taken place after the operative deadline. Confirm the date with the issuer.'
          : key === 'amount' || key === 'unitPrice'
            ? 'The invoice may use a different commercial amount or price from the effective credit. Confirm the invoice basis with its issuer.'
            : undefined,
    );
  }
  return plan.rows.map((row) => {
    if (row.bankOnly) {
      const candidates = row.policyDocumentType ? matching(row.policyDocumentType) : [];
      return { row, observation: observeBankRequirement(row, candidates) };
    }
    // A recorded result can reference a receipt without establishing formal presentation.
    if (row.prerequisites.includes('presentation-date') && row.blockers.length)
      return { row, observation: evaluate(row) };
    const recorded = c.findings
      .filter(
        (f) =>
          f.submissionRevision === c.revision &&
          f.requirement.id === row.id &&
          f.requirement.version === row.version,
      )
      .toSorted((a, b) => b.version - a.version)[0];
    if (recorded) {
      const linked: Evidence[] = [];
      for (const ref of recorded.evidence) {
        const doc = c.documents.find(
          (d) => d.id === ref.document.id && d.version === ref.document.version,
        );
        if (!doc) break;
        const field = doc.extraction?.fields.find((f) => f.key === ref.locator);
        linked.push({
          ...pointer(doc, field),
          locator: field ? evidenceAddress(field.location) : ref.locator,
        });
      }
      if (
        linked.length === recorded.evidence.length &&
        (linked.length || !['Passed', 'Discrepancy'].includes(recorded.status))
      ) {
        const observation = answer(
          recorded.status === 'Not Evaluated' ? null : recorded.status,
          recorded.observed ?? 'No observation recorded',
          recorded.explanation,
          'A change to ' + row.evidence + ' requires a new evaluation against this requirement.',
          recorded.status === 'Passed'
            ? 'Retain the cited evidence for this check.'
            : 'Review the recorded finding and its evidence.',
          linked,
        );
        observation.recordedFinding = { id: recorded.id, version: recorded.version };
        observation.recordedCause = recorded.cause;
        observation.executed = false;
        return { row, observation };
      }
    }
    return { row, observation: evaluate(row) };
  });
}
