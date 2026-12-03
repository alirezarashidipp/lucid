import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AudioWaveform,
  BrainCircuit,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  FileSearch,
  FileStack,
  FileText,
  Focus,
  Image as ImageIcon,
  Link2,
  ListFilter,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  Sheet,
  Sparkles,
  WandSparkles,
} from 'lucide-react';
import EvidenceViewer from './EvidenceViewer.jsx';
import { evidenceAddress } from './extractionIntelligence.ts';
import { documentSuppliers } from './tradeParties.js';
import './processing.css';

const stageIcons = {
  classify: FileSearch,
  ocr: ScanLine,
  handwriting: AudioWaveform,
  multimodal: Focus,
  read: FileText,
  extract: BrainCircuit,
  normalise: ListFilter,
  link: Link2,
};
const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'UTC',
});
function fileIcon(medium) {
  if (medium === 'Spreadsheet') return Sheet;
  if (['Photograph', 'Scanned image', 'Handwriting'].includes(medium)) return ImageIcon;
  return FileText;
}
function FieldInfo({ field }) {
  if (!field) return null;
  return (
    <dl className="proc-field-detail" aria-label="Selected field detail">
      <dt>Source transcription</dt>
      <dd>{field.printedValue || 'Unavailable'}</dd>
      <dt>Normalised</dt>
      <dd>{field.normalisedValue ?? 'Undetermined'}</dd>
      <dt>Human correction</dt>
      <dd>{field.humanCorrectedValue ?? 'None recorded'}</dd>
      <dt>Confidence · simulated</dt>
      <dd>
        {field.confidenceStatus} · {field.confidenceScore}%
      </dd>
      <dt>Review</dt>
      <dd className={field.reviewStatus === 'Needs review' ? 'review-flag' : ''}>
        {field.reviewStatus}
      </dd>
      <dt>Source</dt>
      <dd>
        {evidenceAddress(field.location)} · v{field.sourceDocument.version}
      </dd>
    </dl>
  );
}
function buildTimeline(documents) {
  // Put the effective basis first in the playback. Retain intake order inside each group.
  const basis = (doc) =>
    doc.kind === 'LC' || doc.extraction.classification?.toLowerCase().includes('amendment');
  const ordered = documents.toSorted((a, b) => Number(!!basis(b)) - Number(!!basis(a)));
  let total = 0;
  const entries = ordered.map((doc) => {
    const start = total;
    total += doc.extraction.events.length;
    return { doc, start, end: total };
  });
  return {
    entries,
    events: entries.flatMap(({ doc }) => doc.extraction.events.map((event) => ({ doc, event }))),
  };
}
function ExtractionSummary({ documents, linked, eventCount, rubricState }) {
  const recorded = new Set(documents.map((doc) => doc.submittedBy));
  const suppliers = documentSuppliers.filter((supplier) => recorded.has(supplier));
  const sourceNames = new Intl.ListFormat('en-GB').format(suppliers);
  const unassigned = documents.filter((doc) => !documentSuppliers.includes(doc.submittedBy)).length;
  const unverified = documents.filter((doc) => doc.extraction.status === 'Unverified').length;
  const nextStep = rubricState === 'Established'
    ? 'The next step is to compare the submitted documents with the requirements for this transaction.'
    : 'Review the credit and any amendments in Requirement Intelligence to establish which requirements apply.';
  return (
    <section className="proc-completion" aria-labelledby="extraction-summary-title">
      <dl className="proc-completion-counts">
        <div><dt>Documents processed</dt><dd>{documents.length}</dd></div>
        <div><dt>Submission sources</dt><dd>{suppliers.length}</dd></div>
        <div><dt>Processing events</dt><dd>{eventCount}</dd></div>
      </dl>
      <div className="proc-narrative">
        <h3 id="extraction-summary-title"><Sparkles size={17} aria-hidden="true" /> AI Extraction Summary</h3>
        <p>
          I processed {documents.length === 1 ? 'one document' : documents.length + ' documents'}
          {suppliers.length > 0 && !unassigned ? ' from ' + sourceNames : ''}.
          {unassigned > 0 && <> {sourceNames && 'Recorded sources include ' + sourceNames + '. '}
            {unassigned === 1 ? 'One document has' : unassigned + ' documents have'} no recorded supplier.</>}
          {linked > 0 && <> You can trace {linked === 1 ? 'the extracted field' : 'all ' + linked + ' extracted fields'} back to the original evidence in <strong>Extracted Data</strong>.</>}
          {unverified > 0 && <> {unverified === 1 ? 'One file was unverified and contributed' : unverified + ' files were unverified and contributed'} no extracted fields.</>}
        </p>
        <p>{nextStep}</p>
      </div>
    </section>
  );
}
export default function ProcessingCentre({ c, visible }) {
  const { events, entries } = useMemo(() => buildTimeline(c.documents), [c.documents]);
  const [reduced, setReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [cursor, setCursor] = useState(() => (reduced ? events.length : 0));
  const [paused, setPaused] = useState(false);
  const [pinned, setPinned] = useState(null);
  const [picked, setPicked] = useState(null);
  const [selectionToken, setSelectionToken] = useState(0);
  const total = events.length;
  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)');
    const change = (e) => setReduced(e.matches);
    q.addEventListener('change', change);
    return () => q.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    if (reduced) {
      setCursor(total);
      return;
    }
    if (!visible || paused || cursor >= total) return;
    const stage = events[Math.max(0, cursor - 1)].event.operation;
    const delay =
      stage === 'link'
        ? 105
        : stage === 'handwriting' || stage === 'ocr' || stage === 'extract'
          ? 800
          : 420;
    const timeout = setTimeout(() => setCursor((i) => i + 1), delay);
    return () => clearTimeout(timeout);
  }, [cursor, total, reduced, paused, events, visible]);
  const done = reduced ? total : Math.min(cursor, total);
  const complete = done === total;
  const active = events[Math.max(done - 1, 0)];
  const doc = entries.find((e) => e.doc.id === pinned)?.doc ?? active?.doc;
  const entry = entries.find((e) => e.doc === doc);
  const result = doc?.extraction;
  const seen = entry ? result.events.slice(0, Math.max(0, done - entry.start)) : [];
  const visibleKeys = new Set(seen.filter((e) => e.fieldKey).map((e) => e.fieldKey));
  const fields = result?.fields.filter((f) => visibleKeys.has(f.key)) ?? [];
  const selected = fields.find((f) => f.key === picked) ?? (complete ? fields[0] : fields.at(-1));
  const last = done > 0 ? events[done - 1] : null;
  const processing = visible && !paused && !reduced && !complete && !!last;
  const activeOp = processing && last.doc === doc ? last.event.operation : null;
  const processingIcon = stageIcons[last?.event.operation] ?? Activity;
  const StatusIcon = processingIcon;
  const percent = total ? Math.floor((done / total) * 100) : 0;
  const linked = events.slice(0, done).filter((e) => e.event.operation === 'link').length;
  const finished = entries.filter((item) => item.end <= done).length;
  function chooseDoc(id) {
    setPinned(id);
    setPicked(null);
  }
  function chooseField(field) {
    setPinned(doc.id);
    setPicked(field.key);
    setSelectionToken((i) => i + 1);
  }
  function replay() {
    if (complete) {
      setPinned(null);
      setPicked(null);
      setPaused(false);
      setCursor(0);
    } else setPaused(!paused);
  }
  return (
    <section className="proc" aria-label="AI Processing Centre">
      <header className="proc-header">
        <p className="proc-question">What actually exists?</p>
        <h2>AI Processing Centre</h2>
      </header>
      {!doc ? (
        <div className="proc-empty">
          <FileStack size={27} />
          <div>
            <strong>No documents received</strong>
            <p>Submit a file to start local extraction.</p>
          </div>
          <a href="#submit">Submit Everything</a>
        </div>
      ) : (
        <>
          <div className={'proc-status' + (complete ? ' is-complete' : '')}>
            <div className="proc-status-label" role="status">
              {complete ? <CircleCheck size={19} aria-hidden="true" /> :
                <span className={'proc-indicator' + (processing ? ' running' : '')} />}
              {complete ? 'Document Processing Complete' : paused ? 'Playback paused' : 'Processing replay'}
            </div>
            <div
              className="proc-progress"
              role="progressbar"
              aria-label="Processing events"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done}
            >
              <span style={{ transform: `scaleX(${percent / 100})` }} />
            </div>
            <span className="proc-pct">{percent}%</span>
            <button
              type="button"
              onClick={replay}
              disabled={reduced}
              aria-label={
                complete ? 'Replay processing' : paused ? 'Resume processing' : 'Pause processing'
              }
            >
              {complete ? <RotateCcw size={14} /> : paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          </div>
          {complete && <ExtractionSummary documents={c.documents} linked={linked}
            eventCount={total} rubricState={c.rubric.state} />}
          <div className="proc-grid">
            <section className="proc-queue" aria-label="Document queue">
              <div className="proc-column-title">
                <span>
                  <FileStack size={15} />
                  Document queue
                </span>
                <b>{entries.length}</b>
              </div>
              <div className="proc-docs">
                {entries.map((item) => {
                  const x = item.doc.extraction;
                  const progress = Math.min(x.events.length, Math.max(0, done - item.start));
                  const terminal = progress === x.events.length;
                  const state = terminal
                    ? x.status === 'Unverified'
                      ? 'Unverified'
                      : x.fields.some((f) => f.reviewStatus === 'Needs review')
                        ? 'Needs review'
                        : 'Processed'
                    : progress
                      ? 'Processing'
                      : 'Queued';
                  const Icon = fileIcon(x.medium);
                  return (
                    <button
                      type="button"
                      className={'proc-doc' + (item.doc === doc ? ' selected' : '')}
                      key={item.doc.id}
                      aria-pressed={item.doc === doc}
                      onClick={() => chooseDoc(item.doc.id)}
                    >
                      <Icon className="proc-file-icon" size={19} />
                      <span>
                        <strong>{item.doc.name}</strong>
                        <small className={'doc-status ' + state.toLowerCase().replace(' ', '-')}>
                          <i />
                          {state}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="queue-totals">
                <strong>
                  {finished} / {entries.length}
                </strong>{' '}
                documents processed
                <br />
                <strong>{linked}</strong> fields linked
              </div>
            </section>
            <EvidenceViewer
              key={doc.id + '-' + doc.version}
              doc={doc}
              field={selected}
              selectionToken={selectionToken}
              scanning={['ocr', 'handwriting', 'classify', 'multimodal', 'extract'].includes(activeOp)}
              stage={activeOp}
            />
            <section className="proc-fields" aria-label="Extracted fields">
              <div className="proc-column-title">
                <span>
                  <WandSparkles size={15} />
                  Extracted fields
                </span>
                <b>{fields.length}</b>
              </div>
              <div className="fields-meta">
                {seen.length
                  ? (result.classification ?? 'Unverified document')
                  : 'Awaiting classification'}
                {result.medium && seen.length > 0 && (
                  <small>
                    {result.medium} · v{doc.version}
                  </small>
                )}
              </div>
              <div className="proc-field-list">
                {fields.map((f) => (
                  <button
                    type="button"
                    key={f.key}
                    data-field={f.key}
                    aria-pressed={selected === f}
                    className={'proc-field' + (f.reviewStatus === 'Needs review' ? ' uncertain' : '')}
                    onClick={() => chooseField(f)}
                  >
                    <span>
                      <small>{f.label}</small>
                      <strong>{f.extractedValue || 'Unreadable'}</strong>
                    </span>
                    {f.reviewStatus === 'Needs review' ? (
                      <span className="field-warning" title="Needs review">
                        <CircleHelp size={14} /> Review
                      </span>
                    ) : (
                      <Link2 size={13} />
                    )}
                  </button>
                ))}
                {!fields.length && (
                  <p className="fields-placeholder">
                    {result.status === 'Unverified'
                      ? 'No registered fixture matches these bytes. No fields are assigned.'
                      : 'Linked fields appear as this document is processed.'}
                  </p>
                )}
              </div>
              <FieldInfo field={selected} />
            </section>
          </div>
          <div className="proc-activity">
            <StatusIcon size={16} />
            <strong>{last?.event.label ?? 'Ready to classify'}</strong>
            <span>
              {done} / {total} events
            </span>
          </div>
          <details className="proc-log">
            <summary>
              Processing events <ChevronDown size={14} />
            </summary>
            <ol>
              {events.slice(0, done).map(({ doc: d, event }, i) => (
                <li key={i}>
                  <time dateTime={event.at}>{clock.format(new Date(event.at))} UTC</time>
                  <span>{d.name}</span>
                  <strong>{event.label}</strong>
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
    </section>
  );
}
