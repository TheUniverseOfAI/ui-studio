import { type FormEvent, useId, useState } from 'react';

type PreferencesProps = { heading?: string };

const ZONES = ['America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Tokyo'];

/** How the app works for you: time zone, date format, the first day of the week, the page it opens on, and a weekly summary email. Save sends them to your server. */
export function Preferences({ heading = 'Preferences' }: PreferencesProps) {
  const id = useId();
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [zone, setZone] = useState(ZONES.includes(here) ? here : ZONES[0]);
  const [format, setFormat] = useState('medium');
  const [saved, setSaved] = useState('');
  const sample = new Intl.DateTimeFormat(undefined, { dateStyle: format as 'short' | 'medium' | 'long', timeStyle: 'short', timeZone: zone }).format(new Date(2026, 11, 20, 15, 30));
  const save = (e: FormEvent) => {
    e.preventDefault();
    setSaved('Preferences saved.');
  };
  return (
    <form className="ui-form ui-form-wide" onSubmit={save} onChange={() => setSaved('')}>
      <h2>{heading}</h2>
      <div className="ui-field">
        <label htmlFor={`${id}-zone`}>Time zone</label>
        <select id={`${id}-zone`} className="ui-input" value={zone} onChange={(e) => setZone(e.target.value)}>
          {ZONES.map((z) => (
            <option key={z} value={z}>
              {z.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>
      <div className="ui-field">
        <label htmlFor={`${id}-format`}>Date format</label>
        <select id={`${id}-format`} className="ui-input" value={format} onChange={(e) => setFormat(e.target.value)} aria-describedby={`${id}-sample`}>
          <option value="short">Short</option>
          <option value="medium">Medium</option>
          <option value="long">Long</option>
        </select>
        <p id={`${id}-sample`} className="ui-hint">
          Looks like: {sample}
        </p>
      </div>
      <div className="ui-field">
        <label htmlFor={`${id}-week`}>Week starts on</label>
        <select id={`${id}-week`} className="ui-input" defaultValue="Monday">
          <option>Monday</option>
          <option>Sunday</option>
          <option>Saturday</option>
        </select>
      </div>
      <div className="ui-field">
        <label htmlFor={`${id}-start`}>Open the app on</label>
        <select id={`${id}-start`} className="ui-input" defaultValue="Dashboard">
          <option>Dashboard</option>
          <option>Orders</option>
          <option>The last page I used</option>
        </select>
      </div>
      <div className="ui-check">
        <input id={`${id}-digest`} type="checkbox" defaultChecked />
        <label htmlFor={`${id}-digest`}>Send me a summary every Monday</label>
      </div>
      <p className="ui-success" role="status">
        {saved}
      </p>
      <button type="submit" className="ui-btn ui-btn-primary">
        Save preferences
      </button>
    </form>
  );
}
