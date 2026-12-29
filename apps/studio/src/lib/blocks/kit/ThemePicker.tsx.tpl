import { useEffect, useId, useState } from 'react';

type ThemePickerProps = { label?: string };
type Prefs = { theme: string; contrast: boolean; text: string };

const KEY = 'display-prefs';
/** Some browsers (and sandboxed previews) refuse storage; then the choice lasts for the visit. */
const hasSaved = () => {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
};
const load = (): Prefs => {
  try {
    return { theme: 'system', contrast: false, text: 'normal', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { theme: 'system', contrast: false, text: 'normal' };
  }
};
const apply = (p: Prefs) => {
  const dark = p.theme === 'dark' || (p.theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  if (p.contrast) root.setAttribute('data-contrast', 'more');
  else root.removeAttribute('data-contrast');
  root.style.fontSize = p.text === 'large' ? '112.5%' : p.text === 'larger' ? '125%' : '';
};

/** How the app looks: light, dark or the system setting, more contrast, and larger text. Saved on this device. */
export function ThemePicker({ label = 'Display' }: ThemePickerProps) {
  const id = useId();
  const [prefs, setPrefs] = useState<Prefs>(load);
  // Until you pick something, the page keeps the theme it already has.
  const [touched, setTouched] = useState(hasSaved);
  const change = (next: Prefs) => {
    setTouched(true);
    setPrefs(next);
  };
  useEffect(() => {
    if (!touched) return;
    apply(prefs);
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      // Storage refused: keep it for this visit.
    }
  }, [prefs, touched]);
  return (
    <fieldset className="ui-prefs">
      <legend>{label}</legend>
      <div className="ui-seg" role="group" aria-label="Theme">
        {[
          ['light', 'Light'],
          ['dark', 'Dark'],
          ['system', 'Match system'],
        ].map(([v, l]) => (
          <button key={v} type="button" className="ui-seg-btn" aria-pressed={prefs.theme === v} onClick={() => change({ ...prefs, theme: v })}>
            {l}
          </button>
        ))}
      </div>
      <div className="ui-check">
        <input id={`${id}-contrast`} type="checkbox" checked={prefs.contrast} onChange={(e) => change({ ...prefs, contrast: e.target.checked })} />
        <label htmlFor={`${id}-contrast`}>More contrast</label>
      </div>
      <div className="ui-field">
        <label htmlFor={`${id}-text`}>Text size</label>
        <select id={`${id}-text`} className="ui-input" value={prefs.text} onChange={(e) => change({ ...prefs, text: e.target.value })}>
          <option value="normal">Normal</option>
          <option value="large">Large</option>
          <option value="larger">Larger</option>
        </select>
      </div>
    </fieldset>
  );
}
