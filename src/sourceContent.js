// Read the original document structure for the viewer. Field values for the mock engine come from its fixture.
export async function officeRows(blob) {
  const { unzipSync, strFromU8 } = await import('fflate');
  const parts = unzipSync(new Uint8Array(await blob.arrayBuffer()), {
    filter: (part) =>
      part.originalSize <= 4_000_000 &&
      ['word/document.xml', 'xl/worksheets/sheet1.xml', 'xl/sharedStrings.xml'].includes(part.name),
  });
  const elements = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
  const parse = (part) => new DOMParser().parseFromString(strFromU8(part), 'application/xml');
  if (parts['word/document.xml'])
    return elements(parse(parts['word/document.xml']), 'p').map((p, i) => [
      { anchor: 'p' + (i + 1), text: p.textContent },
    ]);
  if (!parts['xl/worksheets/sheet1.xml']) return [];
  const strings = parts['xl/sharedStrings.xml']
    ? elements(parse(parts['xl/sharedStrings.xml']), 'si').map((el) => el.textContent)
    : [];
  return elements(parse(parts['xl/worksheets/sheet1.xml']), 'row').map((row) =>
    elements(row, 'c').map((cell) => ({
      anchor: cell.getAttribute('r'),
      text: cell.getAttribute('t') === 's' ? strings[Number(cell.textContent)] : cell.textContent,
    })),
  );
}
export function nativeAnchor(loc) {
  return loc.cell ?? (loc.paragraph ? 'p' + loc.paragraph : loc.line ? 'l' + loc.line : null);
}
