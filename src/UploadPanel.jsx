import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CloudUpload, File, FolderOpen, Eye, RefreshCw, Trash2 } from 'lucide-react';
import { droppedFiles, identifyFile, receiveFiles, removeDocument } from './uploads.js';
import FilePreview from './FilePreview.jsx';
import { matchedFixture } from './extractionIntelligence.ts';
import './uploads.css';

const sizeLabel = (n) => (n < 1024 ? n + ' B' : Math.round(n / 1024) + ' KB');

export default function UploadPanel({ c, party, busy, mutate }) {
  const picker = useRef(null),
    folders = useRef(null),
    replacement = useRef(null);
  const target = useRef(null);
  const [over, setOver] = useState(false);
  const [results, setResults] = useState([]);
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState('');
  async function upload(source, replace = null) {
    if (busy) return;
    if (!party) {
      setMessage('Select a document supplier to add documents.');
      return;
    }
    setMessage('');
    setResults([]);
    await mutate(async () => {
      const files = await source;
      const items = [];
      for (const file of files) items.push(await identifyFile(file));
      return (record, bytes) =>
        receiveFiles(record, items, party, replace, new Date().toISOString(), (hash, blob) =>
          bytes.put(blob, hash),
        );
    }, setResults);
  }
  function selected(event, replace = null) {
    const files = Array.from(event.currentTarget.files);
    event.currentTarget.value = '';
    if (files.length) upload(files, replace);
  }
  async function remove(doc) {
    setMessage('');
    setResults([]);
    await mutate(
      async () => (record) => {
        removeDocument(record, doc, new Date().toISOString());
        return [{ name: doc.name, status: 'Removed from current submission' }];
      },
      setResults,
    );
  }
  return (
    <section className="upload-section" aria-label="Document intake">
      <div className="upload-heading">
        <h3>Documents</h3>
        <span role="status">Total received · {c.documents.length} {c.documents.length === 1 ? 'document' : 'documents'}</span>
      </div>
      <div
        className={'drop-area' + (over ? ' drag-over' : '')}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!party) {
            setMessage('Select a document supplier to add documents.');
            return;
          }
          upload(droppedFiles(e.dataTransfer));
        }}
      >
        <CloudUpload size={24} />
        <div>
          <strong>Drop files or a folder here</strong>
          <small>
            {party
              ? 'Files will be recorded as submitted by ' + party + '.'
              : 'Choose the document supplier above.'}
          </small>
        </div>
        <div className="upload-buttons">
          <button
            type="button"
            className="secondary"
            disabled={busy || !party}
            onClick={() => picker.current.click()}
          >
            Choose files
          </button>
          <button
            type="button"
            className="text-btn"
            disabled={busy || !party}
            onClick={() => folders.current.click()}
          >
            <FolderOpen size={14} />
            Choose folder
          </button>
        </div>
      </div>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        aria-label="Choose document files"
        onChange={selected}
      />
      <input
        ref={folders}
        type="file"
        multiple
        webkitdirectory=""
        hidden
        aria-label="Choose document folder"
        onChange={selected}
      />
      <input
        ref={replacement}
        type="file"
        hidden
        aria-label="Choose replacement file"
        onChange={(e) => selected(e, target.current)}
      />
      {busy && (
        <p role="status" className="intake-status">
          Saving case…
        </p>
      )}
      {message && (
        <p role="status" className="intake-status">
          {message}
        </p>
      )}
      {results.length > 0 && (
        <details
          className="upload-results"
          open={
            results.some(
              (r) => r.status.includes('skipped') || r.status.startsWith('Different trade'),
            ) || undefined
          }
        >
          <summary role="status">
            {results.filter((r) => ['Recognised sample', 'Unverified file'].includes(r.status)).length}{' '}
            added · {results.length} file result{results.length === 1 ? '' : 's'}
          </summary>
          <ul>
            {results.map((r, i) => (
              <li key={i}>
                {r.name} — {r.status}
              </li>
            ))}
          </ul>
        </details>
      )}
      {c.documents.length > 0 && (
        <ul className="register">
          {c.documents.map((doc) => (
            <li key={doc.id}>
              <File size={17} />
              <div className="register-file">
                <strong>{doc.name}</strong>
                <small>
                  {matchedFixture(doc) ? 'Recognised sample' : 'Unverified file'} · {doc.submittedBy} ·{' '}
                  {sizeLabel(doc.size ?? 0)} · v{doc.version}
                </small>
                <small>Issuer · {doc.issuer}</small>
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  title="Preview document"
                  aria-label={'Preview ' + doc.name}
                  onClick={() => setPreview(doc)}
                >
                  <Eye size={16} />
                </button>
                <button
                  type="button"
                  disabled={busy || !party}
                  title="Replace document"
                  aria-label={'Replace ' + doc.name}
                  onClick={() => {
                    target.current = doc;
                    replacement.current.click();
                  }}
                >
                  <RefreshCw size={15} />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  title="Remove from submission"
                  aria-label={'Remove ' + doc.name}
                  onClick={() => remove(doc)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {preview &&
        createPortal(<FilePreview doc={preview} close={() => setPreview(null)} />, document.body)}
    </section>
  );
}
