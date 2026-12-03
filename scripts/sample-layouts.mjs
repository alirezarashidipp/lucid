import { documentMark } from './sample-transactions.mjs';
import { escapeXml as e } from './sample-office.mjs';

const themes = {
  lc: ['Documentary credits', 'Credit issuance advice', '#183d55'],
  invoice: ['Export accounts', 'Commercial invoice', '#205055'],
  bl: ['Ocean transport', 'Bill of lading', '#183958'],
  packing: ['Export dispatch', 'Packing list', '#31554a'],
  insurance: ['Marine cargo policy', 'Insurance certificate', '#30535d'],
  origin: ['Export attestations', 'Certificate of origin', '#4d4c35'],
  application: ['Treasury operations', 'Credit application', '#29495b'],
  handwriting: ['Dispatch notebook', 'Shipping instruction', '#334b61'],
  scan: ['Inbound goods', 'Warehouse receipt', '#4c5355'],
  po: ['Purchasing records', 'Purchase order', '#614b3f'],
  text: ['Purchasing office', 'Written trade instructions', '#494f58'],
  awb: ['Air cargo operations', 'Air waybill', '#254768'],
  quality: ['Manufacturing assurance', 'Quality certificate', '#225751'],
  inspection: ['Independent inspection', 'Inspection certificate', '#4a4860'],
  amendment: ['Documentary credits', 'Credit amendment', '#183d55'],
};
function stylesheet(fonts) {
  return `
  @font-face{font-family:Trade;src:url(data:font/woff2;base64,${fonts.regular});font-weight:100 900}
  @font-face{font-family:Hand;src:url(data:font/woff2;base64,${fonts.hand})}
  @page{size:800px 1100px;margin:0}*{box-sizing:border-box}html,body{width:800px;height:1100px;margin:0;color:#172d39;background:white;font:14px Trade,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .paper{width:800px;height:1100px;padding:40px 48px;position:relative;isolation:isolate;background:#fff;overflow:hidden}
  .identity,.title,.foot,.signature,.sign{display:flex;align-items:center;justify-content:space-between;gap:20px}
  .identity{border-bottom:2px solid var(--accent);padding-bottom:18px}.identity strong{font-size:20px;letter-spacing:-.7px;color:var(--accent)}.identity small,.title small,.signature small,.foot small,.pair small{display:block}
  .identity small,.title small,.signature small{font-size:11px;color:#54646b;margin-top:4px}
  .monogram{width:42px;height:42px;background:var(--accent);border-radius:0 12px 0 0;color:#fff;display:grid;place-items:center;font-size:15px;font-weight:730}
  .brand{display:flex;gap:13px;align-items:center}.date{text-align:right;white-space:nowrap}
  .title{margin:24px 0 19px;align-items:end}.title h1{font-size:38px;line-height:1.08;font-weight:620;letter-spacing:-1.8px;color:var(--accent);margin:5px 0 0}.eyebrow,.sectiontitle,.foot,.stamp,.caption{font-size:10px;font-weight:670;text-transform:uppercase;letter-spacing:1.35px}
  .eyebrow,.caption{color:#536568}.reference{text-align:right;font:600 16px 'Courier New',monospace}.refbox{width:210px}.sectiontitle{margin:16px 0 8px;padding-bottom:6px;border-bottom:1px solid #8b9da0;color:var(--accent)}
  .grid{display:grid;grid-template-columns:1fr 1fr;column-gap:19px}.pair{padding:6px 0;border-bottom:1px solid #dce3e4;break-inside:avoid}
  .pair small,.cell-head{font-size:10px;color:#52636a;margin-bottom:3px}.pair b{font-size:14px;font-weight:545;line-height:1.32;display:block}
  [data-row]{overflow-wrap:anywhere}.band{background:#f1f5f3;border-left:4px solid var(--accent);padding:12px 15px;margin:13px 0;display:grid;grid-template-columns:1fr 1fr;gap:15px}.band .pair{padding:0;border:0}.band .pair b{font-size:20px;font-weight:620;color:var(--accent)}
  .parties{display:grid;grid-template-columns:1fr 1fr;gap:20px;background:#f3f5f6;padding:13px 15px}.parties .pair{border:0;padding:0}.address{font-size:11px;line-height:1.45;color:#55646a;margin-top:4px}
  .itemtable{border-bottom:2px solid var(--accent);margin:18px 0 12px}.itemtable .itemhead,.itemtable .itemrow{display:grid;grid-template-columns:2.4fr .65fr 1.15fr;gap:12px;padding:11px 12px}.itemhead{background:var(--accent);color:white;font-size:11px;font-weight:550}.itemrow{background:#f4f7f6;font-size:15px;font-weight:540}
  .itemhead span:not(:first-child),.itemrow span:not(:first-child){text-align:right}.signature{border-top:1px solid #aebbbc;padding-top:11px;margin:23px 0}.sign{gap:14px}.ink{font:26px Hand,cursive;color:#293f59}.stamp{display:inline-block;border:2px double var(--accent);color:var(--accent);padding:6px 10px;transform:rotate(-2deg);font-size:9px}.foot{position:absolute;bottom:24px;left:48px;right:48px;border-top:1px solid #99a9aa;padding-top:9px;color:#485b5e;letter-spacing:.8px}.foot .mark{font-weight:720;color:#703c30}.note{font-size:12px;color:#55646a;line-height:1.5}
  .doc-lines .pair{display:grid;grid-template-columns:215px 1fr;gap:10px;align-items:baseline;padding:10px 0}.doc-lines small{margin:0;font-size:12px}.doc-lines b{font-size:15px}
  .sheet-title{background:#27504b;padding:12px 14px;color:white;font-weight:620}.sheet .pair{padding:9px;background:#f7f9f8;margin:0}.sheet .pair:nth-of-type(even){background:#fff}
  .notepad{background:repeating-linear-gradient(to bottom,#f8f4e9 0px,#f8f4e9 31px,#ccd2d3 32px);padding:28px 23px 44px;margin-top:15px;box-shadow:0 1px 2px #0003;position:relative;border-left:10px solid #435865}
  .notepad .pair{border:0;margin:4px 0 12px;display:block;padding:0}.notepad .pair small{font:11px Trade,sans-serif;letter-spacing:.7px}.notepad .pair b,.notepad .handmark{font:29px/1.05 Hand,cursive;color:#193d65;display:inline-block;transform:rotate(-1.4deg)}.inkstroke{display:inline-block;vertical-align:baseline;width:17px;height:25px}
  .scan{background:linear-gradient(100deg,#d5d5d2 0%,#fafaf6 3%,#f5f5f1 90%,#cdcecc 100%)}.scan .inner{filter:grayscale(.83);opacity:.9}.scan .doc-lines{border:2px solid #5b6665;padding:0 16px}.scan:after{pointer-events:none;content:'';position:absolute;inset:0;opacity:.15;background:repeating-linear-gradient(3deg,transparent 0px,transparent 4px,#aeb0ad 5px)}
  .photo{background:repeating-linear-gradient(9deg,#79746b 0px,#726e65 6px,#777166 13px,#6b665e 16px);padding:0}.photo .inner{background:linear-gradient(120deg,#fcf9ed,#ede9dd);box-shadow:4px 7px 20px #211f19aa;position:absolute;inset:36px 34px 43px;padding:34px 27px;transform:rotate(-2.4deg);border-radius:2px}.photo .foot{bottom:21px;left:27px;right:27px}.photo .inner:before{content:'';position:absolute;width:87px;height:25px;top:-5px;left:39%;transform:rotate(5deg);background:#dbcca49c;box-shadow:0 1px 2px #0003}
  .scan .inner{height:100%;position:relative}.scan .foot{left:0;right:0;bottom:0}
  .credit .title{margin:14px 0}.credit .title h1{font-size:31px}.credit .sectiontitle{margin:10px 0 3px}
  .credit .grid{grid-template-columns:repeat(4,1fr);gap:1px 11px}.credit .pair{padding:4px 0}
  .credit .grid .pair b{font-size:12px}.credit .grid .pair small{font-size:10px}
  .credit .band{margin:9px 0;padding:7px 13px}.credit .signature{margin:13px 0}
  .schedule .pair{display:grid;grid-template-columns:155px 1fr;gap:12px;align-items:baseline;padding:5px 0}
  .schedule small{font-size:11px;color:var(--accent);font-weight:650}.schedule b,.credit .basis b{font-size:12px;line-height:1.35}
  .copy-status{padding:7px 12px;border:1px solid var(--accent);color:var(--accent);display:inline-block;font-size:12px;font-weight:650}
  `;
}
export function sourcePage(d, s, fonts) {
  const [dept, baseTitle, accent] = themes[d.type];
  const title = d.amendment?.status === 'proposed' ? 'Amendment request' : baseTitle;
  const by = Object.fromEntries(d.rows.map((r) => [r.key, r]));
  const field = (key) => '<span data-row="' + key + '">' + e(by[key].value) + '</span>';
  const pair = (key) =>
    '<div class="pair"><small>' + e(by[key].label) + '</small><b>' + field(key) + '</b></div>';
  const section = (name) => '<div class="sectiontitle">' + name + '</div>';
  const pairs = (keys) =>
    keys
      .filter((key) => by[key])
      .map(pair)
      .join('');
  const grid = (keys) => '<div class="grid">' + pairs(keys) + '</div>';
  const band = (keys) => '<div class="band">' + pairs(keys) + '</div>';
  const parties = () =>
    '<div class="parties">' +
    [
      ['applicant', s.buyerAddress],
      ['beneficiary', s.sellerAddress],
    ]
      .map(([k, a]) => '<div>' + pair(k) + '<div class="address">' + e(a) + '</div></div>')
      .join('') +
    '</div>';
  const date =
    {
      lc: '23 November 2026',
      application: '20 November 2026',
      po: '02 November 2026',
      bl: by.shipmentDate?.value,
      awb: by.shipmentDate?.value,
      insurance: '01 December 2026',
      origin: '10 December 2026',
      invoice: '02 December 2026',
      scan: '01 December 2026',
      amendment: d.amendment?.status === 'proposed' ? '10 December 2026' : '11 December 2026',
    }[d.type] || '02 December 2026';
  let details = '';
  if (d.type === 'lc') {
    details =
      parties() +
      band(['amount', 'latestShipment']) +
      section('Credit terms') +
      grid([
        'reference',
        'currency',
        'expiry',
        'presentationDays',
        'availability',
        'type',
        'insurancePercent',
        'advisingBank',
      ]) +
      section('Goods and shipment') +
      grid([
        'goods',
        'quantity',
        'unitPrice',
        'incoterms',
        'portLoading',
        'portDischarge',
        'partialShipments',
        'transshipment',
      ]) +
      section('Documentary schedule') +
      '<div class="basis">' +
      pair('requirements') +
      '</div>' +
      '<div class="schedule">' +
      pairs(d.requirementSpecs.map((spec) => spec.anchor)) +
      '</div>';
  } else if (d.type === 'invoice') {
    details =
      parties() +
      section('Invoice references') +
      grid(['lcRef', 'po', 'contract', 'incoterms']) +
      section('Goods invoiced') +
      '<div class="itemtable"><div class="itemhead"><span>Item description</span><span>Quantity</span><span>Unit price</span></div><div class="itemrow">' +
      field('goods') +
      field('quantity') +
      field('unitPrice') +
      '</div></div>' +
      band(['currency', 'amount']) +
      '<p class="note">We certify that the goods and prices shown above are those invoiced for this shipment.</p>' +
      pair('signed');
  } else if (d.type === 'bl') {
    details =
      band(['portLoading', 'portDischarge']) +
      section('Receipt for shipment') +
      grid(['lcRef', 'vessel', 'shipmentDate', 'condition', 'packages', 'freight']) +
      section('Shipper and consignee') +
      '<div class="parties"><div><strong>' +
      e(s.beneficiary) +
      '</strong><div class="address">' +
      e(s.sellerAddress) +
      '</div></div><div><strong>' +
      e(s.applicant) +
      '</strong><div class="address">' +
      e(s.buyerAddress) +
      '</div></div></div>' +
      section('Carriage particulars') +
      pair('agent') +
      '<p class="note">Goods received on board the vessel named above in apparent good order and condition. Freight settled at origin.</p>';
  } else if (d.type === 'insurance') {
    details =
      band(['coverage', 'currency']) +
      section('Policy particulars') +
      grid(['lcRef', 'policy', 'insured', 'inception']) +
      section('Insured transit') +
      pair('cover') +
      '<p class="note">Marine cargo cover attaches at dispatch and continues for the transit described above. The insured value is stated in the policy currency.</p>';
    if (by.originals)
      details +=
        section('Certificate set') +
        grid(['originals', 'copies']) +
        '<p class="copy-status">Policyholder original</p>';
  } else if (d.type === 'origin') {
    details =
      band(['country', 'lcRef']) +
      section('Origin certification') +
      grid(['producer', 'exporter']) +
      pair('goods') +
      pair('certifier') +
      '<p class="note">Based on the manufacturer’s declaration, the goods identified in this certificate originate in the country shown above.</p>';
  } else if (d.type === 'handwriting') {
    details =
      pair('lcRef') +
      '<div class="notepad">' +
      pair('attention') +
      '<div class="pair"><small>Handwritten crate mark</small><span class="handmark" data-row="crateMark">LK–<svg class="inkstroke" viewBox="0 0 20 29" aria-label="unclear handwritten character"><path d="M3 8 Q9 0 13 5 L7 25 M4 8 Q16 1 10 13 L5 24 M4 17 Q5 5 12 11 Q17 18 5 22 M5 15 L14 7" fill="none" stroke="#25415e" stroke-width="2.6" stroke-linecap="round"/><path d="M3 18 L15 9 M4 22 L16 11" stroke="#3c4655" opacity=".46" stroke-width="3"/></svg>7</span></div>' +
      pair('message') +
      pair('author') +
      '</div>';
  } else {
    details =
      (d.type === 'packing'
        ? '<div class="sheet-title">Packing details &nbsp; / &nbsp; Declared value</div>'
        : section('Document particulars')) +
      '<div class="doc-lines ' +
      (d.type === 'packing' ? 'sheet' : '') +
      '">' +
      pairs(d.rows.map((r) => r.key)) +
      '</div>';
  }
  const logo = d.issuer
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
  const signedBy =
    {
      lc: 'K. Arden',
      amendment: d.amendment?.status === 'effective' ? 'K. Arden' : 'R. Vale',
      awb: 'I. Caron',
      inspection: 'A. Dubois',
      insurance: 'N. Ellis',
      bl: 'T. Marin',
      origin: 'C. Voigt',
      scan: 'D. Renard',
      po: 'R. Vale',
      application: 'R. Vale',
      text: 'R. Vale',
    }[d.type] || s.signer;
  const stamp =
    {
      lc: 'Issued',
      amendment: d.amendment?.status === 'effective' ? 'Issued and effective' : 'Applicant proposal',
      awb: 'Accepted for carriage',
      inspection: 'Inspection complete',
      quality: 'Quality release',
      bl: 'Shipped on board',
      origin: 'Origin certified',
      insurance: 'Cover confirmed',
      packing: 'Packed for export',
      scan: 'Goods received',
      po: 'Order approved',
    }[d.type] || 'Authorised';
  const kind = d.type === 'po' ? 'photo' : d.type === 'scan' ? 'scan' : d.type === 'lc' ? 'credit' : '';
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><style>' +
    stylesheet(fonts) +
    '</style><body><article class="paper ' +
    kind +
    '" style="--accent:' +
    accent +
    '"><div class="inner"><header class="identity"><div class="brand"><div class="monogram">' +
    e(logo) +
    '</div><div><strong>' +
    e(d.issuer) +
    '</strong><small>' +
    e(d.issuerAddress) +
    '</small></div></div><div class="date"><b>' +
    e(date) +
    '</b><small>Issue date</small></div></header>' +
    '<div class="title"><div><div class="eyebrow">' +
    dept +
    '</div><h1>' +
    title +
    '</h1></div><div class="refbox"><div class="reference">' +
    e(d.reference) +
    '</div></div></div>' +
    '<main>' +
    details +
    '</main><div class="signature"><div class="sign"><span class="ink">' +
    e(signedBy) +
    '</span><small>Authorised representative</small></div><span class="stamp">' +
    stamp +
    '</span></div>' +
    '<footer class="foot"><span class="mark">' +
    documentMark +
    '</span><span>' +
    d.caseRef +
    ' &nbsp; / &nbsp; <span class="sheet-number">1 of ' +
    (by.originals ? 2 : 1) +
    '</span></span></footer></div></article></body></html>'
  );
}
