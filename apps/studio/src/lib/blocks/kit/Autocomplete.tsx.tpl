import { type KeyboardEvent, useId, useState } from 'react';

type AutocompleteProps = { label?: string; options?: string; hint?: string };

/** A text box that suggests matches as you type. Arrow keys move through them, Enter picks one, Escape closes the list. */
export function Autocomplete({ label = 'City', options = 'Amsterdam, Athens, Austin, Barcelona, Berlin, Boston, Cairo, Chicago, Dubai, Lisbon, London, Madrid, Paris, Toronto', hint = 'Start typing a city.' }: AutocompleteProps) {
  const id = useId();
  const all = options.split(',').map((o) => o.trim()).filter(Boolean);
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = value ? all.filter((o) => o.toLowerCase().startsWith(value.toLowerCase())).slice(0, 8) : [];
  const show = open && matches.length > 0;
  const pick = (o: string) => {
    setValue(o);
    setOpen(false);
    setActive(-1);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && show && active >= 0) {
      e.preventDefault();
      pick(matches[active]);
    } else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <div className="ui-field ui-multi">
      <label htmlFor={id}>{label}</label>
      {hint ? (
        <p id={`${id}-hint`} className="ui-hint">
          {hint}
        </p>
      ) : null}
      <input
        id={id}
        className="ui-input"
        role="combobox"
        aria-expanded={show}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={show && active >= 0 ? `${id}-opt-${active}` : undefined}
        aria-describedby={hint ? `${id}-hint` : undefined}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKey}
      />
      <ul id={`${id}-list`} role="listbox" className="ui-listbox" aria-label={label} hidden={!show}>
        {matches.map((o, i) => (
          <li
            key={o}
            id={`${id}-opt-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => {
              e.preventDefault();
              pick(o);
            }}
          >
            {o}
          </li>
        ))}
      </ul>
      <p className="ui-sr-only" role="status">
        {open && value ? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}` : ''}
      </p>
    </div>
  );
}
