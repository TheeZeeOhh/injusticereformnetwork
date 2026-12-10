import { REFERRAL_STATUSES, summarizeReferrals } from '../../utils/referrals';
import { consentRoles } from '../../utils/consentRoles';
import GrantPicker from './GrantPicker';
import { useAuthStore } from '../../store/authStore';
import { referralGrantToken, verifyLinkedGrant } from '../../utils/referralConsent';
import React, { useState } from 'react';
import { useVaultRecord } from './useVaultRecord';
import { contactInstructions, localDate, nextStatuses, partnerFields } from '../../utils/handoff';
import { loadSecureRecord } from '../../utils/storageEngine';
import { saveFile } from '../../utils/fileTransfer';
import TakeHomePlan from './TakeHomePlan';

function Receipt({ row }) {
  return <dl aria-label="Partner copy">
    {[['Destination', row.agencyName], ['Purpose', row.reason], ...row.fields].map(([key, value]) =>
      <React.Fragment key={key}><dt>{key}</dt><dd>{value}</dd></React.Fragment>)}
  </dl>;
}

function ReferralRow({ row, update, remove, checkCurrent }) {
  const [method, setMethod] = useState('');
  const [person, setPerson] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function advance(status) {
    setMessage('');
    if (status === 'Sent' && !method.trim()) { setMessage('Enter the delivery method.'); return; }
    if (status === 'Accepted' && !person.trim()) { setMessage('Enter who acknowledged the referral.'); return; }
    const event = { status, at: new Date().toISOString() };
    if (status === 'Sent') event.method = method.trim();
    if (status === 'Accepted') event.by = person.trim();
    try {
      if (row.fields && status === 'Sent') await checkCurrent(row);
      await update({ ...row, status, events: [...(row.events || []), event] });
    } catch (err) { setMessage(err.message); }
  }
  async function saveCopy() {
    setBusy(true);
    setMessage('');
    try {
      await checkCurrent(row);
      const lines = [['Destination', row.agencyName], ['Purpose', row.reason], ...row.fields];
      const result = await saveFile('referral.txt', lines.map(([k, v]) => k + ': ' + v).join('\n'), { mime: 'text/plain' });
      setMessage(result.saved ? 'Partner copy saved. Record delivery after it takes place.' : 'Save cancelled.');
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }
  return <article className="handoff-panel"><h3>{row.agencyName} · {row.status}</h3>
    <p>{row.date} · {row.reason}</p>
    {row.followUp && <p><strong>Follow up {row.followUp}</strong> · {row.owner}</p>}
    {row.fields && <details><summary>Client-approved scope</summary><Receipt row={row} /></details>}
    {row.events?.length > 0 && <ol>{row.events.map((e, i) => <li key={i}>{e.status} · {new Date(e.at).toLocaleString()} {e.method || e.by || ''}</li>)}</ol>}
    {row.status === 'Approved' && <><button disabled={busy} onClick={saveCopy}>Save approved partner copy</button>
      <label>Delivery method<input value={method} onChange={e => setMethod(e.target.value)} placeholder="e.g. In person" /></label></>}
    {row.fields && row.status === 'Sent' && <label>Acknowledged by<input value={person} onChange={e => setPerson(e.target.value)} /></label>}
    {row.fields && (nextStatuses[row.status] || []).map(s => <button key={s} onClick={() => advance(s)}>{s === 'Withdrawn' ? 'Withdraw approval' : 'Record ' + s.toLowerCase()}</button>)}
    {!row.fields && <><label>Referral status<select aria-label="Referral status" value={row.status}
      onChange={e => update({ ...row, status: e.target.value })}>
      {REFERRAL_STATUSES.map(status => <option key={status}>{status}</option>)}</select></label>
      <button onClick={remove}>Delete legacy referral</button></>}
    {message && <p role="status">{message}</p>}
  </article>;
}

export default function ClientReferrals({ vaultKey, clientId, agencies, operator }) {
  const consentKey = useAuthStore(state => state.vaultBKey);
  const canReadConsent = useAuthStore(state => consentRoles.includes(state.user?.role));
  const [linkConsent, setLinkConsent] = useState(false);
  const [grantId, setGrantId] = useState('');
  const ledger = useVaultRecord(vaultKey, 'referrals_' + clientId);
  const profile = useVaultRecord(vaultKey, clientId);
  const [agencyId, setAgencyId] = useState('');
  const [purpose, setPurpose] = useState('');
  const [owner, setOwner] = useState(operator || '');
  const [followUp, setFollowUp] = useState('');
  const [selected, setSelected] = useState({});
  const [preview, setPreview] = useState(null);
  const [notice, setNotice] = useState('');
  const records = ledger.record || [];
  const agency = agencies.find(a => a.id === agencyId);
  const client = profile.record || {};
  async function review(e) {
    e.preventDefault();
    if (!agency || !purpose.trim() || !owner.trim()) return;
    setNotice('');
    const id = crypto.randomUUID();
    let grantToken;
    if (linkConsent) {
      if (!canReadConsent || !consentKey || !grantId) { setNotice('Open the consent vault and select a matching grant.'); return; }
      try { grantToken = await referralGrantToken(consentKey, id, grantId); }
      catch { setNotice('Could not link the selected grant.'); return; }
    }
    setPreview({ id, ...(grantToken ? { grantToken } : {}), agencyId, agencyName: agency.name, reason: purpose.trim(),
      fields: partnerFields(client, selected), selected: { ...selected }, owner: owner.trim(), followUp });
  }
  async function verifyProfile(row) {
    await verifyLinkedGrant(canReadConsent ? useAuthStore.getState().vaultBKey : null, clientId, row);
    const current = await loadSecureRecord(vaultKey, clientId, 'A');
    if (!current || JSON.stringify(partnerFields(current, row.selected)) !== JSON.stringify(row.fields)) {
      throw new Error('The contact information has changed. Review a new referral with the client.');
    }
  }
  async function approve() {
    if (!preview || !agency) return;
    try {
      await verifyProfile(preview);
      const now = new Date();
      const row = { ...preview, date: localDate(now), status: 'Approved', events: [{ status: 'Approved', at: now.toISOString(), by: operator }] };
      if (await ledger.save([row, ...records])) {
        setPreview(null); setPurpose(''); setSelected({}); setAgencyId(''); setFollowUp(''); setLinkConsent(false); setGrantId('');
        setNotice('Approval recorded. Delivery is a separate step.');
      }
    } catch (err) { setNotice(err.message); setPreview(null); profile.retry(); }
  }
  async function checkCurrent(row) {
    const current = await loadSecureRecord(vaultKey, 'referrals_' + clientId, 'A');
    if (current?.find(r => r.id === row.id)?.status !== 'Approved') throw new Error('Approval changed. Reload this client before sharing.');
    await verifyProfile(row);
  }
  if ((ledger.error && ledger.record === undefined) || (profile.error && profile.record === undefined)) {
    return <p role="alert">Could not load this client. <button onClick={() => { ledger.retry(); profile.retry(); }}>Retry</button></p>;
  }
  if (ledger.record === undefined || profile.record === undefined) return <p role="status">Loading client…</p>;
  return <div className="handoff">
    <p><strong>Safe contact</strong> · {contactInstructions(client)}</p>
    {ledger.error && <p role="alert">{ledger.error}</p>}
    <fieldset disabled={ledger.saving} className="handoff-work">
      <section className="handoff-panel"><h2>New referral</h2>
        {!profile.record ? <p>Save this client’s profile before creating a handoff.</p> : preview ? <><h3>Review with the client</h3><Receipt row={preview} />
          <p>Only the destination, purpose, and fields above appear in the partner copy.</p>
          <button onClick={approve}>Client approves these fields</button>
          <button onClick={() => setPreview(null)}>Back to editing</button>
        </> : <form onSubmit={review}>
          <label>Destination agency<select aria-label="Destination agency" required value={agencyId} onChange={e => setAgencyId(e.target.value)}>
            <option value="">Choose an agency</option>{agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          {!agencies.length && <p>Add a partner in Agency Network first.</p>}
          <label>Purpose shared with partner<input required value={purpose} onChange={e => setPurpose(e.target.value)} /></label>
          <label><input type="checkbox" disabled={!client.contactName} checked={!!selected.name} onChange={e => setSelected({ ...selected, name: e.target.checked })} /> Include chosen contact name</label>
          <label><input type="checkbox" disabled={!client.phone || client.contactMode === 'Client will initiate'} checked={!!selected.phone} onChange={e => setSelected({ ...selected, phone: e.target.checked })} /> Include contact number and safe-contact instructions</label>
          <label><input type="checkbox" checked={linkConsent} onChange={e => { setLinkConsent(e.target.checked); setGrantId(''); }} /> Link an existing external-sharing consent</label>
          {linkConsent && (consentKey && canReadConsent
            ? <GrantPicker vaultKey={consentKey} clientId={clientId} value={grantId} onChange={setGrantId} />
            : <p>Open Vault B with a consent-management role to select a grant.</p>)}
          <label>Follow-up owner<input required value={owner} onChange={e => setOwner(e.target.value)} /></label>
          <label>Follow-up date<input required type="date" value={followUp} onChange={e => setFollowUp(e.target.value)} /></label>
          <button>Preview partner copy</button>
        </form>}
        {notice && <p role="status">{notice}</p>}
      </section>
      <section aria-label="Referral totals"><h3>Referral totals</h3>
        <p>{Object.entries(summarizeReferrals(records)).map(([label, count]) => label + ' ' + count).join(' · ')}</p>
      </section>
      {records.map(row => <ReferralRow key={row.id} row={row} checkCurrent={checkCurrent}
        update={updated => ledger.save(records.map(r => r.id === updated.id ? updated : r))}
        remove={() => ledger.save(records.filter(r => r.id !== row.id))} />)}
    </fieldset>
    <TakeHomePlan />
  </div>;
}
