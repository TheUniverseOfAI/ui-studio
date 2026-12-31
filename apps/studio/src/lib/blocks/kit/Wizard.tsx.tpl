import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

type WizardProps = { title?: string; submitLabel?: string };
type Values = { name: string; email: string; company: string; size: string; plan: string };

const STEPS = ['You', 'Your team', 'Check and send'];
const EMPTY: Values = { name: '', email: '', company: '', size: '1-10', plan: 'Starter' };
const KEY = 'wizard-progress';

/** Some browsers (and sandboxed previews) refuse storage; then progress lasts for the visit. */
const saved = (): { step: number; values: Values } | null => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};
const save = (data: { step: number; values: Values } | null) => {
  try {
    if (data) sessionStorage.setItem(KEY, JSON.stringify(data));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage refused.
  }
};

/** A form in steps: each step is checked before the next, you can go back without losing anything, and progress survives a reload in this tab. */
export function Wizard({ title = 'Set up your workspace', submitLabel = 'Create workspace' }: WizardProps) {
  const id = useId();
  const start = saved();
  const [step, setStep] = useState(start?.step ?? 0);
  const [values, setValues] = useState<Values>(start?.values ?? EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [done, setDone] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => save(done ? null : { step, values }), [step, values, done]);

  const set = (k: keyof Values) => (e: { target: { value: string } }) => setValues({ ...values, [k]: e.target.value });
  const check = () => {
    const e: Partial<Record<keyof Values, string>> = {};
    if (step === 0) {
      if (!values.name.trim()) e.name = 'Enter your name.';
      if (!/^\S+@\S+\.\S+$/.test(values.email)) e.email = 'Enter an email address like name@example.com.';
    }
    if (step === 1 && !values.company.trim()) e.company = 'Enter your team or company name.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };
  const move = (to: number) => {
    setStep(to);
    setTimeout(() => heading.current?.focus(), 0);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step < STEPS.length - 1) {
      if (check()) move(step + 1);
      return;
    }
    setDone(true);
  };
  const field = (k: keyof Values, label: string, type = 'text') => (
    <div className="ui-field">
      <label htmlFor={`${id}-${k}`}>{label}</label>
      <input id={`${id}-${k}`} className="ui-input" type={type} value={values[k]} aria-invalid={errors[k] ? true : undefined} aria-describedby={errors[k] ? `${id}-${k}-error` : undefined} onChange={set(k)} />
      {errors[k] ? (
        <p id={`${id}-${k}-error`} className="ui-field-error">
          {errors[k]}
        </p>
      ) : null}
    </div>
  );

  if (done)
    return (
      <div className="ui-form ui-form-wide" role="status">
        <h2>Your workspace is ready</h2>
        <p className="ui-muted">
          {values.company} is set up on the {values.plan} plan. We sent a welcome email to {values.email}.
        </p>
      </div>
    );
  return (
    <form className="ui-form ui-form-wide ui-wizard" onSubmit={submit} noValidate>
      <h2 ref={heading} tabIndex={-1}>
        {title}
      </h2>
      <ol className="ui-wizard-steps" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i < step ? 'ui-wizard-done' : undefined} aria-current={i === step ? 'step' : undefined}>
            {i < step ? <span className="ui-ico ui-ico-check" aria-hidden="true" /> : <span aria-hidden="true">{i + 1}</span>} {s}
          </li>
        ))}
      </ol>
      <p className="ui-sr-only" aria-live="polite">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </p>
      {step === 0 ? (
        <>
          {field('name', 'Your name')}
          {field('email', 'Work email', 'email')}
        </>
      ) : null}
      {step === 1 ? (
        <>
          {field('company', 'Team or company')}
          <div className="ui-field">
            <label htmlFor={`${id}-size`}>Team size</label>
            <select id={`${id}-size`} className="ui-input" value={values.size} onChange={set('size')}>
              <option>1-10</option>
              <option>11-50</option>
              <option>51-200</option>
              <option>200+</option>
            </select>
          </div>
          <fieldset className="ui-choice-group">
            <legend>Plan</legend>
            {['Starter', 'Pro', 'Team'].map((p) => (
              <div key={p} className="ui-check">
                <input id={`${id}-plan-${p}`} type="radio" name={`${id}-plan`} checked={values.plan === p} onChange={() => setValues({ ...values, plan: p })} />
                <label htmlFor={`${id}-plan-${p}`}>{p}</label>
              </div>
            ))}
          </fieldset>
        </>
      ) : null}
      {step === 2 ? (
        <dl className="ui-fields-list">
          {(
            [
              ['Name', values.name],
              ['Email', values.email],
              ['Team', values.company],
              ['Size', values.size],
              ['Plan', values.plan],
            ] as [string, string][]
          ).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="ui-form-actions">
        {step > 0 ? (
          <button type="button" className="ui-btn ui-btn-outline" onClick={() => move(step - 1)}>
            Back
          </button>
        ) : null}
        <button type="submit" className="ui-btn ui-btn-primary">
          {step < STEPS.length - 1 ? 'Next' : submitLabel}
        </button>
      </div>
    </form>
  );
}
