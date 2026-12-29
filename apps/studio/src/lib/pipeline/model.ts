/**
 * Pipeline operations. All pure: each takes a pipeline and returns a new one,
 * so the store, the editor and the tests share them.
 */
import { isTs, pmOf, type Stack } from '../stack';
import { KINDS, defaultName } from './catalog';
import type { EnvId, Environment, Pipeline, RunsOn, Stage, StageKind, StageSettings } from './types';

export interface PipelineResult {
  pipeline: Pipeline;
  error?: string;
  /** A stage to select after the change, such as one just added. */
  select?: string;
}

export const JOB_ID = /^[A-Za-z_][A-Za-z0-9_-]*$/;

const ENVIRONMENTS: Environment[] = [
  { id: 'preview', name: 'preview', url: '', runsOn: 'pr' },
  { id: 'staging', name: 'staging', url: '', runsOn: 'main' },
  { id: 'production', name: 'production', url: '', runsOn: 'main' },
];

function stage(id: string, kind: StageKind, needs: string[], over: Partial<Stage> = {}, settings: StageSettings = {}): Stage {
  const s = { ...KINDS[kind].defaults, ...settings };
  return { id, kind, name: defaultName(kind, s), needs, enabled: !KINDS[kind].reserved, settings: s, ...over };
}

/**
 * The plan's nine stages, plus staging so all three environments are used.
 * SonarQube and Playwright are in place but switched off: turning them on is a
 * switch, not a redesign.
 */
export function defaultPipeline(stack: Stack): Pipeline {
  return {
    version: 1,
    name: 'UI Studio pipeline',
    triggers: { pullRequest: true, pushMain: true, manual: true, branch: 'main' },
    packageManager: pmOf(stack),
    node: '22',
    awsRegion: 'us-east-1',
    terraform: true,
    rollback: true,
    environments: ENVIRONMENTS.map((e) => ({ ...e })),
    stages: [
      stage('install', 'install', []),
      stage('lint', 'lint', ['install'], {}, { types: isTs(stack) }),
      stage('unit', 'unit', ['install']),
      stage('sonar', 'sonar', ['unit']),
      stage('e2e', 'e2e', ['install']),
      stage('build', 'build', ['lint', 'unit', 'sonar', 'e2e']),
      stage('preview', 'deploy', ['build'], {}, { environment: 'preview' }),
      stage('staging', 'deploy', ['build'], {}, { environment: 'staging' }),
      stage('approve', 'approval', ['staging']),
      stage('release', 'release', ['approve']),
    ],
    positions: {},
  };
}

/** Older projects have no pipeline yet: they start from the default. */
export function pipelineFor(p: { pipeline?: Pipeline; stack: Stack }): Pipeline {
  return p.pipeline ?? defaultPipeline(p.stack);
}

export const byId = (pl: Pipeline, id: string) => pl.stages.find((s) => s.id === id);
export const dependents = (pl: Pipeline, id: string) => pl.stages.filter((s) => s.needs.includes(id));
export const envFor = (pl: Pipeline, id: EnvId | undefined) => pl.environments.find((e) => e.id === id);

/** The stages a stage really waits for: a stage that is off is skipped, and its own needs count instead. */
export function effectiveNeeds(pl: Pipeline, s: Stage, seen = new Set<string>()): string[] {
  const out: string[] = [];
  for (const id of s.needs) {
    if (seen.has(id)) continue;
    seen.add(id);
    const n = byId(pl, id);
    if (!n) continue;
    if (n.enabled) out.push(id);
    else for (const x of effectiveNeeds(pl, n, seen)) out.push(x);
  }
  return [...new Set(out)];
}

/** Effective needs without the ones already implied by another need, so the workflow lists only direct waits. */
export function minimalNeeds(pl: Pipeline, s: Stage): string[] {
  const needs = effectiveNeeds(pl, s);
  const reaches = (from: string, to: string, seen = new Set<string>()): boolean => {
    const st = byId(pl, from);
    if (!st) return false;
    for (const n of effectiveNeeds(pl, st)) {
      if (n === to) return true;
      if (seen.has(n)) continue;
      seen.add(n);
      if (reaches(n, to, seen)) return true;
    }
    return false;
  };
  return needs.filter((n) => !needs.some((m) => m !== n && reaches(m, n)));
}

/** Does `a` depend on `b`, directly or through other stages? */
export function dependsOn(pl: Pipeline, a: string, b: string, seen = new Set<string>()): boolean {
  const s = byId(pl, a);
  if (!s) return false;
  for (const n of s.needs) {
    if (n === b) return true;
    if (seen.has(n)) continue;
    seen.add(n);
    if (dependsOn(pl, n, b, seen)) return true;
  }
  return false;
}

/** Stages in an order where every stage comes after the stages it needs; ties keep the list order. */
export function topoOrder(pl: Pipeline): Stage[] {
  const done = new Set<string>();
  const out: Stage[] = [];
  const visit = (s: Stage, stack: Set<string>) => {
    if (done.has(s.id) || stack.has(s.id)) return;
    stack.add(s.id);
    for (const n of s.needs) {
      const d = byId(pl, n);
      if (d) visit(d, stack);
    }
    stack.delete(s.id);
    done.add(s.id);
    out.push(s);
  };
  for (const s of pl.stages) visit(s, new Set());
  return out;
}

/** When a stage runs on its own terms, before what it waits for narrows it. */
export function ownRunsOn(pl: Pipeline, s: Stage): Set<RunsOn> {
  const t = pl.triggers;
  const all = new Set<RunsOn>();
  if (t.pullRequest) all.add('pr');
  if (t.pushMain || t.manual) all.add('main');
  if (s.kind === 'deploy') {
    const env = envFor(pl, s.settings.environment);
    return new Set([...all].filter((r) => r === (env?.runsOn ?? 'main')));
  }
  if (s.kind === 'approval' || s.kind === 'release') return new Set([...all].filter((r) => r === 'main'));
  return all;
}

/**
 * When each switched-on stage actually runs. A job whose needs were skipped is
 * skipped too, so a stage runs only when it and everything before it run.
 */
export function runsOnMap(pl: Pipeline): Map<string, Set<RunsOn>> {
  const m = new Map<string, Set<RunsOn>>();
  for (const s of topoOrder(pl)) {
    if (!s.enabled) continue;
    let r = ownRunsOn(pl, s);
    for (const n of effectiveNeeds(pl, s)) {
      const up = m.get(n);
      if (up) r = new Set([...r].filter((x) => up.has(x)));
    }
    m.set(s.id, r);
  }
  return m;
}

export function uniqueId(pl: Pipeline, base: string): string {
  const clean = base.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[^a-z_]+/, '').replace(/-+$/, '') || 'stage';
  if (!byId(pl, clean)) return clean;
  for (let i = 2; ; i++) if (!byId(pl, `${clean}-${i}`)) return `${clean}-${i}`;
}

const withStages = (pl: Pipeline, stages: Stage[]): Pipeline => ({ ...pl, stages });

/** The stage a new stage of this kind naturally follows. */
function naturalAfter(pl: Pipeline, kind: StageKind, settings: StageSettings): string[] {
  const has = (k: StageKind) => pl.stages.find((s) => s.kind === k)?.id;
  const install = has('install');
  const build = has('build');
  switch (kind) {
    case 'install':
      return [];
    case 'lint':
    case 'unit':
    case 'e2e':
    case 'custom':
      return install ? [install] : [];
    case 'sonar':
      return has('unit') ? [has('unit')!] : install ? [install] : [];
    case 'build': {
      const checks = pl.stages.filter((s) => ['lint', 'unit', 'sonar', 'e2e'].includes(s.kind)).map((s) => s.id);
      return checks.length ? checks : install ? [install] : [];
    }
    case 'deploy':
      return build ? [build] : [];
    case 'approval': {
      const staging = pl.stages.find((s) => s.kind === 'deploy' && s.settings.environment === 'staging');
      return staging ? [staging.id] : build ? [build] : [];
    }
    case 'release': {
      const approval = has('approval');
      return approval ? [approval] : build ? [build] : [];
    }
  }
  void settings;
  return [];
}

export function canAdd(pl: Pipeline, kind: StageKind): string | null {
  if (KINDS[kind].single && pl.stages.some((s) => s.kind === kind)) return `This pipeline already has a ${KINDS[kind].label} stage.`;
  return null;
}

export function addStage(pl: Pipeline, kind: StageKind, opts: { after?: string; at?: { x: number; y: number }; settings?: StageSettings } = {}): PipelineResult {
  const why = canAdd(pl, kind);
  if (why) return { pipeline: pl, error: why };
  const settings = { ...KINDS[kind].defaults, ...opts.settings };
  const base = kind === 'deploy' ? settings.environment ?? 'deploy' : kind === 'approval' ? 'approve' : kind;
  const id = uniqueId(pl, base);
  const needs = opts.after && byId(pl, opts.after) ? [opts.after] : naturalAfter(pl, kind, settings);
  // A new stage is switched on, even a reserved one: you added it on purpose.
  const s: Stage = { id, kind, name: defaultName(kind, settings), needs, enabled: true, settings };
  const positions = opts.at ? { ...pl.positions, [id]: opts.at } : pl.positions;
  return { pipeline: { ...withStages(pl, [...pl.stages, s]), positions }, select: id };
}

/** Removes a stage. Stages that ran after it now run after its own needs, so the chain stays joined. */
export function removeStage(pl: Pipeline, id: string): PipelineResult {
  const gone = byId(pl, id);
  if (!gone) return { pipeline: pl, error: 'That stage is not in the pipeline.' };
  const stages = pl.stages
    .filter((s) => s.id !== id)
    .map((s) => (s.needs.includes(id) ? { ...s, needs: [...new Set(s.needs.flatMap((n) => (n === id ? gone.needs : [n])))] } : s));
  const positions = { ...pl.positions };
  delete positions[id];
  return { pipeline: { ...withStages(pl, stages), positions } };
}

export function connectProblem(pl: Pipeline, from: string, to: string): string | null {
  const a = byId(pl, from);
  const b = byId(pl, to);
  if (!a || !b) return 'Connect two stages.';
  if (from === to) return 'A stage cannot wait for itself.';
  if (b.needs.includes(from)) return `${b.name} already runs after ${a.name}.`;
  if (dependsOn(pl, from, to)) return `${a.name} already runs after ${b.name}, so this would make a loop.`;
  return null;
}

/** `to` runs after `from`. */
export function connect(pl: Pipeline, from: string, to: string): PipelineResult {
  const why = connectProblem(pl, from, to);
  if (why) return { pipeline: pl, error: why };
  return { pipeline: withStages(pl, pl.stages.map((s) => (s.id === to ? { ...s, needs: [...s.needs, from] } : s))) };
}

export function disconnect(pl: Pipeline, from: string, to: string): PipelineResult {
  return { pipeline: withStages(pl, pl.stages.map((s) => (s.id === to ? { ...s, needs: s.needs.filter((n) => n !== from) } : s))) };
}

export function setNeeds(pl: Pipeline, id: string, needs: string[]): PipelineResult {
  const s = byId(pl, id);
  if (!s) return { pipeline: pl, error: 'That stage is not in the pipeline.' };
  for (const n of needs) {
    if (n === id) return { pipeline: pl, error: 'A stage cannot wait for itself.' };
    if (!byId(pl, n)) return { pipeline: pl, error: `There is no stage called ${n}.` };
    if (dependsOn(pl, n, id)) return { pipeline: pl, error: `${byId(pl, n)!.name} already runs after ${s.name}, so this would make a loop.` };
  }
  return { pipeline: withStages(pl, pl.stages.map((x) => (x.id === id ? { ...x, needs: [...new Set(needs)] } : x))) };
}

export function updateStage(pl: Pipeline, id: string, patch: { name?: string; enabled?: boolean; settings?: Partial<StageSettings> }): PipelineResult {
  const s = byId(pl, id);
  if (!s) return { pipeline: pl, error: 'That stage is not in the pipeline.' };
  const next: Stage = { ...s, name: patch.name ?? s.name, enabled: patch.enabled ?? s.enabled, settings: { ...s.settings, ...patch.settings } };
  // A deploy that was still named after its environment follows a change of environment.
  if (s.kind === 'deploy' && patch.settings?.environment && s.name === defaultName('deploy', s.settings)) next.name = defaultName('deploy', next.settings);
  return { pipeline: withStages(pl, pl.stages.map((x) => (x.id === id ? next : x))) };
}

/** Changes a stage's job id and every reference to it. */
export function renameStageId(pl: Pipeline, id: string, nextId: string): PipelineResult {
  const want = nextId.trim();
  if (want === id) return { pipeline: pl };
  if (!JOB_ID.test(want)) return { pipeline: pl, error: 'A job id starts with a letter or _, and holds only letters, digits, - and _.' };
  if (byId(pl, want)) return { pipeline: pl, error: `Another stage already uses the id ${want}.` };
  const stages = pl.stages.map((s) => ({ ...s, id: s.id === id ? want : s.id, needs: s.needs.map((n) => (n === id ? want : n)) }));
  const positions = { ...pl.positions };
  if (positions[id]) {
    positions[want] = positions[id];
    delete positions[id];
  }
  return { pipeline: { ...withStages(pl, stages), positions }, select: want };
}

/**
 * Reorders two neighbouring stages: they trade places in the graph. Whatever ran
 * before the first now runs before the second, and whatever ran after the
 * second now runs after the first.
 */
export function swapStages(pl: Pipeline, first: string, second: string): PipelineResult {
  const a = byId(pl, first);
  const b = byId(pl, second);
  if (!a || !b) return { pipeline: pl, error: 'Pick two stages.' };
  if (!b.needs.includes(first)) return { pipeline: pl, error: `${b.name} does not run right after ${a.name}.` };
  const sw = (id: string) => (id === first ? second : id === second ? first : id);
  const stages = pl.stages.map((s) => {
    if (s.id === first) return { ...s, needs: [...new Set([second, ...b.needs.filter((n) => n !== first)])] };
    if (s.id === second) return { ...s, needs: [...a.needs] };
    return { ...s, needs: [...new Set(s.needs.map(sw))] };
  });
  const out = withStages(pl, stages);
  // Guard against a loop from shared neighbours; refuse rather than write one.
  if (out.stages.some((s) => dependsOn(out, s.id, s.id))) return { pipeline: pl, error: 'These two stages cannot trade places without making a loop.' };
  const positions = { ...pl.positions };
  const pa = positions[first];
  const pb = positions[second];
  if (pa || pb) {
    if (pb) positions[first] = pb;
    else delete positions[first];
    if (pa) positions[second] = pa;
    else delete positions[second];
  }
  return { pipeline: { ...out, positions } };
}

export function updatePipeline(pl: Pipeline, patch: Partial<Omit<Pipeline, 'stages' | 'environments' | 'version'>>): Pipeline {
  return { ...pl, ...patch };
}

export function updateEnvironment(pl: Pipeline, id: EnvId, patch: Partial<Pick<Environment, 'url'>>): Pipeline {
  return { ...pl, environments: pl.environments.map((e) => (e.id === id ? { ...e, ...patch } : e)) };
}

export function setPositions(pl: Pipeline, positions: Record<string, { x: number; y: number }>): Pipeline {
  return { ...pl, positions: { ...pl.positions, ...positions } };
}

export function resetLayout(pl: Pipeline): Pipeline {
  return { ...pl, positions: {} };
}

/** Environments the pipeline deploys to, in a fixed order. */
export function usedEnvironments(pl: Pipeline): Environment[] {
  const ids = new Set(pl.stages.filter((s) => s.enabled && (s.kind === 'deploy' || s.kind === 'release')).map((s) => s.settings.environment ?? (s.kind === 'release' ? 'production' : 'staging')));
  return pl.environments.filter((e) => ids.has(e.id));
}
