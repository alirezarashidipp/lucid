import React, { Fragment, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Link2,
  ListChecks,
} from 'lucide-react';
import FilePreview from './FilePreview.jsx';
import { PolicyCitation } from './PolicySource.jsx';
import PlanSummary from './PlanSummary.jsx';
import { sourceLabels } from './sourceLabels.js';
import './rubric.css';

const families = ['Global', 'LC', 'Bank'];
function noContribution(family, row) {
  if (family === 'Bank') return 'No internal policy contributes to this documentary item.';
  if (family === 'Global')
    return 'No Global interpretation is attached to this check in the sample catalogue.';
  return row.kind === 'Bank control'
    ? 'This internal policy applies independently of a documentary credit clause.'
    : 'No credit clause is linked to this item.';
}
function Inspector({ selection, close, c }) {
  const dialog = useRef(null);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const { row, family, basis } = selection;
  const citations = basis ?? (family ? row.sources[family] : null);
  const invoiceApplicant = !citations && row?.id === 'doc.invoice.applicant';
  const detailTitle = invoiceApplicant ? 'Buyer name (Applicant)' : row?.label;
  const title = basis
    ? 'Credit and amendment evidence'
    : family
      ? family + ' source contribution'
      : detailTitle;
  const documents = [...c.documents, ...(c.documentHistory ?? [])];
  return (
    <>
      <dialog className="rubric-dialog" ref={dialog} onCancel={close} aria-label={title}>
        <header>
          <div>
            <small>{basis ? 'Operative terms' : invoiceApplicant ? 'Commercial Invoice' : row.label}</small>
            <h2>{title}</h2>
          </div>
          <button type="button" className="secondary" onClick={close}>
            Close
          </button>
        </header>
        {citations ? (
          <div className="citation-list">
            {!citations.length && <p>{noContribution(family, row)}</p>}
            {citations.map((s, i) => {
              const file =
                s.document &&
                documents.find(
                  (d) =>
                    d.id === s.document.id &&
                    d.version === s.document.version &&
                    d.contentHash === s.hash,
                );
              return (
                <article key={s.id + '-' + i}>
                  <div className="citation-top">
                    <strong>{s.clause}</strong>
                    <span>{s.role}</span>
                  </div>
                  <small>{s.edition}</small>
                  <p>{s.text}</p>
                  <PolicyCitation citation={s} />
                  <dl>
                    <dt>Why it applies</dt>
                    <dd>{s.reason}</dd>
                    {s.document && (
                      <>
                        <dt>Document location</dt>
                        <dd>
                          Page {s.page} · {s.anchor} · file version {s.document.version}
                        </dd>
                      </>
                    )}
                  </dl>
                  {file && (
                    <button type="button" className="text-btn" onClick={() => setPreview(file)}>
                      <FileText size={15} />
                      Open submitted source
                    </button>
                  )}
                  {s.url && (
                    <a href={s.url} target="_blank" rel="noreferrer">
                      ICC publication <ExternalLink size={13} />
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <dl className="plan-detail">
            {[
              ['Type', row.kind],
              ['Classification', row.classification],
              ['Applicability', row.applicability],
              ['Application condition', invoiceApplicant && row.applicableWhen === 'The schedule clause is operative.'
                ? 'Required by the effective LC' : row.applicableWhen],
              ['Expected value', row.expected],
              [invoiceApplicant ? 'How we check this' : 'Validation criterion', row.criterion],
              ['Required evidence', row.evidence],
              ...(row.bankRequiredDocument && row.classification === 'Optional' ? [['Scope', 'Optional under LC · Required by Bank']] :
                row.bankOnly ? [['Scope', 'Internal bank requirement']] : []),
              ...(row.policyHumanReview ? [['Human review', 'An examiner must review the supporting evidence.']] : []),
              ...(row.policyConflicts?.length ? [['Policy conflict', row.policyConflicts.join(' ')]] : []),
              ['Prerequisites', row.prerequisites.map((id) =>
                invoiceApplicant && id === 'doc.invoice' ? 'Commercial Invoice required' : id
              ).join(' · ')],
              [
                'Blocking conditions',
                row.blockers.join(' ') || 'No outstanding planning prerequisite recorded.',
              ],
            ].map(([dt, dd]) => (
              <Fragment key={dt}>
                <dt>{dt}</dt>
                <dd>{dd}</dd>
              </Fragment>
            ))}
          </dl>
        )}
      </dialog>
      {preview && <FilePreview doc={preview} close={() => setPreview(null)} />}
    </>
  );
}
function Cells({ row, inspect }) {
  return families.map((family) => {
    const count = row.sources[family].length;
    return (
      <td key={family} className="source-cell">
        <button
          type="button"
          className={count ? 'source-link' : 'source-empty'}
          aria-label={family + ' sources for ' + row.label}
          title={count ? count + ' source reference(s)' : 'Why this source does not contribute'}
          onClick={() => inspect({ row, family })}
        >
          {count ? (
            <>
              <Link2 size={13} />
              {count}
            </>
          ) : (
            '—'
          )}
        </button>
      </td>
    );
  });
}

export default function DynamicRubric({ rubric, c, showOverview = false }) {
  const [expanded, setExpanded] = useState('');
  const [selection, setSelection] = useState(null);
  const groups = rubric.rows.filter((r) => r.kind === 'Document');
  const independentFields = rubric.rows.filter((r) => r.kind === 'Field' && !groups.some((doc) => doc.group === r.group));
  const recordedBankControls = rubric.rows.filter((r) => r.kind === 'Bank control');
  const plannedRow = (row, level = false) => (
    <tr className={level ? 'field-row' : ''} key={row.id}>
      <td>
        <button className="plan-name" type="button" onClick={() => setSelection({ row })}>
          {row.label}
        </button>
        {level && <small>{row.expected}</small>}
        {row.bankOnly && <small>Internal bank requirement</small>}
      </td>
      <td>
        <span>{row.classification}</span>
        <small>{row.applicability}</small>
      </td>
      {level && <td aria-label="Document-level provider">—</td>}
      <Cells row={row} inspect={setSelection} />
    </tr>
  );
  const headings = (documentary = false) => (
    <thead>
      <tr>
        <th scope="col">Requirement / control</th>
        <th scope="col">Classification</th>
        {documentary && <th scope="col">Expected Provider</th>}
        {families.map((f) => (
          <th scope="col" className="source-cell" key={f}>
            {sourceLabels[f]}
          </th>
        ))}
      </tr>
    </thead>
  );
  return (
    <section className="rubric-panel" aria-label="Dynamic Rubric">
      <div className="rubric-head">
        <div>
          <div className="rubric-kicker">
            <ListChecks size={16} />
            Requirement Intelligence
          </div>
          <h2>What should exist?</h2>
          <p>
            Dynamic Rubric · {rubric.creditRef ?? 'Documentary basis pending'} · Version {rubric.version}
          </p>
        </div>
        {(!showOverview || rubric.state !== 'Established') && (
          <span className={'basis-badge ' + (rubric.state === 'Established' ? 'established' : '')}>
            {rubric.state}
          </span>
        )}
      </div>
      <PlanSummary rubric={rubric} c={c} inspect={setSelection} showOverview={showOverview} />
      <h3 className="rubric-subheading">Documentary requirements</h3>
      {groups.length ? (
        <table className="plan-table documentary-table">
          {headings(true)}
          <tbody>
            {groups.map((row) => {
              const fields = rubric.rows.filter((r) => r.group === row.group && r.kind === 'Field');
              return (
                <Fragment key={row.id}>
                  <tr>
                    <td>
                      <button type="button" className="plan-name" onClick={() => setSelection({ row })}>
                        {row.label}
                      </button>
                      {row.bankRequiredDocument && row.classification === 'Optional' ? <small>Optional under LC · Required by Bank</small> :
                        row.bankOnly && <small>Internal bank requirement</small>}
                      {fields.length > 0 && <button
                        type="button"
                        className="expand-fields"
                        aria-label={'Field checks for ' + row.label}
                        aria-expanded={expanded === row.id}
                        onClick={() => setExpanded(expanded === row.id ? '' : row.id)}
                      >
                        {expanded === row.id ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                        {fields.length} field checks
                      </button>}
                    </td>
                    <td>
                      {row.classification}
                      <small>{row.applicability}</small>
                    </td>
                    <td>{row.expectedProvider ?? 'Unspecified'}</td>
                    <Cells row={row} inspect={setSelection} />
                  </tr>
                  {expanded === row.id && fields.map((f) => plannedRow(f, true))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="no-schedule">
          Documentary obligations are undetermined until the effective terms can be established.
        </p>
      )}
      {independentFields.length > 0 && <>
        <h3 className="rubric-subheading">Additional field checks</h3>
        <table className="plan-table">{headings()}<tbody>{independentFields.map((row) => plannedRow(row))}</tbody></table>
      </>}
      {recordedBankControls.length > 0 && (
        <>
          <h3 className="rubric-subheading bank-title">Recorded internal bank controls</h3>
          <table className="plan-table">
            {headings()}
            <tbody>{recordedBankControls.map((r) => plannedRow(r))}</tbody>
          </table>
        </>
      )}
      <footer className="rubric-foot">
        Selected UCP / ISBP examples · Global profile {rubric.ruleVersions.global} · Bank policies{' '}
        {rubric.ruleVersions.bank} · Engine {rubric.ruleVersions.engine}
      </footer>
      {selection && <Inspector c={c} selection={selection} close={() => setSelection(null)} />}
    </section>
  );
}
