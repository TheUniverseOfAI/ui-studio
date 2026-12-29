const SCREENS = {
  components: { title: 'Components', when: 'a later milestone', text: 'A component workspace: pick a component, set its props and see every state (default, hover, focus, disabled, loading, error) side by side, with tokens shown as swatches.' },
  health: { title: 'Health', when: 'milestone 4', text: 'Accessibility, visual changes, token misuse and outdated packages across every project in one place. Accessibility already runs on every change inside a project.' },
  releases: { title: 'Releases', when: 'a later milestone', text: 'Pipeline runs step by step, preview links per pull request, the approval card and one-click rollback, once UI Studio has a backend connected to GitHub. The rollback workflow is already written by the Pipeline editor.' },
} as const;

export function Later({ screen }: { screen: keyof typeof SCREENS }) {
  const s = SCREENS[screen];
  return (
    <div className="page">
      <h1 className="text-2xl font-semibold">{s.title}</h1>
      <div className="card p-5" style={{ maxWidth: 640, marginTop: 20 }}>
        <span className="badge badge-primary">Comes in {s.when}</span>
        <p className="mt-2">{s.text}</p>
        <p className="text-sm text-muted mt-2">Ready now: projects, the Canvas, Graph and Split views with code and live preview, blocks, accessibility checks, and the Pipeline editor.</p>
        <a className="btn btn-outline" href="#projects" style={{ marginTop: 16 }}>
          Go to projects
        </a>
      </div>
    </div>
  );
}
