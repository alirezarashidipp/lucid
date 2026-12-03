import { documentSuppliers } from './tradeParties.js';
import { appendEvent } from './model.ts';

import { fixtureByHash } from './fixtureRegistry.ts';
import { sha256Hex } from './fingerprints.ts';
import { policyByHash } from './policyFiles.ts';

export async function identifyFile(file) {
  const bytes = await file.arrayBuffer();
  const hash = await sha256Hex(bytes);
  const fixture = fixtureByHash(hash) ?? null;
  const header = new Uint8Array(bytes, 0, Math.min(8, bytes.byteLength));
  let mime = 'application/octet-stream';
  if (new TextDecoder().decode(header).startsWith('%PDF-')) mime = 'application/pdf';
  else if (header[0] === 137 && header[1] === 80 && header[2] === 78 && header[3] === 71)
    mime = 'image/png';
  else if (header[0] === 255 && header[1] === 216 && header[2] === 255) mime = 'image/jpeg';
  else if (file.type === 'text/plain' || /\.txt$/i.test(file.name)) mime = 'text/plain';
  else if (header[0] === 80 && header[1] === 75 && /\.(xlsx|docx)$/i.test(file.name))
    mime = 'application/zip';
  return { file, hash, fixture, mime: fixture?.mime ?? mime };
}

function documentEvent(c, type, at, doc, previous) {
  c.revision++;
  appendEvent(c, type, at);
  const event = c.history.at(-1);
  event.document = { id: doc.id, version: doc.version };
  if (previous) event.previousDocument = { id: previous.id, version: previous.version };
}

function requireActiveVersion(c, target) {
  const index = c.documents.findIndex((doc) => doc.id === target.id && doc.version === target.version);
  if (index < 0)
    throw new Error('The document changed in another tab. Reload to view the current version.');
  return index;
}

export function removeDocument(c, target, at) {
  const index = requireActiveVersion(c, target);
  const [old] = c.documents.splice(index, 1);
  (c.documentHistory ??= []).push(old);
  documentEvent(c, 'Document removed', at, old);
}

// The caller commits metadata, original bytes and audit events in one IndexedDB transaction.
export function receiveFiles(c, items, party, target, at, storeBlob) {
  if (!documentSuppliers.includes(party)) throw new Error('Select the document supplier first.');
  if (target && items.length !== 1) throw new Error('Choose one replacement document.');
  const index = target ? requireActiveVersion(c, target) : -1;
  const results = [];
  for (const { file, hash, fixture, mime } of items) {
    if (policyByHash(hash) || c.bankPolicies?.some((policy) => policy.sourceDocument.hash === hash)) {
      results.push({ name: file.name, status: 'Use Bank Policies & Examination Instructions for this policy.' });
      continue;
    }
    if (c.documents.some((doc) => doc.contentHash === hash)) {
      results.push({ name: file.name, status: 'Duplicate skipped' });
      continue;
    }
    if (fixture && c.tradeRef && fixture.caseRef !== c.tradeRef) {
      results.push({ name: file.name, status: 'Different trade — start a new case' });
      continue;
    }
    const old = target ? c.documents[index] : null;
    const doc = {
      id: old?.id ?? crypto.randomUUID(),
      version: old ? old.version + 1 : 1,
      name: file.name,
      kind: fixture?.type === 'lc' ? 'LC' : (fixture?.title ?? 'Unverified document'),
      issuer: fixture?.issuer ?? 'Unverified',
      submittedBy: party,
      receivedAt: at,
      contentHash: hash,
      fileRef: hash,
      size: file.size,
      mime,
    };
    if (
      !fixture &&
      (!old || old.pendingAmendment) &&
      c.rubric?.state === 'Established' &&
      /amendment|(?:^|[^a-z])amd(?:[^a-z]|$)/i.test(file.name)
    )
      doc.pendingAmendment = true;
    if (fixture) {
      c.tradeRef = fixture.caseRef;
      doc.caseRef = fixture.caseRef;
      doc.fixtureId = fixture.fixtureId;
      doc.previewUrl = fixture.previewUrl;
    }
    storeBlob(hash, file.slice(0, file.size, mime));
    if (old) {
      (c.documentHistory ??= []).push(old);
      c.documents[index] = doc;
    } else c.documents.push(doc);
    documentEvent(c, old ? 'Document replaced' : 'Document received', at, doc, old);
    results.push({ name: file.name, status: fixture ? 'Recognised sample' : 'Unverified file' });
  }
  return results;
}

// Chromium returns directory entries in batches. Read until it returns an empty batch.
async function filesFromEntry(entry) {
  if (entry.isFile) return [await new Promise((resolve, reject) => entry.file(resolve, reject))];
  const files = [];
  const reader = entry.createReader();
  while (true) {
    const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
    if (!batch.length) return files;
    for (const child of batch) files.push(...(await filesFromEntry(child)));
  }
}

export async function droppedFiles(transfer) {
  const fallback = Array.from(transfer.files);
  const entries = Array.from(transfer.items ?? [])
    .map((item) => item.webkitGetAsEntry?.())
    .filter(Boolean);
  if (!entries.length) return fallback;
  const files = [];
  for (const entry of entries) files.push(...(await filesFromEntry(entry)));
  return files;
}
