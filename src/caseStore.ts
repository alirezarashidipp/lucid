import { createCase, type CaseRecord } from './model.ts';

const caseKey = () => new URLSearchParams(location.search).get('case') || 'active';
function notifyCase(key: string) {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel('lucid-case-updates');
  channel.postMessage(key);
  channel.close();
}
export function subscribeCase(onUpdate: () => void) {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const channel = new BroadcastChannel('lucid-case-updates');
  channel.onmessage = (e) => {
    if (e.data === caseKey()) onUpdate();
  };
  return () => channel.close();
}

let connection: Promise<IDBDatabase> | undefined;
function openStore() {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('lucid-foundation', 2);
      request.onupgradeneeded = () => {
        for (const name of ['cases', 'files']) {
          if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
        }
      };
      request.onerror = () => {
        connection = undefined;
        reject(request.error);
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          connection = undefined;
        };
        resolve(db);
      };
    });
  }
  return connection;
}

// A single read/write transaction serializes edits from separate tabs.
export async function updateCase(
  change?: (c: CaseRecord, files: IDBObjectStore) => void | boolean,
): Promise<CaseRecord> {
  const key = caseKey();
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['cases', 'files'], 'readwrite');
    const records = tx.objectStore('cases');
    const request = records.get(key);
    let result: CaseRecord;
    let failure: unknown;
    let changed = false;
    request.onsuccess = () => {
      try {
        const at = new Date().toISOString();
        result = request.result ?? createCase('EX-' + crypto.randomUUID().slice(0, 8).toUpperCase(), at);
        if (result.schemaVersion !== 1)
          throw new Error('This case was saved by a different version of LUCID.');
        const didChange = change && change(result, tx.objectStore('files')) !== false;
        changed = !request.result || !!didChange;
        if (changed) records.put(result, key);
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      if (changed) notifyCase(key);
      resolve(result);
    };
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('Could not save this case.'));
    tx.onerror = () => reject(tx.error ?? new Error('Case storage is unavailable.'));
  });
}

export async function readFileBytes(key: string): Promise<Blob> {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const request = db.transaction('files').objectStore('files').get(key);
    request.onsuccess = () =>
      request.result ? resolve(request.result) : reject(new Error('Original file unavailable.'));
    request.onerror = () => reject(request.error);
  });
}

export async function listSavedCases(): Promise<{ key: string; id: string; tradeRef?: string }[]> {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const rows: { key: string; id: string; tradeRef?: string }[] = [];
    const cursor = db.transaction('cases').objectStore('cases').openCursor();
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (!item) {
        resolve(rows);
        return;
      }
      rows.push({ key: String(item.key), id: item.value.id, tradeRef: item.value.tradeRef });
      item.continue();
    };
    cursor.onerror = () => reject(cursor.error);
  });
}
// An explicit reset replaces only the selected case and releases unshared original bytes.
export async function resetDemo(caseId: string, sequence: number): Promise<void> {
  const key = new URLSearchParams(location.search).get('case') || 'active';
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['cases', 'files'], 'readwrite');
    const cases = tx.objectStore('cases'),
      files = tx.objectStore('files');
    const retired = new Set<string>(),
      retained = new Set<string>();
    let found = false;
    const cursor = cases.openCursor();
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (item) {
        const c: CaseRecord = item.value;
        const current = item.key === key;
        if (current) {
          if (c.id !== caseId || c.history.length !== sequence) {
            tx.abort();
            return;
          }
          found = true;
        }
        const hashes = current ? retired : retained;
        for (const d of [...c.documents, ...(c.documentHistory ?? [])]) hashes.add(d.fileRef);
        for (const policy of c.bankPolicies ?? []) {
          if (policy.sourceDocument.hash) hashes.add(policy.sourceDocument.hash);
        }
        item.continue();
        return;
      }
      if (!found) {
        tx.abort();
        return;
      }
      cases.delete(key);
      for (const hash of retired) if (!retained.has(hash)) files.delete(hash);
    };
    tx.oncomplete = () => {
      notifyCase(key);
      resolve();
    };
    tx.onabort = () => reject(tx.error ?? new Error('The case changed. Reload before resetting.'));
    tx.onerror = () => reject(tx.error);
  });
}
