import React from 'react';
import { FileText } from 'lucide-react';

function fileFor(files, ref) {
  if (!ref.document) return undefined;
  return files.find((file) => file.id === ref.document.id &&
    file.version === ref.document.version && file.hash === ref.hash);
}

export default function FindingComparison({ finding, report, presentation, openEvidence, openFamily }) {
  const files = report.examination.files;
  const { basis, why } = presentation;
  const basisFile = basis && fileFor(files, basis);
  return (
    <div className="rep-compare">
      <section aria-label="Expected value and basis">
        <div className="comparison-value">
          <small>Expected</small>
          <strong>{finding.expected}</strong>
        </div>
        <h3>Why?</h3>
        <p>{why}</p>
        {basisFile && <button className="rep-link" type="button"
          title={basis.clause + ' · file v' + basisFile.version}
          onClick={() => openEvidence({ document: basis.document, hash: basis.hash, fieldKey: basis.anchor })}>
          <FileText size={15} aria-hidden="true" /> <span>{basisFile.name}{basis.page && ' · Page ' + basis.page}</span>
        </button>}
        {basis && !basisFile && <>
          <p className="comparison-clause">{basis.family} · {basis.clause}</p>
          <small>{basis.edition}</small>
        </>}
        <div className="comparison-sources">
          {Object.entries(finding.sources).filter(([, refs]) => refs.length).map(([family]) =>
            <button key={family} type="button" onClick={() => openFamily(family)}
              aria-label={'View ' + family + ' basis'}>{family}</button>)}
        </div>
        {!basis && <small>No source reference recorded.</small>}
      </section>
      <section aria-label="Observed value and evidence">
        <div className="comparison-value">
          <small>Observed</small>
          <strong>{finding.observed}</strong>
        </div>
        <h3>Where?</h3>
        {finding.evidence.map((e, index) => {
          const file = fileFor(files, e);
          const extraction = report.extraction?.documents.find((d) => d.document.id === e.document.id &&
            d.document.version === e.document.version && d.hash === e.hash);
          const field = e.fieldKey && extraction?.fields.find((f) => f.key === e.fieldKey);
          const isBuyerName = finding.requirement.id === 'doc.invoice.applicant' &&
            field?.key === 'applicant' && extraction.classification === 'Commercial Invoice';
          const fieldLabel = field?.label ?? e.fieldKey;
          const linkLabel = [e.name, e.locator, fieldLabel, 'file v' + e.document.version].filter(Boolean).join(' · ');
          return (
            <div className="comparison-evidence" key={index}>
              {index === 0 && field && <p>{isBuyerName
                ? 'Found in the buyer name field of the commercial invoice.'
                : 'This check uses the “' + field.label + '” field on the submitted document.'}</p>}
              <button className="rep-link rep-evidence" type="button" aria-label={linkLabel} title={linkLabel}
                onClick={() => openEvidence(e)}>
                <FileText size={15} aria-hidden="true" />
                <span>{e.name} · {e.locator}{finding.evidence.length > 1 && fieldLabel && ' · ' + fieldLabel}</span>
              </button>
              <small>Supplied by {file?.submittedBy || 'Unassigned'}</small>
              {index > 0 && e.read != null && e.read === e.printed && e.corrected == null && <small>Recorded value · {e.read}</small>}
              {e.read != null && (e.read !== e.printed || e.corrected != null) && <dl className="comparison-readings">
                <dt>Simulated reading</dt><dd>{e.read}</dd>
                {e.printed != null && <><dt>Printed value</dt><dd>{e.printed}</dd></>}
                {e.corrected != null && <><dt>Examiner correction</dt><dd>{e.corrected}</dd></>}
              </dl>}
            </div>
          );
        })}
        {!finding.evidence.length && <p>No document location is linked to this {finding.isPrerequisite ? 'check' : 'finding'}. {finding.answers.where}</p>}
      </section>
    </div>
  );
}
