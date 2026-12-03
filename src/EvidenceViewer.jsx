import React, { useEffect, useRef, useState } from 'react';
import {
  FileSearch,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  ScanLine,
} from 'lucide-react';
import { readFileBytes } from './caseStore.ts';
import { evidenceAddress } from './extractionIntelligence.ts';
import { officeRows, nativeAnchor } from './sourceContent.js';
import FilePreview from './FilePreview.jsx';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

async function openSource(doc, blob) {
  if (doc.mime === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const pdf = await pdfjs.getDocument({
      data: new Uint8Array(await blob.arrayBuffer()),
      isEvalSupported: false,
      useSystemFonts: true,
    }).promise;
    return { kind: 'pdf', pdf, pages: pdf.numPages, dispose: () => pdf.destroy() };
  }
  if (doc.mime?.startsWith('image/')) {
    const url = URL.createObjectURL(blob);
    return { kind: 'image', url, pages: 1, dispose: () => URL.revokeObjectURL(url) };
  }
  if (doc.mime === 'text/plain') {
    const lines = (await blob.slice(0, 256000).text()).split(/\r?\n/);
    return { kind: 'text', rows: lines.map((text, i) => [{ anchor: 'l' + (i + 1), text }]), pages: 1 };
  }
  if (doc.mime?.includes('officedocument') || doc.mime === 'application/zip') {
    const rows = await officeRows(blob);
    if (rows.length)
      return { kind: rows[0][0]?.anchor?.startsWith('p') ? 'word' : 'sheet', rows, pages: 1 };
  }
  return { kind: 'unavailable', pages: 0 };
}
function PdfPage({ pdf, pageNumber }) {
  const ref = useRef(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false,
      task;
    pdf
      .getPage(pageNumber)
      .then(async (page) => {
        if (cancelled) return;
        const viewport = page.getViewport({ scale: 1.8 });
        const canvas = ref.current;
        canvas.height = Math.ceil(viewport.height);
        canvas.width = Math.ceil(viewport.width);
        task = page.render({ canvas, viewport });
        await task.promise;
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, pageNumber]);
  return error ? (
    <p role="alert">{error}</p>
  ) : (
    <canvas ref={ref} aria-label={'Original PDF page ' + pageNumber} />
  );
}
function NativePage({ source, field }) {
  const anchor = field && nativeAnchor(field.location);
  return (
    <div className={'native-sheet ' + source.kind}>
      {source.rows.map((row, i) => (
        <div className="native-row" key={i}>
          <span className="native-index">{i + 1}</span>
          {row.map((cell, j) => (
            <span
              key={j}
              className={cell.anchor === anchor ? 'native-mark' : ''}
              data-anchor={cell.anchor}
            >
              {cell.text || ' '}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
export default function EvidenceViewer({ doc, field, scanning, stage, selectionToken }) {
  const [source, setSource] = useState(null);
  const [pageNumber, setPage] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [original, setOriginal] = useState(false);
  const well = useRef(null);
  const lastPick = useRef(selectionToken);
  useEffect(() => {
    let alive = true,
      opened;
    readFileBytes(doc.fileRef)
      .then((blob) => openSource(doc, blob))
      .then((next) => {
        opened = next;
        if (alive) setSource(next);
        else next.dispose?.();
      })
      .catch((err) => {
        if (alive) setSource({ kind: 'unavailable', error: err.message, pages: 0 });
      });
    return () => {
      alive = false;
      opened?.dispose?.();
    };
  }, [doc.fileRef, doc.mime]);
  useEffect(() => {
    if (field) setPage(field.location.page);
    if (lastPick.current !== selectionToken) {
      setZoom(true);
      lastPick.current = selectionToken;
    }
  }, [field, selectionToken]);
  useEffect(() => {
    const host = well.current;
    if (!host || !field) return;
    const target = host.querySelector('.source-mark,.native-mark');
    if (!target) return;
    const r = target.getBoundingClientRect(),
      h = host.getBoundingClientRect();
    if (r.bottom > h.bottom - 12 || r.top < h.top + 12)
      host.scrollTop += r.top - h.top - host.clientHeight * 0.4;
    if (r.right > h.right - 12 || r.left < h.left + 12)
      host.scrollLeft += r.left - h.left - host.clientWidth * 0.25;
  }, [source, field, zoom, pageNumber, selectionToken]);
  const location = field && pageNumber === field.location.page ? field.location : null;
  const graphical = source?.kind === 'pdf' || source?.kind === 'image';
  const box = location?.box;
  const handwritingBox =
    stage === 'handwriting' &&
    doc.extraction.fields.find((f) => f.confidenceStatus === 'Uncertain')?.location.box;
  return (
    <div className="proc-viewer">
      <div className="proc-column-title">
        <span>
          <ScanLine size={15} />
          Source document
        </span>
        <button
          onClick={() => setOriginal(true)}
          className="proc-icon"
          title="Open original document"
          aria-label="Open original document"
        >
          <ExternalLink size={15} />
        </button>
      </div>
      <div ref={well} className={'source-well' + (zoom ? ' zoomed' : '')}>
        {!source ? (
          <p className="source-message">Opening original…</p>
        ) : source.kind === 'unavailable' ? (
          <div className="source-message">
            <FileSearch />
            <p>{source.error || 'Open the original to inspect this file format.'}</p>
          </div>
        ) : (
          <div className={'source-page ' + (graphical ? 'graphical' : 'native')}>
            {source.kind === 'pdf' ? (
              <PdfPage key={pageNumber} pdf={source.pdf} pageNumber={pageNumber} />
            ) : source.kind === 'image' ? (
              <img
                src={source.url}
                alt={'Original ' + doc.name}
                style={doc.extraction.status === 'Unverified' ? { objectFit: 'contain' } : undefined}
              />
            ) : (
              <NativePage source={source} field={field} />
            )}
            {graphical && box && (
              <div
                className="source-mark"
                data-field={field.key}
                aria-label={'Evidence for ' + field.label}
                style={{
                  left: box[0] * 100 + '%',
                  top: box[1] * 100 + '%',
                  width: box[2] * 100 + '%',
                  height: box[3] * 100 + '%',
                }}
              />
            )}
            {scanning && graphical && handwritingBox && (
              <div
                aria-hidden="true"
                className="handwriting-focus"
                style={{
                  left: handwritingBox[0] * 100 + '%',
                  top: handwritingBox[1] * 100 + '%',
                  width: handwritingBox[2] * 100 + '%',
                  height: handwritingBox[3] * 100 + '%',
                }}
              />
            )}
            {scanning && <div aria-hidden="true" className={'scan-sweep ' + stage} />}
          </div>
        )}
      </div>
      <div className="source-tools">
        <div className="source-pages">
          {source?.pages > 1 && (
            <button
              className="proc-icon"
              disabled={pageNumber === 1}
              aria-label="Previous source page"
              onClick={() => setPage(pageNumber - 1)}
            >
              <ChevronLeft size={15} />
            </button>
          )}
          <span>{source?.pages ? 'Page ' + pageNumber + ' / ' + source.pages : 'Source preview'}</span>
          {source?.pages > 1 && (
            <button
              className="proc-icon"
              disabled={pageNumber === source.pages}
              aria-label="Next source page"
              onClick={() => setPage(pageNumber + 1)}
            >
              <ChevronRight size={15} />
            </button>
          )}
        </div>
        <button
          className="proc-icon"
          disabled={!source?.pages}
          aria-label={zoom ? 'Fit page' : 'Enlarge source'}
          onClick={() => setZoom(!zoom)}
        >
          {zoom ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
        </button>
      </div>
      <div className="source-address">
        {location ? (
          <>
            <span className="address-dot" />
            <strong>{field.label}</strong>
            <span>{evidenceAddress(location)}</span>
          </>
        ) : (
          <span>Select a field to locate its evidence.</span>
        )}
      </div>
      {original && <FilePreview doc={doc} close={() => setOriginal(false)} />}
    </div>
  );
}
