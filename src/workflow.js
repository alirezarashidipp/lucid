// Keep the stage identifiers and public labels used by the existing LUCID workspace.
export const stages = [
  { id: 'submit', name: 'Submit Everything' },
  { id: 'analyse', name: 'AI Intelligence' },
  { id: 'file-review', name: 'Interactive Report & Decision' },
];

export const caseFileTab = { id: 'case-file', name: 'Case file' };

export function archivedReportVersion(hash) {
  const match = /^#file-review\/([1-9]\d*)$/.exec(hash);
  const version = match && Number(match[1]);
  return Number.isSafeInteger(version) ? version : null;
}

export function viewFromHash(hash) {
  if (hash === '#' + caseFileTab.id) return caseFileTab;
  if (archivedReportVersion(hash) !== null) return stages[2];
  return stages.find((stage) => '#' + stage.id === hash) ?? stages[0];
}
