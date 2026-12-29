import { go, type Route } from '../store/route';
import { useUi } from '../store/ui';
import { IconBlocks, IconChecklist, IconCode, IconGrid, IconHealth, IconMoon, IconPipeline, IconRelease, IconSettings, IconSun, Logo } from './Icons';

const items: { label: string; route: Route; icon: typeof IconGrid; soon?: boolean }[] = [
  { label: 'Projects', route: { name: 'projects' }, icon: IconGrid },
  { label: 'Components', route: { name: 'later', screen: 'components' }, icon: IconCode, soon: true },
  { label: 'Blocks', route: { name: 'blocks' }, icon: IconBlocks },
  { label: 'Coverage', route: { name: 'coverage' }, icon: IconChecklist },
  { label: 'Pipelines', route: { name: 'pipelines' }, icon: IconPipeline },
  { label: 'Health', route: { name: 'later', screen: 'health' }, icon: IconHealth, soon: true },
  { label: 'Releases', route: { name: 'later', screen: 'releases' }, icon: IconRelease, soon: true },
];

function isActive(current: Route, r: Route) {
  if (current.name === 'new' && r.name === 'projects') return true;
  if (current.name === 'pipeline' && r.name === 'pipelines') return true;
  if (current.name !== r.name) return false;
  return r.name !== 'later' || (current.name === 'later' && current.screen === r.screen);
}

export function Sidebar({ route }: { route: Route }) {
  const { theme, toggleTheme } = useUi();
  return (
    <nav className="sidebar" aria-label="UI Studio">
      <a className="sidebar-brand" href="#projects">
        <Logo />
        <span>UI Studio</span>
      </a>
      <ul className="sidebar-list">
        {items.map((it) => (
          <li key={it.label}>
            <button type="button" className={`nav-item${isActive(route, it.route) ? ' active' : ''}`} aria-current={isActive(route, it.route) ? 'page' : undefined} onClick={() => go(it.route)}>
              <it.icon />
              <span className="grow" style={{ textAlign: 'left' }}>
                {it.label}
              </span>
              {it.soon && <span className="badge sidebar-soon">Later</span>}
            </button>
          </li>
        ))}
        <li className="sidebar-gap">
          <button type="button" className={`nav-item${route.name === 'settings' ? ' active' : ''}`} aria-current={route.name === 'settings' ? 'page' : undefined} onClick={() => go({ name: 'settings' })}>
            <IconSettings />
            <span>Settings</span>
          </button>
        </li>
      </ul>
      <div className="sidebar-foot">
        <div className="text-xs text-muted">Projects are saved in this browser.</div>
        <button type="button" className="btn btn-outline btn-sm" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>
          {theme === 'light' ? <IconMoon /> : <IconSun />}
          {theme === 'light' ? 'Dark' : 'Light'}
        </button>
      </div>
    </nav>
  );
}
