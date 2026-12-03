import templates from './document-templates.json' with { type: 'json' };
import { formatValue } from './sample-fields.mjs';

export const documentMark = 'SAMPLE — SYNTHETIC DOCUMENT';
export const cases = [
  {
    folder: '01-perfect-case',
    applicant: 'Alderbrook Industrial Supplies Ltd',
    buyerAddress: '18 Orwell Works, Ipswich, United Kingdom',
    beneficiary: 'Nordwerk Maschinenbau GmbH',
    sellerAddress: '41 Werftkai, Hamburg, Germany',
    goods: 'Industrial Hydraulic Pump Assemblies',
    quantity: 500,
    unitPrice: 497,
    loading: 'Hamburg, Germany',
    discharge: 'Felixstowe, United Kingdom',
    signer: 'L. Weber',
    schedule: ['invoice', 'bl', 'packing', 'insurance', 'origin'],
  },
  {
    folder: '02-missing-documents',
    applicant: 'Wrenford Marine Systems Ltd',
    buyerAddress: '29 Fenwick Quay, Hull, United Kingdom',
    beneficiary: 'Noordhaven Valve Works BV',
    sellerAddress: '82 Kadeweg, Rotterdam, Netherlands',
    goods: 'Bronze Marine Gate Valves',
    quantity: 300,
    unitPrice: 362,
    loading: 'Rotterdam, Netherlands',
    discharge: 'Hull, United Kingdom',
    signer: 'J. Verlaan',
    missing: ['insurance', 'origin'],
    schedule: ['invoice', 'bl', 'insurance', 'origin'],
    optional: ['packing'],
  },
  {
    folder: '03-discrepancies',
    applicant: 'Merrow Process Engineering Ltd',
    buyerAddress: '14 Kingfisher Lane, Bristol, United Kingdom',
    beneficiary: 'Alpenfeld Antriebstechnik GmbH',
    sellerAddress: '52 Speicherweg, Bremen, Germany',
    goods: 'Precision Gear Drive Modules',
    quantity: 500,
    unitPrice: 411,
    invoicedUnit: 421,
    shipped: '2026-12-09',
    loading: 'Bremerhaven, Germany',
    discharge: 'Bristol, United Kingdom',
    signer: 'E. Baum',
    schedule: ['invoice', 'bl', 'packing', 'insurance'],
    conditionalPacking: true,
  },
  {
    folder: '05-requirement-challenge',
    applicant: 'Caldermere Waterworks Ltd',
    buyerAddress: '47 North Basin, Liverpool, United Kingdom',
    beneficiary: 'Valdoro Filtration SRL',
    sellerAddress: '16 Via del Molo, Genoa, Italy',
    goods: 'Ceramic Water Filtration Cartridges',
    quantity: 1200,
    unitPrice: 128,
    loading: 'Genoa, Italy',
    discharge: 'Liverpool, United Kingdom',
    signer: 'S. Rovelli',
    challenge: true,
    missing: ['insurance'],
    supplements: ['amendment-proposed', 'amendment-effective'],
    extras: ['text'],
    schedule: ['invoice', 'bl', 'origin', 'insurance'],
  },
  {
    folder: '04-multimodal-documents',
    applicant: 'Kernbridge Instruments Ltd',
    buyerAddress: '3 Crosswind Park, Southampton, United Kingdom',
    beneficiary: 'Lysander Optics SA',
    sellerAddress: '24 Rue des Bassins, Le Havre, France',
    goods: 'Medical Optical Calibration Kits',
    quantity: 240,
    unitPrice: 615,
    loading: 'Paris CDG, France',
    discharge: 'London Heathrow, United Kingdom',
    signer: 'M. Perrier',
    transportMode: 'air',
    schedule: ['invoice', 'awb', 'quality', 'inspection', 'handwriting'],
    base: ['lc', 'invoice', 'awb', 'quality', 'inspection', 'packing'],
    extras: ['application', 'handwriting', 'scan', 'po', 'text'],
  },
  {
    folder: '06-complex-ai-error',
    applicant: 'Redcliffe Motion Controls Ltd',
    buyerAddress: '63 Dock Street, Immingham, United Kingdom',
    beneficiary: 'Baltmark Mechatronik GmbH',
    sellerAddress: '37 Am Handelshafen, Kiel, Germany',
    goods: 'Servo Positioning Drive Assemblies',
    quantity: 500,
    unitPrice: 497,
    creditCeiling: 249000,
    loading: 'Kiel, Germany',
    discharge: 'Immingham, United Kingdom',
    signer: 'F. Olsen',
    shipped: '2026-12-09',
    missing: ['insurance'],
    invoiceMisread: true,
    schedule: ['invoice', 'bl', 'packing', 'insurance', 'origin'],
    insuranceSet: true,
  },
].sort((a, b) => a.folder.localeCompare(b.folder));
const filenames = {
  lc: 'Issued_LC.pdf',
  invoice: 'Commercial_Invoice.pdf',
  bl: 'Bill_of_Lading.pdf',
  packing: 'Packing_List.xlsx',
  insurance: 'Insurance_Certificate.pdf',
  origin: 'Certificate_of_Origin.pdf',
  application: 'Bank_Application_Form.docx',
  handwriting: 'Handwritten_Shipping_Instruction.png',
  scan: 'Warehouse_Receipt_Scan.png',
  po: 'Purchase_Order_Photo.jpg',
  text: 'Written_Trade_Instructions.txt',
  awb: 'Air_Waybill.pdf',
  quality: 'Quality_Certificate.pdf',
  inspection: 'Inspection_Certificate.pdf',
  'amendment-proposed': 'Proposed_Insurance_Amendment.pdf',
  'amendment-effective': 'Effective_Insurance_Amendment.pdf',
};
const refs = {
  lc: 'LC',
  invoice: 'INV',
  bl: 'BL',
  packing: 'PL',
  insurance: 'IC',
  origin: 'CO',
  application: 'APP',
  handwriting: 'SI',
  scan: 'WR',
  po: 'PO',
  text: 'INS',
  awb: 'AWB',
  quality: 'QC',
  inspection: 'INSP',
};
const institution = {
  bank: ['Harrowmere Trade Bank plc', '12 Exchange Court, London, United Kingdom'],
  carrier: ['Meridian Quay Carriers SA', '8 Maritime Exchange, Antwerp, Belgium'],
  insurer: ['Pelican Maritime Assurance Ltd', '44 Basin Terrace, London, United Kingdom'],
  registry: ['Western Maritime Export Registry', '17 Dock Registry Walk, Antwerp, Belgium'],
  airCarrier: ['Serein Air Cargo SAS', '4 Allée du Fret, Roissy-en-France, France'],
  inspector: ['Belrive Instruments Inspection SAS', '11 Rue des Ateliers, Paris, France'],
};
export const coreTypes = ['lc', 'invoice', 'bl', 'packing', 'insurance', 'origin'];
export function packageTypes(s) {
  return [...new Set([...(s.base || coreTypes), 'po', ...(s.extras || []), ...(s.supplements || [])])];
}

function sourceRow(key, label, value, dataType = 'text', extract = true) {
  return {
    key,
    label,
    raw: String(value),
    value: formatValue(value, dataType),
    dataType,
    extract,
    mandatory: extract,
  };
}

function sourceSchedule(s) {
  const fields = {
    invoice: [
      'applicant',
      'beneficiary',
      'goods',
      'quantity',
      'unitPrice',
      'amount',
      'currency',
      'signed',
    ],
    bl: ['shipmentDate', 'portLoading', 'portDischarge', 'condition'],
    packing: ['goods', 'quantity'],
    insurance: ['coverage', 'currency'],
    origin: ['country', 'goods'],
    awb: ['shipmentDate', 'portLoading', 'portDischarge', 'flight'],
    quality: ['goods', 'batch', 'conformance'],
    inspection: ['goods', 'inspectionDate', 'result'],
    handwriting: ['crateMark'],
  };
  const wording = {
    invoice:
      'state the buyer, seller, goods, quantity, unit price, total and currency on a signed invoice.',
    bl: 'state the on-board date and both ports and include clean on-board notation.',
    packing: 'identify goods and packed quantity.',
    insurance:
      'state the insured amount and currency and certify cover of at least 110% of the invoice value.',
    origin: 'state the country of origin and identify the goods.',
    awb: 'state the dispatch date, departure and arrival airports, and flight number.',
    quality: 'identify the goods and production batch, and certify conformity to the order.',
    inspection: 'identify the goods, inspection date and independent inspection result.',
    handwriting: 'state the dispatch crate mark legibly.',
  };
  const issuers = {
    bl: institution.carrier[0],
    insurance: institution.insurer[0],
    origin: institution.registry[0],
    awb: institution.airCarrier[0],
    inspection: institution.inspector[0],
  };
  return [...s.schedule, ...(s.optional || [])].map((type, i) => {
    const name = templates[type].name;
    const issuer = issuers[type] || s.beneficiary;
    const optional = s.optional?.includes(type);
    const conditional = type === 'packing' && s.conditionalPacking;
    const hasSet = type === 'insurance' && s.insuranceSet;
    const classification = optional ? 'Optional' : conditional ? 'Conditional' : 'Mandatory';
    const condition = conditional ? 'Required when the credit quantity exceeds 400 units.' : '';
    const clause = 'D' + String(i + 1).padStart(2, '0');
    return {
      type,
      anchor: 'req-' + type,
      clause,
      name,
      issuer,
      expectedProvider: templates[type].expectedProvider,
      classification,
      applicability: 'Applicable',
      condition,
      ...(conditional
        ? {
            conditionTest: { field: 'quantity', operator: '>', value: 400 },
            conditionAnchor: 'quantity',
          }
        : {}),
      expectedFields: hasSet ? [...fields[type], 'originals', 'copies'] : fields[type],
      originals: hasSet ? 1 : null,
      copies: hasSet ? 1 : null,
      text:
        classification +
        '. ' +
        (condition ? condition + ' ' : '') +
        issuer +
        ' to ' +
        wording[type] +
        (hasSet ? ' Present one original and one copy.' : ''),
    };
  });
}

export function documentData(s, key) {
  const isAmendment = key.startsWith('amendment-');
  const type = isAmendment ? 'amendment' : key;
  const number = s.folder.slice(0, 2);
  const caseRef = 'LC-2026-00' + number;
  const ref = (t) =>
    t === 'lc'
      ? caseRef
      : t === 'amendment'
        ? caseRef + (key.endsWith('proposed') ? '/DRAFT-01' : '/AMD-01')
        : refs[t] + '-26-' + number + '18';
  const meta = templates[type];
  const d = { type, title: meta.name, party: meta.party, rows: meta.rows };
  const invoiceUnit = s.invoicedUnit || s.unitPrice;
  const invoiceAmount = invoiceUnit * s.quantity;
  const credit = type === 'lc' && s.creditCeiling ? s.creditCeiling : s.unitPrice * s.quantity;
  const country = s.loading.split(', ')[1];
  const destination = s.discharge.split(',')[0];
  const crates = s.quantity / 10;
  const specs = sourceSchedule(s);
  const mode = s.transportMode || 'sea';
  const conditions =
    'Present the documents classified as mandatory in the schedule below and those whose stated condition is met. No excess amount or shipment-date extension is permitted.';
  const issuerByType = {
    lc: institution.bank,
    bl: institution.carrier,
    insurance: institution.insurer,
    origin: institution.registry,
    awb: institution.airCarrier,
    inspection: institution.inspector,
    quality: [s.beneficiary, s.sellerAddress],
    amendment: key.endsWith('proposed') ? [s.applicant, s.buyerAddress] : institution.bank,
    scan: ['Dockside Inventory Services', '7 Customs Park, ' + s.loading],
  };
  const [issuer, issuerAddress] =
    issuerByType[type] ||
    (d.party === 'Buyer' ? [s.applicant, s.buyerAddress] : [s.beneficiary, s.sellerAddress]);
  const values = {
    reference: caseRef,
    lcRef: caseRef,
    applicant: s.applicant,
    beneficiary: s.beneficiary,
    goods: s.goods,
    quantity: s.quantity,
    unitPrice: type === 'invoice' ? invoiceUnit : s.unitPrice,
    amount: type === 'invoice' ? invoiceAmount : credit,
    currency: 'USD',
    latestShipment: '2026-12-05',
    expiry: '2027-01-15',
    insurancePercent: '110',
    presentationDays: '21',
    requirements: conditions,
    conditions:
      'Present ' + s.schedule.map((type) => templates[type].name.toLowerCase()).join(', ') + '.',
    portLoading: s.loading,
    portDischarge: s.discharge,
    incoterms: (mode === 'air' ? 'CPT ' : 'CIF ') + destination + ', Incoterms 2020',
    advisingBank: 'Westhaven Commercial Bank SA',
    issuingBank: institution.bank[0],
    contract: 'SC-26-' + number + '12',
    po: ref('po'),
    signed: s.signer,
    shipmentDate: s.shipped || '2026-12-03',
    vessel: 'MV Aster Vale / ' + number + '6W',
    packages: crates + ' sealed export crates',
    agent: institution.carrier[0],
    cartons: crates + ' export crates × 10 units',
    weight:
      (s.quantity * 31).toLocaleString('en-US') +
      ' kg gross / ' +
      (s.quantity * 29).toLocaleString('en-US') +
      ' kg net',
    marks: 'EXP / ' + number + ' / 001–' + String(crates).padStart(3, '0'),
    coverage: Math.round(invoiceAmount * 110) / 100,
    insured: s.beneficiary,
    policy: 'PMA-26-' + number + '82',
    cover: 'Warehouse to warehouse, ' + s.loading + ' to ' + s.discharge,
    country,
    exporter: s.beneficiary,
    producer: s.beneficiary,
    certifier: institution.registry[0],
    attention: 'Dispatch desk, ' + s.loading,
    crateMark: 'LK–?7',
    message: 'Match the handwritten crate mark to the release instruction before dispatch.',
    author: s.signer + ', dispatch',
    received: '2026-12-01',
    receipt: ref('scan'),
    condition:
      type === 'scan'
        ? crates + ' sealed export crates, exterior dry'
        : type === 'awb'
          ? 'Accepted for air carriage'
          : 'Clean on board',
    address: s.buyerAddress,
    from: s.applicant + ' · purchasing desk',
    subject: 'Document instructions for ' + ref('po'),
    body:
      'Present the documents against ' +
      caseRef +
      ' covering ' +
      s.quantity +
      ' ' +
      s.goods.toLowerCase() +
      '. Quote ' +
      ref('po') +
      ' on the commercial invoice.',
  };
  if (s.challenge && type === 'text') {
    values.subject = 'Challenge to insurance requirement D04';
    values.body =
      'We believe an amendment cancels D04. Please verify the effective bank amendment before changing the requirement.';
  }
  let sourceRows = [...d.rows];
  if (type === 'lc') {
    if (!s.schedule.includes('insurance'))
      sourceRows = sourceRows.filter((row) => row.key !== 'insurancePercent');
    if (mode === 'air')
      sourceRows = sourceRows.map((row) => ({
        ...row,
        label:
          { portLoading: 'Departure airport', portDischarge: 'Arrival airport' }[row.key] || row.label,
      }));
    for (const spec of specs)
      sourceRows.push(sourceRow(spec.anchor, spec.clause + ' · ' + spec.name, spec.text, 'text', false));
  }
  if (type === 'awb')
    sourceRows = [
      sourceRow('shipmentDate', 'Air dispatch date', values.shipmentDate, 'date'),
      sourceRow('portLoading', 'Departure airport', s.loading),
      sourceRow('portDischarge', 'Arrival airport', s.discharge),
      sourceRow('flight', 'Flight number', 'SNQ 521'),
      sourceRow('condition', 'Carrier receipt', 'Accepted for air carriage'),
      sourceRow('consignor', 'Consignor', s.beneficiary),
      sourceRow('consignee', 'Consignee', s.applicant),
    ];
  if (type === 'quality')
    sourceRows = [
      sourceRow('goods', 'Goods examined', s.goods),
      sourceRow('batch', 'Production batch', 'LY-0526'),
      sourceRow(
        'conformance',
        'Certificate statement',
        'Batch inspected against ' +
          ref('po') +
          ' and conforms to the ordered optical calibration specification.',
      ),
    ];
  if (type === 'inspection')
    sourceRows = [
      sourceRow('goods', 'Goods inspected', s.goods),
      sourceRow('inspectionDate', 'Inspection date', '2026-12-01', 'date'),
      sourceRow(
        'result',
        'Independent inspection result',
        'All ' +
          s.quantity +
          ' kits passed visual and calibration checks and are released for dispatch.',
      ),
    ];
  let amendment;
  if (isAmendment) {
    const status = key.endsWith('proposed') ? 'proposed' : 'effective';
    d.party = status === 'proposed' ? 'Buyer' : 'Issuing bank';
    amendment = {
      status,
      sequence: 1,
      caseRef,
      removes: ['insurance'],
      anchor: 'change',
      statusAnchor: 'status',
    };
    sourceRows = [
      sourceRow(
        'status',
        'Amendment status',
        status === 'proposed'
          ? 'Proposal only. Applicant request submitted to issuing bank for consideration.'
          : 'Issued by Harrowmere Trade Bank plc. Beneficiary acceptance recorded. Effective 11 December 2026.',
      ),
      sourceRow(
        'change',
        'Change to credit',
        status === 'proposed'
          ? 'Applicant requests deletion of D04, Insurance Certificate. All other documentary and shipment terms to remain in force.'
          : 'Delete clause D04, Insurance Certificate, including its coverage requirement. All other documentary and shipment terms remain in force.',
      ),
      sourceRow(
        'authority',
        'Authority record',
        status === 'proposed'
          ? 'Applicant request dated 10 December 2026. No bank approval or beneficiary acceptance recorded.'
          : 'Issuing record HM-051-A1, dated 11 December 2026. Beneficiary acceptance BA-051-A1 recorded on the same date.',
      ),
    ];
  }
  if (type === 'insurance' && s.insuranceSet)
    sourceRows.push(
      sourceRow('originals', 'Originals in the certified set', 1),
      sourceRow('copies', 'Copies in the certified set', 1),
    );
  let rows = sourceRows.map((row) => {
    const raw = String(values[row.key] ?? row.raw);
    const uncertain = type === 'handwriting' && row.key === 'crateMark';
    const misread = s.invoiceMisread && type === 'invoice' && row.key === 'amount';
    return {
      ...row,
      raw,
      value: formatValue(raw, row.dataType),
      mockValue: misread ? String(invoiceAmount + 10000) : raw,
      confidence: uncertain ? 52 : misread ? 92 : 98,
      uncertain,
    };
  });
  if (type !== 'lc' && !rows.some((r) => r.key === 'lcRef')) {
    rows.unshift({
      key: 'lcRef',
      label: 'Documentary credit reference',
      raw: caseRef,
      value: caseRef,
      dataType: 'text',
      extract: false,
      mandatory: true,
      mockValue: caseRef,
      confidence: 98,
      uncertain: false,
    });
  }
  return {
    ...d,
    fixtureId: number + '-' + key,
    caseRef,
    caseFolder: s.folder,
    filename: filenames[key],
    issuer,
    issuerAddress,
    ...(type === 'lc'
      ? { transportMode: mode, requiredTypes: [...s.schedule], requirementSpecs: specs }
      : {}),
    ...(amendment ? { amendment } : {}),
    reference: ref(type),
    rows,
    supplementary: (s.missing || []).includes(type) || (s.supplements || []).includes(key),
  };
}
