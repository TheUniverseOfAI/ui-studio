/**
 * Writes GitHub Actions workflows from the pipeline graph: one job per stage,
 * one `needs:` entry per edge. Stages that are off are left out, and the jobs
 * after them wait for what the stage itself waited for.
 *
 * Deploys go to S3 behind CloudFront with short-lived AWS credentials from
 * GitHub's OIDC token (no AWS keys in GitHub). Production keeps earlier
 * releases in S3 so a second workflow can put one back with one click.
 */
import { Document, isMap, isScalar, type Pair, type Scalar } from 'yaml';
import { describeStack, type Stack } from '../stack';
import { byId, effectiveNeeds, envFor, minimalNeeds, ownRunsOn, topoOrder, usedEnvironments } from './model';
import type { PackageManager, Pipeline, Stage } from './types';

/** Action versions in one place, so a bump is one line. Majors as of December 2026. */
export const ACTIONS = {
  checkout: 'actions/checkout@v6',
  setupNode: 'actions/setup-node@v6',
  pnpm: 'pnpm/action-setup@v6',
  upload: 'actions/upload-artifact@v7',
  download: 'actions/download-artifact@v8',
  aws: 'aws-actions/configure-aws-credentials@v6',
  sonar: 'SonarSource/sonarqube-scan-action@v7',
} as const;
export const PNPM_MAJOR = '12';

export const WORKFLOW_PATH = '.github/workflows/ui-studio.yml';
export const ROLLBACK_PATH = '.github/workflows/ui-studio-rollback.yml';
export const CLEANUP_PATH = '.github/workflows/ui-studio-preview-cleanup.yml';

export interface WorkflowFile {
  path: string;
  title: string;
  content: string;
  /** Job id to its first line in the file, for jumping to a stage's job. */
  jobLines: Record<string, number>;
}

type Obj = Record<string, unknown>;
type Step = Obj;

export interface PmCommands {
  install: string;
  run: (script: string, args?: string) => string;
  exec: (bin: string) => string;
  lockfile: string;
}

export function pmCommands(pm: PackageManager): PmCommands {
  switch (pm) {
    case 'pnpm':
      return { install: 'pnpm install --frozen-lockfile', run: (s, a) => `pnpm run ${s}${a ? ` ${a}` : ''}`, exec: (b) => `pnpm exec ${b}`, lockfile: 'pnpm-lock.yaml' };
    case 'yarn':
      return { install: 'yarn install --immutable', run: (s, a) => `yarn run ${s}${a ? ` ${a}` : ''}`, exec: (b) => `yarn ${b}`, lockfile: 'yarn.lock' };
    default:
      return { install: 'npm ci', run: (s, a) => `npm run ${s}${a ? ` -- ${a}` : ''}`, exec: (b) => `npx ${b}`, lockfile: 'package-lock.json' };
  }
}

const PR = "github.event_name == 'pull_request'";
const SAME_REPO = 'github.event.pull_request.head.repo.full_name == github.repository';
const mainRef = (pl: Pipeline) => `github.event_name != 'pull_request' && github.ref == 'refs/heads/${pl.triggers.branch}'`;
const PR_NUMBER = '${{ github.event.pull_request.number }}';

function setupSteps(pl: Pipeline, opts: { install?: boolean; fullHistory?: boolean } = {}): Step[] {
  const pm = pmCommands(pl.packageManager);
  const steps: Step[] = [{ uses: ACTIONS.checkout, ...(opts.fullHistory ? { with: { 'fetch-depth': 0 } } : {}) }];
  if (opts.install === false) return steps;
  if (pl.packageManager === 'pnpm') steps.push({ uses: ACTIONS.pnpm, with: { version: PNPM_MAJOR } });
  if (pl.packageManager === 'yarn') steps.push({ name: 'Enable Corepack for Yarn', run: 'corepack enable' });
  steps.push({ uses: ACTIONS.setupNode, with: { 'node-version': pl.node, cache: pl.packageManager } });
  steps.push({ name: 'Install dependencies', run: pm.install });
  return steps;
}

const awsStep = (pl: Pipeline): Step => ({
  name: 'Sign in to AWS with OIDC',
  uses: ACTIONS.aws,
  with: { 'role-to-assume': '${{ secrets.AWS_DEPLOY_ROLE_ARN }}', 'aws-region': pl.awsRegion },
});

const downloadDist: Step = { name: 'Get the build', uses: ACTIONS.download, with: { name: 'dist', path: 'dist' } };

/** Two passes so hashed assets cache for a year and HTML is always checked again. */
function syncTo(from: string, to: string, s3ToS3 = false): string {
  const meta = s3ToS3 ? ' --metadata-directive REPLACE' : '';
  return [
    `aws s3 sync ${from} "${to}" --delete --exclude "*.html" --cache-control "public,max-age=31536000,immutable"${meta}`,
    `aws s3 sync ${from} "${to}" --exclude "*" --include "*.html" --cache-control "no-cache"${meta}`,
  ].join('\n');
}

const LIST_RELEASES = `aws s3 ls "s3://$BUCKET/releases/" | awk '$1 == "PRE" { sub("/$", "", $2); print $2 }' | sort`;

function envBlock(pl: Pipeline, envId: Stage['settings']['environment'], suffix = ''): Obj | string {
  const env = envFor(pl, envId);
  const name = env?.name ?? envId ?? 'staging';
  if (!env?.url) return name;
  return { name, url: `${env.url.replace(/\/+$/, '')}${suffix}` };
}

function hasUpstream(pl: Pipeline, s: Stage, kind: Stage['kind'], seen = new Set<string>()): boolean {
  for (const id of effectiveNeeds(pl, s)) {
    if (seen.has(id)) continue;
    seen.add(id);
    const n = byId(pl, id);
    if (!n) continue;
    if (n.kind === kind || hasUpstream(pl, n, kind, seen)) return true;
  }
  return false;
}

/** Coverage is written when asked for, or when an enabled SonarQube gate runs after the unit tests. */
export function coverageOn(pl: Pipeline): boolean {
  const unit = pl.stages.find((s) => s.kind === 'unit' && s.enabled);
  if (!unit) return false;
  const sonar = pl.stages.find((s) => s.kind === 'sonar' && s.enabled);
  return !!unit.settings.coverage || (!!sonar && hasUpstream(pl, sonar, 'unit'));
}

function job(pl: Pipeline, stack: Stack, s: Stage): Obj {
  const pm = pmCommands(pl.packageManager);
  const st = s.settings;
  const j: Obj = { name: s.name };
  const needs = minimalNeeds(pl, s);
  if (needs.length) j.needs = needs;

  // A stage that runs on fewer events than the pipeline gets an `if:`.
  const own = ownRunsOn(pl, s);
  if (s.kind === 'deploy' && st.environment === 'preview') j.if = `${PR} && ${SAME_REPO}`;
  else if (s.kind === 'deploy' || s.kind === 'approval' || s.kind === 'release') j.if = own.has('pr') ? PR : mainRef(pl);
  j['runs-on'] = 'ubuntu-latest';

  let steps: Step[] = [];
  let timeout = 15;
  switch (s.kind) {
    case 'install':
      steps = setupSteps(pl);
      timeout = 10;
      break;
    case 'lint': {
      steps = setupSteps(pl);
      if (st.eslint) steps.push({ name: 'ESLint', run: pm.exec('eslint .') });
      if (st.types && stack.type === 'react') steps.push({ name: 'TypeScript check', run: pm.exec('tsc --noEmit') });
      if (st.prettier) steps.push({ name: 'Prettier check', run: pm.exec('prettier --check .') });
      if (steps.length === setupSteps(pl).length) steps.push({ name: 'Nothing to check', run: 'echo "Every check in this stage is off."' });
      timeout = 10;
      break;
    }
    case 'unit': {
      steps = setupSteps(pl);
      const cov = coverageOn(pl);
      steps.push({ name: 'Vitest', run: pm.exec(`vitest run --passWithNoTests${cov ? ' --coverage --coverage.reporter=lcov --coverage.reporter=text' : ''}`) });
      if (cov) steps.push({ name: 'Keep the coverage report', uses: ACTIONS.upload, with: { name: 'coverage', path: 'coverage/lcov.info', 'if-no-files-found': 'ignore', 'retention-days': 7 } });
      break;
    }
    case 'sonar': {
      steps = setupSteps(pl, { install: false, fullHistory: true });
      if (coverageOn(pl) && hasUpstream(pl, s, 'unit')) steps.push({ name: 'Get the coverage report', uses: ACTIONS.download, with: { name: 'coverage', path: 'coverage' } });
      const scan: Step = {
        name: st.server === 'self-hosted' ? 'SonarQube scan' : 'SonarQube Cloud scan',
        uses: ACTIONS.sonar,
        env: { SONAR_TOKEN: '${{ secrets.SONAR_TOKEN }}', SONAR_HOST_URL: st.server === 'self-hosted' ? '${{ vars.SONAR_HOST_URL }}' : 'https://sonarcloud.io' },
      };
      if (st.qualityGate) scan.with = { args: '-Dsonar.qualitygate.wait=true' };
      steps.push(scan);
      break;
    }
    case 'e2e': {
      steps = setupSteps(pl);
      const browsers = (st.browsers?.length ? st.browsers : ['chromium']).join(' ');
      steps.push({ name: 'Install Playwright browsers', run: pm.exec(`playwright install --with-deps ${browsers}`) });
      steps.push({ name: 'Playwright tests', run: pm.exec('playwright test') });
      steps.push({ name: 'Keep the Playwright report', if: '${{ !cancelled() }}', uses: ACTIONS.upload, with: { name: 'playwright-report', path: 'playwright-report', 'retention-days': 14 } });
      timeout = 30;
      break;
    }
    case 'build':
      steps = setupSteps(pl);
      // A relative base lets the same files run at the site root or under /pr-<number>/.
      steps.push({ name: 'Vite build', run: pm.run('build', '--base=./') });
      steps.push({ name: 'Keep the build', uses: ACTIONS.upload, with: { name: 'dist', path: 'dist', 'if-no-files-found': 'error', 'retention-days': 7 } });
      break;
    case 'deploy': {
      const preview = st.environment === 'preview';
      j.environment = envBlock(pl, st.environment, preview ? `/pr-${PR_NUMBER}/` : '/');
      j.permissions = { contents: 'read', 'id-token': 'write' };
      const env = { BUCKET: '${{ vars.S3_BUCKET }}', PREFIX: preview ? `pr-${PR_NUMBER}` : 'live' };
      steps = [
        downloadDist,
        awsStep(pl),
        { name: 'Upload to S3', env, run: syncTo('dist', 's3://$BUCKET/$PREFIX/') },
        { name: 'Refresh CloudFront', env: { DISTRIBUTION: '${{ vars.CLOUDFRONT_DISTRIBUTION_ID }}', PREFIX: env.PREFIX }, run: `aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths ${preview ? '"/$PREFIX/*"' : '"/*"'}` },
      ];
      break;
    }
    case 'approval':
      j.environment = st.approvalEnvironment || 'production-approval';
      steps = [{ name: 'Record the approval', run: `echo "Approved for release by a reviewer of the ${st.approvalEnvironment || 'production-approval'} environment."` }];
      timeout = 5;
      break;
    case 'release': {
      j.environment = envBlock(pl, st.environment ?? 'production', '/');
      j.permissions = { contents: st.githubRelease ? 'write' : 'read', 'id-token': 'write' };
      j.concurrency = { group: 'production-release', 'cancel-in-progress': false };
      const env = { BUCKET: '${{ vars.S3_BUCKET }}', RELEASE: '${{ steps.name.outputs.release }}' };
      steps = [
        downloadDist,
        awsStep(pl),
        { name: 'Name the release', id: 'name', run: 'echo "release=r$(date -u +%Y%m%d-%H%M%S)-${GITHUB_SHA::7}" >> "$GITHUB_OUTPUT"' },
        { name: 'Keep a copy for rollback', env, run: 'aws s3 sync dist "s3://$BUCKET/releases/$RELEASE/" --delete' },
        { name: 'Make it live', env, run: `${syncTo('dist', 's3://$BUCKET/live/')}\necho "$RELEASE" | aws s3 cp - "s3://$BUCKET/releases/CURRENT"` },
        { name: 'Refresh CloudFront', env: { DISTRIBUTION: '${{ vars.CLOUDFRONT_DISTRIBUTION_ID }}' }, run: 'aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths "/*"' },
        {
          name: `Keep the last ${st.keepReleases ?? 10} releases`,
          env: { BUCKET: env.BUCKET, KEEP: String(st.keepReleases ?? 10) },
          run: `${LIST_RELEASES} | head -n -"$KEEP" | while read -r old; do\n  echo "Removing release $old"\n  aws s3 rm "s3://$BUCKET/releases/$old/" --recursive\ndone`,
        },
      ];
      if (st.githubRelease)
        steps.push({
          name: 'Tag the release on GitHub',
          env: { GH_TOKEN: '${{ github.token }}', GH_REPO: '${{ github.repository }}', RELEASE: env.RELEASE },
          run: 'gh release create "$RELEASE" --target "$GITHUB_SHA" --title "$RELEASE" --notes "Deployed to production by pipeline run $GITHUB_RUN_ID."',
        });
      steps.push({ name: 'Summary', env: { RELEASE: env.RELEASE }, run: 'echo "Released **$RELEASE** to production." >> "$GITHUB_STEP_SUMMARY"' });
      timeout = 20;
      break;
    }
    case 'custom':
      steps = setupSteps(pl, { install: st.installDeps !== false });
      steps.push({ name: s.name, run: st.run?.trim() || 'echo "No command yet"' });
      timeout = 30;
      break;
  }
  j['timeout-minutes'] = timeout;
  j.steps = steps;
  return j;
}

function header(lines: string[]): string {
  return lines.map((l) => ` ${l}`).join('\n');
}

function render(obj: Obj, comment: string[], jobComments: Record<string, string> = {}): { content: string; jobLines: Record<string, number> } {
  const doc = new Document(obj, { aliasDuplicateObjects: false });
  doc.commentBefore = header(comment);
  const jobs = isMap(doc.contents) ? doc.contents.get('jobs', true) : null;
  if (isMap(jobs)) {
    (jobs.items as Pair<Scalar, unknown>[]).forEach((item, i) => {
      if (!isScalar(item.key)) return;
      if (i > 0) item.key.spaceBefore = true;
      const c = jobComments[String(item.key.value)];
      if (c) item.key.commentBefore = ` ${c}`;
    });
  }
  for (const key of ['permissions', 'concurrency', 'jobs']) {
    const pair = isMap(doc.contents) ? (doc.contents.items as Pair<Scalar, unknown>[]).find((p) => isScalar(p.key) && p.key.value === key) : null;
    if (pair && isScalar(pair.key)) pair.key.spaceBefore = true;
  }
  const content = doc.toString({ lineWidth: 0, minContentWidth: 0, nullStr: '' });
  const jobLines: Record<string, number> = {};
  content.split('\n').forEach((line, i) => {
    const m = line.match(/^ {2}([A-Za-z_][A-Za-z0-9_-]*):\s*$/);
    if (m && !(m[1] in jobLines)) jobLines[m[1]] = i + 1;
  });
  return { content, jobLines };
}

const GENERATED = 'Written by UI Studio from the pipeline graph. Change the pipeline in UI Studio;';
const GENERATED_2 = 'edits made here by hand are kept until you choose to replace them.';

export function mainWorkflow(pl: Pipeline, stack: Stack): WorkflowFile {
  const on: Obj = {};
  const branches = [pl.triggers.branch];
  if (pl.triggers.pullRequest) on.pull_request = { branches };
  if (pl.triggers.pushMain) on.push = { branches };
  if (pl.triggers.manual) on.workflow_dispatch = null;
  const jobs: Obj = {};
  const comments: Record<string, string> = {};
  const order = topoOrder(pl).filter((s) => s.enabled);
  order.forEach((s, i) => {
    jobs[s.id] = job(pl, stack, s);
    comments[s.id] = `Stage ${i + 1} of ${order.length}: ${s.name}`;
  });
  const obj: Obj = {
    name: pl.name || 'UI Studio pipeline',
    on,
    permissions: { contents: 'read' },
    concurrency: { group: '${{ github.workflow }}-${{ github.ref }}', 'cancel-in-progress': `\${{ ${PR} }}` },
    jobs,
  };
  const r = render(obj, [GENERATED, GENERATED_2, `Project: ${describeStack(stack)} · ${pl.packageManager} · Node ${pl.node}`], comments);
  return { path: WORKFLOW_PATH, title: 'Workflow', ...r };
}

export function rollbackWorkflow(pl: Pipeline): WorkflowFile | null {
  const release = pl.stages.find((s) => s.kind === 'release' && s.enabled);
  if (!release || !pl.rollback) return null;
  const env = { BUCKET: '${{ vars.S3_BUCKET }}' };
  const pick = [
    'set -euo pipefail',
    `releases=$(${LIST_RELEASES})`,
    'current=$(aws s3 cp "s3://$BUCKET/releases/CURRENT" - 2>/dev/null || true)',
    'if [ -n "$REQUESTED" ]; then',
    '  target="$REQUESTED"',
    'else',
    `  target=$(printf '%s\\n' "$releases" | awk -v cur="$current" '$0 == cur { print prev; exit } { prev = $0 }')`,
    'fi',
    'if [ -z "$target" ] || ! grep -qxF -- "$target" <<< "$releases"; then',
    '  echo "::error::There is no kept release to go back to. Kept releases: $(tr \'\\n\' \' \' <<< "$releases")"',
    '  exit 1',
    'fi',
    'echo "Rolling back from ${current:-unknown} to $target"',
    'echo "release=$target" >> "$GITHUB_OUTPUT"',
  ].join('\n');
  const relEnv = { ...env, RELEASE: '${{ steps.pick.outputs.release }}' };
  const obj: Obj = {
    name: `${pl.name || 'UI Studio pipeline'}: rollback`,
    on: {
      workflow_dispatch: {
        inputs: {
          release: { description: 'Release to put back, such as r20261229-141500-3f9a2c1. Leave empty to go back one release.', required: false, type: 'string', default: '' },
        },
      },
    },
    permissions: { contents: 'read', 'id-token': 'write' },
    concurrency: { group: 'production-release', 'cancel-in-progress': false },
    jobs: {
      rollback: {
        name: 'Roll back production',
        if: `github.ref == 'refs/heads/${pl.triggers.branch}'`,
        'runs-on': 'ubuntu-latest',
        environment: envBlock(pl, release.settings.environment ?? 'production', '/'),
        'timeout-minutes': 15,
        steps: [
          awsStep(pl),
          { name: 'Pick the release', id: 'pick', env: { ...env, REQUESTED: '${{ inputs.release }}' }, run: pick },
          { name: 'Make it live', env: relEnv, run: `${syncTo('"s3://$BUCKET/releases/$RELEASE/"', 's3://$BUCKET/live/', true)}\necho "$RELEASE" | aws s3 cp - "s3://$BUCKET/releases/CURRENT"` },
          { name: 'Refresh CloudFront', env: { DISTRIBUTION: '${{ vars.CLOUDFRONT_DISTRIBUTION_ID }}' }, run: 'aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths "/*"' },
          { name: 'Summary', env: { RELEASE: relEnv.RELEASE }, run: 'echo "Rolled production back to **$RELEASE**." >> "$GITHUB_STEP_SUMMARY"' },
        ],
      },
    },
  };
  const r = render(obj, [GENERATED, GENERATED_2, 'Run it from the Actions tab: choose this workflow, then Run workflow.']);
  return { path: ROLLBACK_PATH, title: 'Rollback', ...r };
}

export function cleanupWorkflow(pl: Pipeline): WorkflowFile | null {
  const preview = pl.stages.find((s) => s.kind === 'deploy' && s.enabled && s.settings.environment === 'preview' && s.settings.cleanup !== false);
  if (!preview || !pl.triggers.pullRequest) return null;
  const obj: Obj = {
    name: `${pl.name || 'UI Studio pipeline'}: remove preview`,
    on: { pull_request: { types: ['closed'], branches: [pl.triggers.branch] } },
    permissions: { contents: 'read', 'id-token': 'write' },
    jobs: {
      'remove-preview': {
        name: 'Remove the preview',
        if: SAME_REPO,
        'runs-on': 'ubuntu-latest',
        environment: envFor(pl, 'preview')?.name ?? 'preview',
        'timeout-minutes': 10,
        steps: [
          awsStep(pl),
          { name: 'Delete the preview files', env: { BUCKET: '${{ vars.S3_BUCKET }}', PREFIX: `pr-${PR_NUMBER}` }, run: 'aws s3 rm "s3://$BUCKET/$PREFIX/" --recursive' },
        ],
      },
    },
  };
  const r = render(obj, [GENERATED, GENERATED_2, 'Removes a pull request’s preview when the pull request closes.']);
  return { path: CLEANUP_PATH, title: 'Preview cleanup', ...r };
}

export function generateWorkflows(pl: Pipeline, stack: Stack): WorkflowFile[] {
  return [mainWorkflow(pl, stack), rollbackWorkflow(pl), cleanupWorkflow(pl)].filter((x): x is WorkflowFile => !!x);
}

export { usedEnvironments };
