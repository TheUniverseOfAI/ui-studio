/** Problems in a pipeline, worded for the person editing it. Errors mean the workflow would fail or never run. */
import type { Stack } from '../stack';
import { ENV_LABEL } from './catalog';
import { JOB_ID, byId, dependsOn, effectiveNeeds, envFor, runsOnMap } from './model';
import type { Pipeline, PipelineProblem, Stage } from './types';

function upstream(pl: Pipeline, s: Stage, seen = new Set<string>()): Stage[] {
  const out: Stage[] = [];
  for (const id of effectiveNeeds(pl, s)) {
    if (seen.has(id)) continue;
    seen.add(id);
    const n = byId(pl, id);
    if (!n) continue;
    out.push(n, ...upstream(pl, n, seen));
  }
  return out;
}

export function validatePipeline(pl: Pipeline, stack: Stack): PipelineProblem[] {
  const out: PipelineProblem[] = [];
  const err = (message: string, stage?: string) => out.push({ level: 'error', message, stage });
  const warn = (message: string, stage?: string) => out.push({ level: 'warning', message, stage });

  const t = pl.triggers;
  if (!t.pullRequest && !t.pushMain && !t.manual) err('Nothing starts the pipeline. Turn on pull requests, pushes to the main branch or manual runs.');
  if (!/^[A-Za-z0-9._/-]+$/.test(t.branch)) err('The main branch name can hold letters, digits, ., _, - and /.');
  if (!/^[a-z]{2}(-[a-z]+)+-\d$/.test(pl.awsRegion)) err(`"${pl.awsRegion}" does not look like an AWS region, such as us-east-1.`);

  const ids = new Set<string>();
  for (const s of pl.stages) {
    if (!JOB_ID.test(s.id)) err(`The job id "${s.id}" can hold only letters, digits, - and _, and starts with a letter or _.`, s.id);
    if (ids.has(s.id)) err(`Two stages use the job id "${s.id}".`, s.id);
    ids.add(s.id);
    for (const n of s.needs) if (!byId(pl, n)) err(`${s.name} waits for a stage that is not there (${n}).`, s.id);
    if (dependsOn(pl, s.id, s.id)) err(`${s.name} waits for itself through other stages.`, s.id);
  }
  if (out.some((p) => p.level === 'error' && /waits for itself/.test(p.message))) return out;

  const enabled = pl.stages.filter((s) => s.enabled);
  if (!enabled.length) err('Every stage is off, so the workflow has no jobs.');

  const runs = runsOnMap(pl);
  const when = (s: Stage) => runs.get(s.id) ?? new Set();

  for (const s of enabled) {
    const up = upstream(pl, s);
    const hasUp = (k: Stage['kind']) => up.some((u) => u.kind === k);
    const r = when(s);
    if (r.size === 0) {
      const own = s.kind === 'deploy' ? envFor(pl, s.settings.environment)?.runsOn : s.kind === 'approval' || s.kind === 'release' ? 'main' : null;
      const blocker = up.find((u) => (when(u).size > 0 && own ? !when(u).has(own) : false));
      if (blocker) err(`${s.name} runs after ${blocker.name}, which only runs on ${[...when(blocker)][0] === 'pr' ? 'pull requests' : `the ${t.branch} branch`}, so ${s.name} would never run.`, s.id);
      else if (own === 'pr') err(`${s.name} runs on pull requests, but pull requests do not start the pipeline.`, s.id);
      else if (own === 'main') err(`${s.name} runs on the ${t.branch} branch, but pushes and manual runs do not start the pipeline.`, s.id);
      else err(`${s.name} would never run.`, s.id);
    }
    switch (s.kind) {
      case 'lint':
        if (!s.settings.eslint && !(s.settings.types && stack.type === 'react') && !s.settings.prettier) warn('Lint and types has every check off, so it does nothing.', s.id);
        if (s.settings.types && stack.type === 'js') warn('Pure JavaScript projects have no TypeScript check; only ESLint runs.', s.id);
        break;
      case 'sonar':
        if (!s.settings.projectKey?.trim()) err('The SonarQube gate needs a project key.', s.id);
        else if (!/^[A-Za-z0-9_.:-]+$/.test(s.settings.projectKey)) err('A SonarQube project key holds only letters, digits, -, _, . and :.', s.id);
        if (s.settings.server === 'cloud' && !s.settings.organization?.trim()) err('SonarQube Cloud needs the organization key.', s.id);
        if (!up.some((u) => u.kind === 'unit')) warn('The SonarQube gate gets test coverage only when it runs after Unit tests.', s.id);
        break;
      case 'e2e':
        if (!s.settings.browsers?.length) err('Playwright tests need at least one browser.', s.id);
        if (!s.settings.visual && !s.settings.a11y) warn('Playwright runs only the smoke test. Turn on screenshots or accessibility scans for more.', s.id);
        break;
      case 'deploy': {
        const env = s.settings.environment;
        if (env === 'production') err('Production is deployed by the Release stage, which keeps earlier releases for rollback.', s.id);
        if (!hasUp('build')) err(`${s.name} has no Build stage before it, so there is nothing to upload.`, s.id);
        if (env === 'preview' && !t.pullRequest) warn('Preview deploys need pull requests to start the pipeline.', s.id);
        break;
      }
      case 'approval':
        if (!/^[A-Za-z0-9_.-]+$/.test(s.settings.approvalEnvironment ?? '')) err('The approval needs a GitHub environment name with letters, digits, ., - and _.', s.id);
        if (pl.environments.some((e) => e.name === s.settings.approvalEnvironment)) err(`The approval cannot use the ${s.settings.approvalEnvironment} environment, because a deploy uses it too and would ask again.`, s.id);
        if (!enabled.some((x) => effectiveNeeds(pl, x).includes(s.id))) warn(`${s.name} has nothing after it, so approving it does nothing.`, s.id);
        break;
      case 'release':
        if (!hasUp('build')) err('Release has no Build stage before it, so there is nothing to upload.', s.id);
        if (!hasUp('approval')) warn('Release to production runs without an approval before it.', s.id);
        if (!(s.settings.keepReleases && s.settings.keepReleases >= 2 && s.settings.keepReleases <= 100)) err('Keep between 2 and 100 earlier releases, so rollback has one to go back to.', s.id);
        break;
      case 'custom':
        if (!s.settings.run?.trim()) err(`${s.name} has no command.`, s.id);
        break;
    }
  }

  for (const s of pl.stages.filter((x) => !x.enabled)) {
    if (s.kind === 'sonar' || s.kind === 'e2e') continue;
    warn(`${s.name} is off and left out of the workflow.`, s.id);
  }

  for (const e of pl.environments) {
    if (e.url && !/^https:\/\/[^\s/$.?#][^\s]*$/.test(e.url)) err(`The ${ENV_LABEL[e.id]} address should start with https://.`);
  }
  return out;
}

export function summarize(problems: PipelineProblem[]): { errors: number; warnings: number } {
  return { errors: problems.filter((p) => p.level === 'error').length, warnings: problems.filter((p) => p.level === 'warning').length };
}
