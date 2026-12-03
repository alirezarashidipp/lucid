import registry from './generated/file-fixtures.json' with { type: 'json' };
import legacy from './generated/legacy-case06.json' with { type: 'json' };
import bankEvidence from './generated/bank-evidence-fixtures.json' with { type: 'json' };
import type { IntakeSupplier } from './model.ts';

export interface EvidenceLocation {
  page: number;
  box: number[];
  sheet?: string;
  cell?: string;
  paragraph?: number;
  table?: number;
  tableRow?: number;
  tableColumn?: number;
  line?: number;
}
export interface FixtureRow {
  key: string;
  label: string;
  raw: string;
  value: string;
  uncertain?: boolean;
  mockValue: string;
  confidence: number;
  dataType: 'text' | 'money' | 'number' | 'date' | 'percentage';
  location: EvidenceLocation;
}
export type Classification = 'Mandatory' | 'Optional' | 'Conditional';
export interface ScheduleItem {
  type: string;
  name: string;
  clause: string;
  anchor: string;
  text: string;
  issuer: string;
  expectedProvider?: IntakeSupplier;
  classification: Classification;
  expectedFields: string[];
  condition: string;
  originals: number | null;
  copies: number | null;
  conditionTest?: { field: string; operator: string; value: number };
}
export interface RegisteredFixture {
  title: string;
  mime: string;
  type: string;
  fixtureId: string;
  caseRef: string;
  reference: string;
  issueDate?: string;
  sha256: string;
  rows: FixtureRow[];
  requirementSpecs?: ScheduleItem[];
  requiredTypes?: string[];
  amendment?: {
    status: string;
    sequence: number;
    caseRef: string;
    removes: string[];
    anchor: string;
    statusAnchor: string;
  };
}
const registered = new Map<string, RegisteredFixture>(
  [...legacy, ...registry, ...bankEvidence].map((f) => [f.sha256, f as RegisteredFixture]),
);
export const fixtureByHash = (hash: string) => registered.get(hash);

export function documentFieldOptions() {
  const types = new Map<string, { title: string; fields: Map<string, string> }>();
  for (const fixture of registered.values()) {
    let option = types.get(fixture.type);
    if (!option) {
      option = { title: fixture.title, fields: new Map() };
      types.set(fixture.type, option);
    }
    for (const field of fixture.rows) option.fields.set(field.key, field.label);
  }
  return types;
}
