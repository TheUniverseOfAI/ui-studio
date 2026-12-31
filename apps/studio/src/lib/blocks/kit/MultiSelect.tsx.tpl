import { type KeyboardEvent, useId, useState } from 'react';

type MultiSelectProps = { label?: string; options?: string; selected?: string };

const split = (s: string) => s.split(',').map((o) => o.trim()).filter(Boolean);

/** Pick several values: type to filter, Enter or a click adds, the × or Backspace removes. Options are comma separated. */
export function MultiSelect({ label = 'Skills', options = 'Design, Research, Writing, Engineering, Marketing, Sales', selected = 'Design, Research' }: MultiSelectProps) {
  const id = useId();
  const all = split(options);
  const [values, setValues] = useState(() => split(selected).filter((v) => all.includes(v)));
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState('');
  const choices = all.filter((o) => !values.includes(o) && o.toLowerCase().includes(query.toLowerCase()));
  const showList = open && choices.length > 0;

  const add = (o: string) => {
    setValues([...values, o]);
    setQuery('');
    setActive(0);
    setStatus(`${o} added`);
  };
  const remove = (o: string) => {
    setValues(values.filter((v) => v !== o));
    setStatus(`${o} removed`);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, Math.max(choices.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && showList && choices[active]) {
      e.preventDefault();
      add(choices[active]);
    } else if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'Backspace' && !query && values.length) remove(values[values.length - 1]);
  };

  return (
    <div className="ui-field ui-multi">
      <label htmlFor={id}>{label}</label>
      <div className="ui-multi-box">
        <ul className="ui-chips" aria-label={`Chosen ${label.toLowerCase()}`}>
          {values.map((v) => (
            <li key={v} className="ui-chip">
              {v}
              <button type="button" aria-label={`Remove ${v}`} onClick={() => remove(v)}>
                <span className="ui-ico ui-ico-close" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <input
          id={id}
          className="ui-multi-input"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showList ? `${id}-opt-${active}` : undefined}
          value={query}
          placeholder="Type to add"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKey}
        />
      </div>
      <ul id={`${id}-list`} role="listbox" className="ui-listbox" aria-label={label} hidden={!showList}>
        {choices.map((o, i) => (
          <li
            key={o}
            id={`${id}-opt-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => {
              e.preventDefault();
              add(o);
            }}
          >
            {o}
          </li>
        ))}
      </ul>
      <p className="ui-sr-only" role="status">
        {status}
      </p>
    </div>
  );
}
