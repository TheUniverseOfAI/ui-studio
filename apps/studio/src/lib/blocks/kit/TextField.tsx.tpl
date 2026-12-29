import { useEffect, useId, useRef, useState } from 'react';

type TextFieldProps = { label?: string; type?: string; hint?: string; placeholder?: string; required?: string; min?: string; max?: string; mask?: string };

/** (555) 123-4567 as you type: digits only, at most ten. */
const formatPhone = (raw: string) => {
  const d = raw.replace(/\D/g, '').slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
};

/** A labelled text input that explains what is wrong when you leave it: required, email, number range or phone mask. */
export function TextField({ label = 'Email', type = 'email', hint = 'We only use it to send receipts.', placeholder = '', required = 'yes', min = '', max = '', mask = 'none' }: TextFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const phone = mask === 'phone';

  useEffect(() => {
    const el = input.current;
    if (!touched || !el) return;
    const v = el.validity;
    if (v.valid) setError('');
    else if (v.valueMissing) setError(`Enter ${label.toLowerCase()}.`);
    else if (v.typeMismatch) setError('Enter an email address like name@example.com.');
    else if (v.badInput) setError('Enter a number.');
    else if (v.rangeUnderflow || v.rangeOverflow) setError(min && max ? `Enter a number from ${min} to ${max}.` : v.rangeUnderflow ? `Enter ${min} or more.` : `Enter ${max} or less.`);
    else if (v.patternMismatch) setError('Enter a 10-digit phone number.');
    else setError(el.validationMessage);
  }, [value, touched, label, min, max]);

  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return (
    <div className="ui-field">
      <label htmlFor={id}>
        {label}
        {required === 'yes' ? <span aria-hidden="true"> *</span> : null}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="ui-hint">
          {hint}
        </p>
      ) : null}
      <input
        ref={input}
        id={id}
        className="ui-input"
        type={phone ? 'tel' : type}
        value={value}
        placeholder={placeholder || undefined}
        required={required === 'yes'}
        min={type === 'number' && min ? min : undefined}
        max={type === 'number' && max ? max : undefined}
        inputMode={phone ? 'numeric' : undefined}
        pattern={phone ? '\\(\\d{3}\\) \\d{3}-\\d{4}' : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(e) => setValue(phone ? formatPhone(e.target.value) : e.target.value)}
        onBlur={() => setTouched(true)}
      />
      {error ? (
        <p id={`${id}-error`} className="ui-field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
