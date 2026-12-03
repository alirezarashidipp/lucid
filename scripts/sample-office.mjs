import { strToU8, zipSync } from 'fflate';
import { documentMark } from './sample-transactions.mjs';

export function escapeXml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const schema = 'http://schemas.openxmlformats.org/';
const office = schema + 'officeDocument/2006/relationships';
const rel = (items) =>
  xml +
  '<Relationships xmlns="' +
  schema +
  'package/2006/relationships">' +
  items
    .map(
      ([id, type, target]) =>
        '<Relationship Id="' + id + '" Type="' + office + '/' + type + '" Target="' + target + '"/>',
    )
    .join('') +
  '</Relationships>';
function archive(files, types, main) {
  const content =
    xml +
    '<Types xmlns="' +
    schema +
    'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    types
      .map(
        ([part, type]) =>
          '<Override PartName="/' +
          part +
          '" ContentType="application/vnd.openxmlformats-officedocument.' +
          type +
          '+xml"/>',
      )
      .join('') +
    '</Types>';
  const members = {
    '[Content_Types].xml': content,
    '_rels/.rels': rel([['rId1', 'officeDocument', main]]),
    ...files,
  };
  return zipSync(
    Object.fromEntries(Object.entries(members).map(([name, value]) => [name, strToU8(value)])),
    { level: 6, mtime: new Date(2001, 0, 1, 0, 0, 0) },
  );
}
export function spreadsheet(d, s) {
  const ns = schema + 'spreadsheetml/2006/main';
  const entries = [];
  function add(label, value = '', style = 0, numeric = false) {
    const n = entries.length + 1;
    const text = (col, v) =>
      '<c r="' +
      col +
      n +
      '" s="' +
      style +
      '" t="inlineStr"><is><t xml:space="preserve">' +
      escapeXml(v) +
      '</t></is></c>';
    entries.push(
      '<row r="' +
        n +
        '" ht="' +
        (n === 1 ? 29 : 23) +
        '" customHeight="1">' +
        text('A', label) +
        (numeric
          ? '<c r="B' + n + '" s="' + style + '"><v>' + Number(value) + '</v></c>'
          : text('B', value)) +
        '</row>',
    );
    return n;
  }
  add('PACKING LIST', '', 1);
  add(d.issuer, d.issuerAddress);
  add('Packing list reference', d.reference);
  add('Consignee', s.applicant);
  add('Consignee address', s.buyerAddress);
  add('File status', documentMark);
  add('Packing details', 'Declared value', 1);
  for (const r of d.rows) {
    const n = add(r.label, r.dataType === 'number' ? r.raw : r.value, 0, r.dataType === 'number');
    r.location = { page: 1, sheet: 'Packing list', cell: 'B' + n };
  }
  add('Prepared by', s.signer + ' · Export dispatch');
  add('Packing date', '02 December 2026');
  const sheet =
    xml +
    '<worksheet xmlns="' +
    ns +
    '"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><cols><col min="1" max="1" width="36" customWidth="1"/><col min="2" max="2" width="80" customWidth="1"/></cols><sheetData>' +
    entries.join('') +
    '</sheetData><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>';
  const styles =
    xml +
    '<styleSheet xmlns="' +
    ns +
    '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/><color rgb="FF253743"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF214954"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  return archive(
    {
      'xl/workbook.xml':
        xml +
        '<workbook xmlns="' +
        ns +
        '" xmlns:r="' +
        office +
        '"><sheets><sheet name="Packing list" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': rel([
        ['rId1', 'worksheet', 'worksheets/sheet1.xml'],
        ['rId2', 'styles', 'styles.xml'],
      ]),
      'xl/styles.xml': styles,
      'xl/worksheets/sheet1.xml': sheet,
    },
    [
      ['xl/workbook.xml', 'spreadsheetml.sheet.main'],
      ['xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet'],
      ['xl/styles.xml', 'spreadsheetml.styles'],
    ],
    'xl/workbook.xml',
  );
}
export function wordForm(d, s) {
  let count = 0;
  const p = (value, bold = false, size = 22) => {
    count++;
    return (
      '<w:p><w:pPr><w:spacing w:before="35" w:after="55"/></w:pPr><w:r><w:rPr>' +
      (bold ? '<w:b/>' : '') +
      '<w:sz w:val="' +
      size +
      '"/></w:rPr><w:t xml:space="preserve">' +
      escapeXml(value) +
      '</w:t></w:r></w:p>'
    );
  };
  let body =
    p(d.issuer, true, 26) +
    p(d.issuerAddress) +
    p('Application for documentary credit', true, 36) +
    p(d.reference + '   /   20 November 2026') +
    p(documentMark, true, 19);
  const trs = d.rows
    .map((r, i) => {
      const label = p(r.label, true, 19),
        value = p(r.value);
      r.location = { page: 1, paragraph: count, table: 1, tableRow: i + 1, tableColumn: 2 };
      return (
        '<w:tr><w:tc><w:tcPr><w:tcW w:w="3350" w:type="dxa"/><w:shd w:fill="EAF0EF"/></w:tcPr>' +
        label +
        '</w:tc><w:tc><w:tcPr><w:tcW w:w="5450" w:type="dxa"/></w:tcPr>' +
        value +
        '</w:tc></w:tr>'
      );
    })
    .join('');
  body +=
    '<w:tbl><w:tblPr><w:tblW w:w="8800" w:type="dxa"/><w:tblBorders>' +
    ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
      .map((side) => '<w:' + side + ' w:val="single" w:sz="4" w:color="B5C3C5"/>')
      .join('') +
    '</w:tblBorders><w:tblCellMar><w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="3350"/><w:gridCol w:w="5450"/></w:tblGrid>' +
    trs +
    '</w:tbl>';
  body +=
    p('Applicant declaration', true) +
    p('We request issuance on the proposed terms above, subject to bank review.') +
    p('Authorised by R. Vale, Treasury Manager · ' + s.applicant);
  return wordDocument(body);
}

export function wordDocument(body) {
  const document =
    xml +
    '<w:document xmlns:w="' +
    schema +
    'wordprocessingml/2006/main"><w:body>' +
    body +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="960" w:bottom="960" w:left="1250" w:right="1250"/></w:sectPr></w:body></w:document>';
  return archive(
    { 'word/document.xml': document },
    [['word/document.xml', 'wordprocessingml.document.main']],
    'word/document.xml',
  );
}
export function textFile(d, s) {
  const lines = [
    d.issuer,
    d.issuerAddress,
    'WRITTEN TRADE INSTRUCTIONS',
    documentMark,
    '',
    'Instruction ' + d.reference,
    'Dated 02 December 2026',
    '',
  ];
  for (const r of d.rows) {
    lines.push(r.label + '  |  ' + r.value);
    r.location = { page: 1, line: lines.length };
  }
  lines.push('', 'Approved by R. Vale, Treasury Manager', 'For ' + s.applicant, '');
  return Buffer.from(lines.join('\r\n'), 'utf8');
}
