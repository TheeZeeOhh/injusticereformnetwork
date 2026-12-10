import React, { useEffect, useState } from 'react';
import { loadSecureRecord } from '../../utils/storageEngine';
import { localDate } from '../../utils/handoff';

export default function FollowUps({ clients, vaultKey, openClient }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setError(''); setRows(null);
    async function load() {
      const due = [];
      const today = localDate();
      for (const client of clients) {
        if (!active) return;
        const list = await loadSecureRecord(vaultKey, 'referrals_' + client.id, 'A');
        for (const row of list || []) {
          if (row.followUp && row.followUp <= today && ['Approved', 'Sent', 'Accepted'].includes(row.status)) {
            due.push({ ...row, client });
          }
        }
      }
      if (active) setRows(due.sort((a, b) => a.followUp.localeCompare(b.followUp)));
    }
    load().catch(() => { if (active) setError('Could not read all referrals. Reload to check follow-ups.'); });
    return () => { active = false; };
  }, [clients, vaultKey, revision]);
  return <section className="follow-ups"><h2>Due follow-ups</h2>
    <button onClick={() => setRevision(n => n + 1)}>Refresh follow-ups</button>
    {error ? <p role="alert">{error}</p> : rows === null ? <p>Checking referrals…</p> :
      rows.length === 0 ? <p>No follow-ups due through today.</p> :
      <ul>{rows.map(r => <li key={r.id}><button onClick={() => openClient(r.client.id)}>{r.client.name}</button>
        {r.agencyName} · {r.status} · {r.followUp} · {r.owner}</li>)}</ul>}
  </section>;
}
