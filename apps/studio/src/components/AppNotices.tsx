import { useSyncExternalStore } from 'react';
import { applyUpdate, offlineState, onOfflineState } from '../lib/offline';

/** Two notes that sit above every screen: a new version is ready, and the network is gone. */
export function AppNotices() {
  const s = useSyncExternalStore(onOfflineState, offlineState);
  if (!s.updateReady && s.online) return null;
  return (
    <div className="gc app-notices" role="status">
      {!s.online ? <p className="app-notice">You're offline. Your projects are saved in this browser, and the studio keeps working with what it has saved.</p> : null}
      {s.updateReady ? (
        <p className="app-notice">
          A new version of UI Studio is ready.
          <button type="button" className="btn btn-primary btn-sm" onClick={applyUpdate}>
            Reload
          </button>
        </p>
      ) : null}
    </div>
  );
}
