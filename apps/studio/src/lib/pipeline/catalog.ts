/** The kinds of stage the palette offers, with their defaults. */
import type { EnvId, StageKind, StageSettings } from './types';

export interface KindInfo {
  kind: StageKind;
  label: string;
  letter: string;
  /** A token color, so nodes follow the light and dark themes. */
  color: string;
  group: 'Build' | 'Checks' | 'Ship' | 'Quality, later phase' | 'Other';
  hint: string;
  /** Only one of these per pipeline. */
  single: boolean;
  /** Starts switched off: a slot held for a later phase. */
  reserved?: boolean;
  defaults: StageSettings;
}

export const KINDS: Record<StageKind, KindInfo> = {
  install: { kind: 'install', label: 'Install and cache', letter: 'I', color: 'var(--gc-llm)', group: 'Build', hint: 'Installs dependencies with the lockfile and caches them for the other stages.', single: true, defaults: {} },
  lint: { kind: 'lint', label: 'Lint and types', letter: 'L', color: 'var(--gc-fn)', group: 'Build', hint: 'ESLint, the TypeScript check and an optional Prettier check.', single: true, defaults: { eslint: true, types: true, prettier: false } },
  build: { kind: 'build', label: 'Build', letter: 'B', color: 'var(--gc-llm)', group: 'Build', hint: 'Vite build. The static files are passed on to the deploy stages.', single: true, defaults: {} },
  unit: { kind: 'unit', label: 'Unit tests', letter: 'T', color: 'var(--gc-tool)', group: 'Checks', hint: 'Vitest. Coverage is added when the SonarQube gate is on.', single: true, defaults: { coverage: false } },
  deploy: { kind: 'deploy', label: 'Deploy', letter: 'D', color: 'var(--gc-ctl)', group: 'Ship', hint: 'Uploads the build to S3 behind CloudFront for one environment.', single: false, defaults: { environment: 'staging', cleanup: true } },
  approval: { kind: 'approval', label: 'Approval', letter: '?', color: 'var(--gc-human)', group: 'Ship', hint: 'Pauses until a reviewer approves, using a protected GitHub environment.', single: false, defaults: { approvalEnvironment: 'production-approval', approvers: 'Team lead' } },
  release: { kind: 'release', label: 'Release', letter: 'R', color: 'var(--gc-ctl)', group: 'Ship', hint: 'Deploys to production, keeps earlier releases and tags the release on GitHub.', single: true, defaults: { environment: 'production', keepReleases: 10, githubRelease: true } },
  sonar: { kind: 'sonar', label: 'SonarQube gate', letter: 'Q', color: 'var(--gc-tool)', group: 'Quality, later phase', hint: 'SonarQube Cloud or your own server, with the quality gate.', single: true, reserved: true, defaults: { server: 'cloud', projectKey: '', organization: '', qualityGate: true } },
  e2e: { kind: 'e2e', label: 'Playwright tests', letter: 'P', color: 'var(--gc-tool)', group: 'Quality, later phase', hint: 'Browser tests on the built app, with optional screenshots and accessibility scans.', single: true, reserved: true, defaults: { browsers: ['chromium'], visual: true, a11y: true, maxDiffRatio: 0.001 } },
  custom: { kind: 'custom', label: 'Custom step', letter: '$', color: 'var(--gc-sub)', group: 'Other', hint: 'Any shell command, with or without the dependencies installed.', single: false, defaults: { run: 'echo "Hello from UI Studio"', installDeps: true } },
};

export const PALETTE_GROUPS: KindInfo['group'][] = ['Build', 'Checks', 'Ship', 'Quality, later phase', 'Other'];

export const ENV_LABEL: Record<EnvId, string> = { preview: 'Preview', staging: 'Staging', production: 'Production' };

/** The name a new stage gets. Deploys are named after their environment. */
export function defaultName(kind: StageKind, settings: StageSettings): string {
  if (kind === 'deploy') return `${ENV_LABEL[settings.environment ?? 'staging']} deploy`;
  if (kind === 'release') return 'Release to production';
  return KINDS[kind].label;
}

/** A short line for the node: what the stage runs. */
export function stageSummary(kind: StageKind, s: StageSettings, isReact: boolean): string {
  switch (kind) {
    case 'install':
      return 'lockfile + cache';
    case 'lint':
      return [s.eslint && 'eslint', s.types && isReact && 'tsc', s.prettier && 'prettier'].filter(Boolean).join(', ') || 'nothing on';
    case 'unit':
      return s.coverage ? 'vitest + coverage' : 'vitest';
    case 'sonar':
      return s.server === 'self-hosted' ? 'own SonarQube server' : 'SonarQube Cloud';
    case 'e2e':
      return ['playwright', s.visual && 'screenshots', s.a11y && 'axe'].filter(Boolean).join(', ');
    case 'build':
      return 'vite build';
    case 'deploy':
      return s.environment === 'preview' ? 'pr-<number> preview' : `S3 + CloudFront`;
    case 'approval':
      return s.approvers ? `${s.approvers} approves` : 'a reviewer approves';
    case 'release':
      return `keeps ${s.keepReleases ?? 10} releases`;
    case 'custom':
      return (s.run ?? '').split('\n')[0].slice(0, 40) || 'no command';
  }
}
