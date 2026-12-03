import React, { useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import FilePreview from './FilePreview.jsx';

export default function PolicySource({ source }) {
  const [open, setOpen] = useState(false);
  const doc = useMemo(() => source?.hash ? {
    name: source.name, mime: source.mime, contentHash: source.hash, fileRef: source.hash,
  } : null, [source]);
  if (!source) return null;
  if (source.kind === 'text') return <details className="policy-source-text">
    <summary>{source.name}</summary><p style={{ whiteSpace: 'pre-wrap' }}>{source.text}</p>
  </details>;
  if (!doc) return <small>{source.name}</small>;
  return <>
    <button type="button" className="text-btn" onClick={() => setOpen(true)}>
      <FileText size={15} aria-hidden="true" /> {source.name}
    </button>
    {open && <FilePreview doc={doc} policy close={() => setOpen(false)} />}
  </>;
}

export function PolicyCitation({ citation }) {
  if (!citation.policyScope) return null;
  return <div className="policy-citation">
    <small>{citation.policyScope} · {citation.policyId} · Version {citation.policyVersion}
      {citation.approvedBy && ' · Approved by ' + citation.approvedBy}</small>
    <PolicySource source={citation.policySource} />
  </div>;
}
