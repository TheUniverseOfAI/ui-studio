import { useId, useState } from 'react';

type TextAreaProps = { label?: string; hint?: string; maxLength?: string };

/** A multi-line text box with a character count. Near the limit, the count is read out. */
export function TextArea({ label = 'Message', hint = 'Tell us what you need.', maxLength = '280' }: TextAreaProps) {
  const id = useId();
  const limit = Number(maxLength) || 280;
  const [value, setValue] = useState('');
  const left = limit - value.length;
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      {hint ? (
        <p id={`${id}-hint`} className="ui-hint">
          {hint}
        </p>
      ) : null}
      <textarea id={id} className="ui-input ui-textarea" rows={4} maxLength={limit} value={value} aria-describedby={`${hint ? `${id}-hint ` : ''}${id}-count`} onChange={(e) => setValue(e.target.value)} />
      <p id={`${id}-count`} className="ui-hint ui-count">
        {value.length} of {limit} characters
      </p>
      <p className="ui-sr-only" aria-live="polite">
        {left <= 20 ? `${left} characters left` : ''}
      </p>
    </div>
  );
}
