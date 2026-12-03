import type { PlanRow } from './rubricTypes.ts';

export const examinationCategories = [
  { key: 'documentChecks', label: 'Document Checks', question: 'Are the required documents available?' },
  { key: 'fieldChecks', label: 'Field Checks', question: 'Does the information meet the requirements?' },
] as const;

export function documentAndFieldTotal(counts: { documentChecks: number; fieldChecks: number }) {
  return counts.documentChecks + counts.fieldChecks;
}

export function planBreakdown(rows: PlanRow[]) {
  const applicable = rows.filter((row) => row.applicability === 'Applicable');
  const documents = applicable.filter((row) => row.kind === 'Document');
  const fields = applicable.filter((row) => row.kind === 'Field');
  const timing = applicable.filter((row) => row.kind === 'Documentary control');
  const counts = { documentChecks: documents.length, fieldChecks: fields.length };
  return {
    applicable,
    documents,
    required: documents.filter((row) => row.classification !== 'Optional' || row.bankRequiredDocument),
    fields,
    timing,
    counts: {
      ...counts,
      consistencyAndTimingChecks: timing.length,
      examinationChecks: documentAndFieldTotal(counts),
    },
  };
}
