import { isCurrentExtraction } from './extractionIntelligence.ts';
import { documentSuppliers } from './tradeParties.js';

export function groupExtractedData(c) {
  const groups = new Map();
  function groupFor(supplier) {
    if (!groups.has(supplier)) groups.set(supplier, { supplier, files: [], fieldCount: 0 });
    return groups.get(supplier);
  }
  for (const supplier of ['Bank', 'Buyer', 'Seller']) groupFor(supplier);
  for (const doc of c.documents) {
    const group = groupFor(documentSuppliers.includes(doc.submittedBy) ? doc.submittedBy : 'Unassigned');
    const extraction = isCurrentExtraction(doc) ? doc.extraction : null;
    const fields = extraction?.status === 'Recognised' ? extraction.fields : [];
    const receipt = c.history.find((event) =>
      ['Document received', 'Document replaced'].includes(event.type) &&
      event.document?.id === doc.id && event.document.version === doc.version);
    const uploader = receipt?.actorId === c.analyst.id ? c.analyst.name : receipt?.actorId;
    group.files.push({ doc, fields, status: extraction?.status ?? 'Awaiting extraction', uploader });
    group.fieldCount += fields.length;
  }
  return [...groups.values()];
}
