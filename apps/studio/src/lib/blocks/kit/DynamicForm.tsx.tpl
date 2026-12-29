import { type FormEvent, useId, useState } from 'react';

type DynamicFormProps = { title?: string };

/** A form whose fields follow your answers: a business shows company fields, a different delivery address shows its own, and an "Other" reason asks for more. */
export function DynamicForm({ title = 'Request a quote' }: DynamicFormProps) {
  const id = useId();
  const [kind, setKind] = useState('person');
  const [ship, setShip] = useState(false);
  const [reason, setReason] = useState('Price');
  const [sent, setSent] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (e.currentTarget.checkValidity()) setSent(true);
    else e.currentTarget.reportValidity();
  };
  if (sent)
    return (
      <div className="ui-form" role="status">
        <h2>Request sent</h2>
        <p className="ui-muted">We reply within one working day.</p>
      </div>
    );
  return (
    <form className="ui-form ui-form-wide" onSubmit={submit}>
      <h2>{title}</h2>
      <fieldset className="ui-choice-group">
        <legend>Who is it for?</legend>
        {[
          ['person', 'Me'],
          ['business', 'A business'],
        ].map(([v, l]) => (
          <div key={v} className="ui-check">
            <input id={`${id}-${v}`} type="radio" name={`${id}-kind`} checked={kind === v} onChange={() => setKind(v)} />
            <label htmlFor={`${id}-${v}`}>{l}</label>
          </div>
        ))}
      </fieldset>
      <div className="ui-field">
        <label htmlFor={`${id}-name`}>Your name</label>
        <input id={`${id}-name`} className="ui-input" required />
      </div>
      {kind === 'business' ? (
        <div className="ui-fields-reveal" aria-live="polite">
          <div className="ui-field">
            <label htmlFor={`${id}-company`}>Company</label>
            <input id={`${id}-company`} className="ui-input" required />
          </div>
          <div className="ui-field">
            <label htmlFor={`${id}-vat`}>Tax number (optional)</label>
            <input id={`${id}-vat`} className="ui-input" />
          </div>
        </div>
      ) : null}
      <div className="ui-check">
        <input id={`${id}-ship`} type="checkbox" checked={ship} onChange={(e) => setShip(e.target.checked)} />
        <label htmlFor={`${id}-ship`}>Deliver to a different address</label>
      </div>
      {ship ? (
        <div className="ui-field">
          <label htmlFor={`${id}-address`}>Delivery address</label>
          <textarea id={`${id}-address`} className="ui-input" required />
        </div>
      ) : null}
      <div className="ui-field">
        <label htmlFor={`${id}-reason`}>What matters most?</label>
        <select id={`${id}-reason`} className="ui-input" value={reason} onChange={(e) => setReason(e.target.value)}>
          <option>Price</option>
          <option>Speed</option>
          <option>Support</option>
          <option>Other</option>
        </select>
      </div>
      {reason === 'Other' ? (
        <div className="ui-field">
          <label htmlFor={`${id}-other`}>Tell us more</label>
          <input id={`${id}-other`} className="ui-input" required />
        </div>
      ) : null}
      <button type="submit" className="ui-btn ui-btn-primary">
        Send request
      </button>
    </form>
  );
}
