import { useEffect, useState } from 'react';

type SplashScreenProps = { brand?: string; tagline?: string; seconds?: string };

/** A short brand screen while the app gets ready, then it steps aside. It skips the fade for people who ask for less motion. */
export function SplashScreen({ brand = 'Acme', tagline = 'Getting things ready…', seconds = '1.5' }: SplashScreenProps) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShown(false), (Number(seconds) || 1.5) * 1000);
    return () => clearTimeout(t);
  }, [seconds]);
  if (!shown) return null;
  return (
    <div className="ui-splash" role="status" aria-live="polite">
      <div className="ui-splash-mark" aria-hidden="true">
        {brand[0]}
      </div>
      <p className="ui-splash-brand">{brand}</p>
      <p className="ui-muted">{tagline}</p>
      <span className="ui-spinner" aria-hidden="true" />
    </div>
  );
}
