import { useId, useState } from 'react';

type SelectProps = { label?: string; options?: string; hint?: string };

/** A labelled drop-down list. Options are comma separated. */
export function Select({ label = 'Country', options = 'United States, Canada, Mexico, United Kingdom', hint = '' }: SelectProps) {
  const id = useId();
  const items = options.split(',').map((o) => o.trim()).filter(Boolean);
  const [value, setValue] = useState('');
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      {hint ? (
        <p id={`${id}-hint`} className="ui-hint">
          {hint}
        </p>
      ) : null}
      <select id={id} className="ui-input ui-select" value={value} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => setValue(e.target.value)}>
        <option value="">Choose one</option>
        {items.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </div>
  );
}
