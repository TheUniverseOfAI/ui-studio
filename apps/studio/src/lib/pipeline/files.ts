/**
 * Everything the pipeline writes into the project: the workflow files, and the
 * config the workflow's commands need (ESLint, Playwright, SonarQube, Terraform),
 * plus the scripts and dev packages in package.json.
 *
 * Workflow files and the setup notes are regenerated on every change, unless
 * you edited them by hand: then they are kept and the editor offers to replace
 * them. Config files are written only when missing, so your changes stay.
 */
import type { Project } from '../project';
import { isTs, type Stack } from '../stack';
import type { Files } from '../templates';
import { ENV_LABEL } from './catalog';
import { usedEnvironments } from './model';
import type { Pipeline, Stage } from './types';
import { CLEANUP_PATH, ROLLBACK_PATH, WORKFLOW_PATH, coverageOn, generateWorkflows, pmCommands } from './workflow';

/**
 * Exact versions for what the pipeline adds, checked on the npm registry in December 2026.
 * Each is at least a week old: Yarn 4 holds back brand-new releases, and a short wait is a sensible guard anyway.
 */
export const PIPELINE_PINS = {
  eslint: '10.17.0',
  '@eslint/js': '10.0.1',
  globals: '17.15.1',
  'typescript-eslint': '8.77.0',
  'eslint-plugin-react-hooks': '7.1.1',
  prettier: '3.10.3',
  '@playwright/test': '1.66.1',
  '@axe-core/playwright': '4.14.1',
  '@vitest/coverage-v8': '5.1.2',
} as const;

export const SETUP_PATH = 'docs/pipeline-setup.md';
/** Corepack reads this from package.json, so CI runs the same Yarn as you do. */
export const YARN_VERSION = '4.19.0';

const on = (pl: Pipeline, kind: Stage['kind']) => pl.stages.find((s) => s.kind === kind && s.enabled);

export function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'my-app';
}

export interface PackagePatch {
  scripts: Record<string, string>;
  devDependencies: Record<string, string>;
  packageManager?: string;
}

export function packagePatch(pl: Pipeline, stack: Stack): PackagePatch {
  const scripts: Record<string, string> = {};
  const dev: Record<string, string> = {};
  const lint = on(pl, 'lint');
  if (lint?.settings.eslint) {
    scripts.lint = 'eslint .';
    for (const p of ['eslint', '@eslint/js', 'globals'] as const) dev[p] = PIPELINE_PINS[p];
    if (stack.type === 'react') for (const p of isTs(stack) ? (['typescript-eslint', 'eslint-plugin-react-hooks'] as const) : (['eslint-plugin-react-hooks'] as const)) dev[p] = PIPELINE_PINS[p];
  }
  if (lint?.settings.types && isTs(stack)) scripts.typecheck = 'tsc --noEmit';
  if (lint?.settings.prettier) {
    scripts['format:check'] = 'prettier --check .';
    dev.prettier = PIPELINE_PINS.prettier;
  }
  if (coverageOn(pl)) dev['@vitest/coverage-v8'] = PIPELINE_PINS['@vitest/coverage-v8'];
  const e2e = on(pl, 'e2e');
  if (e2e) {
    scripts['test:e2e'] = 'playwright test';
    dev['@playwright/test'] = PIPELINE_PINS['@playwright/test'];
    if (e2e.settings.a11y) dev['@axe-core/playwright'] = PIPELINE_PINS['@axe-core/playwright'];
  }
  return { scripts, devDependencies: dev, ...(pl.packageManager === 'yarn' ? { packageManager: `yarn@${YARN_VERSION}` } : {}) };
}

/** Adds what is missing to package.json; never changes a script or version you set. */
export function patchPackageJson(source: string, patch: PackagePatch): { content: string; changed: boolean; error?: string } {
  let pkg: Record<string, unknown>;
  try {
    pkg = JSON.parse(source);
  } catch {
    return { content: source, changed: false, error: 'package.json is not valid JSON, so the pipeline could not add its scripts and packages.' };
  }
  const scripts = { ...(pkg.scripts as Record<string, string> | undefined) };
  const dev = { ...(pkg.devDependencies as Record<string, string> | undefined) };
  const deps = (pkg.dependencies as Record<string, string> | undefined) ?? {};
  let changed = false;
  for (const [k, v] of Object.entries(patch.scripts))
    if (!(k in scripts)) {
      scripts[k] = v;
      changed = true;
    }
  for (const [k, v] of Object.entries(patch.devDependencies))
    if (!(k in dev) && !(k in deps)) {
      dev[k] = v;
      changed = true;
    }
  const pm = patch.packageManager && !pkg.packageManager ? { packageManager: patch.packageManager } : {};
  if (pm.packageManager) changed = true;
  if (!changed) return { content: source, changed };
  const sorted = Object.fromEntries(Object.entries(dev).sort(([a], [b]) => a.localeCompare(b)));
  return { content: JSON.stringify({ ...pkg, ...pm, scripts, devDependencies: sorted }, null, 2) + '\n', changed };
}

function eslintConfig(stack: Stack): string {
  const ignores = "globalIgnores(['dist', 'coverage', 'playwright-report', 'test-results'])";
  if (stack.type === 'react' && !isTs(stack))
    return [
      "import js from '@eslint/js';",
      "import { defineConfig, globalIgnores } from 'eslint/config';",
      "import reactHooks from 'eslint-plugin-react-hooks';",
      "import globals from 'globals';",
      '',
      '// Written by UI Studio for the Lint stage. Change the rules freely; UI Studio will not overwrite this file.',
      'export default defineConfig([',
      `  ${ignores},`,
      '  {',
      "    files: ['**/*.{js,jsx}'],",
      '    extends: [js.configs.recommended, reactHooks.configs.flat.recommended],',
      '    languageOptions: { ecmaVersion: 2022, sourceType: \'module\', globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },',
      '  },',
      '  {',
      "    files: ['*.config.js', 'e2e/**'],",
      '    languageOptions: { globals: globals.node },',
      '  },',
      ']);',
      '',
    ].join('\n');
  if (stack.type === 'react')
    return [
      "import js from '@eslint/js';",
      "import { defineConfig, globalIgnores } from 'eslint/config';",
      "import reactHooks from 'eslint-plugin-react-hooks';",
      "import globals from 'globals';",
      "import tseslint from 'typescript-eslint';",
      '',
      '// Written by UI Studio for the Lint stage. Change the rules freely; UI Studio will not overwrite this file.',
      'export default defineConfig([',
      `  ${ignores},`,
      '  {',
      "    files: ['**/*.{ts,tsx}'],",
      '    extends: [js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat.recommended],',
      '    languageOptions: { ecmaVersion: 2022, globals: globals.browser },',
      '  },',
      '  {',
      "    files: ['*.config.{js,ts}', 'e2e/**'],",
      '    languageOptions: { globals: globals.node },',
      '  },',
      ']);',
      '',
    ].join('\n');
  return [
    "import js from '@eslint/js';",
    "import { defineConfig, globalIgnores } from 'eslint/config';",
    "import globals from 'globals';",
    '',
    '// Written by UI Studio for the Lint stage. Change the rules freely; UI Studio will not overwrite this file.',
    'export default defineConfig([',
    `  ${ignores},`,
    '  {',
    "    files: ['**/*.js'],",
    '    extends: [js.configs.recommended],',
    "    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: globals.browser },",
    '  },',
    '  {',
    "    files: ['*.config.js', 'e2e/**'],",
    '    languageOptions: { globals: globals.node },',
    '  },',
    ']);',
    '',
  ].join('\n');
}

const DEVICES: Record<string, string> = { chromium: 'Desktop Chrome', firefox: 'Desktop Firefox', webkit: 'Desktop Safari' };

function playwrightConfig(pl: Pipeline, e2e: Stage, ts: boolean): string {
  const pm = pmCommands(pl.packageManager);
  const serve = `${pm.run('build')} && ${pm.exec('vite preview --port 4173 --strictPort')}`;
  const projects = (e2e.settings.browsers?.length ? e2e.settings.browsers : ['chromium']).map((b) => `    { name: '${b}', use: { ...devices['${DEVICES[b]}'] } },`);
  return [
    "import { defineConfig, devices } from '@playwright/test';",
    '',
    '// Written by UI Studio for the Playwright stage. UI Studio will not overwrite this file.',
    'export default defineConfig({',
    "  testDir: 'e2e',",
    '  // *.e2e files, so Vitest leaves them to Playwright.',
    `  testMatch: '**/*.e2e.${ts ? 'ts' : 'js'}',`,
    '  fullyParallel: true,',
    '  forbidOnly: !!process.env.CI,',
    '  retries: process.env.CI ? 2 : 0,',
    "  reporter: process.env.CI ? [['html', { open: 'never' }], ['github']] : 'list',",
    "  use: { baseURL: 'http://localhost:4173', trace: 'on-first-retry' },",
    `  expect: { toHaveScreenshot: { maxDiffPixelRatio: ${e2e.settings.maxDiffRatio ?? 0.001} } },`,
    '  projects: [',
    ...projects,
    '  ],',
    '  webServer: {',
    `    command: '${serve}',`,
    "    url: 'http://localhost:4173',",
    '    reuseExistingServer: !process.env.CI,',
    '    timeout: 120_000,',
    '  },',
    '});',
    '',
  ].join('\n');
}

function playwrightSpec(e2e: Stage, ts: boolean): string {
  const lines = ["import { test, expect } from '@playwright/test';"];
  if (e2e.settings.a11y) lines.push("import AxeBuilder from '@axe-core/playwright';");
  lines.push(
    '',
    '// Written by UI Studio for the Playwright stage. Add your own flows here; UI Studio will not overwrite this file.',
    "test('the home page loads without errors', async ({ page }) => {",
    `  const errors${ts ? ': string[]' : ''} = [];`,
    "  page.on('pageerror', (err) => errors.push(err.message));",
    "  await page.goto('/');",
    "  await expect(page.locator('#root')).not.toBeEmpty();",
    '  expect(errors).toEqual([]);',
    '});',
  );
  if (e2e.settings.visual || e2e.settings.a11y) {
    lines.push('', "for (const theme of ['light', 'dark']) {");
    if (e2e.settings.visual)
      lines.push(
        '  test(`the home page matches the approved screenshot (${theme})`, async ({ page }) => {',
        "    await page.goto('/');",
        "    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);",
        '    await expect(page).toHaveScreenshot(`home-${theme}.png`, { fullPage: true, animations: \'disabled\' });',
        '  });',
      );
    if (e2e.settings.a11y)
      lines.push(
        '  test(`the home page has no accessibility problems (${theme})`, async ({ page }) => {',
        "    await page.goto('/');",
        "    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);",
        "    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();",
        '    expect(results.violations).toEqual([]);',
        '  });',
      );
    lines.push('}');
  }
  lines.push('');
  return lines.join('\n');
}

function sonarProperties(s: Stage, projectName: string, stack: Stack, coverage: boolean): string {
  return [
    '# Written by UI Studio for the SonarQube stage. UI Studio will not overwrite this file.',
    `sonar.projectKey=${s.settings.projectKey || slug(projectName)}`,
    ...(s.settings.server === 'cloud' ? [`sonar.organization=${s.settings.organization || 'your-organization'}`] : []),
    `sonar.projectName=${projectName.replace(/[\r\n]/g, ' ')}`,
    'sonar.sources=src',
    `sonar.exclusions=**/*.test.${isTs(stack) ? '{ts,tsx}' : stack.type === 'react' ? '{js,jsx}' : 'js'},src/api/mock.*`,
    ...(coverage ? ['sonar.javascript.lcov.reportPaths=coverage/lcov.info'] : []),
    '',
  ].join('\n');
}

/** Terraform for the environments the pipeline deploys to: S3 behind CloudFront, and a GitHub OIDC role each. */
export function terraformFiles(pl: Pipeline, projectName: string): Files {
  const envs = usedEnvironments(pl);
  if (!pl.terraform || !envs.length) return {};
  const pad = Math.max(...envs.map((e) => e.name.length));
  const envMap = envs.map((e) => `    ${e.name.padEnd(pad)} = { origin_path = "${e.id === 'preview' ? '' : '/live'}", keep_on_destroy = ${e.id === 'production'} }`).join('\n');
  const main = `# Written by UI Studio for the pipeline's environments. Apply it once, then copy the
# outputs into each GitHub environment (see docs/pipeline-setup.md).
# UI Studio will not overwrite this file.

terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

locals {
  environments = {
${envMap}
  }
}

data "aws_caller_identity" "current" {}

data "aws_cloudfront_cache_policy" "optimized" {
  name = "Managed-CachingOptimized"
}

# GitHub's OIDC identity provider: deploy jobs get short-lived AWS credentials, so no AWS keys live in GitHub.
resource "aws_iam_openid_connect_provider" "github" {
  count          = var.create_oidc_provider ? 1 : 0
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_openid_connect_provider" "github" {
  count = var.create_oidc_provider ? 0 : 1
  url   = "https://token.actions.githubusercontent.com"
}

locals {
  oidc_provider_arn = var.create_oidc_provider ? aws_iam_openid_connect_provider.github[0].arn : data.aws_iam_openid_connect_provider.github[0].arn
}

resource "aws_s3_bucket" "site" {
  for_each      = local.environments
  bucket        = "\${var.project}-\${each.key}-\${data.aws_caller_identity.current.account_id}"
  force_destroy = !each.value.keep_on_destroy
}

resource "aws_s3_bucket_public_access_block" "site" {
  for_each                = local.environments
  bucket                  = aws_s3_bucket.site[each.key].id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_cloudfront_origin_access_control" "site" {
  for_each                          = local.environments
  name                              = "\${var.project}-\${each.key}"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "site" {
  for_each            = local.environments
  enabled             = true
  comment             = "\${var.project} \${each.key}"
  default_root_object = "index.html"
  price_class         = "PriceClass_100"

  origin {
    domain_name              = aws_s3_bucket.site[each.key].bucket_regional_domain_name
    origin_id                = "site"
    origin_path              = each.value.origin_path
    origin_access_control_id = aws_cloudfront_origin_access_control.site[each.key].id
  }

  default_cache_behavior {
    target_origin_id       = "site"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    cache_policy_id        = data.aws_cloudfront_cache_policy.optimized.id
    compress               = true
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}

data "aws_iam_policy_document" "bucket" {
  for_each = local.environments
  statement {
    actions   = ["s3:GetObject"]
    resources = ["\${aws_s3_bucket.site[each.key].arn}/*"]
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site[each.key].arn]
    }
  }
}

resource "aws_s3_bucket_policy" "site" {
  for_each   = local.environments
  bucket     = aws_s3_bucket.site[each.key].id
  policy     = data.aws_iam_policy_document.bucket[each.key].json
  depends_on = [aws_s3_bucket_public_access_block.site]
}

# One deploy role per GitHub environment. Only jobs that run in that environment can take it.
data "aws_iam_policy_document" "trust" {
  for_each = local.environments
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [local.oidc_provider_arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:\${var.github_repository}:environment:\${each.key}"]
    }
  }
}

resource "aws_iam_role" "deploy" {
  for_each           = local.environments
  name               = "\${var.project}-\${each.key}-deploy"
  assume_role_policy = data.aws_iam_policy_document.trust[each.key].json
}

data "aws_iam_policy_document" "deploy" {
  for_each = local.environments
  statement {
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.site[each.key].arn]
  }
  statement {
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["\${aws_s3_bucket.site[each.key].arn}/*"]
  }
  statement {
    actions   = ["cloudfront:CreateInvalidation"]
    resources = [aws_cloudfront_distribution.site[each.key].arn]
  }
}

resource "aws_iam_role_policy" "deploy" {
  for_each = local.environments
  name     = "deploy"
  role     = aws_iam_role.deploy[each.key].id
  policy   = data.aws_iam_policy_document.deploy[each.key].json
}
`;
  const variables = `variable "project" {
  description = "Short name used in bucket, role and distribution names. Bucket names stay under 63 characters with 24 or fewer here."
  type        = string
  default     = "${slug(projectName).slice(0, 24).replace(/-+$/, '')}"
}

variable "aws_region" {
  description = "Region for the buckets and roles. CloudFront is global."
  type        = string
  default     = "${pl.awsRegion}"
}

variable "github_repository" {
  description = "The GitHub repository that may deploy, as owner/name."
  type        = string
}

variable "create_oidc_provider" {
  description = "Set to false if this AWS account already has GitHub's OIDC provider."
  type        = bool
  default     = true
}
`;
  const outputs = `# Copy these into each GitHub environment: the role as the secret AWS_DEPLOY_ROLE_ARN,
# the bucket as the variable S3_BUCKET and the distribution as CLOUDFRONT_DISTRIBUTION_ID.
output "environments" {
  value = {
    for name, _ in local.environments : name => {
      AWS_DEPLOY_ROLE_ARN        = aws_iam_role.deploy[name].arn
      S3_BUCKET                  = aws_s3_bucket.site[name].bucket
      CLOUDFRONT_DISTRIBUTION_ID = aws_cloudfront_distribution.site[name].id
      url                        = "https://\${aws_cloudfront_distribution.site[name].domain_name}"
    }
  }
}
`;
  return { 'infra/main.tf': main, 'infra/variables.tf': variables, 'infra/outputs.tf': outputs };
}

/** What to set up on GitHub and AWS before the workflow can deploy. Shown in the editor and written as docs/pipeline-setup.md. */
export function setupSteps(pl: Pipeline, stack: Stack): { title: string; detail: string }[] {
  const pm = pmCommands(pl.packageManager);
  const steps: { title: string; detail: string }[] = [];
  steps.push({ title: `Commit a lockfile (${pm.lockfile})`, detail: `The workflow installs with \`${pm.install}\`, which needs the lockfile. Run \`${pl.packageManager} install\` once and commit ${pm.lockfile}.${pl.packageManager === 'yarn' ? ` package.json names Yarn ${YARN_VERSION}, so run \`corepack enable\` first.` : ''}` });
  const lint = on(pl, 'lint');
  const e2e = on(pl, 'e2e');
  const extras = [lint?.settings.eslint && 'ESLint', e2e && 'Playwright', coverageOn(pl) && 'Vitest coverage', lint?.settings.prettier && 'Prettier'].filter(Boolean);
  if (extras.length) steps.push({ title: 'Install the added dev packages', detail: `UI Studio added ${extras.join(', ')} to package.json with exact versions. Your next install picks them up and updates the lockfile.` });
  const envs = usedEnvironments(pl);
  if (envs.length) {
    if (pl.terraform)
      steps.push({ title: 'Create the AWS pieces with Terraform', detail: `In infra/, run \`terraform init\` then \`terraform apply -var github_repository=OWNER/REPO\`. It makes a private S3 bucket, a CloudFront distribution and a deploy role for ${envs.map((e) => e.name).join(', ')}.` });
    else steps.push({ title: 'Create the AWS pieces', detail: `For ${envs.map((e) => e.name).join(', ')}: a private S3 bucket, a CloudFront distribution in front of it (origin path /live for staging and production), and an IAM role that GitHub's OIDC provider can take, limited to that GitHub environment.` });
    steps.push({ title: `Add the GitHub environments: ${envs.map((e) => e.name).join(', ')}`, detail: 'In the repository, Settings > Environments. In each, add the secret AWS_DEPLOY_ROLE_ARN and the variables S3_BUCKET and CLOUDFRONT_DISTRIBUTION_ID' + (pl.terraform ? ', from the Terraform outputs.' : '.') + (envs.some((e) => e.id === 'production') ? ' For production, limit deployment branches to ' + pl.triggers.branch + '.' : '') });
  }
  for (const a of pl.stages.filter((s) => s.kind === 'approval' && s.enabled))
    steps.push({ title: `Add the ${a.settings.approvalEnvironment} environment with required reviewers`, detail: `This is the approval gate${a.settings.approvers ? ` (${a.settings.approvers})` : ''}. Settings > Environments > New environment, tick Required reviewers and add who approves. The workflow pauses there until one of them approves.` });
  const sonar = on(pl, 'sonar');
  if (sonar)
    steps.push({
      title: sonar.settings.server === 'cloud' ? 'Connect SonarQube Cloud' : 'Connect your SonarQube server',
      detail: `Add the repository secret SONAR_TOKEN${sonar.settings.server === 'self-hosted' ? ' and the repository variable SONAR_HOST_URL' : ''}. sonar-project.properties holds the project key.`,
    });
  if (e2e?.settings.visual)
    steps.push({ title: 'Make the first screenshots', detail: `Screenshot tests compare against approved images in e2e/. Make them on Linux (for example in the Playwright Docker image) with \`${pm.exec('playwright test --update-snapshots')}\` and commit them.` });
  if (on(pl, 'release') && pl.rollback) steps.push({ title: 'Rolling back', detail: 'Actions > the rollback workflow > Run workflow. Leave the release empty to go back one release, or give a release name from the release list.' });
  if (!isTs(stack) && lint?.settings.types) steps.push({ title: 'No TypeScript check', detail: 'JavaScript projects run ESLint only.' });
  return steps;
}

function setupDoc(pl: Pipeline, stack: Stack, projectName: string): string {
  const steps = setupSteps(pl, stack);
  return [
    `# Pipeline setup for ${projectName}`,
    '',
    'Written by UI Studio from the pipeline graph. The workflow is in .github/workflows/ui-studio.yml.',
    'Nothing has been pushed to GitHub or deployed yet; these are the steps to get it running.',
    '',
    ...steps.map((s, i) => `${i + 1}. **${s.title}.** ${s.detail}`),
    '',
    '## Environments',
    '',
    ...pl.environments.map((e) => `- **${ENV_LABEL[e.id]}** (\`${e.name}\`): ${e.runsOn === 'pr' ? 'each pull request' : `pushes to ${pl.triggers.branch}`}${e.url ? `, ${e.url}` : ''}`),
    '',
  ].join('\n');
}

/** Files regenerated on every change, unless edited by hand. */
export function generatedFiles(pl: Pipeline, stack: Stack, projectName: string): Files {
  const out: Files = {};
  for (const w of generateWorkflows(pl, stack)) out[w.path] = w.content;
  out[SETUP_PATH] = setupDoc(pl, stack, projectName);
  return out;
}

/** Config files written only when missing. */
export function configFiles(pl: Pipeline, stack: Stack, projectName: string): Files {
  const out: Files = {};
  const ts = isTs(stack);
  const lint = on(pl, 'lint');
  if (lint?.settings.eslint) out['eslint.config.js'] = eslintConfig(stack);
  const e2e = on(pl, 'e2e');
  if (e2e) {
    out[`playwright.config.${ts ? 'ts' : 'js'}`] = playwrightConfig(pl, e2e, ts);
    out[`e2e/app.e2e.${ts ? 'ts' : 'js'}`] = playwrightSpec(e2e, ts);
  }
  const sonar = on(pl, 'sonar');
  if (sonar) out['sonar-project.properties'] = sonarProperties(sonar, projectName, stack, coverageOn(pl));
  if (pl.packageManager === 'yarn') out['.yarnrc.yml'] = '# Written by UI Studio: Vite and Playwright expect a node_modules folder.\nnodeLinker: node-modules\n';
  Object.assign(out, terraformFiles(pl, projectName));
  return out;
}

export const MANAGED_PATHS = [WORKFLOW_PATH, ROLLBACK_PATH, CLEANUP_PATH, SETUP_PATH];

/** Paths of generated files you edited by hand; they are kept until you replace them. */
export function handEdited(p: Pick<Project, 'files' | 'pipelineWritten'>): string[] {
  const w = p.pipelineWritten ?? {};
  return Object.keys(w).filter((path) => path in p.files && p.files[path] !== w[path]);
}

export interface ApplyResult {
  project: Project;
  kept: string[];
  error?: string;
}

/**
 * Saves the pipeline into the project and writes its files. `replace` lists
 * hand-edited generated files to overwrite anyway.
 */
export function applyPipeline(p: Project, pl: Pipeline, replace: string[] = []): ApplyResult {
  const files: Files = { ...p.files };
  const written: Record<string, string> = { ...(p.pipelineWritten ?? {}) };
  const kept: string[] = [];
  const next = generatedFiles(pl, p.stack, p.name);
  for (const [path, content] of Object.entries(next)) {
    const current = files[path];
    const ours = current === undefined || current === written[path] || replace.includes(path);
    if (ours) {
      files[path] = content;
      written[path] = content;
    } else kept.push(path);
  }
  // A workflow the pipeline no longer makes (rollback off, no preview) goes, unless you edited it.
  for (const path of Object.keys(written)) {
    if (path in next) continue;
    if (files[path] === written[path]) delete files[path];
    delete written[path];
  }
  for (const [path, content] of Object.entries(configFiles(pl, p.stack, p.name))) if (!(path in files)) files[path] = content;
  let error: string | undefined;
  if (files['package.json'] !== undefined) {
    const r = patchPackageJson(files['package.json'], packagePatch(pl, p.stack));
    if (r.error) error = r.error;
    else if (r.changed) files['package.json'] = r.content;
  }
  return { project: { ...p, pipeline: pl, files, pipelineWritten: written, updatedAt: Date.now() }, kept, error };
}
