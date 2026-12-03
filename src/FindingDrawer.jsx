import React, { useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleArrowRight, CircleCheck, CircleHelp, CircleMinus, FileSearch, Link2, X } from 'lucide-react';
import FindingComparison from './FindingComparison.jsx';
import { confirmationLinks, describeFinding, findingCauses } from './findingPresentation.ts';
import { openChallenges, openRequests, currentDisposition } from './humanReview.js';
import { invoiceExcess } from './invoiceExcess.ts';
import EvidenceViewer from './EvidenceViewer.jsx';
import { PolicyCitation } from './PolicySource.jsx';
import './interactiveReport.css';

const families = ['Global', 'LC', 'Bank'];
const assessmentIcons = {
  Passed: CircleCheck,
  Missing: CircleAlert,
  'Bank Policy Exception': CircleAlert,
  Discrepancy: CircleAlert,
  Uncertain: CircleHelp,
  'Not Evaluated': CircleMinus,
  'Not Applicable': CircleMinus,
};
function revealSources(panel) {
  panel.open = true;
  panel.querySelector('summary').focus({ preventScroll: true });
  panel.scrollIntoView({ block: 'start' });
}
export default function FindingDrawer({
  finding: f,
  family: initial,
  report,
  versions,
  close,
  children,
  showActions,
}) {
  const dialog = useRef(null);
  const actionPanel = useRef(null);
  const sourcesPanel = useRef(null),
    evidencePanel = useRef(null);
  const [family, setFamily] = useState(
      initial ?? ['LC', 'Global', 'Bank'].find((source) => f.sources[source].length) ?? 'LC',
    ),
    [selected, setSelected] = useState(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (initial) revealSources(sourcesPanel.current);
  }, [initial]);
  useEffect(() => {
    if (showActions) {
      actionPanel.current.querySelector('summary')?.focus({ preventScroll: true });
      actionPanel.current.scrollIntoView({ block: 'start' });
    }
  }, [showActions]);
  useEffect(() => {
    if (selected) evidencePanel.current?.scrollIntoView({ block: 'start' });
  }, [selected]);
  const doc =
    selected &&
    versions.find(
      (d) =>
        d.id === selected.document.id &&
        d.version === selected.document.version &&
        d.contentHash === selected.hash &&
        report.examination.files.some(
          (file) => file.id === d.id && file.version === d.version && file.hash === d.contentHash,
        ),
    );
  const extraction =
    doc &&
    report.extraction.documents.find(
      (e) =>
        e.document.id === doc.id && e.document.version === doc.version && e.hash === doc.contentHash,
    );
  const field = extraction?.fields.find((e) => e.key === selected?.fieldKey);
  const citations = f.sources[family];
  const excess = invoiceExcess(f, report);
  const presentation = describeFinding(f, report);
  const events = (report.reviewEvents ?? []).filter((event) => event.requirement?.id === f.requirement.id);
  const disposition = currentDisposition(report, f);
  let nextAction = presentation.next;
  if (f.policyHumanReview && f.status === 'Passed') nextAction = disposition?.kind === 'Confirm Finding'
    ? 'The examiner confirmed this check against its supporting evidence.'
    : 'Confirm this finding against the supporting evidence and record your reason, as required by bank policy.';
  if (openRequests(events).length) nextAction = 'Review the open follow-up and record its resolution with supporting evidence.';
  else if (openChallenges(events).length) nextAction = 'Examine the open challenge and record a decision against the effective terms.';
  else if (disposition?.kind === 'Complete Manual Check') nextAction = 'The examiner completed this check. The supporting record is available under Human review.';
  else if (disposition?.kind === 'Dismiss Finding with Reason' && disposition.evidence.length) nextAction = 'The examiner dismissed this finding. Review the recorded reason and evidence under Human review.';
  const { issueType, potential, confirmed } = findingCauses(report, f);
  const statusClass = f.status?.toLowerCase().replaceAll(' ', '-') ?? '';
  const AssessmentIcon = assessmentIcons[f.status] ?? CircleHelp;
  function sourceButton(s) {
    return (
      <button
        className="rep-link"
        onClick={() => setSelected({ document: s.document, hash: s.hash, fieldKey: s.anchor })}
      >
        <FileSearch size={14} />
        View clause on page {s.page}
      </button>
    );
  }
  return (
    <dialog
      ref={dialog}
      className="finding-drawer"
      aria-label="Finding details"
      onCancel={close}
      onClick={(e) => {
        if (
          e.target === dialog.current &&
          (e.clientX < dialog.current.getBoundingClientRect().left || e.clientY < 0)
        )
          close();
      }}
    >
      <header className="drawer-head">
        <div className="finding-heading">
          <small>{presentation.context} · Report v{report.version}</small>
          <div className="finding-title-line">
            <h2>{presentation.title}</h2>
            {f.status && <span className={'rep-badge ' + statusClass}>{f.status}</span>}
          </div>
        </div>
        <button className="rep-control" aria-label="Close finding" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <div className="drawer-body">
        <FindingComparison finding={f} report={report} presentation={presentation} openEvidence={setSelected}
          openFamily={(source) => {
            setFamily(source);
            setSelected(null);
            revealSources(sourcesPanel.current);
          }}
        />
        <section className={'finding-outcome ' + statusClass} aria-label={f.isPrerequisite ? 'Decision prerequisite' : 'AI Assessment'}>
          <h3><AssessmentIcon size={18} aria-hidden="true" /> {f.isPrerequisite ? 'Decision prerequisite' : 'AI Assessment'}</h3>
          {issueType && <small className="review-issue-type">Issue type · {issueType}</small>}
          {excess && !presentation.assessment.includes(excess) &&
            <strong>{f.status === 'Uncertain' ? 'Potential discrepancy' : 'Difference'} · {excess} above the credit ceiling</strong>}
          <p>{presentation.assessment}</p>
          {f.policyConflicts?.map((conflict) => <p key={conflict}><strong>Policy conflict</strong> · {conflict}</p>)}
          {potential && (
            <aside className="rep-cause">
              <strong>Potential root cause</strong>
              <p>{potential.text}</p>
              <small>{potential.source} · hypothesis</small>
            </aside>
          )}
          <details className="assessment-detail">
            <summary>{f.isPrerequisite ? 'Evidence needed' : 'What could change this assessment?'}</summary>
            <p>{f.answers.whatIf}</p>
            {!f.isPrerequisite && !potential && !confirmed && f.cause?.state === 'unknown' && <p className="rep-muted">{f.cause.text}</p>}
          </details>
        </section>
        <section className="finding-outcome" aria-label="Next Action">
          <h3><CircleArrowRight size={18} aria-hidden="true" /> Next Action</h3>
          <p>{nextAction}</p>
        </section>
        <div ref={actionPanel} className="finding-review-panel">
          {confirmed && <section className="confirmed-root-cause" aria-label="Confirmed root cause">
            <h3>Confirmed root cause</h3>
            <p>{confirmed.text}</p>
            {confirmed.category && <small>Cause category · {confirmed.category}</small>}
            {confirmed.reason && confirmed.reason !== confirmed.text && <p>Examiner reason · {confirmed.reason}</p>}
            <small>Confirmed by {confirmed.actorId} · <time dateTime={confirmed.confirmedAt}>{confirmed.confirmedAt}</time></small>
            <ul>{confirmed.evidence.flatMap((proof) => confirmationLinks(report, proof).map((link, index) => (
              <li key={proof.id + ':' + index}><button className="rep-link" type="button" onClick={() =>
                setSelected({ document: proof, hash: proof.hash, fieldKey: link.fieldKey })}>
                <FileSearch size={14} /> {link.label}
              </button></li>
            )))}</ul>
          </section>}
          {children}
        </div>
        <details className="finding-sources" ref={sourcesPanel}>
          <summary className="finding-disclosure">Detailed rule sources</summary>
          <div className="rep-tabs">
            {families.map((s) => (
              <button
                aria-pressed={s === family}
                key={s}
                onClick={() => {
                  setFamily(s);
                  setSelected(null);
                }}
              >
                {s} <span>{f.sources[s].length}</span>
              </button>
            ))}
          </div>
          {citations.length ? (
            citations.map((s, i) => (
              <article className="rep-citation" key={s.id + i}>
                <small>
                  {s.edition} · {s.role}
                </small>
                <h4>{s.clause}</h4>
                <p>{s.text}</p>
                <p>
                  <strong>Why it applies</strong> {s.reason}
                </p>
                {s.document && sourceButton(s)}
                <PolicyCitation citation={s} />
                {s.url && (
                  <a href={s.url} target="_blank" rel="noreferrer">
                    Publication <Link2 size={12} />
                  </a>
                )}
              </article>
            ))
          ) : (
            <p className="rep-muted">
              No {family} source contributes to this check in the recorded rubric.
            </p>
          )}
        </details>
        {selected && (
          <section
            ref={evidencePanel}
            className="rep-source-original"
            aria-label="Selected original evidence"
          >
            {doc && <h3>{doc.name} · v{doc.version}</h3>}
            {doc && extraction ? (
              <EvidenceViewer
                key={[doc.id, doc.version, field?.key].join('-')}
                doc={{ ...doc, extraction }}
                field={field}
                scanning={false}
                selectionToken={0}
              />
            ) : (
              <p>The recorded file version is unavailable in this browser.</p>
            )}
          </section>
        )}
      </div>
    </dialog>
  );
}
