import { useMemo, useState } from 'react';
import { IconBack } from '../components/Icons';
import { CATEGORIES } from '../lib/connectors/catalog';
import { majorLabel, pinnedPackages } from '../lib/pinning';
import { createProject } from '../lib/project';
import { PAGE_GROUPS, PAGE_TYPES } from '../lib/setup/pages';
import { STYLES } from '../lib/setup/styles';
import {
  defaultSetup,
  featureProblem,
  featuresOf,
  fetchingOptions,
  formsOptions,
  hasRouter,
  httpOptions,
  languageOptions,
  normalizeStack,
  packageManagerOptions,
  reactVersions,
  routingOptions,
  stateOptions,
  styleOptions,
  type ConnectorCategory,
  type Features,
  type Option,
  type ProjectType,
  type Stack,
  type WorkspaceView,
} from '../lib/stack';
import { createProjectFiles } from '../lib/templates';
import { useProjects } from '../store/projects';
import { go } from '../store/route';

function Chips<T extends string>({ label, options, value, onChange, disabled }: { label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; disabled?: T[] }) {
  const hint = options.find((o) => o.value === value)?.hint;
  return (
    <fieldset className="field">
      <legend className="label">{label}</legend>
      <div className="flex gap-2 wrap" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" className="chip" aria-checked={value === o.value} disabled={disabled?.includes(o.value)} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      {hint && <p className="text-xs text-muted mt-1">{hint}</p>}
    </fieldset>
  );
}

const FEATURES: { key: keyof Features; title: string; text: string }[] = [
  { key: 'errorBoundary', title: 'Error screen', text: 'Catches crashes and shows a friendly screen. Reports to monitoring when it is set up.' },
  { key: 'toasts', title: 'Toast messages', text: 'Short notices that blocks and graph wires can show, like "Saved".' },
  { key: 'theme', title: 'Light and dark theme', text: 'Follows the system, remembers the visitor’s choice, with a switch block.' },
  { key: 'authGuard', title: 'Signed-in pages', text: 'Pages like the dashboard send visitors to sign in first.' },
  { key: 'tests', title: 'Tests', text: 'Vitest and Testing Library, with a first test that renders the app.' },
];

const DEFAULT_PAGES = ['pricing', 'about', 'contact', 'sign-in', 'not-found'];

/** The files a person checks before they start: package.json, the TypeScript or JavaScript config and the env example. */
const CONFIG_FILES = ['package.json', 'tsconfig.json', 'jsconfig.json', '.env.example', 'vite.config.ts', 'vite.config.js'];

export function NewProject() {
  const add = useProjects((s) => s.add);
  const [name, setName] = useState('Acme storefront');
  const [stack, setStack] = useState<Stack>(() => defaultSetup('react', '19'));
  const [view, setView] = useState<WorkspaceView>('canvas');
  const [pages, setPages] = useState<string[]>(DEFAULT_PAGES);
  const [touched, setTouched] = useState(false);
  const [configTab, setConfigTab] = useState('package.json');

  const update = (patch: Partial<Stack>) => setStack((s) => normalizeStack({ ...s, ...patch }));
  const setType = (type: ProjectType) =>
    setStack((s) => (type === s.type ? s : { ...defaultSetup(type, s.react ?? '19'), style: s.style, pm: s.pm, connectors: s.connectors, features: s.features }));
  const features = featuresOf(stack);
  const setFeature = (k: keyof Features, on: boolean) => update({ features: { ...features, [k]: on } });
  const setConnector = (cat: ConnectorCategory, provider: string) => update({ connectors: { ...(stack.connectors ?? {}), [cat]: provider === 'none' ? undefined : provider } });
  const packages = useMemo(() => pinnedPackages(stack), [stack]);
  const files = useMemo(() => createProjectFiles(name || 'App', stack), [stack, name]);
  const starterFiles = Object.keys(files).filter((f) => f.startsWith('src/'));
  const configs = CONFIG_FILES.filter((f) => f in files);
  const shownConfig = configs.includes(configTab) ? configTab : configs[0];
  const nameError = touched && !name.trim() ? 'Give the project a name.' : null;
  const routed = hasRouter(stack);

  const submit = () => {
    setTouched(true);
    if (!name.trim()) return;
    const p = createProject(name, stack, view, routed ? pages : []);
    add(p);
    go({ name: 'project', id: p.id });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      noValidate
    >
      <header className="topbar">
        <button type="button" className="btn btn-ghost btn-icon" aria-label="Back to projects" onClick={() => go({ name: 'projects' })}>
          <IconBack />
        </button>
        <div className="flex col">
          <h1 className="font-semibold text-base">New project</h1>
          <span className="text-xs text-muted">Pick the stack, the look, the features and the services your app uses</span>
        </div>
        <div className="grow" />
        <button type="button" className="btn btn-ghost" onClick={() => go({ name: 'projects' })}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Create project
        </button>
      </header>
      <div className="page new-project">
        <div className="grid gap-6">
          <section className="card p-5 grid gap-4" aria-labelledby="np-basics">
            <h2 id="np-basics" className="font-semibold">
              Basics
            </h2>
            <div className="field">
              <label className="label" htmlFor="np-name">
                Project name
              </label>
              <input id="np-name" className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? 'np-name-error' : undefined} autoComplete="off" />
              {nameError && (
                <p id="np-name-error" className="text-xs text-bad mt-1">
                  {nameError}
                </p>
              )}
            </div>
            <fieldset className="field">
              <legend className="label">Project type</legend>
              <div className="type-grid" role="radiogroup" aria-label="Project type">
                {(
                  [
                    ['js', 'Pure JavaScript', 'ES modules and the DOM, no framework. Blocks are functions that return elements.'],
                    ['react', 'React', 'Components and hooks, in TypeScript or JavaScript, with a pinned React version.'],
                  ] as const
                ).map(([value, title, text]) => (
                  <button key={value} type="button" role="radio" aria-checked={stack.type === value} className="type-card" onClick={() => setType(value)}>
                    <span className="font-semibold">{title}</span>
                    <span className="text-xs text-muted">{text}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            {stack.type === 'react' && (
              <>
                <Chips label="React version" options={reactVersions} value={stack.react ?? '19'} onChange={(react) => update({ react })} />
                <Chips label="Language" options={languageOptions} value={stack.lang ?? 'ts'} onChange={(lang) => update({ lang })} />
              </>
            )}
            <Chips label="Package manager" options={packageManagerOptions} value={stack.pm ?? 'npm'} onChange={(pm) => update({ pm })} />
          </section>

          <section className="card p-5 grid gap-4" aria-labelledby="np-style">
            <h2 id="np-style" className="font-semibold">
              App style
            </h2>
            <div className="style-grid" role="radiogroup" aria-label="App style">
              {styleOptions.map((o) => {
                const def = STYLES[o.value];
                return (
                  <button key={o.value} type="button" role="radio" aria-checked={(stack.style ?? 'clean') === o.value} className="type-card style-card" onClick={() => update({ style: o.value })}>
                    <span className="style-swatches" aria-hidden="true">
                      {(['light', 'dark'] as const).map((t) => (
                        <span key={t} className="style-swatch-row" title={t}>
                          {def.swatches[t].map((c, i) => (
                            <span key={i} className="style-swatch" style={{ background: c }} />
                          ))}
                        </span>
                      ))}
                    </span>
                    <span className="font-semibold">{o.label}</span>
                    <span className="text-xs text-muted">{o.hint}</span>
                    <span className="text-xs text-muted">Opens in {def.firstTheme}, with a {def.firstTheme === 'light' ? 'dark' : 'light'} theme too.</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card p-5 grid gap-4" aria-labelledby="np-stack">
            <h2 id="np-stack" className="font-semibold">
              Stack
            </h2>
            <Chips label="State management" options={stateOptions(stack.type)} value={stack.state} onChange={(state) => update({ state })} />
            <div className="field">
              <Chips label="Data fetching" options={fetchingOptions(stack.type)} value={stack.fetching} onChange={(fetching) => update({ fetching, http: fetching === 'axios' ? 'axios' : stack.http })} />
              {(stack.fetching === 'tanstack-query' || stack.fetching === 'swr') && (
                <div className="mt-2">
                  <Chips label={`${stack.fetching === 'swr' ? 'SWR' : 'TanStack Query'} runs on`} options={httpOptions} value={stack.http} onChange={(http) => update({ http })} />
                </div>
              )}
            </div>
            <Chips label="Forms and validation" options={formsOptions(stack.type)} value={stack.forms} onChange={(forms) => update({ forms })} />
            <Chips label="Routing" options={routingOptions(stack.type)} value={stack.routing ?? 'none'} onChange={(routing) => update({ routing })} />
            <div className="field">
              <span className="label">Styling</span>
              <p className="text-sm text-muted">The style’s tokens in plain CSS, used by every block. CSS Modules and Tailwind come later.</p>
            </div>
          </section>

          <section className="card p-5 grid gap-4" aria-labelledby="np-features">
            <h2 id="np-features" className="font-semibold">
              App features
            </h2>
            <ul className="check-list">
              {FEATURES.map((f) => {
                const problem = featureProblem(stack, f.key);
                return (
                  <li key={f.key}>
                    <label className="check-row">
                      <input type="checkbox" checked={features[f.key]} disabled={!!problem} onChange={(e) => setFeature(f.key, e.target.checked)} />
                      <span>
                        <span className="font-semibold text-sm">{f.title}</span>
                        <span className="text-xs text-muted block">{problem ?? f.text}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card p-5 grid gap-4" aria-labelledby="np-connectors">
            <div>
              <h2 id="np-connectors" className="font-semibold">
                Connectors
              </h2>
              <p className="text-sm text-muted">The outside services your app wires in. Each one runs as a stand-in until you add its public keys to .env.local. Secret keys never go in the front end.</p>
            </div>
            <div className="conn-grid">
              {CATEGORIES.map((cat) => {
                const chosen = stack.connectors?.[cat.id] ?? 'none';
                const provider = cat.providers.find((p) => p.id === chosen);
                return (
                  <div key={cat.id} className="field conn-card">
                    <label className="label" htmlFor={`np-conn-${cat.id}`}>
                      {cat.title}
                    </label>
                    <select id={`np-conn-${cat.id}`} className="input" value={chosen} onChange={(e) => setConnector(cat.id, e.target.value)}>
                      <option value="none">None</option>
                      {cat.providers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-muted mt-1">{provider ? provider.hint : cat.text}</p>
                    {provider && provider.env.length > 0 && <p className="mono text-xs text-muted">{provider.env.map((e) => e.name).join(', ')}</p>}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card p-5 grid gap-4" aria-labelledby="np-pages">
            <div>
              <h2 id="np-pages" className="font-semibold">
                Starting pages
              </h2>
              <p className="text-sm text-muted">{routed ? 'Home is always there. Each page gets a route and its blocks; add, rename and reorder pages later in the Pages list.' : 'Pick a router above to start with more than one page.'}</p>
            </div>
            {routed && (
              <div className="pages-pick">
                {PAGE_GROUPS.map((group) => (
                  <fieldset key={group} className="field">
                    <legend className="label">{group}</legend>
                    <ul className="check-list">
                      {PAGE_TYPES.filter((t) => t.group === group).map((t) => (
                        <li key={t.id}>
                          <label className="check-row">
                            <input type="checkbox" checked={pages.includes(t.id)} onChange={(e) => setPages((ps) => (e.target.checked ? [...ps, t.id] : ps.filter((x) => x !== t.id)))} />
                            <span>
                              <span className="text-sm">{t.title}</span>
                              <span className="text-xs text-muted block">
                                {t.path}
                                {t.signedIn && features.authGuard ? ' · signed in' : ''}
                              </span>
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </fieldset>
                ))}
              </div>
            )}
            <Chips
              label="Open with"
              options={[
                { value: 'canvas', label: 'Canvas', hint: 'Drag blocks onto a live page. You can switch views at any time.' },
                { value: 'graph', label: 'Graph', hint: 'Wire components to stores, API calls, routes and connectors. Each component shows a live preview.' },
                { value: 'split', label: 'Split', hint: 'Canvas and graph side by side, with the selection kept in sync.' },
              ]}
              value={view}
              onChange={setView}
            />
          </section>
        </div>

        <aside className="card install" aria-labelledby="np-install">
          <h2 id="np-install" className="font-semibold p-4 border-b">
            Will be installed
          </h2>
          <ul className="install-list">
            {packages
              .filter((p) => !p.dev || p.name.startsWith('@types/react'))
              .map((p) => (
                <li key={p.name}>
                  <span className="mono text-sm">{p.name}</span>
                  <span className="badge" title={p.version}>
                    {p.version}
                  </span>
                  {p.note && <span className="install-note text-xs text-warn">{p.note}</span>}
                </li>
              ))}
            <li>
              <span className="mono text-sm">vite, vitest</span>
              <span className="badge">{packages.find((p) => p.name === 'vite')?.version ? majorLabel(packages.find((p) => p.name === 'vite')!.version) : ''}</span>
            </li>
          </ul>
          <div className="p-4 border-t">
            <div className="eyebrow">Config</div>
            <div className="flex gap-2 wrap mt-2" role="tablist" aria-label="Config files">
              {configs.map((f) => (
                <button key={f} type="button" role="tab" className="chip" aria-selected={f === shownConfig} onClick={() => setConfigTab(f)}>
                  {f}
                </button>
              ))}
            </div>
            {shownConfig && (
              <pre className="code-view config-view mt-2" role="tabpanel" aria-label={shownConfig} tabIndex={0}>
                {files[shownConfig]}
              </pre>
            )}
          </div>
          <div className="p-4 border-t">
            <div className="eyebrow">Starter files</div>
            <p className="mono text-xs text-muted mt-2" style={{ lineHeight: 1.8 }}>
              {starterFiles.join(' · ')}
            </p>
          </div>
          <p className="p-4 border-t text-xs text-muted">Versions are pinned exactly, and the live preview runs these same versions.</p>
        </aside>
      </div>
    </form>
  );
}
