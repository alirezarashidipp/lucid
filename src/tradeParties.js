// These parties describe document provenance within a case.
export const tradeParties = Object.freeze({
  Buyer: { creditField: 'applicant', description: 'Applicant / Importer' },
  Seller: { creditField: 'beneficiary', description: 'Beneficiary / Exporter' },
});

export const intakeSuppliers = Object.freeze({ ...tradeParties, Bank: { description: 'Bank records' } });

export const documentSuppliers = Object.freeze([...Object.keys(intakeSuppliers), 'Examination desk']);

export function isTradeParty(role) {
  return typeof role === 'string' && Object.hasOwn(tradeParties, role);
}
