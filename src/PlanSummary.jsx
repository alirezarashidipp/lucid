import React, { useId, useState } from 'react';
import { BookOpen, Files, FileText, ScanText, Sparkles } from 'lucide-react';
import FilePreview from './FilePreview.jsx';
import { PolicyCitation } from './PolicySource.jsx';
import { documentAndFieldTotal, examinationCategories, planBreakdown } from './planBreakdown.ts';
import { transactionStory } from './transactionStory.ts';
import './summary.css';

const categoryIcons = { documentChecks: Files, fieldChecks: ScanText };

function quantity(count, noun) {
  return count + ' ' + noun + (count === 1 ? '' : 's');
}

function providerSentences(required) {
  const groups = Map.groupBy(required, (row) => row.expectedProvider);
  return Array.from(groups, ([provider, rows]) => {
    const count = rows.length;
    if (!provider) return 'The expected provider is unspecified for ' + quantity(count, 'document') + '.';
    let share = quantity(count, 'document');
    if (count === required.length) share = count === 1 ? 'this document' : 'all ' + count;
    return 'The ' + provider.toLowerCase() + ' is expected to supply ' + share + '.';
  }).join(' ');
}

function TransactionOverview({ c, rubric }) {
  const heading = useId();
  const [selected, setSelected] = useState(null);
  const { parts, message } = transactionStory(c, rubric);
  const source = parts.find(({ doc }) => doc.id === selected?.id && doc.version === selected.version);
  return (
    <section className="transaction-overview" aria-labelledby={heading}>
      <h4 id={heading}>Transaction overview</h4>
      <p>{parts.length ? parts.map((part) => part.text).join(' ') : message}</p>
      {parts.length > 0 && <details>
        <summary>Source documents ({parts.length})</summary>
        <ul>{parts.map(({ doc }) => <li key={doc.id}>
          <button type="button" onClick={() => setSelected(doc)}>
            <FileText size={14} aria-hidden="true" />{doc.name}
          </button>
        </li>)}</ul>
      </details>}
      {source && <FilePreview doc={source.doc} close={() => setSelected(null)} />}
    </section>
  );
}

function RequirementOverview({ c, rubric, plan, inspect }) {
  const { requiredDocuments, expectedFields } = rubric.counts;
  const examinationChecks = plan.counts.examinationChecks;
  const established = rubric.state === 'Established' && requiredDocuments != null && expectedFields != null;
  const creditDocuments = plan.required.filter((row) => !row.bankOnly && !row.bankRequiredDocument);
  const mandatoryOnly = creditDocuments.length > 0 && creditDocuments.every((row) => row.classification === 'Mandatory');
  const globalRulesApply = plan.applicable.some((row) => row.sources.Global.length > 0);
  const heading = useId();
  return (
    <section className="requirement-overview" aria-labelledby={heading}>
      <h3 id={heading}><Sparkles size={17} aria-hidden="true" />AI Requirement Summary</h3>
      <TransactionOverview c={c} rubric={rubric} />
      {established ? (
        <p>The effective letter of credit requires <strong>{quantity(requiredDocuments, mandatoryOnly ? 'mandatory document' : 'document')}</strong>.{' '}
          {providerSentences(creditDocuments)} The examination covers <strong>{quantity(expectedFields, 'expected field')}</strong> across the documents in scope.</p>
      ) : (
        <p>The required documents and expected fields are still undetermined. {rubric.reason}</p>
      )}
      {examinationChecks > 0 && <p>The plan includes <strong>{quantity(examinationChecks, 'examination check')}</strong>.{' '}
        The examiner will compare the submitted documents with the credit terms{globalRulesApply && ' and the applicable global rules'} to identify missing information and discrepancies.</p>}
      {(rubric.policyApplications ?? []).map((policy) => {
        const affected = rubric.rows.filter((row) => policy.rowIds.includes(row.id));
        return <div className="applied-policy" key={policy.policyId}>
          <p><strong>{policy.name}</strong> <small>· {policy.scope} policy</small></p>
          <p>{policy.reason} {policy.impact}</p>
          {policy.conflicts.map((conflict) => <p key={conflict}><strong>Policy conflict</strong> · {conflict}</p>)}
          {affected.length ? <span className="summary-links">
            {affected.map((row) => <button type="button" key={row.id} onClick={() => inspect({ row, family: 'Bank' })}>
              {row.kind === 'Field' && (plan.documents.find((d) => d.group === row.group)?.label ?? row.group) + ' · '}{row.label}
            </button>)}
          </span> : <PolicyCitation citation={policy.source} />}
        </div>;
      })}
    </section>
  );
}

export default function PlanSummary({ rubric, c, inspect, showOverview }) {
  const heading = useId();
  const plan = planBreakdown(rubric.rows);
  const { counts } = rubric;
  const categoryCounts = counts.documentChecks == null || counts.fieldChecks == null ? plan.counts : counts;
  const total = documentAndFieldTotal(categoryCounts);
  return (
    <>
      {showOverview && <RequirementOverview c={c} rubric={rubric} plan={plan} inspect={inspect} />}
      <section className="examination-plan" aria-labelledby={heading}>
        <h3 className="plan-heading" id={heading}>Examination plan</h3>
        <div className="rubric-summary">
          {examinationCategories.map(({ key, label, question }) => {
            const Icon = categoryIcons[key];
            return (
              <article key={key} className={'plan-metric metric-' + key}>
                <span className="metric-icon"><Icon size={19} aria-hidden="true" /></span>
                <span className="metric-name">{label}</span>
                <span className="metric-reading">
                  <strong>{categoryCounts[key]}</strong>
                  <small>{question}</small>
                </span>
              </article>
            );
          })}
        </div>
        <div className="examination-total">
          <div><span>{!showOverview && counts.examinationChecks !== total ? 'Document and field checks' : 'Total Examination Checks'}</span>
            <small>{examinationCategories.map(({ key, label }) => categoryCounts[key] + ' ' + label).join(' + ')}</small>
          </div>
          <strong>{total}</strong>
        </div>
        <div className="plan-basis">
          <BookOpen className="plan-basis-icon" size={19} aria-hidden="true" />
          <div className="plan-basis-copy">
            <p>{rubric.reason}</p>
            {rubric.notes.map((note) => <p key={note}>{note}</p>)}
            <small>Global, LC and Bank links show the source of each check. Results appear in the report.</small>
          </div>
        </div>
      </section>
    </>
  );
}
