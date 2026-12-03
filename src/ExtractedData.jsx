import React, { useEffect, useRef, useState } from 'react';
import { Building2, FileText, Landmark, Package, Folder, ChevronRight, Sparkles } from 'lucide-react';
import EvidenceViewer from './EvidenceViewer.jsx';
import { evidenceAddress } from './extractionIntelligence.ts';
import { groupExtractedData } from './extractedData.js';
import './processing.css';
import './extractedData.css';

const icons = { Bank: Landmark, Buyer: Building2, Seller: Package };
const quantity = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');
const groupLabel = (supplier) => icons[supplier] ? supplier.toUpperCase() : supplier;

function DataSummary({ groups }) {
  const files = groups.flatMap((group) => group.files);
  const fieldCount = groups.reduce((sum, group) => sum + group.fieldCount, 0);
  const contributing = files.filter((file) => file.fields.length > 0).length;
  const unverified = files.filter((file) => file.status === 'Unverified').length;
  const unassigned = groups.find((group) => group.supplier === 'Unassigned')?.files.length ?? 0;
  const suppliers = groups.filter((group) => group.files.length && group.supplier !== 'Unassigned')
    .map((group) => group.supplier);
  const sourceList = new Intl.ListFormat('en-GB').format(suppliers);
  return (
    <section className="data-summary" aria-labelledby="data-summary-title">
      <h3 id="data-summary-title"><Sparkles size={18} aria-hidden="true" /> AI Extraction Summary</h3>
      {files.length === 0 ? <p>Upload a document to see its extracted fields here.</p> : <>
        <p>
          {fieldCount > 0 ? <>LUCID extracted <strong>{quantity(fieldCount, 'field')}</strong> from{' '}
            <strong>{contributing < files.length && contributing + ' of '}{quantity(files.length, 'document')}</strong>.</>
            : <>LUCID received <strong>{quantity(files.length, 'document')}</strong>. No extracted fields are available.</>}
          {suppliers.length === 1 && <> The recorded source is {sourceList}.</>}
          {suppliers.length > 1 && <> The {suppliers.length} recorded sources are {sourceList}.</>}
          {unassigned > 0 && <> The supplier is unassigned for {quantity(unassigned, 'document')}.</>}
          {unverified > 0 && <> {quantity(unverified, 'file')} {unverified === 1 ? 'is' : 'are'} unverified.</>}
        </p>
        {fieldCount > 0 && <p>Select an extracted value to see where it appears in the original document.</p>}
      </>}
      <small>Simulated AI summary</small>
    </section>
  );
}

function SourceDialog({ doc, field, close }) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog className="data-evidence" ref={dialog} aria-label="Field source evidence" onCancel={close}>
      <header><div><small>{doc.name} · v{doc.version}</small><h2>{field.label}</h2></div>
        <button type="button" className="secondary" onClick={close}>Close evidence</button></header>
      <EvidenceViewer doc={doc} field={field} />
    </dialog>
  );
}

function DocumentFields({ item, inspect }) {
  const { doc, fields, status, uploader } = item;
  return (
    <details className="data-file">
      <summary><ChevronRight size={15} /><FileText size={17} /><strong>{doc.name}</strong>
        <span>{status} · {quantity(fields.length, 'field')}</span></summary>
      <dl className="data-provenance">
        <div><dt>Issued By</dt><dd>{doc.issuer || 'Unverified'}</dd></div>
        <div><dt>Uploaded By</dt><dd>{uploader || 'Unrecorded'}</dd></div>
        <div><dt>File version</dt><dd>{doc.version}</dd></div>
      </dl>
      {fields.length > 0 ? (
        <div className="data-table-wrap"><table>
          <thead><tr>{['Field Name', 'Extracted Value', 'Confidence', 'Source Evidence']
            .map((label) => <th scope="col" key={label} title={label === 'Confidence' ? 'Simulated extraction confidence' : undefined}>{label}</th>)}</tr></thead>
          <tbody>{fields.map((field) => (
            <tr key={field.key}>
              <th scope="row">{field.label}</th>
              <td><button onClick={() => inspect(doc, field)}>{field.extractedValue || 'Unreadable'}</button>
                {field.humanCorrectedValue != null && <small>Examiner correction: {String(field.humanCorrectedValue)}</small>}</td>
              <td>{field.confidenceStatus} · {field.confidenceScore}%</td>
              <td><button onClick={() => inspect(doc, field)}>{evidenceAddress(field.location)}</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>{status === 'Unverified' ? 'Unverified file. No fields were extracted.' : 'No extracted fields available.'}</p>}
    </details>
  );
}

export default function ExtractedData({ c }) {
  const [selection, setSelection] = useState(null);
  const groups = groupExtractedData(c);
  const selected = selection && groups.flatMap((group) => group.files).find(({ doc }) =>
    doc.id === selection.id && doc.version === selection.version && doc.contentHash === selection.hash);
  const field = selected?.fields.find((f) => f.key === selection.field);
  function inspect(doc, f) {
    setSelection({ id: doc.id, version: doc.version, hash: doc.contentHash, field: f.key });
  }
  return (
    <section className="data-output">
      <header><h2>Extracted Data</h2></header>
      <DataSummary groups={groups} />
      <div className="data-totals">
        {groups.map(({ supplier, files, fieldCount }) => {
          const Icon = icons[supplier] ?? Folder;
          return <div key={supplier}><div><Icon size={17} /><strong>{groupLabel(supplier)}</strong></div>
            <p>{quantity(files.length, 'file')} · {quantity(fieldCount, 'field')}</p></div>;
        })}
      </div>
      {groups.map(({ supplier, files }) => (
        <section className="data-group" aria-label={supplier + ' files'} key={supplier}>
          <h3>{groupLabel(supplier)}</h3>
          {files.length ? files.map((item) => <DocumentFields key={item.doc.id + ':' + item.doc.version} item={item} inspect={inspect} />)
            : <p>No files received.</p>}
        </section>
      ))}
      {field && <SourceDialog doc={selected.doc} field={field} close={() => setSelection(null)} />}
    </section>
  );
}
