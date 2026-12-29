/** Pipelines: every project's release pipeline, with a way into the editor. */
import { pipelineFor, usedEnvironments } from '../lib/pipeline/model';
import { summarize, validatePipeline } from '../lib/pipeline/validate';
import { sampleProject } from '../lib/project';
import { describeStack } from '../lib/stack';
import { ago } from '../lib/time';
import { useProjects } from '../store/projects';
import { go } from '../store/route';

export function Pipelines() {
  const { projects, add } = useProjects();
  const openSample = () => {
    const p = sampleProject();
    add(p);
    go({ name: 'pipeline', id: p.id });
  };
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="text-2xl font-semibold">Pipelines</h1>
          <p className="text-muted mt-1">Each project's build and deploy pipeline, drawn as a graph that writes a GitHub Actions workflow.</p>
        </div>
      </div>
      {projects.length === 0 ? (
        <div className="empty card">
          <p className="font-semibold">No projects yet</p>
          <p className="text-sm text-muted">A pipeline belongs to a project. Start with the sample to see one.</p>
          <div>
            <button type="button" className="btn btn-primary" onClick={openSample}>
              Open the sample pipeline
            </button>
          </div>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Pipeline</th>
                <th>Environments</th>
                <th>State</th>
                <th>
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => {
                const pl = pipelineFor(p);
                const c = summarize(validatePipeline(pl, p.stack));
                const on = pl.stages.filter((s) => s.enabled).length;
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-muted">{describeStack(p.stack)}</div>
                    </td>
                    <td className="text-sm">
                      {p.pipeline ? `${on} stages${pl.stages.length > on ? `, ${pl.stages.length - on} off` : ''}` : 'Suggested, not added yet'}
                      <div className="text-xs text-muted">{p.pipeline ? `Changed ${ago(p.updatedAt)}` : 'Nothing written yet'}</div>
                    </td>
                    <td className="text-sm">{usedEnvironments(pl).map((e) => e.name).join(', ') || 'None'}</td>
                    <td>
                      <span className={`badge ${c.errors ? 'badge-bad' : 'badge-ok'}`}>{c.errors ? `${c.errors} to fix` : 'Valid'}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <a className="btn btn-outline btn-sm" href={`#pipeline-${p.id}`}>
                        Open pipeline
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-muted mt-2" style={{ marginTop: 16, maxWidth: 720 }}>
        UI Studio has no backend yet: workflows are written into each project's files and can be downloaded, but nothing is pushed to GitHub or deployed from here.
      </p>
    </div>
  );
}
