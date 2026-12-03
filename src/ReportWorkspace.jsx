import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  Link2,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { allStatuses, mainStatuses } from './explainableIntelligence.ts';
import ExecutiveSummary from './ExecutiveSummary.jsx';
import { sourceLabels } from './sourceLabels.js';
import { ReviewDesk, ReviewDrawer } from './ReviewControls.jsx';
import { acceptanceBarriers, baseline, currentDisposition } from './humanReview.js';
import { findingLabel } from './findingPresentation.ts';
import { publicationSections } from './reportPublication.js';
import { downloadBlob } from './downloads.js';

const families = ['Global', 'LC', 'Bank'];
function reportUpdate(prior, next, kind) {
  const previous = new Map(prior.examination.rows.map((row) => [row.id, row]));
  const reviewed = new Set((next.reviewEvents ?? []).slice(prior.reviewEvents?.length ?? 0)
    .map((event) => event.requirement?.id));
  const changed = [];
  let outcomes = 0;
  for (const row of next.examination.rows) {
    const old = previous.get(row.id);
    if (!old || old.status !== row.status) outcomes++;
    if (!old || reviewed.has(row.requirement.id) || baseline(prior, old) !== baseline(next, row)) changed.push(row.id);
    previous.delete(row.id);
  }
  return { version: next.version, kind, changed, outcomes: outcomes + previous.size };
}
export default function ReportWorkspace({
  report,
  versions,
  reports,
  archiveVersion,
  apply,
}) {
  const data = report.examination,
    trade = data.trade;
  const stale = archiveVersion !== null;
  const [filter, setFilter] = useState('All'),
    [query, setQuery] = useState(''),
    [open, setOpen] = useState(null),
    [exporting, setExporting] = useState(false),
    [error, setError] = useState('');
  const [busy, setBusy] = useState(false),
    [live, setLive] = useState(null);
  const previous = useRef({ report, latest: reports.at(-1)?.version });
  useEffect(() => {
    setOpen(null);
    setLive(null);
  }, [archiveVersion]);
  useEffect(() => {
    const { report: prior, latest } = previous.current;
    previous.current = { report, latest: reports.at(-1)?.version };
    if (
      stale ||
      latest === reports.at(-1)?.version ||
      prior.caseId !== report.caseId ||
      report.version <= prior.version ||
      prior.version !== report.version - 1
    )
      return;
    setLive((last) =>
      last?.version === report.version ? last : reportUpdate(prior, report, 'Case update'),
    );
  }, [report, reports, stale]);
  async function run(command, files) {
    if (busy || stale) throw Error('Open the current examination and wait for the current action.');
    setBusy(true);
    try {
      const updated = await apply(report, command, files);
      const next = updated.reports.at(-1);
      setLive(reportUpdate(report, next, command.kind));
    } finally {
      setBusy(false);
    }
  }
  const active = open && (data.rows.find((row) => row.id === open.finding.id) ??
    data.prerequisites?.find((row) => row.id === open.finding.id));
  // Historical snapshots retain the result categories they originally recorded.
  const statuses = Object.hasOwn(data.counts, 'Not Evaluated') ? [...mainStatuses, 'Not Evaluated'] : mainStatuses;
  const filters = Object.hasOwn(data.counts, 'Not Evaluated') ? [...allStatuses, 'Not Evaluated'] : allStatuses;
  const cards = data.counts['Bank Policy Exception'] ? [...statuses, 'Bank Policy Exception'] : statuses;
  const barriers = acceptanceBarriers(report).map((item) => item.finding && !item.prerequisite && !item.policyReview && !item.policyConflict
    ? { ...item, label: findingLabel(item.finding) + ' · ' + item.finding.status }
    : item);
  const needsReview = new Set(barriers
    .map((barrier) => barrier.finding?.requirement.id ?? barrier.requirementId));
  const term = query.trim().toLowerCase();
  const visible = data.rows.filter(
    (r) =>
      (filter === 'All' || r.status === filter) &&
      (!term ||
        [
          findingLabel(r),
          r.title,
          r.expected,
          r.observed,
          r.status,
          r.answers.next,
          ...Object.values(r.sources)
            .flat()
            .map((s) => s.clause),
          ...r.evidence.map((e) => e.name),
        ]
          .join(' ')
          .toLowerCase()
          .includes(term)),
  );
  const filename = 'LUCID-' + report.caseId + '-v' + report.version;
  async function savePdf() {
    setExporting(true);
    setError('');
    try {
      const { reportPdf } = await import('./reportPdf.js');
      downloadBlob(await reportPdf(report), filename + '.pdf');
    } catch (e) {
      setError(e.message || 'Unable to save PDF.');
    } finally {
      setExporting(false);
    }
  }
  const badge = (r) => (
    <span className={'rep-badge ' + r.status.toLowerCase().replaceAll(' ', '-')}>{r.status}</span>
  );
  return (
    <>
      <section className="exam-workspace" aria-label="Examination workspace" data-report-version={report.version}>
        <div className="exam-header">
          <div>
            <div className="exam-ref">Letter of credit</div>
            <h2>{trade.credit ?? 'Credit basis pending'}</h2>
            <p>{trade.goods ?? data.basis}</p>
          </div>
          <div className="rep-tools">
            <button onClick={savePdf} disabled={exporting}>
              <Download size={15} />
              {exporting ? 'Preparing PDF…' : 'Save as PDF'}
            </button>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        <dl className="exam-trade">
          {[
            ['Applicant', trade.buyer],
            ['Beneficiary', trade.seller],
            ['Credit amount', trade.amount],
            ['Files received', data.files.length],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v ?? 'Undetermined'}</dd>
            </div>
          ))}
        </dl>
        <div className="rep-version-line">
          Recorded {new Date(report.createdAt).toLocaleString('en-GB', { timeZone: 'UTC' })} UTC ·
          Submission revision {report.revision}
          {stale ? ' · Historical version ' + report.version : ''}
        </div>
        <div className="rep-stats">
          {cards.map((s) => (
            <button
              key={s}
              aria-label={'Filter ' + s}
              aria-pressed={filter === s}
              className={'stat ' + s.toLowerCase().replaceAll(' ', '-')}
              onClick={() => setFilter(filter === s ? 'All' : s)}
            >
              <small>{s}</small>
              <strong>{data.counts[s]}</strong>
            </button>
          ))}
        </div>
        <ExecutiveSummary report={report} versions={versions} barriers={barriers} inspect={(finding) => setOpen({ finding })} />
        {stale && <ReviewDesk key={report.version} report={report} barriers={barriers} inspect={(finding) => setOpen({ finding })} stale />}
        {live?.version === report.version && (
          <div className="review-live" role="status" key={live.kind + live.version}>
            {live.kind} recorded · Report v{live.version} · {live.outcomes}{' '}
            {live.outcomes === 1 ? 'result' : 'results'} changed
          </div>
        )}
        <div className="rep-table-head">
          <div>
            <h3>Examination findings</h3>
            <p aria-live="polite">
              {visible.length} of {data.rows.length} findings{filter !== 'All' ? ' · ' + filter : ''}
            </p>
          </div>
          <div className="rep-filters">
            <label>
              <Search size={15} />
              <input
                type="search"
                aria-label="Search findings"
                placeholder="Search checks or evidence"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label>
              <SlidersHorizontal size={14} />
              <select
                aria-label="Filter results"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="All">All results</option>
                {filters.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="rep-table-wrap" role="region" aria-label="Findings table" tabIndex={0}>
          <table className="examination-table">
            <thead>
              <tr>
                {['Requirement / Check', 'Expected', 'Observed', ...families, 'Result', 'Action'].map(
                  (h) => (
                    <th key={h} scope="col">
                      {sourceLabels[h] ?? h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const title = findingLabel(r);
                return <tr
                  key={r.id}
                  className={
                    live?.version === report.version && live.changed.includes(r.id)
                      ? 'review-changed'
                      : ''
                  }
                  onClick={() => setOpen({ finding: r })}
                >
                  <td>
                    <button
                      className="rep-name"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpen({ finding: r });
                      }}
                    >
                      {title}
                    </button>
                    <small>{r.kind === 'Documentary control' ? 'Consistency & Timing Checks' : r.kind}</small>
                  </td>
                  <td>{r.expected}</td>
                  <td>{r.observed}</td>
                  {families.map((f) => (
                    <td className="rep-source-cell" key={f}>
                      <button
                        aria-label={f + ' sources for ' + title}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpen({ finding: r, family: f });
                        }}
                      >
                        {r.sources[f].length ? (
                          <>
                            <Link2 size={13} />
                            {r.sources[f].length}
                          </>
                        ) : (
                          '—'
                        )}
                      </button>
                    </td>
                  ))}
                  <td>
                    {badge(r)}
                    {currentDisposition(report, r) && (
                      <small>{currentDisposition(report, r).kind}</small>
                    )}
                  </td>
                  <td>
                    <button className="rep-link" aria-label={'Inspect ' + title}>
                      Inspect <ArrowUpRight size={13} />
                    </button>
                    {!stale && needsReview.has(r.requirement.id) && (
                        <button
                          className="rep-link review-shortcut"
                          aria-label={'Open actions for ' + title}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpen({ finding: r, actions: true });
                          }}
                        >
                          Review
                        </button>
                      )}
                  </td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        {data.rows.length === 0 && (
          <p className="rep-no-results">{data.basis}</p>
        )}
        {data.rows.length > 0 && !visible.length && (
          <div className="rep-no-results">
            No checks match your filters.{' '}
            <button
              onClick={() => {
                setFilter('All');
                setQuery('');
              }}
            >
              Clear filters
            </button>
          </div>
        )}
        {active && (
          <ReviewDrawer
            key={active.id}
            finding={active}
            family={open.family}
            showActions={open.actions}
            report={report}
            versions={versions}
            close={() => setOpen(null)}
            needsReview={!stale && needsReview.has(active.requirement.id)}
            run={run}
            busy={busy}
            stale={stale}
          />
        )}
      </section>
      <article className="report-print">
        <h1>LUCID · Documentary examination</h1>
        {publicationSections(report).map((s, i) => (
          <section key={i}>
            <h2>{s.heading}</h2>
            {s.lines.map((line, n) => (
              <p key={n}>{line}</p>
            ))}
          </section>
        ))}
      </article>
    </>
  );
}
