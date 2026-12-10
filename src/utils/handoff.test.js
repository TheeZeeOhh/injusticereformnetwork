import { describe, expect, it } from 'vitest';
import { allowsText, contactInstructions, nextStatuses, partnerFields, planLines } from './handoff';

const profile = { legalName: 'Private Legal Name', contactName: 'River', phone: '555-0101',
  contactMode: 'Text only', noVoicemail: true, emergency: 'Private contact' };

describe('handoff consent', () => {
  it('starts without any client fields', () => expect(partnerFields(profile, {})).toEqual([]));
  it('keeps a chosen name out of a phone-only disclosure', () => {
    expect(partnerFields(profile, { phone: true })).toEqual([['Contact number', '555-0101'], ['Contact instructions', 'Text only · Do not leave voicemail']]);
  });
  it('allows a name without disclosing the phone', () => expect(partnerFields(profile, { name: true })).toEqual([['Chosen name', 'River']]));
  it('omits a callback number when the client initiates contact', () => {
    expect(partnerFields({ ...profile, contactMode: 'Client will initiate' }, { phone: true })).toEqual([]);
  });
  it('displays the chosen name and voicemail instruction before outreach', () => {
    expect(contactInstructions(profile)).toBe('Text only · Use the name River · Do not leave voicemail');
  });
  it('requires an explicit delivery step and stops withdrawn approvals', () => {
    expect(nextStatuses.Approved).toEqual(['Sent', 'Withdrawn']);
    expect(nextStatuses.Withdrawn).toBeUndefined();
  });
});

describe('reminder contact preference', () => {
  it.each(['Calls only', 'Ask before contact', 'Client will initiate', 'unrecognized'])('blocks SMS for %s', mode => expect(allowsText(mode)).toBe(false));
  it.each(['Text only', 'Calls or texts', undefined])('defers to saved SMS consent for %s', mode => expect(allowsText(mode)).toBe(true));
});

describe('take-home preview', () => {
  const values = { 'Where I’m going': 'Private location', 'What I’ll bring': ' My ID ', unexpected: 'private' };
  it('omits unchecked, unknown and empty fields', () => {
    expect(planLines(values, { 'What I’ll bring': true, unexpected: true })).toEqual([['What I’ll bring', 'My ID']]);
  });
  it('starts a discreet copy with zero lines', () => expect(planLines(values, {})).toEqual([]));
});
