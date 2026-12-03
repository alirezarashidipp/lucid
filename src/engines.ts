import { appendEvent, type CaseRecord, type EngineResult, type Ref, type Report } from './model.ts';

import { buildRubric, syncRubric } from './requirementIntelligence.ts';
import { versions } from './requirementRules.ts';
import { extractionVersion, isCurrentExtraction, syncExtractions } from './extractionIntelligence.ts';
import { explainReport, explanationVersion, findingSignature } from './explainableIntelligence.ts';
import { currentRootCause } from './findingCauses.ts';

const asRef = ({ id, version }: Ref): Ref => ({ id, version });

function receivedCreditClauses(c: CaseRecord) {
  return c.sources.filter(
    (source) =>
      source.family === 'LC' &&
      source.document &&
      c.documents.some(
        (doc) =>
          doc.kind === 'LC' && doc.id === source.document?.id && doc.version === source.document.version,
      ),
  );
}

export function requirementReadiness(c: CaseRecord, rubric = buildRubric(c)): EngineResult {
  const clauses = receivedCreditClauses(c);
  return {
    engine: 'Requirement Intelligence',
    input: 'Global rules, LC conditions and bank policies',
    output:
      rubric.state === 'Established'
        ? rubric.reason
        : (clauses.length ? clauses.length + ' linked LC clause(s) available. ' : '') +
          'Documentary scope awaits a sourced letter of credit. ' +
          rubric.reason,
  };
}
export function extractionReadiness(c: CaseRecord): EngineResult {
  const known = c.documents.filter(
    (doc) => isCurrentExtraction(doc) && doc.extraction?.status === 'Recognised',
  );
  const readings = known.reduce((count, doc) => count + doc.extraction!.fields.length, 0);
  const unverified = c.documents.length - known.length;
  return {
    engine: 'Extraction Intelligence',
    input: 'Documents received for this case',
    output: c.documents.length
      ? `Recognised files: ${known.length}. Simulated field readings: ${readings}. Unverified files: ${unverified}.`
      : 'No document evidence has been received.',
  };
}
export function comparisonReadiness(c: CaseRecord, rubric = buildRubric(c)): EngineResult {
  const latest = c.reports.at(-1);
  return {
    engine: 'Gap & Discrepancy Intelligence',
    input: 'Case requirements and document evidence',
    output:
      latest && reportIsCurrent(c)
        ? latest.steps[2].output
        : rubric.state === 'Established'
          ? 'The recorded examination compares the operative schedule with the submitted evidence.'
          : 'No definitive documentary comparison is available.',
  };
}
export function explanationReadiness(c: CaseRecord): EngineResult {
  const last = c.reports.at(-1);
  return {
    engine: 'Explainable Intelligence',
    input: 'Findings, their sources and evidence',
    output:
      last && reportIsCurrent(c)
        ? last.steps[3].output
        : 'The examination report links each check to its supporting rules and evidence.',
  };
}

export function checkReadiness(c: CaseRecord, rubric = buildRubric(c)): EngineResult[] {
  return [
    requirementReadiness(c, rubric),
    extractionReadiness(c),
    comparisonReadiness(c, rubric),
    explanationReadiness(c),
  ];
}

function examinationReviewEvents(c: CaseRecord) {
  // The case audit retains historical desk work. Current reports capture in-scope review only.
  return (c.reviewEvents ?? []).filter((event) =>
    event.requirement?.id !== 'bank.basis' && event.requirement?.id !== 'bank.amount',
  );
}

function snapshotReviewEvents(c: CaseRecord) {
  const events = structuredClone(examinationReviewEvents(c));
  for (const event of events) {
    if (event.status !== 'Not Evaluated') continue;
    // Older review commands encoded the outcome in the third baseline slot.
    // Keep the evidence comparison, so a completed check survives this schema change.
    event.status = null;
    if (event.basis) {
      try {
        const basis = JSON.parse(event.basis);
        if (Array.isArray(basis) && basis[2] === 'Not Evaluated') {
          basis[2] = null;
          event.basis = JSON.stringify(basis);
        }
      } catch {
        // An unrecognised signature must not qualify as a current disposition.
      }
    }
  }
  return events;
}

export function reportIsCurrent(c: CaseRecord): boolean {
  const existing = c.reports.at(-1);
  return (
    !!existing &&
    existing.revision === c.revision &&
    existing.rubric?.ruleVersions?.engine === versions.engine &&
    (existing.reviewEvents?.length ?? 0) === examinationReviewEvents(c).length &&
    existing.rubric?.signature === c.rubric?.signature &&
    existing.extraction?.engineVersion === extractionVersion &&
    existing.examination?.engineVersion === explanationVersion &&
    existing.examination.inputFindings === findingSignature(c)
  );
}
export function prepareAnalysis(c: CaseRecord, at: string): boolean {
  const extractionChanged = syncExtractions(c, at);
  const rubricChanged = syncRubric(c, at);
  return extractionChanged || rubricChanged;
}

export function recordReadiness(c: CaseRecord, at: string): Report {
  prepareAnalysis(c, at);
  const rubric = c.rubric!;
  if (reportIsCurrent(c)) return c.reports.at(-1)!;
  const report: Report = {
    id: c.id + '-readiness',
    version: c.reports.length + 1,
    caseId: c.id,
    kind: 'Examination',
    reviewEvents: snapshotReviewEvents(c),
    revision: c.revision,
    createdAt: at,
    documentRefs: c.documents.map(asRef),
    lcClauseRefs: receivedCreditClauses(c).map(asRef),
    sourceRefs: c.sources
      .filter(
        (s) =>
          !s.document ||
          c.documents.some((d) => d.id === s.document?.id && d.version === s.document.version),
      )
      .map(asRef),
    findingRefs: [],
    rubric: structuredClone(rubric),
    extraction: {
      engineVersion: extractionVersion,
      documents: c.documents.map((doc) => structuredClone(doc.extraction!)),
    },
    steps: checkReadiness(c, rubric),
    submission: { ...c.submission },
  };
  report.examination = explainReport(c, rubric, report, at);
  for (const finding of report.examination.rows) {
    finding.confirmedRootCause = currentRootCause(report, finding);
  }
  report.findingRefs = report.examination.rows.map(asRef);
  const completed = report.examination.rows.filter((row) =>
    row.replay.some((s) => s.stage === 'Rule Evaluation'),
  ).length;
  const count = report.examination.rows.length;
  report.steps[2].output =
    completed + (completed === 1 ? ' check was' : ' checks were') + ' executed for this report.';
  report.steps[3].output =
    count + (count === 1 ? ' check is' : ' checks are') + ' explained in the recorded examination.';
  c.reports.push(report);
  appendEvent(c, 'Readiness recorded', at, asRef(report));
  return report;
}
