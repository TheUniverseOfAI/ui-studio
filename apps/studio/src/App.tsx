import { useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { BlocksLibrary } from './screens/BlocksLibrary';
import { Coverage } from './screens/Coverage';
import { Later } from './screens/Later';
import { NewProject } from './screens/NewProject';
import { PipelineEditor } from './screens/Pipeline';
import { Pipelines } from './screens/Pipelines';
import { Projects } from './screens/Projects';
import { Settings } from './screens/Settings';
import { Workspace } from './screens/Workspace';
import { useLock } from './store/lock';
import { useProjects } from './store/projects';
import { LockScreen } from './screens/LockScreen';
import { useRoute } from './store/route';
import { useUi } from './store/ui';

export function App() {
  const route = useRoute();
  const theme = useUi((s) => s.theme);
  const project = useProjects((s) => (route.name === 'project' || route.name === 'pipeline' ? s.projects.find((p) => p.id === route.id) : undefined));
  const hydrated = useProjects((s) => s.hydrated);
  const locked = useLock((s) => s.locked);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const titles: Record<string, string> = { projects: 'Projects', new: 'New project', blocks: 'Blocks', settings: 'Settings', later: 'Coming later', pipelines: 'Pipelines', coverage: 'Coverage' };
    document.title = `${route.name === 'project' ? project?.name ?? 'Project' : route.name === 'pipeline' ? `${project?.name ?? 'Project'} pipeline` : titles[route.name]} · UI Studio`;
  }, [route, project?.name]);

  if (locked) return <LockScreen />;

  if (!hydrated)
    return (
      <div className="gc app">
        <main className="main" id="main">
          <p className="page text-muted" role="status">
            Opening your projects…
          </p>
        </main>
      </div>
    );

  if (route.name === 'project' || route.name === 'pipeline') {
    if (project) return route.name === 'pipeline' ? <PipelineEditor key={project.id} project={project} /> : <Workspace key={project.id} project={project} />;
    return (
      <div className="gc app">
        <Sidebar route={{ name: 'projects' }} />
        <main className="main">
          <div className="page">
            <h1 className="text-2xl font-semibold">Project not found</h1>
            <p className="text-muted mt-2">It may have been deleted, or it was saved in another browser.</p>
            <a className="btn btn-primary" style={{ marginTop: 16 }} href="#projects">
              Back to projects
            </a>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="gc app">
      <Sidebar route={route} />
      <main className="main" id="main">
        {route.name === 'projects' && <Projects />}
        {route.name === 'new' && <NewProject />}
        {route.name === 'blocks' && <BlocksLibrary />}
        {route.name === 'pipelines' && <Pipelines />}
        {route.name === 'settings' && <Settings />}
        {route.name === 'coverage' && <Coverage />}
        {route.name === 'later' && <Later screen={route.screen} />}
      </main>
    </div>
  );
}
