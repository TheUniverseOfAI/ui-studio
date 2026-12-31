import { useId, useState } from 'react';

type ApprovalFlowProps = { item?: string; stages?: string };
type Event = { stage: string; who: string; note: string };

/** A request moving through stages: approve to move it on, or send it back with a reason. Each step is kept in the history. Stages are comma separated. */
export function ApprovalFlow({ item = 'Refund of $36 for order 1040', stages = 'Requested, Team lead review, Finance review, Approved' }: ApprovalFlowProps) {
  const id = useId();
  const list = stages.split(',').map((s) => s.trim()).filter(Boolean);
  const [at, setAt] = useState(1);
  const [reason, setReason] = useState('');
  const [declined, setDeclined] = useState(false);
  const [history, setHistory] = useState<Event[]>([{ stage: list[0], who: 'Ana Lopez', note: 'Customer says the vase arrived broken.' }]);
  const done = at >= list.length - 1;
  const approve = () => {
    setHistory([...history, { stage: list[at], who: 'You', note: 'Approved' }]);
    setAt(at + 1);
  };
  const decline = () => {
    if (!reason.trim()) return;
    setHistory([...history, { stage: list[at], who: 'You', note: `Sent back: ${reason}` }]);
    setDeclined(true);
  };
  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow">
        <h2 className="ui-section-title">{item}</h2>
        <ol className="ui-wizard-steps" aria-label="Stages">
          {list.map((s, i) => (
            <li key={s} className={i < at || (done && i === at) ? 'ui-wizard-done' : undefined} aria-current={i === at && !done ? 'step' : undefined}>
              {i < at || (done && i === at) ? <span className="ui-ico ui-ico-check" aria-hidden="true" /> : <span aria-hidden="true">{i + 1}</span>} {s}
            </li>
          ))}
        </ol>
        <p role="status" className={declined ? 'ui-alert' : done ? 'ui-success' : 'ui-muted'}>
          {declined ? 'Sent back to the person who asked.' : done ? 'Approved. The person who asked has been told.' : `Waiting for ${list[at]}.`}
        </p>
        {!done && !declined ? (
          <div className="ui-card ui-approve">
            <div className="ui-field">
              <label htmlFor={`${id}-reason`}>Reason, if you send it back</label>
              <textarea id={`${id}-reason`} className="ui-input" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="ui-form-actions">
              <button type="button" className="ui-btn ui-btn-outline" disabled={!reason.trim()} onClick={decline}>
                Send back
              </button>
              <button type="button" className="ui-btn ui-btn-primary" onClick={approve}>
                Approve
              </button>
            </div>
          </div>
        ) : null}
        <h3 className="ui-detail-sub">History</h3>
        <ol className="ui-history">
          {history.map((e, i) => (
            <li key={i}>
              <strong>{e.stage}</strong> by {e.who}: {e.note}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
