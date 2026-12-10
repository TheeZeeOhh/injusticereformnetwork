import { jsPDF } from 'jspdf';
import React, { useState } from 'react';
import { planFields, planLines } from '../../utils/handoff';
import { saveFile } from '../../utils/fileTransfer';

export default function TakeHomePlan() {
  const [values, setValues] = useState({});
  const [included, setIncluded] = useState({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const lines = planLines(values, included);
  async function exportPlan() {
    setBusy(true);
    setStatus('');
    try {
      const doc = new jsPDF();
      let y = 20;
      doc.setFontSize(12);
      for (const text of ['My next steps', ...lines.map(([label, value]) => label + '\n' + value)]) {
        for (const line of doc.splitTextToSize(text, 170)) {
          if (y > 275) { doc.addPage(); y = 20; }
          doc.text(line, 20, y);
          y += 6;
        }
        y += 5;
      }
      const result = await saveFile('next-steps.pdf', doc.output('arraybuffer'), { mime: 'application/pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
      setStatus(result.saved ? 'Printable plan saved.' : 'Save cancelled.');
    } catch { setStatus('Could not save the plan.'); }
    finally { setBusy(false); }
  }
  return <details className="handoff-panel"><summary>Take-home plan</summary>
    <p>Write each step together. Check only the lines the client wants to take away.</p>
    {planFields.map(label => <div className="plan-row" key={label}>
      <label><input type="checkbox" checked={!!included[label]} onChange={e => setIncluded({ ...included, [label]: e.target.checked })} /> Include {label.toLowerCase()}</label>
      <label>{label}<textarea maxLength={1200} value={values[label] || ''} onChange={e => setValues({ ...values, [label]: e.target.value })} /></label>
    </div>)}
    <button type="button" onClick={() => { setIncluded({}); setStatus('Choose each line for the discreet copy.'); }}>Start discreet copy</button>
    <h3>Print preview</h3><strong>My next steps</strong>
    <dl>{lines.map(([label, value]) => <React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}</dl>
    <button disabled={busy || !lines.length} onClick={exportPlan}>Save printable PDF</button>
    <p role="status">{status}</p>
  </details>;
}
