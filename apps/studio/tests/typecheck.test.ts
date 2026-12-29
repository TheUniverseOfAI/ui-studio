/**
 * The code UI Studio writes must type-check, or the editor would greet you with
 * red squiggles. This compiles every React variant with the real TypeScript
 * compiler against the same package versions the project pins.
 */
import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../src/lib/blocks/registry';
import { createProject, insertSections } from '../src/lib/project';
import { allStacks, describeStack } from '../src/lib/stack';
import { typecheck } from './typecheck-helper';

describe('generated code type-checks', () => {
  const stacks = allStacks().filter((s) => s.type === 'react');
  for (const s of stacks) {
    it(`${describeStack(s)}, ${s.forms}`, () => {
      const p = insertSections(createProject('Acme', s), LIBRARY.flatMap((b) => b.sections)).project;
      expect(typecheck(p.files, s.react === '17')).toEqual([]);
    });
  }
});

// The editor has React's real types plus light declarations for the rest; the code must be clean there too.
describe('generated code is clean in the editor', () => {
  for (const s of allStacks().filter((x) => x.type === 'react')) {
    it(`${describeStack(s)}, ${s.forms}`, () => {
      const p = insertSections(createProject('Acme', s), LIBRARY.flatMap((b) => b.sections)).project;
      expect(typecheck(p.files, s.react === '17', true)).toEqual([]);
    });
  }
});
