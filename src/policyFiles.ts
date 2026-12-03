import fixtures from './generated/bank-policy-fixtures.json' with { type: 'json' };
import { fixtureByHash } from './fixtureRegistry.ts';
import { sha256Hex } from './fingerprints.ts';
import type { PolicyDefinition } from './bankPolicies.ts';

const registry = new Map(fixtures.map((entry) => [entry.sha256, entry]));
export const policyByHash = (hash: string) => registry.get(hash);
const wordMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export async function identifyPolicyFile(file: File) {
  const buffer = await file.arrayBuffer();
  const hash = await sha256Hex(buffer);
  if (fixtureByHash(hash)) throw Error(file.name + ' is a trade document. Use the document upload area.');
  const fixture = policyByHash(hash);
  const bytes = new Uint8Array(buffer);
  let mime: string;
  if (new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-') mime = 'application/pdf';
  else if (bytes[0] === 80 && bytes[1] === 75) {
    const { unzipSync } = await import('fflate');
    let word = false;
    let types = false;
    try {
      unzipSync(bytes, { filter: (entry) => {
        if (entry.name === 'word/document.xml') word = true;
        if (entry.name === '[Content_Types].xml') types = true;
        return false;
      } });
    } catch { throw Error('Choose a readable Word DOCX policy file.'); }
    if (!word || !types) throw Error('Choose a Word DOCX policy file.');
    mime = wordMime;
  } else {
    const originalName = fixture?.path ?? file.name;
    const json = /\.json$/i.test(originalName) || file.type === 'application/json';
    if (!json && !/\.txt$/i.test(originalName) && file.type !== 'text/plain')
      throw Error('Choose a PDF, DOCX, TXT or JSON policy.');
    try {
      const text = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
      if (!text.trim() || text.includes('\0')) throw Error();
      if (json) JSON.parse(text);
    } catch { throw Error('The policy must contain valid ' + (json ? 'JSON.' : 'UTF-8 text.')); }
    mime = json ? 'application/json' : 'text/plain';
  }
  return { file, hash, mime, definition: fixture ? structuredClone(fixture.policy) as PolicyDefinition : null };
}
