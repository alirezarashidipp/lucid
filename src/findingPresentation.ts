import type { ExplainedFinding } from './explainableIntelligence.ts';
import type { Report, ReviewEvidence } from './model.ts';
import { currentRootCause, issueTypeFor, potentialRootCauseFor } from './findingCauses.ts';

const applicantCheck = 'doc.invoice.applicant';
const buyerNameLabel = 'Buyer Name (Applicant)';

export function confirmationLinks(report: Report, proof: ReviewEvidence) {
  const source = report.extraction?.documents.find((doc) => doc.document.id === proof.id &&
    doc.document.version === proof.version && doc.hash === proof.hash);
  const locations = proof.locations?.length ? proof.locations : [proof];
  return locations.map(({ locator, fieldKey }) => {
    const field = fieldKey && source?.fields.find((entry) => entry.key === fieldKey);
    return { fieldKey, label: [proof.name + ' · v' + proof.version, locator, field && field.label].filter(Boolean).join(' · ') };
  });
}

// Older reports retain their original schema. Resolve their labels against that snapshot.
export function findingCauses(report: Report, finding: ExplainedFinding) {
  return {
    issueType: finding.issueType ?? issueTypeFor(finding),
    potential: finding.potentialRootCause === undefined ? potentialRootCauseFor(finding) : finding.potentialRootCause,
    confirmed: finding.confirmedRootCause === undefined ? currentRootCause(report, finding) : finding.confirmedRootCause,
  };
}

export function findingLabel(finding: ExplainedFinding) {
  return finding.requirement.id === applicantCheck
    ? finding.title.replace(/\bApplicant$/, buyerNameLabel)
    : finding.title;
}

export function describeFinding(finding: ExplainedFinding, report: Report) {
  const { LC, Global, Bank } = finding.sources;
  const basis = finding.bankOnly || finding.kind === 'Bank control' ? Bank.find((s) => s.role !== 'Conflicting source') ?? Bank[0] :
    LC.find((source) => source.role === 'Removes obligation') ??
    LC.find((source) => source.role === 'Supplies expected value') ?? LC[0] ?? Global[0] ?? Bank[0];
  const rows = report.rubric?.rows ?? [];
  const row = rows.find((item) => item.id === finding.requirement.id);
  const parent = finding.kind === 'Field' &&
    rows.find((item) => item.kind === 'Document' && item.group === finding.group);
  const buyerName = finding.requirement.id === applicantCheck;
  const buyerTerm = buyerName && basis?.role === 'Supplies expected value' &&
    basis.anchor === 'applicant' && basis.document && basis.text === finding.expected;

  let why = finding.criterion;
  if (finding.status === 'Not Applicable') {
    why = finding.answers.why;
  } else if (buyerTerm && row?.applicability === 'Applicable' &&
    LC.some((source) => source.role === 'Creates obligation')) {
    why = 'The LC identifies this company as the buyer and requires its name on the commercial invoice.';
  } else if (basis?.role === 'Supplies expected value') {
    why = 'The effective LC states “' + basis.text + '” under “' + basis.clause + '”. ' + why;
  }

  let assessment = finding.answers.why;
  // Field comparisons append both card values to the stored explanation.
  const values = ' Observed ' + finding.observed + '. Expected ' + finding.expected + '.';
  if (!finding.recordedFinding && row?.kind === 'Field' && assessment.endsWith(values)) {
    assessment = assessment.slice(0, -values.length);
    if (parent && assessment === 'Compare the normalised field with the cited credit term.') {
      const subject = 'The ' + row.label.toLowerCase() + ' on the ' + parent.label.toLowerCase();
      assessment = subject + (finding.status === 'Passed' ? ' matches the LC.' : ' differs from the LC.');
    } else if (assessment === 'Check the presence of the legible field required by the schedule.') {
      assessment = finding.status === 'Passed' ? 'The required field is present and legible.' :
        'The required field could not be read on the submitted document.';
    } else if (assessment === 'Compare the stated document count with the number in the schedule.') {
      assessment = finding.status === 'Passed' ? 'The document count matches the LC schedule.' :
        'The document count differs from the LC schedule.';
    }
  }
  const buyerEvidence = finding.evidence.find((item) => item.fieldKey === 'applicant');
  if (buyerTerm && finding.status === 'Passed' && !finding.recordedFinding &&
    buyerEvidence?.read === finding.observed && buyerEvidence.corrected == null &&
    finding.expected === finding.observed) {
    assessment = 'The buyer name on the commercial invoice matches the buyer identified in the LC.';
  }
  const routinePass = finding.status === 'Passed' && !finding.policyHumanReview && [
    'Retain the linked evidence for this check.',
    'Retain this document as evidence.',
  ].includes(finding.answers.next);

  return {
    title: buyerName ? buyerNameLabel : row?.label ?? finding.title,
    context: parent ? parent.label : finding.kind,
    basis,
    why,
    assessment,
    next: routinePass ? 'No corrective action required for this check.' : finding.answers.next,
  };
}
