import { useId, useState } from 'react';

type RadioGroupProps = { legend?: string; options?: string; value?: string };

/** One choice from a few, as radio buttons in a group. Options are comma separated. */
export function RadioGroup({ legend = 'Contact me by', options = 'Email, Text message, Phone call', value = '' }: RadioGroupProps) {
  const id = useId();
  const items = options.split(',').map((o) => o.trim()).filter(Boolean);
  const [picked, setPicked] = useState(value || items[0] || '');
  return (
    <fieldset className="ui-choice-group">
      <legend>{legend}</legend>
      {items.map((item, i) => (
        <div key={item} className="ui-check">
          <input id={`${id}-${i}`} type="radio" name={id} value={item} checked={picked === item} onChange={() => setPicked(item)} />
          <label htmlFor={`${id}-${i}`}>{item}</label>
        </div>
      ))}
    </fieldset>
  );
}
