export interface Diagnostic {
  severity: 'error' | 'warning';
  source: 'bundle' | 'runtime' | 'types';
  message: string;
  file?: string;
  line?: number;
  column?: number;
}

export interface BundleResult {
  ok: boolean;
  /** Runs the project when executed with window.__usRequire defined. Empty when ok is false. */
  code: string;
  css: string;
  diagnostics: Diagnostic[];
  engine: 'esbuild' | 'sucrase';
  ms: number;
  /** Bare package names the code imports, so the preview can report a missing one clearly. */
  packages: string[];
}

export interface Bundler {
  readonly engine: 'esbuild' | 'sucrase';
  bundle(files: Record<string, string>, entry: string): Promise<BundleResult>;
}
