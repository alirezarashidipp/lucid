import React, { useState } from 'react';
import { ClipboardCheck, FolderOpen } from 'lucide-react';
import {
  acceptanceBarriers,
  legacyResponses,
  reviewActionsFor,
  reviewReasonRequired,
  linkedReviewEvidence,
  correctionTargets,
  causeCategories,
  currentRootCause,
  acceptChallenge,
  openChallenges,
  openRequests,
  fileActions,
} from './humanReview.js';
import { withRecordedReview } from './explainableIntelligence.ts';
import FindingDrawer from './FindingDrawer.jsx';
import { findingLabel } from './findingPresentation.ts';
import { documentSuppliers } from './tradeParties.js';
import './review.css';

function SupplierSelect({ value, onChange }) {
  return (
    <label>
      Document supplier
      <select required value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select the source of these files</option>
        {documentSuppliers.map((supplier) => (
          <option key={supplier}>{supplier}</option>
        ))}
      </select>
    </label>
  );
}
function EvidenceSelect({ files, selected, onChange, label = 'Supporting evidence' }) {
  return (
    <label>
      {label}
      <select aria-label={label} value={selected} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select a document</option>
        {files.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name} · v{d.version}
          </option>
        ))}
      </select>
    </label>
  );
}
function ReviewEvidence({ files, linked, selectedIds, onChange, correctionId }) {
  const linkedIds = new Set(linked.map((file) => file.id));
  const additional = files.filter((file) => !linkedIds.has(file.id));
  function checkbox(file) {
    const checked = selectedIds.includes(file.id) || file.id === correctionId;
    return (
      <label key={file.id} className="review-proof-option">
        <input type="checkbox" checked={checked} disabled={file.id === correctionId}
          onChange={() => onChange(checked
            ? selectedIds.filter((id) => id !== file.id)
            : [...selectedIds, file.id])} />
        <span>{file.name} · v{file.version}</span>
      </label>
    );
  }
  return (
    <fieldset className="review-proof-list">
      <legend>Supporting evidence</legend>
      {linked.length > 0 && <small className="review-proof-origin">Linked to this finding</small>}
      {linked.map(checkbox)}
      {additional.length > 0 && (
        <details open={!linked.length}>
          <summary>Add supporting evidence</summary>
          {additional.map(checkbox)}
        </details>
      )}
      {!files.length && <small>No submitted files are available.</small>}
    </fieldset>
  );
}

function ReviewActionForm({ report, row, kind, responses, run, busy, done }) {
  const allFiles = report.examination.files;
  const linked = linkedReviewEvidence(report, row);
  const [proofIds, setProofIds] = useState(() => linked.map((proof) => proof.id));
  const [supplier, setSupplier] = useState('');
  const [error, setError] = useState('');
  const correcting = kind === 'Correct Extracted Value';
  const confirmingCause = kind === 'Confirm Root Cause';
  const uploading = kind === 'Upload Missing Document';
  const manual = kind === 'Complete Manual Check';
  const targets = correcting ? correctionTargets(report, row) : [];
  const [sourceId, setSourceId] = useState(targets[0]?.document.id ?? '');
  const [fieldKey, setFieldKey] = useState(targets[0]?.fieldKey ?? '');
  const source = allFiles.find((file) => file.id === sourceId);
  const sourceTargets = targets.filter((target) => target.document.id === sourceId);
  const sourceDocs = allFiles.filter((file) => targets.some((target) => target.document.id === file.id));
  const sourceFields = report.extraction?.documents.find((doc) => doc.document.id === sourceId)?.fields ?? [];
  const field = sourceFields.find((item) => item.key === fieldKey);
  const priorCause = confirmingCause ? currentRootCause(report, row) : null;
  const mandatoryReason = reviewReasonRequired(kind, row);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const evidence = allFiles.filter((file) => proofIds.includes(file.id) || (correcting && sourceId === file.id));
    const command = { kind, requirementId: row.requirement.id, reason: form.get('reason') ?? '', evidence };
    if (responses) command.responseTo = form.get('response');
    if (correcting) Object.assign(command, { document: source, fieldKey, value: form.get('value') });
    if (confirmingCause) Object.assign(command, { causeCode: form.get('category'), confirmedRootCause: form.get('cause') });
    if (manual) command.manualValue = form.get('manual');
    if (uploading) command.submittedBy = supplier;
    try {
      await run(command, uploading ? form.getAll('attachments') : []);
      done();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <form onSubmit={submit}>
      {responses && <label>Original response
        <select name="response" required defaultValue={responses.length === 1 ? responses[0].id : ''}>
          <option value="">Select response</option>
          {responses.map((entry) => <option key={entry.id} value={entry.id}>
            {entry.kind} · {entry.reason} · v{entry.report.version}
          </option>)}
        </select>
      </label>}
      {correcting && <>
        <label>Source document
          <select value={sourceId} required onChange={(event) => {
            const id = event.target.value;
            setSourceId(id);
            setFieldKey(targets.find((target) => target.document.id === id)?.fieldKey ?? '');
          }}>
            {sourceDocs.map((file) => <option key={file.id} value={file.id}>{file.name} · v{file.version}</option>)}
          </select>
        </label>
        <label>Source field
          <select value={fieldKey} required onChange={(event) => setFieldKey(event.target.value)}>
            {sourceTargets.map((target) => <option key={target.fieldKey} value={target.fieldKey}>
              {sourceFields.find((item) => item.key === target.fieldKey)?.label ?? target.fieldKey}
            </option>)}
          </select>
        </label>
        {field && <div className="review-values">
          <span>Machine reading <b>{field.extractedValue}</b></span>
          <span>Source transcription <b>{field.printedValue}</b></span>
        </div>}
        <label>Corrected value<input key={sourceId + ':' + fieldKey} name="value" required /></label>
      </>}
      {manual && ['check.expiry', 'check.presentationDays'].includes(row.requirement.id) &&
        <label>Evidenced presentation date
          <input type="date" name="manual" required />
          <small>Select the dated presentation record as supporting evidence.</small>
        </label>}
      {confirmingCause && <>
        <label>Cause category
          <select name="category" required defaultValue={priorCause?.category ?? ''}>
            <option value="">Select a verified category</option>
            {causeCategories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label>Confirmed root cause
          <textarea name="cause" rows="2" required maxLength="3000" defaultValue={priorCause?.text ?? ''} />
        </label>
      </>}
      {uploading ? <>
        <SupplierSelect value={supplier} onChange={setSupplier} />
        <label>Attach evidence<input type="file" multiple name="attachments" required /></label>
      </> : <ReviewEvidence files={allFiles} linked={linked} selectedIds={proofIds}
        onChange={setProofIds} correctionId={correcting ? sourceId : null} />}
      <label>{uploading ? 'Note (optional)' : mandatoryReason ? 'Examiner reason' : 'Examiner reason (optional)'}
        <textarea name="reason" rows="2" maxLength="3000" required={mandatoryReason} />
      </label>
      <button className="review-primary" disabled={busy}>Record action</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function SupplementalUpload({ row, run, busy }) {
  const [open, setOpen] = useState(false);
  const [supplier, setSupplier] = useState('');
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    const files = new FormData(event.currentTarget).getAll('attachments');
    try {
      await run({
        kind: 'Upload Supporting Documents',
        requirementId: row.requirement.id,
        submittedBy: supplier,
      }, files);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <details className="supplemental-upload" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Add supporting files to case</summary>
      {open && <form onSubmit={submit}>
        <p>Adding files rechecks the case and opens a new report. Review the updated evidence before recording an action.</p>
        <SupplierSelect value={supplier} onChange={setSupplier} />
        <label>Supporting files<input type="file" name="attachments" multiple required /></label>
        <button className="review-primary" disabled={busy}>Add documents</button>
        {error && <p role="alert">{error}</p>}
      </form>}
    </details>
  );
}

export function FindingActions({ report, row, needsReview, run, busy, stale }) {
  const choices = reviewActionsFor(report, row);
  const events = (report.reviewEvents ?? []).filter((event) => event.requirement?.id === row.requirement.id);
  const requests = openRequests(events);
  const challenges = openChallenges(events);
  const [kind, setKind] = useState(() => {
    if (!needsReview) return '';
    if (requests.length && choices.includes('Close Follow-up')) return 'Close Follow-up';
    if (challenges.length && choices.includes('Review Justification')) return 'Review Justification';
    return choices[0] ?? '';
  });
  const reviewReason = requests.length ? 'Open follow-up' : challenges.length ? 'Open challenge' : 'Needs review';
  let responses = null;
  if (kind === 'Review Justification') responses = events.filter((event) => legacyResponses.includes(event.kind));
  if ([acceptChallenge, 'Reject Challenge'].includes(kind)) responses = challenges;
  if (kind === 'Close Follow-up') responses = requests;
  return (
    <details className={'review-actions' + (needsReview ? ' review-needed' : '')} open={needsReview}>
      <summary className="finding-disclosure">
        Human review
        {needsReview && <small>{reviewReason}</small>}
        {!needsReview && !stale && choices.length > 0 && <span className="review-optional">Optional</span>}
      </summary>
      {events.length > 0 && <details>
        <summary>{events.length} recorded {events.length === 1 ? 'action' : 'actions'}</summary>
        <EventList events={events} />
      </details>}
      {stale ? (
        <p>Open <a href="#file-review">Interactive Report &amp; Decision</a> to record an action.</p>
      ) : <>
        {!needsReview && row.status === 'Passed' && !kind && <p>No corrective action required.</p>}
        {choices.length > 0 ? <label className="review-choice">
          Action
          <select aria-label="Finding action" value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="">Choose an action</option>
            {choices.map((choice) => <option key={choice}>{choice}</option>)}
          </select>
        </label> : <p>No finding actions are available for this report.</p>}
        {kind && choices.includes(kind) && <ReviewActionForm key={kind} report={report} row={row} kind={kind}
          responses={responses} run={run} busy={busy} done={() => setKind('')} />}
        <SupplementalUpload row={row} run={run} busy={busy} />
      </>}
    </details>
  );
}
export function ReviewDrawer({ finding, report, needsReview, run, busy, stale, ...drawer }) {
  return (
    <FindingDrawer finding={finding} report={report} {...drawer}>
      <FindingActions key={finding.id + report.version} row={finding} report={report}
        needsReview={needsReview} run={run} busy={busy} stale={stale} />
    </FindingDrawer>
  );
}

function EventList({ events }) {
  return (
    <ol className="review-log">
      {[...events].reverse().map((e) => (
        <li key={e.id}>
          <strong>{e.kind}</strong> · {e.actor.role}{' '}
          <small>
            {e.at} · v{e.report.version} → v{e.resultReport.version}
          </small>
          <p>{e.reason}</p>
          {e.confirmedRootCause && <small>Confirmed root cause · {e.confirmedRootCause.category} · {e.confirmedRootCause.text}</small>}
          {e.causeCode && !e.confirmedRootCause && !e.correction && <small>Recorded cause category · {e.causeCode}</small>}
          {e.independentReviewer && <small>Independent examiner · {e.independentReviewer}</small>}
          {e.presentationDate && <small>Presentation date · {e.presentationDate}</small>}
          {e.correction && (
            <p>
              {e.correction.original} → {e.correction.value} · {e.causeCode}
            </p>
          )}
          {e.evidence.map((f) => (
            <small key={f.id + '-' + f.version}>
              {f.name} · v{f.version} {f.fieldKey}
            </small>
          ))}
        </li>
      ))}
    </ol>
  );
}
function EvidenceDesk({ report, run, busy, stale }) {
  const [fileAction, setFileAction] = useState(fileActions[0]);
  const [supplier, setSupplier] = useState(''),
    [proof, setProof] = useState(''),
    [files, setFiles] = useState([]),
    [reason, setReason] = useState(''),
    [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    const file = report.examination.files.find((f) => f.id === proof);
    try {
      await run({ kind: fileAction, reason, document: file, submittedBy: supplier }, files);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <details className="review-box">
      <summary>
        <FolderOpen size={17} />
        Manage documents
      </summary>
      {stale ? (
        <p>Open <a href="#case-file">Case file</a> to manage the current examination’s documents.</p>
      ) : (
        <form onSubmit={submit}>
          <label>
            Document action
            <select
              aria-label="Document action"
              value={fileAction}
              onChange={(e) => {
                setFileAction(e.target.value);
                setSupplier('');
                setReason('');
                setFiles([]);
                setProof('');
                setError('');
              }}
            >
              {fileActions.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          {fileAction !== fileActions[0] && (
            <>
              <EvidenceSelect
                files={report.examination.files}
                selected={proof}
                onChange={setProof}
                label="Submitted file"
              />
              <label>
                Reason
                <textarea required value={reason} onChange={(e) => setReason(e.target.value)} />
              </label>
            </>
          )}
          {fileAction === fileActions[0] && <SupplierSelect value={supplier} onChange={setSupplier} />}
          {fileAction !== fileActions[2] && (
            <label>
              Supporting files
              <input
                key={fileAction}
                type="file"
                required
                multiple={fileAction === fileActions[0]}
                onChange={(e) => setFiles(Array.from(e.target.files))}
              />
            </label>
          )}
          <button className="review-primary" disabled={busy}>
            {fileAction === fileActions[0] ? 'Add documents' : fileAction}
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </details>
  );
}

export function ReviewDesk({ report, barriers, inspect, run, busy, stale }) {
  const [kind, setKind] = useState('HOLD'),
    [reason, setReason] = useState(''),
    [proof, setProof] = useState(''),
    [error, setError] = useState('');
  const current = report.examination.reviews?.at(-1);
  async function submit(e) {
    e.preventDefault();
    try {
      const file = report.examination.files.find((f) => f.id === proof);
      await run({ kind, reason, evidence: file ? [file] : [] });
      setReason('');
      setProof('');
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="review-desk">
      <details className="review-box">
        <summary>
          <ClipboardCheck size={17} />
          Document examination decision
          <span>{!stale && 'Report v' + report.version + ' · '}{current?.outcome.toUpperCase() ?? barriers.length + ' open blockers'}</span>
        </summary>
        <p>
          Decisions apply to the simulated documentary examination only. HOLD keeps the existing banking
          deadlines.
        </p>
        <details open={barriers.length > 0}>
          <summary>{barriers.length} decision blockers</summary>
          <ul className="decision-blockers">
            {barriers.map((item, i) => {
              const row = item.prerequisite ?? item.finding ??
                report.examination.prerequisites?.find((r) => r.requirement.id === item.requirementId) ??
                report.examination.rows.find((r) => r.requirement.id === item.requirementId);
              return <li key={i}>
                {item.label}
                {row && <button type="button" className="rep-link"
                  aria-label={(row.isPrerequisite ? 'Review prerequisite for ' : 'Review finding for ') + findingLabel(row)}
                  onClick={() => inspect(row)}>Review</button>}
              </li>;
            })}
          </ul>
        </details>
        {current && (
          <p>
            <b>{current.outcome.toUpperCase()}</b> · {current.reason} · {current.decidedAt}
          </p>
        )}
        {!stale && (!current || current.outcome === 'Hold') && (
          <form onSubmit={submit}>
            <label>
              Decision
              <select aria-label="Decision" value={kind} onChange={(e) => setKind(e.target.value)}>
                <option>HOLD</option>
                <option>REJECT</option>
                <option disabled={barriers.length > 0}>ACCEPT</option>
              </select>
            </label>
            <EvidenceSelect
              files={report.examination.files}
              selected={proof}
              onChange={setProof}
              label="Decision evidence"
            />
            <label>
              Decision reason
              <textarea maxLength="3000" required value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <button className="review-primary" disabled={busy}>
              Record decision
            </button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </details>
      <EvidenceDesk report={report} run={run} busy={busy} stale={stale} />
    </div>
  );
}

export function CaseReview({ c, apply }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [selected, setSelected] = useState(null);
  const report = withRecordedReview(c.reports.at(-1), c.decisions);
  const barriers = acceptanceBarriers(report);
  const active = selected && (report.examination.prerequisites?.find((row) => row.id === selected) ??
    report.examination.rows.find((row) => row.id === selected));
  async function run(command, files) {
    if (busy) throw Error('Wait for the current action to finish.');
    setBusy(true);
    setNotice(null);
    try {
      const updated = await apply(report, command, files);
      setNotice({ kind: command.kind, version: updated.reports.at(-1).version });
    } finally {
      setBusy(false);
    }
  }
  return <>
    <ReviewDesk key={report.version} report={report} barriers={barriers} inspect={(row) => setSelected(row.id)} run={run} busy={busy} />
    {active && <ReviewDrawer key={active.id} report={report} finding={active}
      versions={[...c.documents, ...(c.documentHistory ?? [])]} showActions
      needsReview={barriers.some((item) => item.finding?.id === active.id || item.prerequisite?.id === active.id ||
        item.requirementId === active.requirement.id)}
      run={run} busy={busy} close={() => setSelected(null)} />}
    {notice?.version === report.version && <p className="review-live" role="status">
      {notice.kind} recorded · Report v{notice.version}
    </p>}
  </>;
}
