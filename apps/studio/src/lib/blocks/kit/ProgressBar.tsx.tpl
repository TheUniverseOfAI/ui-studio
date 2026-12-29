import { useId } from 'react';

type ProgressBarProps = { label?: string; value?: string; max?: string; mode?: string };

/** How far along something is, as a bar with the number beside it. Use "Still working" when you cannot tell how long it takes. */
export function ProgressBar({ label = 'Uploading photos', value = '64', max = '100', mode = 'known' }: ProgressBarProps) {
  const id = useId();
  const top = Math.max(1, Number(max) || 100);
  const now = Math.min(top, Math.max(0, Number(value) || 0));
  const known = mode !== 'unknown';
  return (
    <div className="ui-progress">
      <div className="ui-progress-row">
        <label htmlFor={id}>{label}</label>
        <span className="ui-muted">{known ? `${Math.round((now / top) * 100)}%` : 'Still working…'}</span>
      </div>
      {known ? <progress id={id} max={top} value={now} /> : <progress id={id} />}
    </div>
  );
}
