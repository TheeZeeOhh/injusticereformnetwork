import ClientReferrals from './handoff/ClientReferrals';
import FollowUps from './handoff/FollowUps';
import './handoff/handoff.css';
import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { loadSecureRecord, saveSecureRecord } from '../utils/storageEngine';
import { activeAgencies, validateAgency } from '../utils/referrals';

// Inter-Agency Referral. Two parts:
//  - Agency Network: partner agencies we refer to (non-PHI, referral_agencies).
//  - Referrals: a client sent to an agency with a status lifecycle. PHI —
//    encrypted per client in Vault A under referrals_<clientId>.
const AGENCIES_ID = 'referral_agencies';


const inputStyle = {
  padding: '0.6rem', background: 'var(--charcoal-lighter)', border: '1px solid var(--border-color)',
  color: 'var(--bone)', borderRadius: '4px', fontFamily: 'var(--font-mono)', fontSize: '0.85rem',
};
const labelStyle = { fontSize: '0.75rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' };
const ghostBtn = { background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', padding: '0.3rem 0.7rem', borderRadius: '4px', cursor: 'pointer', fontSize: '0.72rem', fontFamily: 'var(--font-mono)' };

export default function ReferralTracker() {
  const { vaultAKey, user } = useAuthStore();
  const [tab, setTab] = useState('referrals'); // 'referrals' | 'agencies'
  const [agencies, setAgencies] = useState([]);
  const [clients, setClients] = useState(null);
  const [error, setError] = useState('');

  // Agency form
  const [agencyForm, setAgencyForm] = useState({ name: '', services: '', contact: '', phone: '' });

  // Referral state
  const [clientId, setClientId] = useState('');
  useEffect(() => {
    async function load() {
      if (!vaultAKey) return;
      try {
        const ag = await loadSecureRecord(vaultAKey, AGENCIES_ID, 'A');
        if (Array.isArray(ag)) setAgencies(ag);
      } catch { setError('Could not load partner agencies. Reopen Referrals to retry.'); }
      try {
        const dir = await loadSecureRecord(vaultAKey, 'client_directory', 'A');
        setClients(dir || []);
      } catch { setError('Could not load the client directory. Reopen Referrals to retry.'); }
    }
    load();
  }, [vaultAKey]);

  // ---- Agencies ----
  const persistAgencies = async (list) => { setAgencies(list); await saveSecureRecord(vaultAKey, AGENCIES_ID, list, 'A'); };

  const addAgency = async () => {
    setError('');
    if (!vaultAKey) { setError('Unlock the vault first.'); return; }
    const check = validateAgency(agencyForm);
    if (!check.ok) { setError(check.error); return; }
    const entry = { id: `agc_${Date.now()}`, name: agencyForm.name.trim(), services: agencyForm.services.trim(), contact: agencyForm.contact.trim(), phone: agencyForm.phone.trim(), status: 'Active' };
    try { await persistAgencies([entry, ...agencies]); setAgencyForm({ name: '', services: '', contact: '', phone: '' }); }
    catch (err) { setError(err?.message || 'Save failed.'); }
  };
  const toggleAgency = async (id) => {
    const list = agencies.map((a) => a.id === id ? { ...a, status: a.status === 'Active' ? 'Inactive' : 'Active' } : a);
    await persistAgencies(list);
  };
  const removeAgency = async (id) => { await persistAgencies(agencies.filter((a) => a.id !== id)); };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 style={{ color: 'var(--gold)', marginBottom: '0.5rem', fontFamily: 'var(--font-serif)' }}>Inter-Agency Referral</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontFamily: 'var(--font-mono)' }}>
          Refer clients to partner agencies and track outcomes. Referrals are encrypted per client.
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', background: 'var(--charcoal-lighter)', padding: '0.4rem', borderRadius: '8px', border: '1px solid var(--border-color)', maxWidth: '520px' }}>
        {[['referrals', 'Referrals'], ['agencies', 'Agency Network'], ['due', 'Due follow-ups']].map(([id, label]) => (
          <button key={id} onClick={() => { setTab(id); setError(''); }} style={{ flex: 1, padding: '0.5rem', background: tab === id ? 'var(--charcoal)' : 'transparent', color: tab === id ? 'var(--gold)' : 'var(--text-secondary)', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.8rem' }}>{label}</button>
        ))}
      </div>

      {error && <div style={{ color: '#fda4af', fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }}>{error}</div>}

      {tab === 'due' ? (clients && <FollowUps clients={clients} vaultKey={vaultAKey} openClient={id => { setClientId(id); setTab('referrals'); }} />) : tab === 'agencies' ? (
        <>
          <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h3 style={{ margin: 0, color: 'var(--gold)', fontFamily: 'var(--font-serif)', fontSize: '1rem' }}>Add a partner agency</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <Field label="Name"><input value={agencyForm.name} onChange={(e) => setAgencyForm({ ...agencyForm, name: e.target.value })} placeholder="e.g. Baltimore Housing Coalition" style={inputStyle} /></Field>
              <Field label="Services"><input value={agencyForm.services} onChange={(e) => setAgencyForm({ ...agencyForm, services: e.target.value })} placeholder="e.g. Emergency housing" style={inputStyle} /></Field>
              <Field label="Contact"><input value={agencyForm.contact} onChange={(e) => setAgencyForm({ ...agencyForm, contact: e.target.value })} style={inputStyle} /></Field>
              <Field label="Phone"><input value={agencyForm.phone} onChange={(e) => setAgencyForm({ ...agencyForm, phone: e.target.value })} style={inputStyle} /></Field>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={addAgency} className="btn-primary" style={{ background: 'var(--gold)', color: 'var(--charcoal)', fontWeight: 'bold' }}>+ Add Agency</button>
            </div>
          </div>

          <div className="glass-panel" style={{ flex: 1, padding: '1rem', overflowY: 'auto' }}>
            {agencies.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: '2rem', fontFamily: 'var(--font-mono)' }}>No partner agencies yet.</div>
            ) : agencies.map((a) => (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <div>
                  <span style={{ color: 'var(--bone)', fontWeight: 'bold' }}>{a.name}</span>
                  {a.services && <span style={{ marginLeft: '0.75rem', fontSize: '0.75rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{a.services}</span>}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.7rem', color: a.status === 'Active' ? '#4ade80' : 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>{a.status}</span>
                  <button onClick={() => toggleAgency(a.id)} style={ghostBtn}>{a.status === 'Active' ? 'Deactivate' : 'Activate'}</button>
                  <button onClick={() => removeAgency(a.id)} style={{ ...ghostBtn, color: '#fda4af' }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <select aria-label="Client" value={clientId} onChange={(e) => setClientId(e.target.value)} style={{ ...inputStyle, maxWidth: '280px' }}>
            <option value="">— Select a client —</option>
            {(clients || []).map((c) => <option key={c.id} value={c.id}>{c.name || c.id.replace('client_', '')}</option>)}
          </select>

          {clientId && vaultAKey && <ClientReferrals key={clientId} clientId={clientId}
            vaultKey={vaultAKey} agencies={activeAgencies(agencies)} operator={user?.username} />}
        </>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
      <span style={labelStyle}>{label}</span>
      {children}
    </label>
  );
}
