import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

/** Some browsers (and sandboxed previews) refuse storage; then it lasts for the visit. */
const store = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage refused: keep it for this visit.
    }
  },
  remove: (key: string) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage refused.
    }
  },
};

type EditRecordProps = { heading?: string; draftKey?: string };
type Values = { customer: string; email: string; status: string; notes: string };

const SAVED: Values = { customer: 'Maya Chen', email: 'maya@fernway.com', status: 'Paid', notes: '' };
const same = (a: Values, b: Values) => (Object.keys(a) as (keyof Values)[]).every((k) => a[k] === b[k]);

/** Stand-in for your API: replace with a PUT to your server. */
async function saveRecord(values: Values): Promise<Values> {
  await new Promise((r) => setTimeout(r, 600));
  if (!values.email.includes('@')) throw new Error('The server could not save it: the email address is not valid.');
  return values;
}

/**
 * An edit form that keeps your work: it knows what changed, saves a draft on
 * this device as you type, offers that draft back after a reload, and warns
 * before you leave with unsaved changes.
 */
export function EditRecord({ heading = 'Edit order 1042', draftKey = 'draft-order-1042' }: EditRecordProps) {
  const id = useId();
  const [saved, setSaved] = useState<Values>(SAVED);
  const [values, setValues] = useState<Values>(SAVED);
  const [draft, setDraft] = useState<{ values: Values; at: string } | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const first = useRef<HTMLInputElement>(null);
  const dirty = !same(values, saved);

  useEffect(() => {
    const raw = store.get(draftKey);
    if (!raw) return;
    try {
      const d = JSON.parse(raw) as { values: Values; at: string };
      if (!same(d.values, SAVED)) setDraft(d);
    } catch {
      store.remove(draftKey);
    }
  }, [draftKey]);
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => store.set(draftKey, JSON.stringify({ values, at: new Date().toISOString() })), 400);
    return () => clearTimeout(t);
  }, [values, dirty, draftKey]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = (key: keyof Values) => (e: { target: { value: string } }) => {
    setValues({ ...values, [key]: e.target.value });
    setState('idle');
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState('saving');
    try {
      const next = await saveRecord(values);
      setSaved(next);
      store.remove(draftKey);
      setState('saved');
      setMessage('Saved.');
    } catch (err) {
      setState('error');
      setMessage((err as Error).message);
    }
  };
  const discard = () => {
    setValues(saved);
    store.remove(draftKey);
    setState('idle');
    first.current?.focus();
  };

  return (
    <form className="ui-form ui-form-wide ui-edit" onSubmit={submit} noValidate>
      <div className="ui-edit-head">
        <h2>{heading}</h2>
        {dirty ? <span className="ui-badge ui-badge-warn">Unsaved changes</span> : null}
      </div>
      {draft ? (
        <div className="ui-banner-alert ui-tone-info" role="status">
          <div className="ui-banner-alert-body">
            <strong>You have a draft from {new Date(draft.at).toLocaleString()}.</strong>
          </div>
          <div className="ui-banner-alert-actions">
            <button
              type="button"
              className="ui-btn ui-btn-primary ui-btn-sm"
              onClick={() => {
                setValues(draft.values);
                setDraft(null);
              }}
            >
              Restore draft
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-outline ui-btn-sm"
              onClick={() => {
                store.remove(draftKey);
                setDraft(null);
              }}
            >
              Discard
            </button>
          </div>
        </div>
      ) : null}
      <div className="ui-field">
        <label htmlFor={`${id}-customer`}>Customer</label>
        <input ref={first} id={`${id}-customer`} className="ui-input" value={values.customer} onChange={set('customer')} required />
      </div>
      <div className="ui-field">
        <label htmlFor={`${id}-email`}>Email</label>
        <input id={`${id}-email`} className="ui-input" type="email" value={values.email} onChange={set('email')} required />
      </div>
      <div className="ui-field">
        <label htmlFor={`${id}-status`}>Status</label>
        <select id={`${id}-status`} className="ui-input" value={values.status} onChange={set('status')}>
          <option>Paid</option>
          <option>Shipped</option>
          <option>Refunded</option>
        </select>
      </div>
      <div className="ui-field">
        <label htmlFor={`${id}-notes`}>Notes</label>
        <textarea id={`${id}-notes`} className="ui-input" value={values.notes} onChange={set('notes')} />
      </div>
      <p className={state === 'error' ? 'ui-alert' : 'ui-success'} role={state === 'error' ? 'alert' : 'status'}>
        {state === 'saved' || state === 'error' ? message : ''}
      </p>
      <div className="ui-form-actions">
        <button type="button" className="ui-btn ui-btn-outline" disabled={!dirty || state === 'saving'} onClick={discard}>
          Discard changes
        </button>
        <button type="submit" className="ui-btn ui-btn-primary" disabled={!dirty || state === 'saving'}>
          {state === 'saving' ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}
