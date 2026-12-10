import { expect, it } from 'vitest';
import { appliesToReferral, verifyLinkedGrant } from './referralConsent';
const grant = { clientRef: 'PT-123', category: 'data-sharing', status: 'GRANTED', revocationDate: '2027-02-11' };

it('matches full and legacy client IDs and stops on the revocation day', () => {
  expect(appliesToReferral(grant, 'client_PT-123', '2027-02-10')).toBe(true);
  expect(appliesToReferral({ ...grant, clientRef: 'client_PT-123' }, 'client_PT-123', '2027-02-10')).toBe(true);
  expect(appliesToReferral(grant, 'client_PT-123', '2027-02-11')).toBe(false);
});
it('rejects the wrong person, category or status', () => {
  for (const changes of [{ clientRef: 'other' }, { category: 'telehealth' }, { status: 'REVOKED' }]) {
    expect(appliesToReferral({ ...grant, ...changes }, 'client_PT-123', '2027-02-10')).toBe(false);
  }
});
it('requires a separate unlock only when a grant is linked', async () => {
  await expect(verifyLinkedGrant(null, 'client_PT-123', {})).resolves.toBeUndefined();
  await expect(verifyLinkedGrant(null, 'client_PT-123', { grantToken: 'linked' })).rejects.toThrow(/open the consent vault/i);
});
