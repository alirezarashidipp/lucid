import {
  fixtureByHash,
  type EvidenceLocation,
  type FixtureRow,
  type RegisteredFixture,
} from './fixtureRegistry.ts';
import type { CaseRecord, DocumentVersion, Ref } from './model.ts';

export const extractionVersion = '1.0';
type Value = string | number;
export interface ExtractedField {
  key: string;
  label: string;
  dataType: FixtureRow['dataType'];
  extractedValue: string;
  normalisedValue: Value | null;
  humanCorrectedValue: Value | null;
  printedValue: string;
  sourceDocument: Ref;
  sourceHash: string;
  location: EvidenceLocation;
  confidenceScore: number;
  confidenceStatus: 'High' | 'Moderate' | 'Uncertain' | 'Unreadable';
  reviewStatus: 'Unreviewed' | 'Needs review' | 'Reviewed';
}
export interface ProcessingEvent {
  sequence: number;
  operation:
    | 'classify'
    | 'ocr'
    | 'handwriting'
    | 'multimodal'
    | 'read'
    | 'extract'
    | 'normalise'
    | 'link';
  label: string;
  at: string;
  fieldKey?: string;
}
export interface DocumentExtraction {
  engineVersion: string;
  document: Ref;
  hash: string;
  fixtureId: string | null;
  caseRef: string | null;
  status: 'Recognised' | 'Unverified';
  classification: string | null;
  medium: string | null;
  processedAt: string;
  fields: ExtractedField[];
  events: ProcessingEvent[];
}

export function matchedFixture(doc: DocumentVersion) {
  const fixture = fixtureByHash(doc.contentHash);
  if (fixture && fixture.fixtureId === doc.fixtureId && fixture.caseRef === doc.caseRef) return fixture;
}
export function isCurrentExtraction(doc: DocumentVersion, result = doc.extraction) {
  const fixture = matchedFixture(doc);
  return (
    !!result &&
    result.engineVersion === extractionVersion &&
    result.hash === doc.contentHash &&
    result.document.id === doc.id &&
    result.document.version === doc.version &&
    result.fixtureId === (fixture?.fixtureId ?? null) &&
    result.caseRef === (fixture?.caseRef ?? null)
  );
}

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export function normalise(value: string, type: FixtureRow['dataType']): Value | null {
  const text = value.trim().replace(/\s+/g, ' ');
  if (!text) return null;
  if (type === 'text') return text;
  if (type === 'date') {
    const date = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(text);
    const iso = date
      ? [date[3], String(months.indexOf(date[2]) + 1).padStart(2, '0'), date[1].padStart(2, '0')].join(
          '-',
        )
      : text;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const day = new Date(iso + 'T00:00:00Z');
    return Number.isFinite(day.getTime()) && day.toISOString().startsWith(iso + 'T') ? iso : null;
  }
  let numeric = text;
  if (type === 'money') numeric = numeric.replace(/^[A-Z]{3}\s+/, '');
  if (type === 'percentage') numeric = numeric.replace(/%$/, '');
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(numeric)) return null;
  const number = Number(numeric.replaceAll(',', ''));
  return Number.isFinite(number) ? number : null;
}
export function effectiveField(field: ExtractedField) {
  if (field.humanCorrectedValue == null) return field;
  const value = field.humanCorrectedValue;
  const display =
    value === normalise(field.printedValue, field.dataType) ? field.printedValue : String(value);
  return { ...field, normalisedValue: value, extractedValue: display };
}

export function fieldOf(doc: DocumentVersion | undefined, key: string) {
  const field = doc?.extraction?.fields.find(
    (f) =>
      f.key === key &&
      f.sourceHash === doc.contentHash &&
      f.sourceDocument.id === doc.id &&
      f.sourceDocument.version === doc.version,
  );
  return field && effectiveField(field);
}

export function unreliable(f: ExtractedField) {
  if (f.humanCorrectedValue != null && f.reviewStatus === 'Reviewed') return false;
  return (
    f.normalisedValue === null ||
    f.reviewStatus === 'Needs review' ||
    f.printedValue.trim() !== f.extractedValue.trim()
  );
}

function readField(row: FixtureRow, doc: DocumentVersion): ExtractedField {
  // The fixture preserves the display format for a faithful reading and supplies explicit alternatives for simulated errors.
  const extractedValue = row.mockValue === row.raw ? row.value : row.mockValue;
  const normalised = normalise(extractedValue, row.dataType);
  const confidenceStatus = !extractedValue.trim()
    ? 'Unreadable'
    : row.uncertain || row.confidence < 70 || normalised === null
      ? 'Uncertain'
      : row.confidence >= 90
        ? 'High'
        : 'Moderate';
  const needsReview = confidenceStatus === 'Uncertain' || confidenceStatus === 'Unreadable';
  return {
    key: row.key,
    label: row.label,
    dataType: row.dataType,
    extractedValue,
    printedValue: row.value,
    normalisedValue: needsReview ? null : normalised,
    humanCorrectedValue: null,
    sourceDocument: { id: doc.id, version: doc.version },
    sourceHash: doc.contentHash,
    location: structuredClone(row.location),
    confidenceScore: row.confidence,
    confidenceStatus,
    reviewStatus: needsReview ? 'Needs review' : 'Unreviewed',
  };
}
function mediumOf(f: RegisteredFixture) {
  if (f.type === 'handwriting') return 'Handwriting';
  if (f.type === 'scan') return 'Scanned image';
  if (f.mime.startsWith('image/')) return 'Photograph';
  if (f.mime.includes('spreadsheet')) return 'Spreadsheet';
  if (f.mime.includes('wordprocessing')) return 'Word form';
  return f.mime === 'text/plain' ? 'Plain text' : 'PDF';
}
export function extractDocument(doc: DocumentVersion, at: string): DocumentExtraction {
  const fixture = matchedFixture(doc);
  const medium = fixture ? mediumOf(fixture) : null;
  const fields = fixture ? fixture.rows.map((row) => readField(row, doc)) : [];
  const events: ProcessingEvent[] = [];
  const add = (operation: ProcessingEvent['operation'], label: string, fieldKey?: string) =>
    events.push({
      sequence: events.length + 1,
      operation,
      label,
      at,
      ...(fieldKey ? { fieldKey } : {}),
    });
  add('classify', fixture ? 'Classified as ' + fixture.title : 'Unverified fingerprint');
  if (fixture) {
    if (['PDF', 'Scanned image', 'Photograph', 'Handwriting'].includes(medium!))
      add('ocr', 'OCR · read page regions');
    else add('read', 'Read ' + medium!.toLowerCase() + ' structure');
    if (medium === 'Handwriting') add('handwriting', 'Handwriting · resolve strokes');
    if (['Scanned image', 'Photograph', 'Handwriting', 'Word form'].includes(medium!))
      add('multimodal', 'Multimodal · align layout and text');
    add('extract', 'LLM · extract document fields');
    add('normalise', 'Normalise field values');
    for (const field of fields) add('link', 'Linked ' + field.label, field.key);
  }
  return {
    engineVersion: extractionVersion,
    document: { id: doc.id, version: doc.version },
    hash: doc.contentHash,
    fixtureId: fixture?.fixtureId ?? null,
    caseRef: fixture?.caseRef ?? null,
    status: fixture ? 'Recognised' : 'Unverified',
    classification: fixture?.title ?? null,
    medium,
    processedAt: at,
    fields,
    events,
  };
}

// A version is immutable. Reopening a case never replaces its stored review state.
export function syncExtractions(c: CaseRecord, at: string) {
  let changed = false;
  for (const doc of c.documents) {
    if (isCurrentExtraction(doc)) continue;
    doc.extraction = extractDocument(doc, at);
    const fixture = matchedFixture(doc);
    if (fixture?.type === 'lc') {
      for (const clause of fixture.requirementSpecs ?? []) {
        const id = doc.id + '-' + clause.clause;
        if (c.sources.some((s) => s.id === id && s.version === doc.version)) continue;
        c.sources.push({
          id, version: doc.version, family: 'LC', clause: clause.clause, text: clause.text,
          document: { id: doc.id, version: doc.version }, locator: 'Page 1 · ' + clause.clause,
        });
      }
    }
    changed = true;
  }
  return changed;
}
export function evidenceAddress(location: EvidenceLocation) {
  if (location.cell) return location.sheet + ' · ' + location.cell;
  if (location.paragraph)
    return (
      'Paragraph ' +
      location.paragraph +
      ' · table ' +
      location.table +
      ', row ' +
      location.tableRow +
      ', column ' +
      location.tableColumn
    );
  if (location.line) return 'Line ' + location.line;
  return 'Page ' + location.page;
}
