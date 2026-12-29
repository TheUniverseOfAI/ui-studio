/**
 * The pipeline model. A pipeline is a graph of stages; each stage becomes one
 * GitHub Actions job, and each edge becomes a `needs:` entry. The model is the
 * source of truth: the workflow files are generated from it on every change.
 */

export type StageKind = 'install' | 'lint' | 'unit' | 'sonar' | 'e2e' | 'build' | 'deploy' | 'approval' | 'release' | 'custom';
export type PackageManager = 'npm' | 'pnpm' | 'yarn';
export type NodeVersion = '24' | '22' | '20';
export type Browser = 'chromium' | 'firefox' | 'webkit';
export type EnvId = 'preview' | 'staging' | 'production';
/** When a stage runs: on pull requests, on pushes to the main branch (and manual runs), or both. */
export type RunsOn = 'pr' | 'main';

export interface StageSettings {
  // Lint and types
  eslint?: boolean;
  types?: boolean;
  prettier?: boolean;
  // Unit tests
  coverage?: boolean;
  // SonarQube
  server?: 'cloud' | 'self-hosted';
  projectKey?: string;
  organization?: string;
  qualityGate?: boolean;
  // Playwright
  browsers?: Browser[];
  visual?: boolean;
  a11y?: boolean;
  maxDiffRatio?: number;
  // Deploy, approval and release
  environment?: EnvId;
  approvalEnvironment?: string;
  approvers?: string;
  keepReleases?: number;
  githubRelease?: boolean;
  cleanup?: boolean;
  // Custom step
  run?: string;
  installDeps?: boolean;
}

export interface Stage {
  /** The job id in the workflow: letters, digits, - and _. */
  id: string;
  kind: StageKind;
  name: string;
  /** Ids of the stages this one runs after. */
  needs: string[];
  /** A stage that is off is left out of the workflow; stages after it run after its own needs instead. */
  enabled: boolean;
  settings: StageSettings;
}

export interface Environment {
  id: EnvId;
  name: string;
  /** Public address shown on GitHub deployments. Optional. */
  url: string;
  runsOn: RunsOn;
}

export interface Triggers {
  pullRequest: boolean;
  pushMain: boolean;
  manual: boolean;
  branch: string;
}

export interface Pipeline {
  version: 1;
  name: string;
  triggers: Triggers;
  packageManager: PackageManager;
  node: NodeVersion;
  awsRegion: string;
  /** Write Terraform for the AWS pieces (S3, CloudFront, OIDC roles) into infra/. */
  terraform: boolean;
  /** Write a rollback workflow that restores an earlier production release. */
  rollback: boolean;
  environments: Environment[];
  stages: Stage[];
  /** Where you placed stages on the canvas. Stages you never moved are laid out automatically. */
  positions: Record<string, { x: number; y: number }>;
}

export interface PipelineProblem {
  level: 'error' | 'warning';
  message: string;
  stage?: string;
}

export const TRIGGER_ID = '__trigger';
