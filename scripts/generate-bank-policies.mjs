import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import { formatValue } from './sample-fields.mjs';
import { escapeXml, wordDocument } from './sample-office.mjs';
import { cases, documentData, documentMark } from './sample-transactions.mjs';

const bank = 'Harrowmere Trade Bank plc';
const policyMark = 'SAMPLE — SYNTHETIC BANK POLICY';
const policies = [
  {
    filename: 'Industrial_Equipment_Policy.pdf',
    policy: {
      id: 'HTB-IND-04',
      name: 'Industrial Equipment Policy',
      version: '1.0',
      applicability: 'Applies when the operative credit covers Industrial Hydraulic Pump Assemblies.',
      instruction: 'Require an Independent Inspection Certificate issued by an inspector independent of the buyer and seller.',
      expectedEvidence: 'Independent Inspection Certificate',
      sourceReference: 'HTB-IND-04 § 4.1',
      effect: 'document',
      documentType: 'independent-inspection',
      goodsMatch: 'Industrial Hydraulic Pump Assemblies',
    },
  },
  {
    filename: 'Medical_Equipment_Policy.docx',
    policy: {
      id: 'HTB-MED-02',
      name: 'Medical Equipment Policy',
      version: '1.0',
      applicability: 'Applies when the operative credit covers Medical Optical Calibration Kits.',
      instruction: 'The examiner must review the Quality Certificate and record whether its batch identifier and conformance statement cover the goods named in the credit.',
      expectedEvidence: 'Quality Certificate and a recorded examiner review of its batch identifier and conformance statement.',
      sourceReference: 'HTB-MED-02 § 2.3',
      effect: 'human-review',
      documentType: 'quality',
      goodsMatch: 'Medical Optical Calibration Kits',
    },
  },
  {
    filename: 'Agricultural_Trade_Policy.txt',
    policy: {
      id: 'HTB-AGR-03',
      name: 'Agricultural Trade Policy',
      version: '1.0',
      applicability: 'Applies when the operative credit covers Milling Wheat.',
      instruction: 'For context, the examiner may refer to the country shown on an available Certificate of Origin. This guidance creates no additional documentary requirement.',
      expectedEvidence: 'Country of origin on a Certificate of Origin, if supplied.',
      sourceReference: 'HTB-AGR-03 § 3.2',
      effect: 'guidance',
      documentType: 'origin',
      goodsMatch: 'Milling Wheat',
    },
  },
];

function policySections(policy) {
  return [
    ['Applicability', policy.applicability],
    ['Examination instruction', policy.instruction],
    ['Expected evidence', policy.expectedEvidence],
  ];
}

const ink = rgb(0.1, 0.16, 0.23);
const accent = rgb(0.08, 0.33, 0.35);
const line = rgb(0.76, 0.8, 0.81);
const margin = 46;
const [pageWidth, pageHeight] = PageSizes.A4;

async function newPdf(issuer, title, mark) {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  const fixedDate = new Date('2026-12-02T09:00:00Z');
  pdf.setTitle(title);
  pdf.setAuthor(issuer);
  pdf.setSubject(mark);
  pdf.setCreator('LUCID synthetic document desk');
  pdf.setProducer('LUCID');
  pdf.setCreationDate(fixedDate);
  pdf.setModificationDate(fixedDate);
  const page = pdf.addPage(PageSizes.A4);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  page.drawText(issuer, { x: margin, y: 785, size: 16, font: bold, color: accent });
  page.drawLine({ start: { x: margin, y: 763 }, end: { x: pageWidth - margin, y: 763 }, thickness: 1, color: accent });
  page.drawText(mark, { x: margin, y: 44, size: 9, font: bold, color: accent });
  page.drawText('1 / 1', { x: pageWidth - margin - 20, y: 44, size: 9, font: regular, color: ink });
  return { pdf, page, regular, bold };
}

async function policyPdf(policy) {
  const { pdf, page, regular, bold } = await newPdf(bank, policy.name, policyMark);
  page.drawText(policy.name, { x: margin, y: 703, size: 29, font: bold, color: ink });
  page.drawText(policy.sourceReference + '   |   Version ' + policy.version, {
    x: margin, y: 669, size: 12, font: regular, color: accent,
  });
  let y = 594;
  for (const [label, text] of policySections(policy)) {
    page.drawText(label, { x: margin, y, size: 15, font: bold, color: ink });
    page.drawText(text, {
      x: margin, y: y - 29, size: 12, font: regular, color: ink,
      maxWidth: pageWidth - 2 * margin, lineHeight: 19,
    });
    y -= 128;
  }
  return pdf.save();
}

function policyWord(policy) {
  function paragraph(text, size = 24, bold = false) {
    return '<w:p><w:pPr><w:spacing w:after="160"/></w:pPr><w:r><w:rPr>' +
      (bold ? '<w:b/>' : '') + '<w:sz w:val="' + size + '"/></w:rPr>' +
      '<w:t xml:space="preserve">' + escapeXml(text) + '</w:t></w:r></w:p>';
  }
  let body = paragraph(bank, 28, true) + paragraph(policy.name, 42, true);
  body += paragraph(policy.sourceReference + '   |   Version ' + policy.version);
  for (const [label, text] of policySections(policy)) body += paragraph(label, 26, true) + paragraph(text);
  body += paragraph(policyMark, 20, true);
  return wordDocument(body);
}

function policyText(policy) {
  const lines = [bank, policy.name, policy.sourceReference + '   |   Version ' + policy.version, ''];
  for (const [label, text] of policySections(policy)) lines.push(label, text, '');
  lines.push(policyMark, '');
  return Buffer.from(lines.join('\r\n'), 'utf8');
}

async function inspectionCertificate() {
  const trade = cases.find((item) => item.folder === '01-perfect-case');
  const credit = documentData(trade, 'lc');
  const order = documentData(trade, 'po');
  const issuer = 'Keelmark Technical Inspection GmbH';
  const reference = 'KTI-HH-2026-118';
  const title = 'Independent Inspection Certificate';
  const { pdf, page, regular, bold } = await newPdf(issuer, title + ' — ' + reference, documentMark);
  page.drawText(title, { x: margin, y: 706, size: 26, font: bold, color: ink });
  page.drawText('Inspection of goods before dispatch', { x: margin, y: 678, size: 13, font: regular, color: accent });
  page.drawText('We inspected the goods at the seller’s Hamburg works on behalf of the buyer.', {
    x: margin, y: 625, size: 12, font: regular, color: ink,
  });
  page.drawText('Keelmark performed the inspection independently of both trading parties.', {
    x: margin, y: 606, size: 12, font: regular, color: ink,
  });

  const entries = [
    ['reference', 'Certificate reference', reference],
    ['lcRef', 'Documentary credit reference', credit.reference],
    ['poRef', 'Purchase order reference', order.reference],
    ['applicant', 'Buyer', trade.applicant],
    ['beneficiary', 'Seller', trade.beneficiary],
    ['goods', 'Inspected goods', trade.goods],
    ['quantity', 'Quantity inspected (units)', trade.quantity, 'number'],
    ['inspectionDate', 'Inspection date', '2026-12-02', 'date'],
    ['result', 'Inspection result', 'Goods and count conform to the purchase order.'],
  ];
  const rows = [];
  const valueX = 234;
  const fontSize = 11;
  let y = 557;
  for (const [key, label, input, dataType = 'text'] of entries) {
    const raw = String(input);
    const value = formatValue(raw, dataType);
    page.drawText(label, { x: margin, y, size: fontSize, font: bold, color: ink });
    page.drawText(value, { x: valueX, y, size: fontSize, font: regular, color: ink });
    page.drawLine({ start: { x: margin, y: y - 10 }, end: { x: pageWidth - margin, y: y - 10 }, thickness: 0.5, color: line });
    // The source viewer uses normalised coordinates measured from the top left.
    const box = [
      (valueX - 2) / pageWidth,
      (pageHeight - y - fontSize) / pageHeight,
      (regular.widthOfTextAtSize(value, fontSize) + 4) / pageWidth,
      (fontSize + 4) / pageHeight,
    ];
    rows.push({ key, label, raw, value, dataType, mockValue: raw, confidence: 98, location: { page: 1, box } });
    y -= 37;
  }
  page.drawText('Signed for ' + issuer, { x: margin, y: 160, size: 12, font: bold, color: ink });
  page.drawText('M. Seidel, Inspection Surveyor  |  Hamburg, 02 December 2026', {
    x: margin, y: 137, size: 11, font: regular, color: ink,
  });
  const bytes = await pdf.save();
  const filename = 'Independent_Inspection_Certificate.pdf';
  const fixture = {
    fixtureId: '01-independent-inspection', caseRef: credit.reference, caseFolder: trade.folder,
    type: 'independent-inspection', title, party: 'Inspection agency', issuer, reference, filename, mime: 'application/pdf',
    issueDate: '02 December 2026', supplementary: true, rows,
    path: 'supplementary-documents/' + trade.folder + '/seller/' + filename,
    size: bytes.length, sha256: sha256(bytes),
  };
  return { fixture, bytes };
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export async function buildBankPolicyAssets() {
  const files = new Map();
  const registry = [];
  const writers = { pdf: policyPdf, docx: policyWord, txt: policyText };
  for (const { filename, policy } of policies) {
    const extension = filename.split('.').at(-1);
    const bytes = await writers[extension](policy);
    const path = 'sample-policies/' + filename;
    files.set(path, bytes);
    registry.push({ sha256: sha256(bytes), path, policy });
  }
  const { fixture, bytes } = await inspectionCertificate();
  files.set(fixture.path, bytes);
  files.set('src/generated/bank-evidence-fixtures.json', JSON.stringify([fixture], null, 2) + '\n');
  files.set('src/generated/bank-policy-fixtures.json', JSON.stringify(registry, null, 2) + '\n');
  return files;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  for (const [path, data] of await buildBankPolicyAssets()) {
    const destination = join(root, path);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, data);
  }
  console.log('Generated three bank policies, one inspection certificate and both SHA-256 registries.');
}
