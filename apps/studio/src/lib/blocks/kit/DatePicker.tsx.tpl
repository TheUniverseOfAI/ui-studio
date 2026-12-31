import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

type DatePickerProps = { label?: string; value?: string; min?: string };

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T12:00:00`) : null);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

/** A date field with a month calendar. Arrow keys move by day and week, Page Up and Page Down by month, Enter picks, Escape closes. */
export function DatePicker({ label = 'Delivery date', value = '', min = '' }: DatePickerProps) {
  const id = useId();
  const [picked, setPicked] = useState<Date | null>(parse(value));
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<Date>(picked ?? new Date());
  const grid = useRef<HTMLTableElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const earliest = parse(min);
  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${iso(focus)}"]`)?.focus();
  }, [open, focus]);

  const first = new Date(focus.getFullYear(), focus.getMonth(), 1, 12);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  const allowed = (d: Date) => !earliest || iso(d) >= iso(earliest);
  const choose = (d: Date) => {
    if (!allowed(d)) return;
    setPicked(d);
    setOpen(false);
    button.current?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (moves[e.key]) setFocus(addDays(focus, moves[e.key]));
    else if (e.key === 'PageUp') setFocus(new Date(focus.getFullYear(), focus.getMonth() - 1, focus.getDate(), 12));
    else if (e.key === 'PageDown') setFocus(new Date(focus.getFullYear(), focus.getMonth() + 1, focus.getDate(), 12));
    else if (e.key === 'Escape') {
      setOpen(false);
      button.current?.focus();
    } else return;
    e.preventDefault();
  };
  const month = focus.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <div className="ui-field ui-datepicker">
      <span id={`${id}-label`} className="ui-label">
        {label}
      </span>
      <button ref={button} type="button" className="ui-input ui-date-button" aria-haspopup="dialog" aria-expanded={open} aria-labelledby={`${id}-label ${id}-value`} onClick={() => setOpen(!open)}>
        <span id={`${id}-value`}>{picked ? picked.toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Pick a date'}</span>
        <span className="ui-ico ui-ico-calendar" aria-hidden="true" />
      </button>
      <div className="ui-calendar" role="dialog" aria-label={`Pick ${label.toLowerCase()}`} hidden={!open}>
        <div className="ui-calendar-head">
          <button type="button" className="ui-icon-btn" aria-label="Previous month" onClick={() => setFocus(new Date(focus.getFullYear(), focus.getMonth() - 1, 1, 12))}>
            <span className="ui-ico ui-ico-chevron-left" aria-hidden="true" />
          </button>
          <span aria-live="polite">{month}</span>
          <button type="button" className="ui-icon-btn" aria-label="Next month" onClick={() => setFocus(new Date(focus.getFullYear(), focus.getMonth() + 1, 1, 12))}>
            <span className="ui-ico ui-ico-chevron-right" aria-hidden="true" />
          </button>
        </div>
        <table ref={grid} className="ui-calendar-grid" role="grid" aria-label={month} onKeyDown={onKey}>
          <thead>
            <tr>
              {DAYS.map((d) => (
                <th key={d} scope="col" abbr={d}>
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={iso(week[0])}>
                {week.map((d) => {
                  const key = iso(d);
                  return (
                    <td key={key}>
                      <button
                        type="button"
                        data-day={key}
                        tabIndex={key === iso(focus) ? 0 : -1}
                        className={`ui-day${d.getMonth() !== focus.getMonth() ? ' ui-day-out' : ''}${key === iso(new Date()) ? ' ui-day-today' : ''}`}
                        aria-pressed={picked ? key === iso(picked) : false}
                        aria-label={d.toLocaleDateString(undefined, { dateStyle: 'full' })}
                        disabled={!allowed(d)}
                        onClick={() => choose(d)}
                      >
                        {d.getDate()}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <input type="hidden" name={label} value={picked ? iso(picked) : ''} />
    </div>
  );
}
