import { useState } from 'react';

type AlertProps = { tone?: string; title?: string; text?: string; actionLabel?: string; dismissible?: string };

/** A message across the page: information, success, warning or a problem. Problems and warnings are announced at once. */
export function Alert({ tone = 'info', title = 'New billing page', text = 'Invoices now live under Settings, Billing.', actionLabel = 'Take a look', dismissible = 'yes' }: AlertProps) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const urgent = tone === 'danger' || tone === 'warning';
  return (
    <div className={`ui-banner-alert ui-tone-${tone}`} role={urgent ? 'alert' : 'status'}>
      <div className="ui-banner-alert-body">
        {title ? <strong>{title}</strong> : null}
        {text ? <span>{text}</span> : null}
      </div>
      <div className="ui-banner-alert-actions">
        {actionLabel ? (
          <button type="button" className="ui-btn ui-btn-outline ui-btn-sm">
            {actionLabel}
          </button>
        ) : null}
        {dismissible === 'yes' ? (
          <button type="button" className="ui-icon-btn" aria-label="Dismiss" onClick={() => setOpen(false)}>
            <span className="ui-ico ui-ico-close" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
