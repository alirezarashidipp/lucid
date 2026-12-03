import React, { useState } from 'react';
import { currentDisposition } from './humanReview.js';
import { findingLabel } from './findingPresentation.ts';
import FilePreview from './FilePreview.jsx';
import { documentAndFieldTotal, examinationCategories } from './planBreakdown.ts';
import './summary.css';

const outcomes = [
  ['Missing', 'missing check', 'missing checks'],
  ['Bank Policy Exception', 'bank policy exception', 'bank policy exceptions'],
  ['Discrepancy', 'discrepancy', 'discrepancies'],
  ['Uncertain', 'uncertain result', 'uncertain results'],
  ['Passed', 'passed check', 'passed checks'],
  ['Not Applicable', 'inapplicable check', 'inapplicable checks'],
];

function FindingsByReason({ rows, inspect, report }) {
  const reasons = Map.groupBy(rows, (row) => row.answers.why);
  return Array.from(reasons, ([reason, findings]) => (
    <div className="summary-reason" key={reason}>
      <p>{reason}</p>
      <ul>{findings.map((row) => {
        const disposition = currentDisposition(report, row);
        return <li key={row.id}>
          <button className="summary-finding" onClick={() => inspect(row)}>Inspect {findingLabel(row)}</button>
          {['Discrepancy', 'Uncertain'].includes(row.status) && <span>Expected: {row.expected}. Observed: {row.observed}.</span>}
          {disposition && <span>Examiner review: {disposition.kind}.</span>}
        </li>;
      })}</ul>
    </div>
  ));
}

export default function ExecutiveSummary({ report, versions, barriers, inspect }) {
  const [preview, setPreview] = useState(null);
  const rows = report.examination.rows;
  const counts = report.rubric?.counts;
  const hasPlanCounts = counts?.documentChecks != null && counts.fieldChecks != null;
  const countedRows = hasPlanCounts ? rows.filter((row) => row.kind === 'Document' || row.kind === 'Field') : rows;
  const total = hasPlanCounts ? documentAndFieldTotal(counts) : countedRows.length;
  const outsidePlan = hasPlanCounts ? countedRows.filter((row) =>
    report.rubric.rows.some((planned) => planned.id === row.requirement.id && planned.applicability !== 'Applicable')
  ).length : 0;
  const decision = report.examination.reviews?.at(-1);
  const final = decision && decision.outcome !== 'Hold';
  const missing = rows.filter((row) => row.kind === 'Document' && row.status === 'Missing');
  const passed = countedRows.filter((row) => row.status === 'Passed');
  const example = passed[0];
  const next = barriers.find((b) => !b.finding && !b.prerequisite) ?? barriers.find((b) => b.finding?.status === 'Missing') ?? barriers[0];
  const provider = next?.finding?.kind === 'Document' && next.finding.status === 'Missing' &&
    report.rubric?.rows.find((r) => r.id === next.finding.requirement.id)?.expectedProvider;
  function barrierLink(item) {
    const finding = item.prerequisite ?? item.finding ?? rows.find((r) => r.requirement.id === item.requirementId) ??
      report.examination.prerequisites?.find((r) => r.requirement.id === item.requirementId);
    if (finding?.isPrerequisite) return <>{item.label}{' '}
      <button aria-label={'Review prerequisite for ' + findingLabel(finding)} onClick={() => inspect(finding)}>Review</button></>;
    if (finding) return <button onClick={() => inspect(finding)}>{item.label}</button>;
    const doc = item.document && versions.find((v) => v.id === item.document.id &&
      v.version === item.document.version && v.contentHash === item.document.hash);
    if (doc) return <button onClick={() => setPreview(doc)}>{item.label}</button>;
    return <span>{item.label}</span>;
  }
  function linkedFile(proof) {
    const file = versions.find((v) => v.id === proof.id && v.version === proof.version && v.contentHash === proof.hash);
    return file && <button key={file.id + '@' + file.version} onClick={() => setPreview(file)}>{file.name} · v{file.version}</button>;
  }
  return (
    <details className="executive-summary">
      <summary>AI Executive Summary</summary>
      <section className="case-summary" aria-label="Executive explanation">
        <h3>Examination overview · Version {report.version}</h3>
        {hasPlanCounts && <p>{examinationCategories.map(({ key, label }) => counts[key] + ' ' + label).join(' + ')} = {total} {counts.examinationChecks === total ? 'Examination Checks' : 'document and field checks'}.</p>}
        {hasPlanCounts && outsidePlan > 0 && <p>
          The findings table also lists {outsidePlan} {outsidePlan === 1 ? 'row' : 'rows'} outside the applicable plan.
        </p>}
        {total > 0 ? <p>{passed.length} of {total} checks passed. {example && <>For example, <button
          onClick={() => inspect(example)}>{findingLabel(example)}</button> passed. {example.answers.why}</>}</p> :
          <p>No examination checks are scheduled for this version.</p>}
        {report.rubric?.state !== 'Established' && <p>{report.examination.basis}</p>}
        <p>{missing.length ? 'Missing documents: ' + missing.map((r) => r.title).join(', ') + '.' :
          'No document is marked Missing in this version.'}</p>
        {rows.filter((row) => row.status === 'Bank Policy Exception').map((row) => <p key={row.id}>
          <strong>Bank Policy Exception</strong> · <button onClick={() => inspect(row)}>{findingLabel(row)}</button>. {row.answers.why}
        </p>)}
        {['Discrepancy', 'Uncertain'].map((status) => {
          const found = rows.filter((r) => r.status === status);
          return found.length > 0 && <p key={status}>{status === 'Uncertain' ? 'Needs verification' : 'Recorded differences'}: {found.map((row, i) => (
            <React.Fragment key={row.id}>{i > 0 && ', '}<button onClick={() => inspect(row)}>{findingLabel(row)}</button></React.Fragment>
          ))}.</p>;
        })}
        <h4>Decision and next action</h4>
        {decision && <p>The examiner recorded {decision.outcome.toUpperCase()} for this version.{decision.reason && ' ' + decision.reason}</p>}
        <p>{barriers.length ? 'Acceptance has ' + barriers.length + ' outstanding ' + (barriers.length === 1 ? 'blocker.' : 'blockers.') :
          'No outstanding acceptance blockers are recorded.'}</p>
        {!final && <p><b>Assigned examiner:</b> {next?.policyReview || next?.policyConflict ? next.label : next?.finding ? next.finding.answers.next :
          next?.event ? 'Review the open follow-up and record its resolution.' :
          next?.label ?? <>Review the evidence and record the decision in <a href="#case-file">Case file</a>.</>}
          {provider && ' Expected provider: ' + provider + '.'}</p>}
        {barriers.length > 0 && <details>
          <summary>Review acceptance blockers ({barriers.length})</summary>
          <ul>{barriers.map((item, i) => <li key={i}>
            {barrierLink(item)}
            {item.event && <span>{item.event.reason} {item.event.evidence?.map(linkedFile)}</span>}
          </li>)}</ul>
        </details>}
        <h4>Findings and evidence</h4>
        {(Object.hasOwn(report.examination.counts, 'Not Evaluated')
          ? [...outcomes, ['Not Evaluated', 'check not evaluated', 'checks not evaluated']] : outcomes).map(([status, singular, plural]) => {
          const matches = rows.filter((row) => row.status === status);
          if (status === 'Bank Policy Exception' && !matches.length) return null;
          const label = matches.length === 1 ? singular : plural;
          if (!matches.length) return <p className="summary-empty" key={status}>0 {label}</p>;
          return <details key={status}>
            <summary>{matches.length} {label}</summary>
            <FindingsByReason rows={matches} report={report} inspect={inspect} />
          </details>;
        })}
      </section>
      {preview && <FilePreview doc={preview} close={() => setPreview(null)} />}
    </details>
  );
}
