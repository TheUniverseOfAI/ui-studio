import { type ReactNode, useEffect, useId, useState } from 'react';

/** Some browsers (and sandboxed previews) refuse storage; then it lasts for the visit. */
const store = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage refused: keep it for this visit.
    }
  },
  remove: (key: string) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage refused.
    }
  },
};

type AppShellProps = { brand?: string; items?: string; user?: string; children?: ReactNode };

const ROUTER = __ROUTER__;
const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hrefOf = (path: string) => (ROUTER ? `#/${path}` : `#${path || 'top'}`);
const KEY = 'ui-shell-collapsed';

/** The frame of an app: a side menu that folds away (and opens as a menu on phones), a top bar and the main content. Blocks dropped inside go in the main area. */
export function AppShell({ brand = 'Acme', items = 'Dashboard:/, Orders, Customers, Reports, Settings', user = 'Maya Chen', children }: AppShellProps) {
  const id = useId();
  const links = items
    .split(',')
    .map((i) => i.trim())
    .filter(Boolean)
    .map((i) => {
      const [name, path] = i.split(':').map((s) => s.trim());
      return { name, path: (path ?? slug(name)).replace(/^\//, '') };
    });
  const [collapsed, setCollapsed] = useState(() => store.get(KEY) === 'yes');
  const [menuOpen, setMenuOpen] = useState(false);
  const [hash, setHash] = useState(() => (typeof location === 'undefined' ? '' : location.hash));
  useEffect(() => {
    const changed = () => {
      setHash(location.hash);
      setMenuOpen(false);
    };
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [menuOpen]);
  const fold = () => {
    const next = !collapsed;
    setCollapsed(next);
    store.set(KEY, next ? 'yes' : 'no');
  };
  const toMain = (e: { preventDefault: () => void }) => {
    e.preventDefault();
    document.getElementById('main')?.focus();
  };
  const here = hash.replace(/^#\/?/, '');
  return (
    <div className={`ui-shell${collapsed ? ' ui-shell-collapsed' : ''}${menuOpen ? ' ui-shell-menu-open' : ''}`}>
      <a className="ui-skip" href="#main" onClick={toMain}>
        Skip to main content
      </a>
      <header className="ui-shell-top">
        <button type="button" className="ui-icon-btn ui-shell-menu-btn" aria-expanded={menuOpen} aria-controls={`${id}-nav`} onClick={() => setMenuOpen(!menuOpen)}>
          <span className="ui-ico ui-ico-menu" aria-hidden="true" />
          <span className="ui-sr-only">Menu</span>
        </button>
        <a className="ui-shell-brand" href={hrefOf('')}>
          {brand}
        </a>
        <span className="ui-shell-user">{user}</span>
      </header>
      <nav id={`${id}-nav`} className="ui-shell-side" aria-label="Main">
        <button type="button" className="ui-icon-btn ui-shell-fold" aria-pressed={collapsed} onClick={fold}>
          <span className={`ui-ico ui-ico-${collapsed ? 'chevrons-right' : 'chevrons-left'}`} aria-hidden="true" />
          <span className="ui-sr-only">Collapse menu</span>
        </button>
        <ul>
          {links.map((l) => (
            <li key={l.name}>
              <a href={hrefOf(l.path)} aria-current={here === l.path || (!here && !l.path) ? 'page' : undefined} title={collapsed ? l.name : undefined}>
                <span className="ui-shell-initial" aria-hidden="true">
                  {l.name[0]}
                </span>
                <span className="ui-shell-label">{l.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <main id="main" className="ui-shell-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
