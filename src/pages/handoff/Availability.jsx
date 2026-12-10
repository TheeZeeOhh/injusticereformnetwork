import React, { useState } from 'react';
import { localDate } from '../../utils/handoff';
import { useVaultRecord } from './useVaultRecord';

export default function Availability({ vaultKey, resource }) {
  const { record, saving, save, error, retry } = useVaultRecord(vaultKey, 'availability_' + resource.name);
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(false);
  const empty = { date: localDate(), intake: 'Accepting referrals', walkIns: 'Unknown', documents: '', source: '' };
  function edit() { setSaved(false); setDraft({ ...empty, ...record, date: localDate() }); }
  function field(key, value) { setDraft({ ...draft, [key]: value }); }
  return <div className="availability">
    {record && <p><strong>{record.intake}</strong> · Checked {record.date} with {record.source}<br />
      Walk-ins: {record.walkIns}. Documents: {record.documents || 'Unconfirmed'}.</p>}
    {error && <p role="alert">{error} <button onClick={() => { setDraft(null); retry(); }}>Reload check</button></p>}
    {draft ? <form onSubmit={async e => { e.preventDefault(); if (await save(draft)) { setDraft(null); setSaved(true); } }}>
      <fieldset disabled={saving}>
        <label>Date checked<input type="date" required max={localDate()} value={draft.date} onChange={e => field('date', e.target.value)} /></label>
        <label>Availability<select aria-label="Availability" value={draft.intake} onChange={e => field('intake', e.target.value)}>{['Accepting referrals', 'Waitlist', 'Intake paused', 'Needs rechecking'].map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Walk-ins<select aria-label="Walk-ins" value={draft.walkIns} onChange={e => field('walkIns', e.target.value)}>{['Unknown', 'Yes', 'Appointment required'].map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Documents required<input value={draft.documents} onChange={e => field('documents', e.target.value)} /></label>
        <label>Confirmation source<input required placeholder="e.g. Intake desk by phone" value={draft.source} onChange={e => field('source', e.target.value)} /></label>
        <button>Save availability</button><button type="button" onClick={() => setDraft(null)}>Cancel</button>
      </fieldset></form> : <button disabled={record === undefined} onClick={edit}>{record ? 'Update availability' : 'Record availability check'}</button>}
    {saved && <span role="status"> Check saved.</span>}
  </div>;
}
