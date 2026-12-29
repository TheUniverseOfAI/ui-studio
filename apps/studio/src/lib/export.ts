/**
 * The project as code you can run anywhere: every file, in one folder, ready
 * for `npm install` and `npm run dev`. Nothing UI Studio adds for its preview
 * goes in; the files are exactly the ones in the code drawer.
 */
import type { Project } from './project';
import { pmOf } from './stack';

export const folderName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-app';

/** Files for the zip, under one folder named after the project. */
export function exportFiles(p: Project): Record<string, string> {
  const dir = folderName(p.name);
  const files: Record<string, string> = { ...p.files };
  const pm = pmOf(p.stack);
  // Projects whose README or .gitignore was deleted by hand still get the basics.
  files['.gitignore'] ??= ['node_modules', 'dist', '.env.local', ''].join('\n');
  files['README.md'] ??= [`# ${p.name}`, '', 'Made with UI Studio.', '', '```sh', `${pm} install`, `${pm === 'npm' ? 'npm run' : pm} dev`, '```', ''].join('\n');
  return Object.fromEntries(
    Object.keys(files)
      .sort()
      .map((k) => [`${dir}/${k}`, files[k]]),
  );
}

/** How to run it, for the export dialog. */
export function runSteps(p: Project): string[] {
  const pm = pmOf(p.stack);
  return [`cd ${folderName(p.name)}`, ...(pm !== 'npm' ? ['corepack enable'] : []), `${pm} install`, `${pm === 'npm' ? 'npm run' : pm} dev`];
}
