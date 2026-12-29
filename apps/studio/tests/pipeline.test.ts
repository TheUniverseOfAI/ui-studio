/**
 * The Pipeline editor's model: the graph operations, validation, and the
 * GitHub Actions workflows written from the graph. Every generated workflow is
 * parsed back and checked against GitHub's published workflow schema, and
 * against actionlint when it is installed.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { applyPipeline, configFiles, handEdited, packagePatch, patchPackageJson, PIPELINE_PINS, SETUP_PATH, terraformFiles } from '../src/lib/pipeline/files';
import * as M from '../src/lib/pipeline/model';
import type { Pipeline } from '../src/lib/pipeline/types';
import { validatePipeline } from '../src/lib/pipeline/validate';
import { ACTIONS, CLEANUP_PATH, generateWorkflows, mainWorkflow, ROLLBACK_PATH, rollbackWorkflow, WORKFLOW_PATH } from '../src/lib/pipeline/workflow';
import { createProject, sampleProject } from '../src/lib/project';
import { allStacks, defaultStack, type Stack } from '../src/lib/stack';

const schema = JSON.parse(readFileSync(join(__dirname, 'fixtures/github-workflow.schema.json'), 'utf8'));
const ajv = new Ajv({ strict: false, allErrors: true });
const validateSchema = ajv.compile(schema);

const react = defaultStack('react', '18');
const js = defaultStack('js');

type Job = { needs?: string[]; if?: string; environment?: string | { name: string; url?: string }; permissions?: Record<string, string>; steps: { uses?: string; run?: string; name?: string; with?: Record<string, unknown>; env?: Record<string, string>; if?: string }[]; concurrency?: unknown };
type Wf = { name: string; on: Record<string, unknown>; jobs: Record<string, Job>; permissions?: Record<string, string> };

/** Parses YAML and checks it against GitHub's workflow schema. */
function checked(content: string): Wf {
  const wf = parse(content) as Wf;
  const ok = validateSchema(wf);
  if (!ok) throw new Error(`Schema errors:\n${ajv.errorsText(validateSchema.errors, { separator: '\n' })}\n\n${content}`);
  // Every needs entry points at a job in the same file.
  for (const [id, j] of Object.entries(wf.jobs)) for (const n of j.needs ?? []) expect(Object.keys(wf.jobs), `${id} needs ${n}`).toContain(n);
  return wf;
}

const ok = (r: M.PipelineResult) => {
  expect(r.error).toBeUndefined();
  return r.pipeline;
};

/** Every quality slot on, with the settings they need. */
function allOn(stack: Stack, over: Partial<Pipeline> = {}): Pipeline {
  let pl = { ...M.defaultPipeline(stack), ...over };
  pl = ok(M.updateStage(pl, 'sonar', { enabled: true, settings: { projectKey: 'acme_storefront', organization: 'acme' } }));
  pl = ok(M.updateStage(pl, 'e2e', { enabled: true, settings: { browsers: ['chromium', 'firefox'] } }));
  pl = ok(M.updateStage(pl, 'lint', { settings: { prettier: true } }));
  return pl;
}

const stepRuns = (j: Job) => j.steps.map((s) => s.run ?? '').join('\n');
const stepUses = (j: Job) => j.steps.map((s) => s.uses ?? '');

describe('the schema check', () => {
  it('rejects a broken workflow, so passing it means something', () => {
    expect(() => checked('name: x\non: push\njobs:\n  a:\n    steps:\n      - run: echo\n')).toThrow(/Schema errors/);
    expect(() => checked('name: x\non: push\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo\n    needz: [b]\n')).toThrow(/Schema errors/);
  });
});

describe('the default pipeline', () => {
  it('has the plan’s stages, with SonarQube and Playwright held as switched-off slots', () => {
    const pl = M.defaultPipeline(react);
    expect(pl.stages.map((s) => s.kind)).toEqual(['install', 'lint', 'unit', 'sonar', 'e2e', 'build', 'deploy', 'deploy', 'approval', 'release']);
    expect(pl.stages.filter((s) => !s.enabled).map((s) => s.id)).toEqual(['sonar', 'e2e']);
    expect(pl.environments.map((e) => e.id)).toEqual(['preview', 'staging', 'production']);
  });

  it('is valid and writes a schema-valid workflow for every one of the 60 stacks', () => {
    for (const s of allStacks()) {
      const pl = M.defaultPipeline(s);
      expect(validatePipeline(pl, s).filter((p) => p.level === 'error'), JSON.stringify(s)).toEqual([]);
      for (const w of generateWorkflows(pl, s)) checked(w.content);
    }
  });

  it('writes one job per switched-on stage; jobs after an off stage wait for what it waited for', () => {
    const wf = checked(mainWorkflow(M.defaultPipeline(react), react).content);
    expect(Object.keys(wf.jobs)).toEqual(['install', 'lint', 'unit', 'build', 'preview', 'staging', 'approve', 'release']);
    expect(wf.jobs.build.needs).toEqual(['lint', 'unit']);
    expect(wf.jobs.release.needs).toEqual(['approve']);
    expect(wf.on).toHaveProperty('pull_request');
    expect(wf.on).toHaveProperty('push');
    expect(wf.on).toHaveProperty('workflow_dispatch');
    expect(wf.permissions).toEqual({ contents: 'read' });
  });

  it('turning SonarQube and Playwright on is a switch: they slot in with correct jobs', () => {
    const pl = allOn(react);
    const wf = checked(mainWorkflow(pl, react).content);
    expect(Object.keys(wf.jobs)).toEqual(['install', 'lint', 'unit', 'sonar', 'e2e', 'build', 'preview', 'staging', 'approve', 'release']);
    // Unit tests are implied: the SonarQube gate already waits for them.
    expect(wf.jobs.build.needs).toEqual(['lint', 'sonar', 'e2e']);

    const sonar = wf.jobs.sonar;
    expect(sonar.needs).toEqual(['unit']);
    expect(sonar.steps[0]).toEqual({ uses: ACTIONS.checkout, with: { 'fetch-depth': 0 } });
    const scan = sonar.steps.find((s) => s.uses === ACTIONS.sonar)!;
    expect(scan.env).toEqual({ SONAR_TOKEN: '${{ secrets.SONAR_TOKEN }}', SONAR_HOST_URL: 'https://sonarcloud.io' });
    expect(scan.with).toEqual({ args: '-Dsonar.qualitygate.wait=true' });
    expect(stepUses(sonar)).toContain(ACTIONS.download);
    // Coverage flows from the unit tests to the scan.
    expect(stepRuns(wf.jobs.unit)).toContain('--coverage --coverage.reporter=lcov');
    expect(stepUses(wf.jobs.unit)).toContain(ACTIONS.upload);

    const e2e = wf.jobs.e2e;
    expect(stepRuns(e2e)).toContain('npx playwright install --with-deps chromium firefox');
    expect(stepRuns(e2e)).toContain('npx playwright test');
    expect(e2e.steps.find((s) => s.uses === ACTIONS.upload)?.if).toBe('${{ !cancelled() }}');
  });

  it('points SonarQube at your own server when chosen', () => {
    let pl = allOn(react);
    pl = ok(M.updateStage(pl, 'sonar', { settings: { server: 'self-hosted', qualityGate: false } }));
    const scan = checked(mainWorkflow(pl, react).content).jobs.sonar.steps.find((s) => s.uses === ACTIONS.sonar)!;
    expect(scan.env?.SONAR_HOST_URL).toBe('${{ vars.SONAR_HOST_URL }}');
    expect(scan.with).toBeUndefined();
    expect(validatePipeline(pl, react).filter((p) => p.level === 'error')).toEqual([]);
  });
});

describe('the workflow matches the project’s stack', () => {
  it('React runs ESLint and tsc; pure JavaScript runs ESLint only', () => {
    expect(stepRuns(checked(mainWorkflow(M.defaultPipeline(react), react).content).jobs.lint)).toMatch(/npx eslint \.\nnpx tsc --noEmit/);
    const jsLint = stepRuns(checked(mainWorkflow(M.defaultPipeline(js), js).content).jobs.lint);
    expect(jsLint).toContain('npx eslint .');
    expect(jsLint).not.toContain('tsc');
  });

  it('uses the package manager: npm, pnpm or Yarn', () => {
    const jobFor = (pm: Pipeline['packageManager']) => checked(mainWorkflow({ ...M.defaultPipeline(react), packageManager: pm }, react).content).jobs;
    const npm = jobFor('npm');
    expect(npm.install.steps.map((s) => s.uses ?? s.run)).toEqual([ACTIONS.checkout, ACTIONS.setupNode, 'npm ci']);
    expect(npm.install.steps[1].with).toEqual({ 'node-version': '22', cache: 'npm' });
    expect(stepRuns(npm.build)).toContain('npm run build -- --base=./');
    expect(stepRuns(npm.unit)).toContain('npx vitest run --passWithNoTests');

    const pnpm = jobFor('pnpm');
    expect(pnpm.install.steps.map((s) => s.uses ?? s.run)).toEqual([ACTIONS.checkout, ACTIONS.pnpm, ACTIONS.setupNode, 'pnpm install --frozen-lockfile']);
    expect(pnpm.install.steps[2].with?.cache).toBe('pnpm');
    expect(stepRuns(pnpm.lint)).toContain('pnpm exec eslint .');
    expect(stepRuns(pnpm.build)).toContain('pnpm run build --base=./');

    const yarn = jobFor('yarn');
    expect(yarn.install.steps.map((s) => s.uses ?? s.run)).toEqual([ACTIONS.checkout, 'corepack enable', ACTIONS.setupNode, 'yarn install --immutable']);
    expect(configFiles({ ...M.defaultPipeline(react), packageManager: 'yarn' }, react, 'Acme')['.yarnrc.yml']).toContain('nodeLinker: node-modules');
    // Corepack then runs Yarn 4, for which --immutable is the frozen-lockfile flag.
    expect(packagePatch({ ...M.defaultPipeline(react), packageManager: 'yarn' }, react).packageManager).toMatch(/^yarn@4\.\d+\.\d+$/);
    expect(packagePatch(M.defaultPipeline(react), react).packageManager).toBeUndefined();
  });

  it('uses the chosen Node version', () => {
    const wf = checked(mainWorkflow({ ...M.defaultPipeline(react), node: '24' }, react).content);
    expect(wf.jobs.install.steps[1].with?.['node-version']).toBe('24');
  });

  it('adds exactly the scripts and pinned dev packages the enabled stages need', () => {
    const base = packagePatch(M.defaultPipeline(react), react);
    expect(base.scripts).toEqual({ lint: 'eslint .', typecheck: 'tsc --noEmit' });
    expect(Object.keys(base.devDependencies).sort()).toEqual(['@eslint/js', 'eslint', 'eslint-plugin-react-hooks', 'globals', 'typescript-eslint']);
    const jsPatch = packagePatch(M.defaultPipeline(js), js);
    expect(Object.keys(jsPatch.devDependencies).sort()).toEqual(['@eslint/js', 'eslint', 'globals']);
    const full = packagePatch(allOn(react), react);
    expect(full.devDependencies).toMatchObject({ '@playwright/test': PIPELINE_PINS['@playwright/test'], '@axe-core/playwright': PIPELINE_PINS['@axe-core/playwright'], '@vitest/coverage-v8': PIPELINE_PINS['@vitest/coverage-v8'], prettier: PIPELINE_PINS.prettier });
    for (const v of Object.values(full.devDependencies)) expect(v).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('never changes a script or version already in package.json', () => {
    const src = JSON.stringify({ name: 'x', scripts: { lint: 'eslint src' }, dependencies: { eslint: '9.0.0' } });
    const r = patchPackageJson(src, { scripts: { lint: 'eslint .', typecheck: 'tsc --noEmit' }, devDependencies: { eslint: '10.17.0', globals: '17.15.1' } });
    const pkg = JSON.parse(r.content);
    expect(pkg.scripts).toEqual({ lint: 'eslint src', typecheck: 'tsc --noEmit' });
    expect(pkg.devDependencies).toEqual({ globals: '17.15.1' });
    expect(patchPackageJson('{ broken', { scripts: {}, devDependencies: {} }).error).toMatch(/not valid JSON/);
  });

  it('writes ESLint, Playwright and SonarQube config for the stack', () => {
    const r = configFiles(allOn(react), react, 'Acme storefront');
    expect(r['eslint.config.js']).toContain('typescript-eslint');
    expect(r['playwright.config.ts']).toContain("testMatch: '**/*.e2e.ts'");
    expect(r['playwright.config.ts']).toContain("command: 'npm run build && npx vite preview --port 4173 --strictPort'");
    expect(r['playwright.config.ts']).toContain("devices['Desktop Firefox']");
    expect(r['e2e/app.e2e.ts']).toContain('AxeBuilder');
    expect(r['e2e/app.e2e.ts']).toContain('toHaveScreenshot');
    expect(r['sonar-project.properties']).toContain('sonar.projectKey=acme_storefront');
    expect(r['sonar-project.properties']).toContain('sonar.organization=acme');
    expect(r['sonar-project.properties']).toContain('sonar.javascript.lcov.reportPaths=coverage/lcov.info');
    const j = configFiles(allOn(js), js, 'Acme');
    expect(j['eslint.config.js']).not.toContain('typescript-eslint');
    expect(j['playwright.config.js']).toContain("testMatch: '**/*.e2e.js'");
    expect(j['e2e/app.e2e.js']).not.toContain(': string[]');
  });
});

describe('environments, approval and rollback', () => {
  const wf = checked(mainWorkflow(M.defaultPipeline(react), react).content);

  it('deploys previews on pull requests from the same repository, under pr-<number>', () => {
    const j = wf.jobs.preview;
    expect(j.if).toBe("github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository");
    expect(j.environment).toBe('preview');
    expect(j.permissions).toEqual({ contents: 'read', 'id-token': 'write' });
    expect(stepUses(j)).toEqual([ACTIONS.download, ACTIONS.aws, '', '']);
    expect(j.steps[2].env?.PREFIX).toBe('pr-${{ github.event.pull_request.number }}');
    expect(j.steps[1].with).toEqual({ 'role-to-assume': '${{ secrets.AWS_DEPLOY_ROLE_ARN }}', 'aws-region': 'us-east-1' });
  });

  it('deploys staging, waits for approval, then releases to production, all on the main branch', () => {
    const main = "github.event_name != 'pull_request' && github.ref == 'refs/heads/main'";
    expect(wf.jobs.staging.if).toBe(main);
    expect(wf.jobs.approve).toMatchObject({ if: main, environment: 'production-approval', needs: ['staging'] });
    expect(wf.jobs.release).toMatchObject({ if: main, environment: 'production', needs: ['approve'], concurrency: { group: 'production-release', 'cancel-in-progress': false } });
    expect(wf.jobs.release.permissions).toEqual({ contents: 'write', 'id-token': 'write' });
    const run = stepRuns(wf.jobs.release);
    expect(run).toContain('releases/$RELEASE/');
    expect(run).toContain('releases/CURRENT');
    expect(run).toContain('head -n -"$KEEP"');
    expect(run).toContain('gh release create');
  });

  it('puts environment addresses on the deploy jobs', () => {
    let pl = M.updateEnvironment(M.defaultPipeline(react), 'preview', { url: 'https://preview.acme.dev' });
    pl = M.updateEnvironment(pl, 'production', { url: 'https://acme.dev' });
    const w = checked(mainWorkflow(pl, react).content);
    expect(w.jobs.preview.environment).toEqual({ name: 'preview', url: 'https://preview.acme.dev/pr-${{ github.event.pull_request.number }}/' });
    expect(w.jobs.release.environment).toEqual({ name: 'production', url: 'https://acme.dev/' });
  });

  it('writes a rollback workflow you run with one click, and drops it when rollback is off', () => {
    const r = rollbackWorkflow(M.defaultPipeline(react))!;
    expect(r.path).toBe(ROLLBACK_PATH);
    const w = checked(r.content);
    expect(w.on).toHaveProperty('workflow_dispatch.inputs.release');
    expect(w.jobs.rollback.environment).toBe('production');
    expect(stepRuns(w.jobs.rollback)).toContain('releases/CURRENT');
    // The release name you type is only used when it is one of the kept releases.
    expect(stepRuns(w.jobs.rollback)).toContain('grep -qxF -- "$target"');
    expect(w.jobs.rollback.steps[1].env?.REQUESTED).toBe('${{ inputs.release }}');
    expect(rollbackWorkflow({ ...M.defaultPipeline(react), rollback: false })).toBeNull();
  });

  it('removes a pull request’s preview when it closes', () => {
    const files = generateWorkflows(M.defaultPipeline(react), react);
    const c = files.find((f) => f.path === CLEANUP_PATH)!;
    const w = checked(c.content);
    expect(w.on).toEqual({ pull_request: { types: ['closed'], branches: ['main'] } });
    expect(stepRuns(w.jobs['remove-preview'])).toContain('aws s3 rm "s3://$BUCKET/$PREFIX/" --recursive');
    const pl = ok(M.updateStage(M.defaultPipeline(react), 'preview', { settings: { cleanup: false } }));
    expect(generateWorkflows(pl, react).map((f) => f.path)).toEqual([WORKFLOW_PATH, ROLLBACK_PATH]);
  });

  it('writes Terraform only for the environments the pipeline uses', () => {
    const tf = terraformFiles(M.defaultPipeline(react), 'Acme storefront');
    expect(Object.keys(tf).sort()).toEqual(['infra/main.tf', 'infra/outputs.tf', 'infra/variables.tf']);
    expect(tf["infra/main.tf"]).toContain("    preview    = { origin_path = \"\", keep_on_destroy = false }");
    expect(tf['infra/main.tf']).toContain('repo:${var.github_repository}:environment:${each.key}');
    expect(tf['infra/variables.tf']).toContain('default     = "acme-storefront"');
    const noPreview = ok(M.removeStage(M.defaultPipeline(react), 'preview'));
    expect(terraformFiles(noPreview, 'Acme')['infra/main.tf']).not.toMatch(/^\s+preview\s+=/m);
    expect(terraformFiles({ ...M.defaultPipeline(react), terraform: false }, 'Acme')).toEqual({});
  });
});

describe('editing the graph', () => {
  it('adds a stage after the natural one, with a unique job id', () => {
    let pl = M.defaultPipeline(react);
    const r = M.addStage(pl, 'custom');
    expect(r.select).toBe('custom');
    pl = r.pipeline;
    expect(M.byId(pl, 'custom')!.needs).toEqual(['install']);
    pl = ok(M.addStage(pl, 'custom'));
    expect(pl.stages.at(-1)!.id).toBe('custom-2');
    expect(M.addStage(pl, 'build').error).toMatch(/already has a Build stage/);
    const deploy = M.addStage(pl, 'deploy', { settings: { environment: 'preview' } });
    expect(deploy.select).toBe('preview-2');
    expect(M.byId(deploy.pipeline, 'preview-2')!.needs).toEqual(['build']);
  });

  it('removes a stage and joins what came after it to what came before', () => {
    const pl = ok(M.removeStage(M.defaultPipeline(react), 'approve'));
    expect(M.byId(pl, 'release')!.needs).toEqual(['staging']);
    expect(validatePipeline(pl, react).some((p) => /without an approval/.test(p.message))).toBe(true);
  });

  it('adds and removes dependencies, and refuses loops', () => {
    let pl = M.defaultPipeline(react);
    expect(M.connect(pl, 'release', 'install').error).toMatch(/loop/);
    expect(M.connect(pl, 'build', 'build').error).toMatch(/itself/);
    expect(M.connect(pl, 'install', 'lint').error).toMatch(/already runs after/);
    pl = ok(M.connect(pl, 'lint', 'unit'));
    expect(M.byId(pl, 'unit')!.needs).toEqual(['install', 'lint']);
    pl = ok(M.disconnect(pl, 'lint', 'unit'));
    expect(M.byId(pl, 'unit')!.needs).toEqual(['install']);
    expect(M.setNeeds(pl, 'install', ['build']).error).toMatch(/loop/);
  });

  it('reorders two neighbouring stages', () => {
    // Put the approval before staging: approve, then deploy staging, then release.
    const pl = ok(M.swapStages(M.defaultPipeline(react), 'staging', 'approve'));
    expect(M.byId(pl, 'approve')!.needs).toEqual(['build']);
    expect(M.byId(pl, 'staging')!.needs).toEqual(['approve']);
    expect(M.byId(pl, 'release')!.needs).toEqual(['staging']);
    const wf = checked(mainWorkflow(pl, react).content);
    expect(Object.keys(wf.jobs).indexOf('approve')).toBeLessThan(Object.keys(wf.jobs).indexOf('staging'));
    expect(M.swapStages(pl, 'install', 'release').error).toMatch(/does not run right after/);
  });

  it('renames a job id and every reference to it', () => {
    const pl = ok(M.renameStageId(M.defaultPipeline(react), 'build', 'vite-build'));
    expect(M.byId(pl, 'preview')!.needs).toEqual(['vite-build']);
    expect(checked(mainWorkflow(pl, react).content).jobs).toHaveProperty('vite-build');
    expect(M.renameStageId(pl, 'lint', '1bad').error).toMatch(/starts with a letter/);
    expect(M.renameStageId(pl, 'lint', 'unit').error).toMatch(/already uses/);
  });

  it('lays stages out left to right by dependency', async () => {
    const { columns } = await import('../src/lib/pipeline/layout');
    const c = columns(M.defaultPipeline(react));
    expect(c.install).toBe(1);
    expect(c.lint).toBe(2);
    expect(c.build).toBe(4);
    expect(c.release).toBe(7);
  });
});

describe('validation', () => {
  const errors = (pl: Pipeline, s: Stack = react) => validatePipeline(pl, s).filter((p) => p.level === 'error').map((p) => p.message);

  it('finds a stage that would never run', () => {
    // A preview runs on pull requests; putting it after staging (main branch only) means it never runs.
    const pl = ok(M.setNeeds(M.defaultPipeline(react), 'preview', ['staging']));
    expect(errors(pl).join('\n')).toMatch(/Preview deploy runs after Staging deploy, which only runs on the main branch/);
  });

  it('asks for what each stage needs', () => {
    let pl = ok(M.updateStage(M.defaultPipeline(react), 'sonar', { enabled: true }));
    expect(errors(pl)).toEqual(expect.arrayContaining(['The SonarQube gate needs a project key.', 'SonarQube Cloud needs the organization key.']));
    pl = ok(M.updateStage(M.defaultPipeline(react), 'staging', { settings: { environment: 'production' } }));
    expect(errors(pl).join('\n')).toMatch(/Production is deployed by the Release stage/);
    pl = ok(M.removeStage(M.defaultPipeline(react), 'build'));
    expect(errors(pl).join('\n')).toMatch(/no Build stage before it/);
    pl = M.updatePipeline(M.defaultPipeline(react), { triggers: { pullRequest: false, pushMain: false, manual: false, branch: 'main' } });
    expect(errors(pl).join('\n')).toMatch(/Nothing starts the pipeline/);
    expect(errors(M.updateEnvironment(M.defaultPipeline(react), 'staging', { url: 'http://x' })).join('\n')).toMatch(/should start with https/);
  });
});

describe('the pipeline in the project', () => {
  it('writes the workflows, setup notes, config and package.json changes', () => {
    const p = sampleProject();
    const { project, kept } = applyPipeline(p, M.defaultPipeline(p.stack));
    expect(kept).toEqual([]);
    for (const f of [WORKFLOW_PATH, ROLLBACK_PATH, CLEANUP_PATH, SETUP_PATH, 'eslint.config.js', 'infra/main.tf']) expect(project.files, f).toHaveProperty([f]);
    expect(JSON.parse(project.files['package.json']).scripts.lint).toBe('eslint .');
    // The project's own files are untouched.
    for (const [k, v] of Object.entries(p.files)) if (k !== 'package.json') expect(project.files[k]).toBe(v);
    expect(project.files[SETUP_PATH]).toContain('Nothing has been pushed to GitHub or deployed yet');
  });

  it('rewrites the workflow live, keeps a hand-edited one until you replace it', () => {
    const p0 = sampleProject();
    let p = applyPipeline(p0, M.defaultPipeline(p0.stack)).project;
    // A change in the graph shows in the file at once.
    p = applyPipeline(p, { ...p.pipeline!, node: '24' }).project;
    expect(p.files[WORKFLOW_PATH]).toContain('node-version: "24"');
    // A hand edit is kept.
    p = { ...p, files: { ...p.files, [WORKFLOW_PATH]: p.files[WORKFLOW_PATH] + '\n# mine\n' } };
    expect(handEdited(p)).toEqual([WORKFLOW_PATH]);
    const r = applyPipeline(p, { ...p.pipeline!, node: '20' });
    expect(r.kept).toEqual([WORKFLOW_PATH]);
    expect(r.project.files[WORKFLOW_PATH]).toContain('# mine');
    // Replacing it brings the generated file back.
    const back = applyPipeline(r.project, r.project.pipeline!, [WORKFLOW_PATH]).project;
    expect(back.files[WORKFLOW_PATH]).toContain('node-version: "20"');
    expect(handEdited(back)).toEqual([]);
  });

  it('removes a workflow the pipeline no longer writes, and keeps config you changed', () => {
    const p0 = sampleProject();
    let p = applyPipeline(p0, M.defaultPipeline(p0.stack)).project;
    p = { ...p, files: { ...p.files, 'eslint.config.js': '// mine\n' } };
    p = applyPipeline(p, { ...p.pipeline!, rollback: false }).project;
    expect(p.files).not.toHaveProperty([ROLLBACK_PATH]);
    expect(p.files['eslint.config.js']).toBe('// mine\n');
  });

  it('works for a brand-new pure JavaScript project too', () => {
    const p = createProject('Plain site', js);
    const { project } = applyPipeline(p, allOn(js));
    for (const path of [WORKFLOW_PATH, 'playwright.config.js', 'e2e/app.e2e.js', 'sonar-project.properties']) expect(project.files).toHaveProperty([path]);
    checked(project.files[WORKFLOW_PATH]);
  });
});

// actionlint is GitHub Actions' own linter, with shellcheck for run scripts. Run it when it is installed.
const actionlint = [process.env.ACTIONLINT, join(homedir(), 'go/bin/actionlint')].find((p) => p && existsSync(p)) ?? (() => {
  try {
    return execFileSync('which', ['actionlint'], { encoding: 'utf8' }).trim() || null;
  } catch {
    return null;
  }
})();

describe.skipIf(!actionlint)('actionlint', () => {
  it('finds nothing in the workflows for several stacks and settings', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pipeline-lint-'));
    try {
      const variants: [Pipeline, Stack][] = [
        [M.defaultPipeline(react), react],
        [allOn(react), react],
        [allOn(js, { packageManager: 'pnpm' }), js],
        [allOn(react, { packageManager: 'yarn', node: '24' }), react],
        [ok(M.updateStage(allOn(react), 'sonar', { settings: { server: 'self-hosted' } })), react],
        [M.updateEnvironment(M.defaultPipeline(react), 'production', { url: 'https://acme.dev' }), react],
      ];
      const paths: string[] = [];
      variants.forEach(([pl, s], i) => {
        for (const w of generateWorkflows(pl, s)) {
          const path = join(dir, `${i}-${w.path.split('/').pop()}`);
          writeFileSync(path, w.content);
          paths.push(path);
        }
      });
      let out = '';
      try {
        out = execFileSync(actionlint!, ['-color=false', ...paths], { encoding: 'utf8' });
      } catch (err) {
        out = String((err as { stdout?: string }).stdout ?? err);
      }
      expect(out).toBe('');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// hclfmt parses HCL and prints it in canonical format: unchanged output means the Terraform parses and is formatted.
const hclfmt = [process.env.HCLFMT, join(homedir(), 'go/bin/hclfmt')].find((p) => p && existsSync(p));

describe.skipIf(!hclfmt)('Terraform files', () => {
  it('parse and are already formatted', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pipeline-tf-'));
    try {
      for (const pl of [M.defaultPipeline(react), ok(M.removeStage(M.defaultPipeline(react), 'preview'))])
        for (const [path, content] of Object.entries(terraformFiles(pl, 'A very long project name for the bucket limit'))) {
          const file = join(dir, path.split('/').pop()!);
          writeFileSync(file, content);
          expect(execFileSync(hclfmt!, [file], { encoding: 'utf8' }), path).toBe(content);
        }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('the download zip', () => {
  it('is a valid zip that holds the files as written', async () => {
    const { zipFiles } = await import('../src/lib/zip');
    const files = { '.github/workflows/ui-studio.yml': mainWorkflow(M.defaultPipeline(react), react).content, 'docs/pipeline-setup.md': '# Setup ✓\n' };
    const dir = mkdtempSync(join(tmpdir(), 'pipeline-zip-'));
    try {
      const zip = join(dir, 'p.zip');
      writeFileSync(zip, zipFiles(files));
      expect(execFileSync('unzip', ['-t', zip], { encoding: 'utf8' })).toMatch(/No errors detected/);
      expect(execFileSync('unzip', ['-p', zip, 'docs/pipeline-setup.md'], { encoding: 'utf8' })).toBe('# Setup ✓\n');
      expect(execFileSync('unzip', ['-p', zip, '.github/workflows/ui-studio.yml'], { encoding: 'utf8' })).toBe(files['.github/workflows/ui-studio.yml']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
