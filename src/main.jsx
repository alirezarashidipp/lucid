import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  Landmark,
  Check,
  ChevronRight,
  ClipboardCheck,
  FileText,
  FolderOpen,
  History,
  ListChecks,
  Package,
  ScanLine,
  ShieldCheck,
  Table2,
  Workflow,
} from 'lucide-react';
import { stages, caseFileTab, viewFromHash, archivedReportVersion } from './workflow.js';
import { documentSuppliers, intakeSuppliers } from './tradeParties.js';
import { subscribeCase, updateCase } from './caseStore.ts';
import { saveSubmission } from './model.ts';
import { prepareAnalysis, recordReadiness, reportIsCurrent } from './engines.ts';
import { withRecordedReview } from './explainableIntelligence.ts';
import UploadPanel from './UploadPanel.jsx';
import BankPolicyPanel from './BankPolicyPanel.jsx';
import { identifyFile } from './uploads.js';
import FilePreview from './FilePreview.jsx';
import DynamicRubric from './DynamicRubric.jsx';
import './style.css';

const ProcessingCentre = lazy(() => import('./ProcessingCentre.jsx'));
const ExtractedData = lazy(() => import('./ExtractedData.jsx'));
const ReportWorkspace = lazy(() => import('./ReportWorkspace.jsx'));
const CaseReview = lazy(() => import('./ReviewControls.jsx').then((module) => ({ default: module.CaseReview })));
const CaseTools = lazy(() => import('./CaseTools.jsx'));
const stageIcons = [FolderOpen, Workflow, ClipboardCheck];
const intelligenceTabs = [
  { id: 'extraction', name: 'Extraction Intelligence', Icon: ScanLine },
  { id: 'data', name: 'Extracted Data', Icon: Table2 },
  { id: 'requirements', name: 'Requirement Intelligence', Icon: ListChecks },
];
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const date = (value) => dateFormat.format(new Date(value));

function Topbar({ analyst, active }) {
  return (
    <header className="masthead">
      <div className="frame mast-inner">
        <a className="brand" href="#submit" aria-label="LUCID home">
          <img src="/mark.svg" alt="" />
          LUCID
        </a>
        <span className="brand-sub">
          Requirement-Driven <br />
          Trade Finance Intelligence
        </span>
        <div className="organisation-marks" role="group" aria-label="Organisations">
          <img className="capgemini-mark" src="/assets/capgemini.svg" alt="Capgemini" width="132" height="30" />
        </div>
        <div className="analyst">
          <span className="avatar">{analyst?.name.split(' ').map((part) => part[0]).join('')}</span>
          <span>
            <strong>{analyst?.name}</strong>
            <small>Document examiner</small>
          </span>
        </div>
      </div>
      <StageNav active={active} />
    </header>
  );
}

function StageNav({ active }) {
  return (
    <nav aria-label="Examination workspace" className="stage-nav">
      <div className="frame stage-list">
        {stages.map((stage, i) => {
          const Icon = stageIcons[i];
          return (
            <a
              key={stage.id}
              href={'#' + stage.id}
              aria-current={stage.id === active.id ? 'step' : undefined}
            >
              <Icon size={18} />
              <span>{stage.name}</span>
            </a>
          );
        })}
        <a
          href={'#' + caseFileTab.id}
          className="case-tab"
          aria-current={active === caseFileTab ? 'page' : undefined}
        >
          <BriefcaseBusiness size={18} />
          <span>{caseFileTab.name}</span>
        </a>
      </div>
    </nav>
  );
}

function CaseFile({ c, apply }) {
  return (
    <section className="panel case-file" aria-labelledby="case-file-heading">
      <div className="panel-head">
        <BriefcaseBusiness size={19} />
        <h1 id="case-file-heading" tabIndex={-1}>{caseFileTab.name}</h1>
      </div>
      <dl className="metadata">
        <dt>Case reference</dt>
        <dd className="mono">{c.id}</dd>
        <dt>Examiner</dt>
        <dd>{c.analyst.name}</dd>
        <dt>Documents received</dt>
        <dd>{c.documents.length}</dd>
        {c.tradeRef && (
          <>
            <dt>Trade reference</dt>
            <dd>{c.tradeRef}</dd>
          </>
        )}
        <dt>Opened</dt>
        <dd>{date(c.openedAt)}</dd>
      </dl>
      <div className="upload-case">
        <span>Independent examination</span>
        <button
          type="button"
          className="text-btn"
          onClick={() => {
            const url = new URL(location.href);
            url.searchParams.set('case', crypto.randomUUID());
            url.hash = 'submit';
            location.assign(url.href);
          }}
        >
          Start new case <ArrowUpRight size={14} />
        </button>
      </div>
      {reportIsCurrent(c) && <Suspense fallback={null}>
        <CaseReview key={c.id} c={c} apply={apply} />
      </Suspense>}
      <details className="history">
        <summary>
          <History size={16} /> Case history <ChevronRight size={14} />
        </summary>
        <ol>
          {c.history
            .slice()
            .reverse()
            .map((h) => (
              <li key={h.sequence}>
                <strong>{h.type}</strong>
                {h.type === 'Readiness recorded' && h.report && (
                  <a className="history-report" href={'#file-review/' + h.report.version}>
                    Open report v{h.report.version}
                  </a>
                )}
                <small>
                  {date(h.at)} ·{' '}
                  {h.actorId === c.analyst.id ? c.analyst.name : (h.actorRole ?? h.actorId)}
                </small>
              </li>
            ))}
        </ol>
      </details>
      <Suspense fallback={null}>
        <CaseTools c={c} />
      </Suspense>
    </section>
  );
}

function Hero({ stage, c }) {
  const stageNumber = stages.indexOf(stage) + 1;
  const intros = {
    submit: 'Select who supplied the documents, then add the files to this case.',
    analyse: 'Check the evidence available to each examination engine.',
    'file-review': 'Review the recorded basis for this documentary examination.',
  };
  return (
    <section className={'hero hero-' + stage.id}>
      <picture className="hero-art" aria-hidden="true">
        <source srcSet="/assets/harbour-study.webp" type="image/webp" />
        <img src="/assets/harbour.jpg" width="1100" height="733" alt="" />
      </picture>
      <div className="hero-copy">
        <div className="hero-meta">
          <span className="stage-track" aria-hidden="true">
            {stages.map((step, index) => <i key={step.id} className={index < stageNumber ? 'filled' : undefined} />)}
          </span>
          <span>Stage {stageNumber} of {stages.length}</span>
          <span className="hero-id">{c.id}</span>
        </div>
        <h1 tabIndex={-1} id="stage-heading">
          {stage.name}
        </h1>
        <p>{intros[stage.id]}</p>
      </div>
    </section>
  );
}

function Intake({ c, draft, setDraft, persist, busy, setBusy, dirty, mutate, setCase }) {
  const receipts = Map.groupBy(c.documents, (doc) =>
    documentSuppliers.includes(doc.submittedBy) ? doc.submittedBy : 'Unassigned');
  function refreshCase(record) {
    const nextDraft = { ...record.submission };
    if (dirty && record.id === c.id) {
      for (const key of ['party', 'note', 'declaredRef']) {
        if (draft[key] !== c.submission[key]) nextDraft[key] = draft[key];
      }
    }
    setDraft(nextDraft);
    setCase(record);
  }
  return (
    <section className="panel stage-section setup">
      <div className="panel-head">
        <FolderOpen size={20} />
        <h2>Submission details</h2>
      </div>
      <div className="submission-fields">
        <fieldset disabled={busy}>
          <legend>Documents supplied by</legend>
          <div className="parties">
            {Object.entries(intakeSuppliers).map(([role, party]) => {
              const Icon = { Buyer: Building2, Seller: Package, Bank: Landmark }[role];
              const count = receipts.get(role)?.length ?? 0;
              return (
                <label key={role} className={'party ' + (draft.party === role ? 'selected' : '')}>
                  <input
                    type="radio"
                    name="party"
                    value={role}
                    checked={draft.party === role}
                    onChange={() => setDraft({ ...draft, party: role })}
                  />
                  <Icon size={24} />
                  <span>
                    <strong>{role}</strong>
                    <small>{party.description}</small>
                  </span>
                  <span className="supplier-receipt">
                    <b>{count}</b>
                    <small>{count === 1 ? 'File received' : 'Files received'}</small>
                  </span>
                  <span className="radio-mark">{draft.party === role && <Check size={11} />}</span>
                </label>
              );
            })}
          </div>
          {[...receipts].filter(([supplier]) => !Object.hasOwn(intakeSuppliers, supplier)).map(([supplier, files]) => (
            <p className="other-receipts" key={supplier}>{supplier} · {files.length} {files.length === 1 ? 'file' : 'files'} received</p>
          ))}
        </fieldset>
        <UploadPanel c={c} party={draft.party} busy={busy} mutate={mutate} />
        <BankPolicyPanel key={c.id} c={c} busy={busy} setBusy={setBusy} refreshCase={refreshCase} />
        <form onSubmit={(event) => {
          event.preventDefault();
          persist();
        }}>
          <div className="form-foot">
            <span>{dirty ? 'Unsaved changes' : 'Saved in this browser'}</span>
            <button className="primary" disabled={busy}>
              {c.documents.length ? 'Continue to analysis' : 'Save and continue'}{' '}
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

function Intelligence({ c, setCase, run, busy, dirty }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('extraction');
  const showingExtraction = tab === 'extraction';
  useEffect(() => {
    let active = true;
    updateCase((record) => prepareAnalysis(record, new Date().toISOString()))
      .then((record) => {
        if (active) {
          setCase(record);
          setReady(true);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => { active = false; };
  }, [setCase]);
  if (error) return <p role="alert">{error}</p>;
  if (!ready) return <p role="status">Opening the processing centre…</p>;
  function handleTabKey(event, index) {
    const count = intelligenceTabs.length;
    const nextIndex = {
      ArrowLeft: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (nextIndex === undefined) return;
    event.preventDefault();
    const next = intelligenceTabs[nextIndex].id;
    setTab(next);
    document.getElementById('intelligence-tab-' + next).focus();
  }
  return (
    <>
      <div className="intelligence-toolbar">
        <div className="intelligence-tabs" role="tablist" aria-label="AI Intelligence views">
          {intelligenceTabs.map(({ id, name, Icon }, index) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={'intelligence-tab-' + id}
              aria-controls={'intelligence-panel-' + id}
              aria-selected={tab === id}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(event) => handleTabKey(event, index)}
            >
              <Icon size={16} aria-hidden="true" />
              {name}
            </button>
          ))}
        </div>
        <button type="button" className="primary" disabled={busy} onClick={run} title="Save this version and open the examination report">
          {dirty ? 'Save and record readiness' : 'Record readiness'} <ArrowRight size={15} />
        </button>
      </div>
      <div className="intelligence-panel" role="tabpanel" id="intelligence-panel-extraction"
        aria-labelledby="intelligence-tab-extraction" tabIndex={0} hidden={!showingExtraction}>
        <Suspense fallback={<p role="status">Opening the processing centre…</p>}>
          <ProcessingCentre key={c.id + '-' + c.rubric.version} c={c} visible={showingExtraction} />
        </Suspense>
      </div>
      <div className="intelligence-panel" role="tabpanel" id="intelligence-panel-data"
        aria-labelledby="intelligence-tab-data" tabIndex={0} hidden={tab !== 'data'}>
        <Suspense fallback={<p role="status">Opening extracted data…</p>}>
          <ExtractedData key={c.id} c={c} />
        </Suspense>
      </div>
      <div className="intelligence-panel" role="tabpanel" id="intelligence-panel-requirements"
        aria-labelledby="intelligence-tab-requirements" tabIndex={0} hidden={tab !== 'requirements'}>
        <DynamicRubric key={c.id + '-' + c.rubric.version} rubric={c.rubric} c={c} showOverview />
      </div>
    </>
  );
}

function ReportView({ c, apply, archiveVersion }) {
  const versions = [...c.documents, ...(c.documentHistory ?? [])];
  const snapshot = archiveVersion === null ? c.reports.at(-1) : c.reports.find((r) => r.version === archiveVersion);
  const report = useMemo(
    () => snapshot && withRecordedReview(snapshot, c.decisions),
    [snapshot, c.decisions],
  );
  if (!report && archiveVersion !== null) {
    return (
      <section className="panel stage-section empty">
        <h3>Report v{archiveVersion} is unavailable in this case</h3>
        <a className="secondary" href="#file-review">Open current examination</a>
      </section>
    );
  }
  if (archiveVersion === null && (!report?.examination || !reportIsCurrent(c))) {
    if (report || c.documents.length) return <p role="status">Preparing examination report…</p>;
    return (
      <section className="panel stage-section empty">
        <span className="empty-icon"><FileText size={28} /></span>
        <h3>No readiness record yet</h3>
        <p>Record engine readiness to capture the current case and its evidence basis.</p>
        <a className="secondary" href="#analyse">
          Open AI Intelligence <ArrowUpRight size={15} />
        </a>
      </section>
    );
  }
  return (
    <>
      {report.examination && (
        <Suspense fallback={<p role="status">Opening examination report…</p>}>
          <ReportWorkspace
            report={report}
            apply={apply}
            versions={versions}
            reports={c.reports}
            archiveVersion={archiveVersion}
          />
        </Suspense>
      )}
      {archiveVersion !== null && (
        <ArchivedExaminationRecord key={report.id + ':' + report.version} c={c} report={report} versions={versions} />
      )}
    </>
  );
}

function ArchivedExaminationRecord({ c, report, versions }) {
  const [preview, setPreview] = useState(null);
  return (
    <section className="panel stage-section" aria-label="Examination record">
      <div className="panel-head">
        <FileText size={20} />
        <h2>Examination record</h2>
      </div>
      <div className="report-body">
        <div className="record-heading">
          <span className="mini-label">
            {report.examination ? 'Recorded basis' : 'Historical readiness record'}
          </span>
          <h3>
            {report.rubric
              ? {
                  Established: 'Credit clauses available',
                  Undetermined: 'Documentary basis pending',
                  'Needs review': 'Documentary basis needs review',
                }[report.rubric.state]
              : report.lcClauseRefs?.length
                ? 'Credit clauses available'
                : 'Documentary basis pending'}
          </h3>
          <p>
            {date(report.createdAt)} · Submission revision {report.revision}
            {report.revision !== c.revision && ' · Earlier revision'}
          </p>
        </div>
        <dl className="metadata report-meta">
          <dt>Submitting party</dt>
          <dd>{report.submission.party ?? 'Unspecified'}</dd>
          {report.submission.note && (
            <>
              <dt>Submission note</dt>
              <dd className="wrap">{report.submission.note}</dd>
            </>
          )}
          {report.submission.declaredRef && (
            <>
              <dt>Declared trade reference</dt>
              <dd>{report.submission.declaredRef}</dd>
            </>
          )}
          <dt>Document versions</dt>
          <dd>{report.documentRefs.length}</dd>
          <dt>Findings</dt>
          <dd>{report.findingRefs.length}</dd>
        </dl>
        {report.documentRefs.length > 0 && (
          <details className="readings">
            <summary>
              Submitted documents <ChevronRight size={15} />
            </summary>
            <ul>
              {report.documentRefs.map((ref) => {
                const doc = versions.find((d) => d.id === ref.id && d.version === ref.version);
                return (
                  doc && (
                    <li key={doc.id}>
                      <button className="text-btn" onClick={() => setPreview(doc)}>
                        {doc.name} · v{doc.version}
                      </button>
                    </li>
                  )
                );
              })}
            </ul>
          </details>
        )}
        {preview && <FilePreview doc={preview} close={() => setPreview(null)} />}
        {report.extraction && (
          <details className="readings">
            <summary>
              Recorded extraction <ChevronRight size={15} />
            </summary>
            {report.extraction.documents.length ? (
              <ul>
                {report.extraction.documents.map((result) => {
                  const source = versions.find(
                    (d) => d.id === result.document.id && d.version === result.document.version,
                  );
                  return (
                    <li key={result.document.id}>
                      <strong>
                        {source?.name} · v{result.document.version}
                      </strong>
                      <p>
                        {result.classification ?? 'Unverified'} · {result.fields.length} fields ·{' '}
                        {result.fields.filter((f) => f.reviewStatus === 'Needs review').length}{' '}
                        needing review
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p>No files received at the time of this record.</p>
            )}
          </details>
        )}
        <details className="readings">
          <summary>
            Engine observations <ChevronRight size={15} />
          </summary>
          <ul>
            {report.steps.map((s) => (
              <li key={s.engine}>
                <strong>{s.engine}</strong>
                <p>{s.output}</p>
              </li>
            ))}
          </ul>
        </details>
        {report.rubric && (
          <details className="readings">
            <summary>
              Recorded Dynamic Rubric <ChevronRight size={15} />
            </summary>
            <DynamicRubric key={report.version} rubric={report.rubric} c={c} />
          </details>
        )}
        <div className="decision">
          <ShieldCheck size={20} />
          <p>
            <strong>Examiner decision</strong>
            {(report.examination
              ? report.examination.reviews?.at(-1)
              : c.decisions.find(
                  (d) => d.report.id === report.id && d.report.version === report.version,
                )
            )?.outcome ?? 'Awaiting authorised examiner review.'}
          </p>
        </div>
      </div>
    </section>
  );
}

function App() {
  const [view, setView] = useState(() => viewFromHash(location.hash));
  const [stageHash, setStageHash] = useState(() => view === caseFileTab ? null : location.hash);
  const stage = stageHash === null ? null : viewFromHash(stageHash);
  const archiveVersion = archivedReportVersion(stageHash);
  const caseFileOpen = view === caseFileTab;
  const [c, setCase] = useState(null);
  const [draft, setDraft] = useState({ party: null, note: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (view.id !== 'file-review' && view.id !== caseFileTab.id) return;
    let listening = true;
    const stop = subscribeCase(() => {
      updateCase()
        .then((record) => {
          if (listening) setCase(record);
        })
        .catch((err) => {
          if (listening) setError(err.message);
        });
    });
    return () => {
      listening = false;
      stop();
    };
  }, [view.id]);
  async function apply(report, command, files) {
    const reviewCommand = {
      ...command,
      id: crypto.randomUUID(),
      caseId: report.caseId,
      reportVersion: report.version,
      sequence: c.history.length,
    };
    const { applyReview, assignedExaminer } = await import('./humanReview.js');
    const items = await Promise.all(Array.from(files ?? []).map(identifyFile));
    try {
      const updated = await updateCase((record, bytes) => {
        applyReview(
          record,
          assignedExaminer(c),
          { ...reviewCommand, files: items },
          new Date().toISOString(),
          (hash, blob) => bytes.put(blob, hash),
        );
      });
      setCase(updated);
      return updated;
    } catch (error) {
      const updated = await updateCase();
      setCase(updated);
      throw error;
    }
  }
  const dirty =
    !!c &&
    (draft.party !== c.submission.party ||
      draft.note.trim() !== c.submission.note ||
      (draft.declaredRef ?? '').trim() !== (c.submission.declaredRef ?? ''));
  useEffect(() => {
    updateCase()
      .then((record) => {
        setCase(record);
        setDraft(record.submission);
      })
      .catch((e) => setError(e.message));
    const change = () => {
      const next = viewFromHash(location.hash);
      setView(next);
      if (next !== caseFileTab) setStageHash(location.hash);
      requestAnimationFrame(() => {
        window.scrollTo(0, 0);
        document.getElementById(next === caseFileTab ? 'case-file-heading' : 'stage-heading')
          ?.focus({ preventScroll: true });
      });
    };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => {
    if (view.id !== 'file-review' || archiveVersion !== null || !c || (!c.documents.length && !c.reports.length)) return;
    if (reportIsCurrent(c)) return;
    let active = true;
    updateCase((record) => {
      recordReadiness(record, new Date().toISOString());
    })
      .then((record) => {
        if (active) setCase(record);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [c, view.id, archiveVersion]);
  async function mutateDocuments(prepare, notify) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const change = await prepare();
      let result;
      const updated = await updateCase((record, bytes) => {
        if (record.id !== c.id) throw Error('This case was reset. Reload to continue.');
        if (dirty)
          saveSubmission(
            record,
            draft.party,
            draft.note,
            c.revision,
            new Date().toISOString(),
            draft.declaredRef ?? '',
          );
        result = change(record, bytes);
      });
      setCase(updated);
      setDraft(updated.submission);
      notify(result);
    } catch (e) {
      setError(e.message || 'Unable to save the documents.');
    } finally {
      setBusy(false);
    }
  }
  async function commit(kind) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const updated = await updateCase((record) => {
        if (record.id !== c.id) throw Error('This case was reset. Reload to continue.');
        const at = new Date().toISOString();
        if (kind === 'save' || dirty)
          saveSubmission(record, draft.party, draft.note, c.revision, at, draft.declaredRef ?? '');
        if (kind === 'readiness') recordReadiness(record, at);
      });
      setCase(updated);
      setDraft(updated.submission);
      location.hash = kind === 'save' ? 'analyse' : 'file-review';
    } catch (e) {
      setError(e.message || 'Unable to save the case in this browser.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Topbar analyst={c?.analyst} active={view} />
      <main className="frame main" hidden={caseFileOpen}>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {c && stage ? (
          <>
            <Hero stage={stage} c={c} />
            {stage.id === 'submit' && (
              <Intake
                c={c}
                draft={draft}
                setDraft={setDraft}
                dirty={dirty}
                busy={busy}
                setBusy={setBusy}
                setCase={setCase}
                persist={() => commit('save')}
                mutate={mutateDocuments}
              />
            )}
            {stage.id === 'analyse' && (
              <Intelligence key={c.id + ':' + c.revision} c={c} setCase={setCase}
                run={() => commit('readiness')} busy={busy} dirty={dirty} />
            )}
            {stage.id === 'file-review' && (
              <ReportView c={c} apply={apply} archiveVersion={archiveVersion} />
            )}
          </>
        ) : (
          <p role="status">
            {error ? 'Browser storage is required to open this case.' : 'Opening case…'}
          </p>
        )}
      </main>
      {caseFileOpen && (
        <main className="frame main">
          {error && <p className="error" role="alert">{error}</p>}
          {c ? <CaseFile c={c} apply={apply} /> : <p role="status">Opening case…</p>}
        </main>
      )}
      <footer className="frame">
        <img src="/mark.svg" alt="" /> LUCID <span>Documentary examination</span>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
