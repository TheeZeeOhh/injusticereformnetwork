export const contactModes = ['Ask before contact', 'Text only', 'Calls only', 'Calls or texts', 'Client will initiate'];

export function allowsText(mode) {
  // Older profiles use the existing explicit SMS consent checkbox.
  return !mode || mode === 'Text only' || mode === 'Calls or texts';
}

export function contactInstructions(profile) {
  const mode = profile?.contactMode || 'Confirm a safe contact method with the client';
  return [mode, profile?.contactName && `Use the name ${profile.contactName}`,
    profile?.noVoicemail && 'Do not leave voicemail', profile?.contactNote].filter(Boolean).join(' · ');
}

export function localDate(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}

export function partnerFields(profile, selected) {
  const fields = [];
  if (selected.name && profile.contactName?.trim()) fields.push(['Chosen name', profile.contactName.trim()]);
  if (selected.phone && profile.phone?.trim() && profile.contactMode !== 'Client will initiate') {
    fields.push(['Contact number', profile.phone.trim()]);
    fields.push(['Contact instructions', contactInstructions({ ...profile, contactName: '' })]);
  }
  return fields;
}

export const planFields = ['Where I’m going', 'What I’ll bring', 'Who will follow up', 'If I haven’t heard back'];
export function planLines(values, included) {
  return planFields.filter(label => included[label] && values[label]?.trim()).map(label => [label, values[label].trim()]);
}

export const nextStatuses = {
  Approved: ['Sent', 'Withdrawn'],
  Sent: ['Accepted', 'Declined'],
  Accepted: ['Completed', 'Declined'],
};
