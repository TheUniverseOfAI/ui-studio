import { useId, useState } from 'react';

type DateRangeProps = { label?: string; presets?: string };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86400000));

/** A from and to date with quick ranges. It says so when the end is before the start. */
export function DateRange({ label = 'Report period', presets = 'yes' }: DateRangeProps) {
  const id = useId();
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(daysAgo(0));
  const wrong = from && to && to < from;
  const quick: [string, number][] = [['Last 7 days', 6], ['Last 30 days', 29], ['Last 90 days', 89]];
  return (
    <fieldset className="ui-daterange">
      <legend>{label}</legend>
      {presets === 'yes' ? (
        <div className="ui-seg" role="group" aria-label="Quick ranges">
          {quick.map(([name, n]) => (
            <button
              key={name}
              type="button"
              className="ui-seg-btn"
              aria-pressed={from === daysAgo(n) && to === daysAgo(0)}
              onClick={() => {
                setFrom(daysAgo(n));
                setTo(daysAgo(0));
              }}
            >
              {name}
            </button>
          ))}
        </div>
      ) : null}
      <div className="ui-daterange-fields">
        <div className="ui-field">
          <label htmlFor={`${id}-from`}>From</label>
          <input id={`${id}-from`} className="ui-input" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="ui-field">
          <label htmlFor={`${id}-to`}>To</label>
          <input id={`${id}-to`} className="ui-input" type="date" value={to} min={from || undefined} aria-invalid={wrong ? true : undefined} aria-describedby={wrong ? `${id}-error` : undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      {wrong ? (
        <p id={`${id}-error`} className="ui-field-error">
          The end date is before the start date.
        </p>
      ) : null}
    </fieldset>
  );
}
