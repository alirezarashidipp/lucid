import React, { useId, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ClipboardCheck, FileText, Landmark, Upload, X } from 'lucide-react';
import { updateCase } from './caseStore.ts';
import { activateCasePolicy, generalCatalogue, identifyPolicyFile, receiveCasePolicies } from './bankPolicies.ts';
import { documentFieldOptions } from './fixtureRegistry.ts';
import PolicySource from './PolicySource.jsx';
import './bankPolicies.css';

const effects = {
  guidance: 'Examination guidance',
  document: 'Required document',
  field: 'Field check',
  'human-review': 'Human review',
};
const effectDescriptions = {
  guidance: 'Gives the examiner guidance for this case, document or field.',
  document: 'Requires evidence of the selected document type when the policy applies.',
  field: 'Checks a field on the selected document when the policy applies.',
  'human-review': 'Requires a recorded examiner review of the selected document or field.',
};
const documentTypes = documentFieldOptions();
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

function PolicyFacts({ policy }) {
  const facts = [
    ['Policy ID', policy.id],
    ['Version', policy.version],
    ['Applicability conditions', policy.applicability],
    ['LC goods contain', policy.goodsMatch],
    ['Policy instruction', policy.instruction],
    ['Expected evidence', policy.expectedEvidence],
    ['Source reference', policy.sourceReference],
    ['Examination effect', effects[policy.effect]],
    ['Document type', documentTypes.get(policy.documentType)?.title || policy.documentType],
    ['Field key', policy.fieldKey],
    ['Expected value', policy.expectedValue],
    ['Policy conflict', policy.declaredConflict],
  ];
  return (
    <dl className="bank-policy-facts">
      {facts.filter(([, value]) => value).map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

function GeneralPolicies() {
  const [open, setOpen] = useState(false);
  const listId = useId();
  return (
    <section className="bank-policy-general" aria-label="General Bank Policies">
      <div className="bank-policy-bar">
        <BookOpen aria-hidden="true" size={19} />
        <div>
          <h4>General Bank Policies</h4>
          <p>Catalogue v{generalCatalogue.version} · Policies apply automatically when their conditions are met.</p>
        </div>
        <button type="button" className="text-btn bank-policy-link" aria-expanded={open}
          aria-controls={listId} onClick={() => setOpen(!open)}>
          {open ? 'Hide General Policies' : 'View General Policies'}
          <ChevronDown aria-hidden="true" size={15} />
        </button>
      </div>
      <div id={listId} className="bank-policy-catalogue" hidden={!open}>
        {generalCatalogue.policies.map((policy) => (
          <details key={policy.id} open={generalCatalogue.policies.length === 1 || undefined}>
            <summary><strong>{policy.name}</strong><span> · {policy.id} · v{policy.version}</span></summary>
            <PolicyFacts policy={policy} />
            <p className="bank-policy-approval">{policy.scope} · {policy.approvalStatus} · Approved by {policy.approvedBy}</p>
            <PolicySource source={policy.sourceDocument} />
          </details>
        ))}
      </div>
    </section>
  );
}

function EditorField({ label, value, onChange, multiline, help, ...props }) {
  const id = useId();
  const Control = multiline ? 'textarea' : 'input';
  return (
    <div className={'bank-policy-field' + (multiline ? ' bank-policy-wide' : '')}>
      <label htmlFor={id}>{label}</label>
      <Control id={id} value={value ?? ''} onChange={(event) => onChange(event.target.value)}
        aria-describedby={help ? id + '-help' : undefined} {...props} />
      {help && <small id={id + '-help'}>{help}</small>}
    </div>
  );
}

function ManualDefinition({ definition, setDefinition }) {
  const id = useId();
  const { documentType, effect } = definition;
  const fields = documentTypes.get(documentType)?.fields ?? [];
  function change(key, value) {
    setDefinition((previous) => ({ ...previous, [key]: value }));
  }
  return (
    <div className="bank-policy-editor">
      <EditorField label="Policy ID" required value={definition.id} onChange={(value) => change('id', value)} />
      <EditorField label="Version" required value={definition.version} onChange={(value) => change('version', value)} />
      <EditorField label="Policy name" required value={definition.name} onChange={(value) => change('name', value)} />
      <EditorField label="Source reference" required value={definition.sourceReference}
        onChange={(value) => change('sourceReference', value)} placeholder="Clause, page or paragraph" />
      <EditorField label="Policy instruction" multiline rows={2} required value={definition.instruction}
        onChange={(value) => change('instruction', value)} />
      <EditorField label="Applicability conditions" multiline rows={2} required value={definition.applicability}
        onChange={(value) => change('applicability', value)}
        help="Describe the scope and verify any conditions that require examiner judgement." />
      <EditorField label="LC goods contain" value={definition.goodsMatch} onChange={(value) => change('goodsMatch', value)}
        help="Enter a phrase to match against the operative LC goods description. Leave blank to apply this policy to this case without a goods condition." />
      <div className="bank-policy-field">
        <label htmlFor={id + '-effect'}>Examination effect</label>
        <select id={id + '-effect'} value={effect} aria-describedby={id + '-effect-help'}
          onChange={(event) => change('effect', event.target.value)}>
          {Object.entries(effects).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        <small id={id + '-effect-help'}>{effectDescriptions[effect]}</small>
      </div>
      <EditorField label="Document type" list={id + '-documents'} value={documentType}
        required={effect !== 'guidance'}
        onChange={(value) => setDefinition((previous) => ({ ...previous, documentType: value, fieldKey: '', expectedValue: '' }))}
        help={effect === 'guidance' ? 'Choose or enter a type. Leave blank for case-wide guidance.' : 'Choose a document type or enter its code.'} />
      <datalist id={id + '-documents'}>
        {[...documentTypes].map(([code, { title }]) => <option key={code} value={code}>{title}</option>)}
      </datalist>
      {effect !== 'document' && (documentType || effect === 'field') && (
        <>
          <EditorField label="Field key" list={id + '-fields'} value={definition.fieldKey} required={effect === 'field'}
            onChange={(value) => change('fieldKey', value)}
            help={effect === 'field' ? 'Choose or enter the field to check.' : 'Optional. Enter a field key to target one field on this document.'} />
          <datalist id={id + '-fields'}>
            {[...fields].map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </datalist>
        </>
      )}
      {effect === 'field' && <EditorField label="Expected value" value={definition.expectedValue}
        onChange={(value) => change('expectedValue', value)}
        help="Enter the value to compare. Leave blank to check for a readable value." />}
      <EditorField label="Expected evidence" required multiline rows={2} value={definition.expectedEvidence}
        onChange={(value) => change('expectedEvidence', value)} />
    </div>
  );
}

function CasePolicyReview({ policy, analyst, busy, activate }) {
  const [open, setOpen] = useState(false);
  const [definition, setDefinition] = useState(() => {
    const keys = ['id', 'name', 'version', 'instruction', 'applicability', 'expectedEvidence', 'sourceReference',
      'effect', 'documentType', 'fieldKey', 'expectedValue', 'goodsMatch', 'declaredConflict'];
    return Object.fromEntries(keys.filter((key) => policy[key] !== undefined).map((key) => [key, policy[key]]));
  });
  const [error, setError] = useState('');
  const reviewId = useId();
  const reviewToggle = useRef(null);
  const pending = policy.approvalStatus === 'Pending Review';
  const source = policy.sourceDocument;
  const title = policy.name || (source.kind === 'text' ? 'Written instruction · ' + policy.id : source.name);
  const approver = policy.approvedBy?.id ?? policy.approvedBy;
  const approverName = approver === analyst.id ? analyst.name : approver;
  async function submit(event) {
    event.preventDefault();
    setError('');
    const reviewed = { ...definition };
    if (!policy.recognised) {
      if (reviewed.effect !== 'field') delete reviewed.expectedValue;
      if (reviewed.effect === 'document' || !reviewed.documentType) delete reviewed.fieldKey;
    }
    try {
      await activate(policy.key, reviewed);
      reviewToggle.current?.focus();
    } catch (problem) {
      setError(problem.message);
    }
  }
  return (
    <article className="bank-policy-record" aria-label={title}>
      <div className="bank-policy-record-head">
        <FileText aria-hidden="true" size={18} />
        <div className="bank-policy-record-name">
          <h5>{title}</h5>
          <small>{policy.name ? source.name : 'Examiner definition required'} · Case-Specific</small>
        </div>
        <span className={'bank-policy-status ' + (pending ? 'pending' : 'active')}>{policy.approvalStatus}</span>
        <button type="button" ref={reviewToggle} className="text-btn bank-policy-link" aria-expanded={open} aria-controls={reviewId}
          onClick={() => setOpen(!open)}>
          {open ? 'Close details' : pending ? 'Review policy' : 'View policy'} <ChevronDown aria-hidden="true" size={15} />
        </button>
      </div>
      <div className="bank-policy-review" id={reviewId} hidden={!open}>
        <PolicySource source={source} />
        {pending ? (
          <form onSubmit={submit}>
            <p className="bank-policy-review-hint">{policy.recognised
              ? 'The file matches a registered policy. Review its terms before activation.'
              : 'Read the original source and define how this instruction should apply to the case.'}</p>
            <fieldset disabled={busy}>
              {policy.recognised
                ? <PolicyFacts policy={policy} />
                : <ManualDefinition definition={definition} setDefinition={setDefinition} />}
              <EditorField label="Policy conflict (optional)" multiline rows={2} value={definition.declaredConflict}
                onChange={(value) => setDefinition((previous) => ({ ...previous, declaredConflict: value }))}
                help="Record the conflicting LC, Global or Bank clause and explain the point needing human review." />
              <div className="bank-policy-actions">
                <small>Activating as {analyst.name}, assigned examiner</small>
                <button type="submit" className="secondary"><ClipboardCheck aria-hidden="true" size={15} />Activate policy</button>
              </div>
            </fieldset>
          </form>
        ) : (
          <><PolicyFacts policy={policy} /><p className="bank-policy-approval">Activated by {approverName}{policy.approvedAt && ' · ' + dateFormat.format(new Date(policy.approvedAt))}</p></>
        )}
        {error && <p className="bank-policy-error" role="alert">{error}</p>}
      </div>
    </article>
  );
}

export default function BankPolicyPanel({ c, busy, setBusy, refreshCase }) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState([]);
  const [freeText, setFreeText] = useState('');
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const picker = useRef(null);
  const id = useId();
  const policies = (c.bankPolicies ?? []).filter((policy) => policy.caseId === c.id);
  const pending = policies.filter((policy) => policy.approvalStatus === 'Pending Review').length;
  const active = policies.length - pending;

  function selectFiles(selected) {
    const incoming = Array.from(selected);
    setFiles((previous) => [...previous, ...incoming]);
    setError('');
    setMessage('');
  }
  async function savePolicyChange(prepare) {
    setBusy(true);
    setMessage('');
    try {
      const { assignedExaminer } = await import('./humanReview.js');
      const actor = assignedExaminer(c);
      const change = await prepare();
      let result;
      const updated = await updateCase((record, bytes) => {
        if (c.id !== record.id || c.history.length !== record.history.length) {
          throw new Error('The case has changed. Review the latest case before trying again.');
        }
        result = change(record, actor, new Date().toISOString(), (hash, blob) => bytes.put(blob, hash));
        return result !== 0;
      });
      refreshCase(updated);
      return result;
    } catch (problem) {
      refreshCase(await updateCase());
      throw problem;
    } finally {
      setBusy(false);
    }
  }
  async function receive(event) {
    event.preventDefault();
    if (busy || (!files.length && !freeText.trim())) return;
    setError('');
    try {
      const count = await savePolicyChange(async () => {
        const items = [];
        for (const file of files) {
          try {
            items.push(await identifyPolicyFile(file));
          } catch (problem) {
            if (problem.message.startsWith(file.name)) throw problem;
            throw new Error(file.name + ' — ' + problem.message);
          }
        }
        return (record, actor, at, storeBlob) => receiveCasePolicies(record, actor, items, freeText, at, storeBlob);
      });
      setFiles([]);
      setFreeText('');
      const skipped = files.length + Number(!!freeText.trim()) - count;
      const received = count + (count === 1 ? ' policy submitted' : ' policies submitted') + ' for examiner review.';
      const duplicates = skipped + (skipped === 1 ? ' source is' : ' sources are') + ' already recorded for this case.';
      setMessage([count > 0 && received, skipped > 0 && duplicates].filter(Boolean).join(' '));
    } catch (problem) {
      setError(problem.message);
    }
  }
  async function activate(key, definition) {
    if (busy) return;
    setError('');
    await savePolicyChange(() => (record, actor, at) => activateCasePolicy(record, actor, key, definition, at));
    setMessage('Policy activated for this case.');
  }
  return (
    <section className="bank-policy-panel" aria-labelledby={id + '-title'}>
      <h3 aria-labelledby={id + '-title'}>
        <button type="button" className="bank-policy-toggle" aria-labelledby={id + '-title'}
          aria-describedby={id + '-count'} aria-expanded={open} aria-controls={id + '-body'} onClick={() => setOpen(!open)}>
          <span className="bank-policy-mark"><Landmark aria-hidden="true" size={20} /></span>
          <span id={id + '-title'}>Bank Policies &amp; Examination Instructions</span>
          <small id={id + '-count'}>Optional{policies.length > 0 && ' · ' + pending + ' pending · ' + active + ' active'}</small>
          <ChevronDown aria-hidden="true" size={17} />
        </button>
      </h3>
      <div id={id + '-body'} hidden={!open} className="bank-policy-body">
        <GeneralPolicies />
        <section className="bank-policy-case" aria-labelledby={id + '-case'}>
          <h4 id={id + '-case'}>Case-Specific Bank Policies</h4>
          <p>Add policy files or written instructions for this case. The assigned examiner reviews and activates each policy.</p>
          <form onSubmit={receive}>
            <fieldset disabled={busy}>
              <div className={'bank-policy-drop' + (dragging ? ' over' : '')}
                onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
                onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  if (!busy) selectFiles(event.dataTransfer.files);
                }}>
                <Upload aria-hidden="true" size={20} />
                <div><strong>Drop policy files here</strong><small>PDF, DOCX, TXT or JSON · Multiple files supported</small></div>
                <button type="button" className="secondary" onClick={() => picker.current.click()}>Choose policy files</button>
              </div>
              <input ref={picker} type="file" multiple hidden accept=".pdf,.docx,.txt,.json" aria-label="Choose policy files"
                onChange={(event) => { selectFiles(event.currentTarget.files); event.currentTarget.value = ''; }} />
              {files.length > 0 && <ul className="bank-policy-selected" aria-label="Selected policy files">
                {files.map((file, index) => <li key={index}>
                  <FileText size={14} aria-hidden="true" />{file.name}
                  <button type="button" aria-label={'Remove selected ' + file.name}
                    onClick={() => setFiles((previous) => previous.filter((_, position) => index !== position))}><X size={14} aria-hidden="true" /></button>
                </li>)}
              </ul>}
              <EditorField label="Additional examination instructions" multiline rows={2} maxLength={6000} value={freeText} onChange={setFreeText}
                help="Written instructions are recorded separately from each file. Up to 6,000 characters."
                placeholder="Enter a case-specific policy or examiner instruction…" />
              <div className="bank-policy-actions">
                <button type="submit" className="secondary" disabled={!files.length && !freeText.trim()}>
                  <ClipboardCheck aria-hidden="true" size={15} />Submit for review
                </button>
              </div>
            </fieldset>
          </form>
          {error && <p className="bank-policy-error" role="alert">{error}</p>}
          {message && <p className="bank-policy-message" role="status">{message}</p>}
          {policies.length > 0 && <div className="bank-policy-register">
            <h4>Case policy register</h4>
            {policies.map((policy) => <CasePolicyReview key={policy.key} policy={policy} analyst={c.analyst} busy={busy} activate={activate} />)}
          </div>}
        </section>
      </div>
    </section>
  );
}
