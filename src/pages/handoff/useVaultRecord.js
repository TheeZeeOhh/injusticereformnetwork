import { useEffect, useState } from 'react';
import { loadSecureRecord, saveSecureRecord } from '../../utils/storageEngine';

// Consumers are keyed by record ID. Check the saved version under a same-origin
// lock before updating it so another open window cannot silently lose an edit.
export function useVaultRecord(key, id) {
  const [record, setRecord] = useState(undefined);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setRecord(undefined);
    setError('');
    if (key) loadSecureRecord(key, id, 'A').then(
      value => { if (active) setRecord(value); },
      () => { if (active) setError('Could not read this record. Retry before making changes.'); },
    );
    return () => { active = false; };
  }, [key, id, revision]);

  async function save(next) {
    if (!key || saving || record === undefined) return false;
    setSaving(true);
    setError('');
    try {
      await navigator.locks.request('sanctuary-navigator-write', async () => {
        const current = await loadSecureRecord(key, id, 'A');
        if (JSON.stringify(current) !== JSON.stringify(record)) {
          setRecord(current);
          throw new Error('Another window changed this record. Review the latest version and try again.');
        }
        await saveSecureRecord(key, id, next, 'A');
      });
      setRecord(next);
      return true;
    } catch (err) {
      setError(err.message || 'Could not save this record.');
      return false;
    } finally {
      setSaving(false);
    }
  }
  return { record, save, error, saving, retry: () => setRevision(value => value + 1) };
}
