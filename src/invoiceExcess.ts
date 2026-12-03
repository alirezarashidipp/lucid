import type { Report } from './model.ts';
import type { ExplainedFinding } from './explainableIntelligence.ts';
import { effectiveField } from './extractionIntelligence.ts';
import { unreliable } from './reportObservations.ts';

// Only compare amounts from the document versions behind this recorded finding.
export function invoiceExcess(finding: ExplainedFinding, report: Report) {
  if (finding.requirement.id !== 'doc.invoice.amount' || finding.recordedFinding ||
      !['Uncertain', 'Discrepancy'].includes(finding.status)) return null;
  const invoice = finding.evidence.find((e) => e.fieldKey === 'amount');
  const credit = finding.sources.LC.find((s) => s.anchor === 'amount' && s.role === 'Supplies expected value');
  if (!invoice || !credit?.document) return null;

  function field(id: string, version: number, hash: string | undefined, key: string) {
    const source = report.extraction?.documents.find((d) =>
      d.document.id === id && d.document.version === version && d.hash === hash);
    const recorded = source?.fields.find((f) => f.key === key);
    return recorded && effectiveField(recorded);
  }
  const amount = field(invoice.document.id, invoice.document.version, invoice.hash, 'amount');
  const ceiling = field(credit.document.id, credit.document.version, credit.hash, 'amount');
  const currency = field(invoice.document.id, invoice.document.version, invoice.hash, 'currency');
  const creditCurrency = field(credit.document.id, credit.document.version, credit.hash, 'currency');
  if (!amount || !ceiling || !currency || !creditCurrency || unreliable(ceiling) ||
      unreliable(currency) || unreliable(creditCurrency) || currency.normalisedValue !== creditCurrency.normalisedValue ||
      typeof amount.normalisedValue !== 'number' || typeof ceiling.normalisedValue !== 'number' ||
      amount.extractedValue !== finding.observed || ceiling.extractedValue !== finding.expected) return null;
  const cents = Math.round(amount.normalisedValue * 100) - Math.round(ceiling.normalisedValue * 100);
  return cents > 0 ? currency.normalisedValue + ' ' + (cents / 100).toLocaleString('en-US') : null;
}
