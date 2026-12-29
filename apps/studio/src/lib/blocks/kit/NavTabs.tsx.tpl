import { useEffect, useState } from 'react';

type NavTabsProps = { label?: string; items?: string };

const ROUTER = __ROUTER__;
const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hrefOf = (path: string) => (ROUTER ? `#/${path}` : `#${path || 'top'}`);
/** "Orders" goes to /orders; write "Orders:/sales/orders" to pick the path yourself. */
const parse = (item: string) => {
  const [name, path] = item.split(':').map((s) => s.trim());
  return { name, path: (path ?? slug(name)).replace(/^\//, '') };
};

/** Links between sections of the app. The one for the page you are on is marked as current. */
export function NavTabs({ label = 'Sections', items = 'Overview:/, Orders, Customers, Settings' }: NavTabsProps) {
  const links = items.split(',').map((i) => i.trim()).filter(Boolean).map(parse);
  const [hash, setHash] = useState(() => (typeof location === 'undefined' ? '' : location.hash));
  useEffect(() => {
    const changed = () => setHash(location.hash);
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  const here = hash.replace(/^#\/?/, '');
  return (
    <nav className="ui-navtabs" aria-label={label}>
      <ul>
        {links.map((l) => (
          <li key={l.name}>
            <a href={hrefOf(l.path)} aria-current={here === l.path || (!here && !l.path) ? 'page' : undefined}>
              {l.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
