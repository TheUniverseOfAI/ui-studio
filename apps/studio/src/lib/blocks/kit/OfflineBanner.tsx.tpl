import { useEffect, useState } from 'react';

type OfflineBannerProps = { offlineText?: string; backText?: string };

/** Tells people when the connection drops and when it comes back. It stays out of the way while all is well. */
export function OfflineBanner({ offlineText = 'You are offline. Changes stay on this device until you are back.', backText = 'Back online.' }: OfflineBannerProps) {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const [back, setBack] = useState(false);
  useEffect(() => {
    let t = 0;
    const up = () => {
      setOnline(true);
      setBack(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setBack(false), 4000);
    };
    const down = () => {
      setOnline(false);
      setBack(false);
    };
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
      window.clearTimeout(t);
    };
  }, []);
  return (
    <div className="ui-offline-slot" role="status">
      {!online ? <div className="ui-offline">{offlineText}</div> : back ? <div className="ui-offline ui-offline-back">{backText}</div> : null}
    </div>
  );
}
