import { fieldOf, isCurrentExtraction, matchedFixture, normalise, unreliable } from './extractionIntelligence.ts';
import type { RegisteredFixture } from './fixtureRegistry.ts';
import type { CaseRecord, DocumentVersion } from './model.ts';
import type { DynamicRubric } from './rubricTypes.ts';

type Source = { doc: DocumentVersion; fixture: RegisteredFixture };
type Statement = { doc: DocumentVersion; text: string };
const numbers = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
const dates = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function dateText(input: string | undefined) {
  const iso = normalise(input ?? '', 'date');
  return typeof iso === 'string' ? dates.format(new Date(iso + 'T00:00:00Z')) : '';
}

function value(doc: DocumentVersion, key: string) {
  const field = fieldOf(doc, key);
  if (!field || unreliable(field)) return '';
  if (field.dataType === 'date') return dateText(String(field.normalisedValue));
  if (field.dataType === 'number' && typeof field.normalisedValue === 'number') return numbers.format(field.normalisedValue);
  if (field.dataType === 'money' && typeof field.normalisedValue === 'number') {
    const currencyField = fieldOf(doc, 'currency');
    const currency = /^([A-Z]{3})\s/.exec(field.extractedValue)?.[1] ||
      (currencyField && !unreliable(currencyField) && currencyField.extractedValue.trim());
    return currency ? currency + ' ' + numbers.format(field.normalisedValue) : '';
  }
  return field.extractedValue.trim();
}

function cargo(doc: DocumentVersion) {
  const goods = value(doc, 'goods');
  const quantity = value(doc, 'quantity');
  if (!quantity) return goods;
  const units = quantity === '1' ? '1 unit' : quantity + ' units';
  return goods ? units + ' of ' + goods : units;
}

function route(doc: DocumentVersion) {
  const origin = value(doc, 'portLoading');
  const destination = value(doc, 'portDischarge');
  return (origin ? ' from ' + origin : '') + (destination ? ' to ' + destination : '');
}

function commercialStory({ doc, fixture }: Source) {
  const date = dateText(fixture.issueDate);
  const when = date ? 'On ' + date + ', ' : '';
  const buyer = value(doc, 'applicant') || (when ? 'the buyer' : 'The buyer');
  const seller = value(doc, 'beneficiary') || (when ? 'the seller' : 'The seller');
  const goods = cargo(doc);
  const amount = value(doc, 'amount');
  if (fixture.type === 'po') {
    return when + buyer + ' ordered ' + (goods || 'goods') + ' from ' + seller +
      (amount ? ' for ' + amount : '') + '.';
  }
  let text = when + seller + ' invoiced ' + buyer + (goods ? ' for ' + goods : '');
  if (amount) text += goods ? ', totalling ' + amount : ' for ' + amount;
  text += '.';
  if (!amount && fieldOf(doc, 'amount')) text += ' The invoice total awaits verification.';
  return text;
}

function creditStory({ doc, fixture }: Source, commercial: Source[], includeRoute: boolean) {
  const date = dateText(fixture.issueDate);
  const ref = value(doc, 'reference');
  const subject = ref ? 'Letter of credit ' + ref : 'The letter of credit';
  const amount = value(doc, 'amount');
  const statedAmount = commercial.length === 1 ? value(commercial[0].doc, 'amount') : '';
  let text = subject + ' was issued' + (date ? ' on ' + date : '');
  if (amount && amount !== statedAmount) text += ' for ' + amount;
  const deadline = value(doc, 'latestShipment');
  const plannedRoute = includeRoute ? route(doc) : '';
  if (deadline || plannedRoute) text += ' and calls for shipment' + plannedRoute +
    (deadline ? ' by ' + deadline : '');
  text += '.';
  if (!commercial.length) {
    const seller = value(doc, 'beneficiary');
    const buyer = value(doc, 'applicant');
    const goods = cargo(doc);
    if (goods || seller || buyer) text += ' It covers the supply of ' + (goods || 'goods') +
      (seller ? ' by ' + seller : '') + (buyer ? ' to ' + buyer : '') + '.';
  }
  return text;
}

function transportStory({ doc, fixture }: Source) {
  const date = value(doc, 'shipmentDate');
  const journey = route(doc);
  const air = fixture.type === 'awb';
  if (!date && !journey) return '';
  return (air ? 'The air waybill records air dispatch' : 'The bill of lading records shipment') +
    journey + (date ? ' on ' + date : '') + '.';
}

function supportingStory({ doc, fixture }: Source) {
  const subject = 'The ' + fixture.title.toLowerCase().replace(/^lc\b/, 'LC');
  const goods = cargo(doc);
  const received = value(doc, 'received');
  if (goods && received) return subject + ' records receipt of ' + goods + ' on ' + received + '.';
  const inspection = value(doc, 'inspectionDate');
  if (goods && inspection) return subject + ' records an inspection of ' + goods + ' on ' + inspection + '.';
  if (goods) return subject + ' records ' + goods + '.';
  const cover = value(doc, 'coverage');
  if (cover) return subject + ' records insurance cover of ' + cover + '.';
  if (fixture.type === 'application') {
    const applicant = value(doc, 'applicant');
    const amount = value(doc, 'amount');
    if (amount) return (applicant || 'The applicant') + ' applied for a letter of credit for ' + amount + '.';
  }
  const ref = value(doc, 'lcRef');
  return ref ? subject + ' refers to ' + ref + '.' : '';
}

export function transactionStory(c: CaseRecord, rubric: DynamicRubric) {
  const sources: Source[] = [];
  for (const doc of c.documents) {
    const fixture = matchedFixture(doc);
    if (fixture && isCurrentExtraction(doc) && doc.extraction?.status === 'Recognised') sources.push({ doc, fixture });
  }
  const parts: Statement[] = [];
  const references = new Set(sources.map(({ fixture }) => fixture.caseRef));
  if (references.size > 1 || (references.size && c.tradeRef && !references.has(c.tradeRef))) {
    return { parts, message: 'The submitted documents identify conflicting trades. Review their references before reading a combined transaction summary.' };
  }
  const invoices = sources.filter(({ fixture }) => fixture.type === 'invoice');
  const orders = sources.filter(({ fixture }) => fixture.type === 'po');
  const commercial = invoices.length ? invoices : orders;
  const credit = sources.find(({ fixture }) => fixture.type === 'lc' && fixture.caseRef === rubric.creditRef);
  const transport = sources.filter(({ fixture }) => ['bl', 'awb'].includes(fixture.type));
  for (const source of commercial) parts.push({ doc: source.doc, text: commercialStory(source) });
  if (invoices.length) {
    const citedOrders = new Set(invoices.map(({ doc }) => value(doc, 'po')));
    for (const { doc, fixture } of orders) {
      const date = dateText(fixture.issueDate);
      if (date && citedOrders.has(fixture.reference)) {
        const subject = invoices.length === 1 ? 'The invoice' : 'A submitted invoice';
        parts.push({ doc, text: subject + ' cites purchase order ' + fixture.reference + ', dated ' + date + '.' });
      }
    }
  }
  if (credit) parts.push({ doc: credit.doc, text: creditStory(credit, commercial, !transport.length) });
  for (const source of transport) {
    const text = transportStory(source);
    if (text) parts.push({ doc: source.doc, text });
  }
  if (!parts.length) {
    for (const source of sources) {
      if (source.fixture.type === 'lc') continue;
      const text = supportingStory(source);
      if (text) parts.push({ doc: source.doc, text });
    }
  }
  const message = sources.some(({ fixture }) => fixture.type === 'lc') && !credit
    ? 'The operative credit terms are awaiting review.'
    : 'No readable transaction details are available from the submitted documents yet.';
  return { parts, message: parts.length ? '' : message };
}
