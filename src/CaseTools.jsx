import React, { useState } from 'react';
import { listSavedCases, resetDemo } from './caseStore.ts';
import './caseTools.css';
import { downloadBlob } from './downloads.js';
export default function CaseTools({ c }) {
  const [saved, setSaved] = useState([]),
    [reset, setReset] = useState(false),
    [error, setError] = useState('');
  return (
    <details
      className="case-tools"
      onToggle={(e) => {
        if (e.currentTarget.open)
          listSavedCases()
            .then(setSaved)
            .catch((err) => setError(err.message));
      }}
    >
      <summary>Saved cases &amp; reset</summary>
      <label>
        Open saved case
        <select
          aria-label="Open saved case"
          value={new URLSearchParams(location.search).get('case') || 'active'}
          onChange={(e) => {
            const url = new URL(location.href);
            url.searchParams.set('case', e.target.value);
            url.hash = 'file-review';
            location.assign(url.href);
          }}
        >
          {saved.map((s) => (
            <option key={s.key} value={s.key}>
              {s.tradeRef ?? s.id} · {s.id}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() =>
          downloadBlob(
            new Blob(
              [JSON.stringify({ format: 'LUCID case audit', formatVersion: 1, case: c }, null, 2)],
              { type: 'application/json' },
            ),
            'LUCID-' + c.id + '-audit.json',
          )
        }
      >
        Export case audit
      </button>{' '}
      <button type="button" onClick={() => setReset(true)}>
        Reset Demo
      </button>
      {reset && (
        <div>
          <p>
            Reset this case and remove its documents, decisions and history. Other saved cases remain
            available.
          </p>
          <button
            type="button"
            onClick={async () => {
              try {
                await resetDemo(c.id, c.history.length);
                location.hash = 'submit';
                location.reload();
              } catch (e) {
                setError(e.message);
              }
            }}
          >
            Confirm reset this case
          </button>{' '}
          <button onClick={() => setReset(false)}>Cancel reset</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
