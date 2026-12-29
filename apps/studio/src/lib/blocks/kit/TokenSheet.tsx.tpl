import { useEffect, useRef, useState } from 'react';

type TokenSheetProps = { heading?: string };

const COLORS = ['--gc-bg', '--gc-surface', '--gc-surface-2', '--gc-border', '--gc-text', '--gc-muted', '--gc-primary', '--gc-accent', '--gc-ok', '--gc-warn', '--gc-bad'];
const SPACE = ['--sp-1', '--sp-2', '--sp-3', '--sp-4', '--sp-6', '--sp-8', '--sp-12'];
const RADIUS = ['--r-sm', '--r-md', '--r-lg', '--r-xl'];
const SHADOW = ['--sh-sm', '--sh-md', '--sh-lg'];
const TYPE = ['--text-xs', '--text-sm', '--text-base', '--text-lg', '--text-xl', '--text-2xl', '--text-3xl'];

/** The design tokens this app uses, with their current values in this style and theme. Change them in src/styles. */
export function TokenSheet({ heading = 'Design tokens' }: TokenSheetProps) {
  const root = useRef<HTMLElement>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    const read = () => {
      const style = getComputedStyle(root.current ?? document.documentElement);
      const all = [...COLORS, ...SPACE, ...RADIUS, ...SHADOW, ...TYPE];
      setValues(Object.fromEntries(all.map((t) => [t, style.getPropertyValue(t).trim()])));
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-style', 'class'] });
    return () => watch.disconnect();
  }, []);

  return (
    <section ref={root} className="ui-section ui-tokens">
      <div className="ui-container">
        <h2 className="ui-section-title">{heading}</h2>
        <h3 className="ui-tokens-title">Color</h3>
        <ul className="ui-token-grid">
          {COLORS.map((t) => (
            <li key={t} className="ui-token">
              <span className="ui-swatch" style={{ background: `var(${t})` }} aria-hidden="true" />
              <code>{t}</code>
              <span className="ui-muted">{values[t]}</span>
            </li>
          ))}
        </ul>
        <h3 className="ui-tokens-title">Spacing</h3>
        <ul className="ui-token-list">
          {SPACE.map((t) => (
            <li key={t} className="ui-token">
              <span className="ui-space-bar" style={{ width: `var(${t})` }} aria-hidden="true" />
              <code>{t}</code>
              <span className="ui-muted">{values[t]}</span>
            </li>
          ))}
        </ul>
        <h3 className="ui-tokens-title">Radius and shadow</h3>
        <ul className="ui-token-grid">
          {RADIUS.map((t) => (
            <li key={t} className="ui-token">
              <span className="ui-swatch ui-swatch-shape" style={{ borderRadius: `var(${t})` }} aria-hidden="true" />
              <code>{t}</code>
              <span className="ui-muted">{values[t]}</span>
            </li>
          ))}
          {SHADOW.map((t) => (
            <li key={t} className="ui-token">
              <span className="ui-swatch ui-swatch-shape" style={{ boxShadow: `var(${t})` }} aria-hidden="true" />
              <code>{t}</code>
            </li>
          ))}
        </ul>
        <h3 className="ui-tokens-title">Type scale</h3>
        <ul className="ui-token-list">
          {TYPE.map((t) => (
            <li key={t} className="ui-token">
              <span style={{ fontSize: `var(${t})` }}>Aa</span>
              <code>{t}</code>
              <span className="ui-muted">{values[t]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
