import React, { useEffect, useRef, useState } from 'react';
import { X, Download } from 'lucide-react';
import { readFileBytes } from './caseStore.ts';
import { matchedFixture } from './extractionIntelligence.ts';
import { officeRows } from './sourceContent.js';

export default function FilePreview({ doc, close, policy = false }) {
  const dialog = useRef(null);
  const [view, setView] = useState(null);
  const recognised = !!matchedFixture(doc);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    let live = true,
      url;
    readFileBytes(doc.fileRef)
      .then(async (blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        let text = null;
        if (['text/plain', 'application/json'].includes(doc.mime)) text = await blob.slice(0, 256000).text();
        if (!recognised && ['application/zip', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(doc.mime))
          text = await officeRows(blob)
            .then((rows) => rows.map((row) => row.map((cell) => cell.text).join('  |  ')).join('\n'))
            .catch(() => '');
        if (live) setView({ url, text });
      })
      .catch((error) => {
        if (live) setView({ error: error.message });
      });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
      node.close();
    };
  }, [doc, recognised]);
  return (
    <dialog ref={dialog} className="preview-dialog" onCancel={(e) => { e.stopPropagation(); close(); }} aria-label={policy ? 'Policy source preview' : 'Document preview'}>
      <header>
        <div>
          <small>{policy ? 'Original policy document' : 'Document preview · Version ' + doc.version}</small>
          <h2>{doc.name}</h2>
        </div>
        <button onClick={close} className="icon-btn" aria-label="Close preview">
          <X size={19} />
        </button>
      </header>
      {!policy && <div className="preview-meta">
        <span>
          Submitted by <b>{doc.submittedBy}</b>
        </span>
        <span>
          Issuer <b>{doc.issuer}</b>
        </span>
      </div>}
      {view?.error ? (
        <p role="alert">{view.error}</p>
      ) : !view ? (
        <p>Opening file…</p>
      ) : (
        <>
          {doc.mime?.startsWith('image/') ? (
            <img className="paper-preview" src={view.url} alt={doc.name} />
          ) : doc.mime === 'text/plain' || view.text ? (
            <pre className="text-preview">{view.text}</pre>
          ) : recognised && doc.previewUrl ? (
            <img
              className="paper-preview"
              alt={'Rendered first page of ' + doc.name}
              src={doc.previewUrl}
            />
          ) : doc.mime === 'application/pdf' ? (
            <object type="application/pdf" data={view.url} className="pdf-preview">
              Use Download original to view this PDF.
            </object>
          ) : (
            <p className="no-preview">A page preview is unavailable for this format.</p>
          )}
          <div className="preview-actions">
            <a className="secondary" download={doc.name} href={view.url}>
              <Download size={15} />
              Download original
            </a>
            {doc.mime === 'application/pdf' && doc.previewUrl && (
              <small>Preview shows page 1. The original includes all pages.</small>
            )}
          </div>
        </>
      )}
      <details className="fixture-details">
        <summary>File identity</summary>
        <p className="fingerprint">SHA-256 · {doc.contentHash}</p>
      </details>
      {!policy && !recognised && <p className="preview-notice">Unverified file.</p>}
    </dialog>
  );
}
