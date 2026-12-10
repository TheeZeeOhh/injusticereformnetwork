import { loadSecureRecord } from './storageEngine';
import { vaultBStorageId } from './cryptoEngine';
import { localDate } from './handoff';

export function appliesToReferral(grant, clientId, today = localDate()) {
  return grant?.category === 'data-sharing' && grant.status === 'GRANTED'
    && [clientId, clientId.replace(/^client_/, '')].includes(grant.clientRef)
    && (!grant.revocationDate || grant.revocationDate > today);
}

export async function referralGrants(key, clientId) {
  const index = await loadSecureRecord(key, 'consent_index', 'B') || [];
  const entries = index.filter(item => appliesToReferral(item, clientId));
  const records = await Promise.all(entries.map(item => loadSecureRecord(key, item.id, 'B')));
  return records.filter(grant => appliesToReferral(grant, clientId));
}

// Domain separation keeps this reference distinct from the IndexedDB record ID.
// Vault A receives neither the consent scope nor the identifier of the B record.
export function referralGrantToken(key, referralId, grantId) {
  return vaultBStorageId(key, 'referral-grant/' + referralId + '/' + grantId);
}

export async function verifyLinkedGrant(key, clientId, row) {
  if (!row.grantToken) return;
  if (!key) throw new Error('Open the consent vault to verify this linked approval.');
  const grants = await referralGrants(key, clientId);
  const tokens = await Promise.all(grants.map(grant => referralGrantToken(key, row.id, grant.id)));
  if (!tokens.includes(row.grantToken)) throw new Error('The linked consent is unavailable, expired, or revoked. Review the referral again.');
}
