import { useMemo, useState } from 'react';
import { IconBack } from '../components/Icons';
import { majorLabel, pinnedPackages } from '../lib/pinning';
import { createProject } from '../lib/project';
import { defaultStack, fetchingOptions, formsOptions, httpOptions, normalizeStack, reactVersions, stateOptions, type Option, type ProjectType, type Stack, type WorkspaceView } from '../lib/stack';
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

export function NewProject() {
  const add = useProjects((s) => s.add);
  const [name, setName] = useState('Acme storefront');
  const [stack, setStack] = useState<Stack>(() => defaultStack('react', '19'));
  const [view, setView] = useState<WorkspaceView>('canvas');
  const [touched, setTouched] = useState(false);

  const update = (patch: Partial<Stack>) => setStack((s) => normalizeStack({ ...s, ...patch }));
  const setType = (type: ProjectType) => setStack((s) => (type === s.type ? s : defaultStack(type, s.react ?? '19')));
  const packages = useMemo(() => pinnedPackages(stack), [stack]);
  const starterFiles = useMemo(() => Object.keys(createProjectFiles(name || 'App', stack)).filter((f) => f.startsWith('src/')), [stack, name]);
  const nameError = touched && !name.trim() ? 'Give the project a name.' : null;

  const submit = () => {
    setTouched(true);
    if (!name.trim()) return;
    const p = createProject(name, stack, view);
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
          <span className="text-xs text-muted">Pick the type and the stack your team really uses</span>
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
            <h2 id="np-basics" className="sr-only">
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
                    ['react', 'React', 'TSX components and hooks, with a pinned React version.'],
                  ] as const
                ).map(([value, title, text]) => (
                  <button key={value} type="button" role="radio" aria-checked={stack.type === value} className="type-card" onClick={() => setType(value)}>
                    <span className="font-semibold">{title}</span>
                    <span className="text-xs text-muted">{text}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            {stack.type === 'react' && <Chips label="React version" options={reactVersions} value={stack.react ?? '19'} onChange={(react) => update({ react })} />}
          </section>

          <section className="card p-5 grid gap-4" aria-labelledby="np-stack">
            <h2 id="np-stack" className="font-semibold">
              Stack
            </h2>
            <Chips label="State management" options={stateOptions(stack.type)} value={stack.state} onChange={(state) => update({ state })} />
            <div className="field">
              <Chips label="Data fetching" options={fetchingOptions(stack.type)} value={stack.fetching} onChange={(fetching) => update({ fetching, http: fetching === 'axios' ? 'axios' : stack.http })} />
              {stack.fetching === 'tanstack-query' && (
                <div className="mt-2">
                  <Chips label="TanStack Query runs" options={httpOptions} value={stack.http} onChange={(http) => update({ http })} />
                </div>
              )}
            </div>
            <Chips label="Forms and validation" options={formsOptions(stack.type)} value={stack.forms} onChange={(forms) => update({ forms })} />
            <div className="field">
              <span className="label">Styling</span>
              <p className="text-sm text-muted">UI Studio tokens in plain CSS. CSS Modules and Tailwind come in a later milestone, and so does a router. Routes you add in the Graph use the address hash for now.</p>
            </div>
            <Chips
              label="Open with"
              options={[
                { value: 'canvas', label: 'Canvas', hint: 'Drag blocks onto a live page. You can switch views at any time.' },
                { value: 'graph', label: 'Graph', hint: 'Wire components to stores, API calls and routes. Each component shows a live preview.' },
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
