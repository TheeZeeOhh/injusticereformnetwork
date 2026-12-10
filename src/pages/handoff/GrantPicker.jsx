import React, { useEffect, useState } from 'react';
import { referralGrants } from '../../utils/referralConsent';

export default function GrantPicker({ vaultKey, clientId, value, onChange }) {
  const [grants, setGrants] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    referralGrants(vaultKey, clientId).then(
      result => { if (active) setGrants(result); },
      () => { if (active) setError('Could not read external-sharing consents.'); },
    );
    return () => { active = false; };
  }, [vaultKey, clientId]);
  return <label>External-sharing consent
    <select aria-label="External-sharing consent" required value={value} onChange={e => onChange(e.target.value)}>
      <option value="">Choose a matching scope</option>
      {grants.map(grant => <option key={grant.id} value={grant.id}>{grant.scope} · {grant.grantedAt?.slice(0, 10)}</option>)}
    </select>{error && <span role="alert">{error}</span>}
  </label>;
}
