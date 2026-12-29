import { useId, useState } from 'react';

type CheckboxProps = { label?: string; hint?: string; checked?: string };

/** One checkbox with its label and an optional hint. */
export function Checkbox({ label = 'Email me about new features', hint = 'About once a month. Unsubscribe any time.', checked = 'no' }: CheckboxProps) {
  const id = useId();
  const [on, setOn] = useState(checked === 'yes');
  return (
    <div className="ui-check">
      <input id={id} type="checkbox" checked={on} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => setOn(e.target.checked)} />
      <div>
        <label htmlFor={id}>{label}</label>
        {hint ? (
          <p id={`${id}-hint`} className="ui-hint">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}
