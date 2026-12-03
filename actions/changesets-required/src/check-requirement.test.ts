import { createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ParsedActionInputs, PullRequestContext } from './changesets-required.types.js';
import { checkRequirement, findExemption } from './check-requirement.js';

const CONFIG = JSON.stringify({
  changelog: false,
  commit: false,
  access: 'restricted',
  baseBranch: 'main',
  updateInternalDependencies: 'patch',
  ignore: ['ignored'],
});

const RELEASING = "---\n'a': patch\n---\n\nFix a bug.\n";
const EMPTY = '---\n---\n\nNothing to release.\n';
const IGNORED = "---\n'ignored': patch\n---\n\nFix the tooling.\n";
const NONE = "---\n'a': none\n---\n\nNo release.\n";

const noContext: PullRequestContext = { defaultBase: '', author: '', actor: '', labels: [] };

let repo: GitFixture;
let base: string;

/**
 * Returns the inputs with defaults, for the repository of the test.
 *
 * @param overrides - Inputs to change.
 * @returns The inputs.
 */
function inputs(overrides: Partial<ParsedActionInputs> = {}): ParsedActionInputs {
  return {
    workingDirectory: repo.dir,
    base,
    require: 'changed-packages',
    exemptAuthors: ['dependabot[bot]'],
    exemptLabels: ['no-release'],
    allowEmpty: false,
    failOnUnsatisfied: true,
    ...overrides,
  };
}

beforeEach(async () => {
  repo = await createGitFixture({
    files: {
      'package.json': JSON.stringify({ name: 'root', private: true }),
      'pnpm-workspace.yaml': 'packages:\n  - packages/*\n',
      'packages/a/package.json': JSON.stringify({ name: 'a', version: '1.0.0' }),
      'packages/a/src/index.ts': 'export {};\n',
      'packages/ignored/package.json': JSON.stringify({ name: 'ignored', version: '1.0.0' }),
      '.changeset/config.json': CONFIG,
      '.changeset/README.md': '# Changesets\n',
    },
  });
  base = await repo.git(['rev-parse', 'HEAD']);
  for (const [name, value] of Object.entries(repo.env)) {
    vi.stubEnv(name, value);
  }
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await repo.cleanup();
});

describe('checkRequirement', () => {
  it('requires nothing without changes', async () => {
    expect(await checkRequirement(inputs(), noContext)).toEqual({
      required: false,
      satisfied: true,
      reason: 'no-changed-packages',
      packages: [],
      addedFiles: [],
      invalidFiles: [],
      releasing: false,
    });
  });

  it('requires nothing for root files, dotfiles, and ignored packages', async () => {
    await repo.commit('tooling', {
      'README.md': '# Root\n',
      '.github/workflows/checks.yml': 'on: push\n',
      'packages/ignored/index.ts': 'export {};\n',
    });
    expect(await checkRequirement(inputs(), noContext)).toMatchObject({
      required: false,
      reason: 'no-changed-packages',
    });
  });

  it('requires a changeset for a changed package and names its files', async () => {
    await repo.commit('add to a', { 'packages/a/src/new.ts': 'export {};\n' });
    await repo.write('packages/a/src/index.ts', 'export const a = 1;\n');
    expect(await checkRequirement(inputs(), noContext)).toMatchObject({
      required: true,
      satisfied: false,
      reason: 'changed-packages',
      packages: [{ name: 'a', files: ['packages/a/src/index.ts', 'packages/a/src/new.ts'] }],
    });
  });

  it('is satisfied by an added changeset that releases the package', async () => {
    await repo.commit('change a', {
      'packages/a/src/index.ts': 'export const a = 1;\n',
      '.changeset/fix-a.md': RELEASING,
    });
    expect(await checkRequirement(inputs(), noContext)).toMatchObject({
      required: true,
      satisfied: true,
      addedFiles: ['.changeset/fix-a.md'],
      releasing: true,
    });
  });

  it('does not count a changeset that is already on the base', async () => {
    await repo.commit('add changeset', { '.changeset/fix-a.md': RELEASING });
    base = await repo.git(['rev-parse', 'HEAD']);
    await repo.commit('change a', { 'packages/a/src/index.ts': 'export const a = 1;\n' });
    expect(await checkRequirement(inputs(), noContext)).toMatchObject({ satisfied: false, addedFiles: [] });
  });

  it.each([
    ['an empty changeset', EMPTY],
    ['a changeset of an ignored package', IGNORED],
    ['a changeset with the version type "none"', NONE],
  ])('counts %s only with "allow-empty"', async (_name, contents) => {
    await repo.commit('change a', {
      'packages/a/src/index.ts': 'export const a = 1;\n',
      '.changeset/no-release.md': contents,
    });
    expect(await checkRequirement(inputs(), noContext)).toMatchObject({
      satisfied: false,
      addedFiles: ['.changeset/no-release.md'],
      releasing: false,
    });
    expect(await checkRequirement(inputs({ allowEmpty: true }), noContext)).toMatchObject({ satisfied: true });
  });

  it('does not count invalid changesets', async () => {
    await repo.commit('change a', {
      'packages/a/src/index.ts': 'export const a = 1;\n',
      '.changeset/broken.md': "---\n'unknown': patch\n---\n\nFix.\n",
    });
    expect(await checkRequirement(inputs({ allowEmpty: true }), noContext)).toMatchObject({
      satisfied: false,
      addedFiles: [],
      invalidFiles: ['.changeset/broken.md'],
    });
  });

  it('requires a changeset for every change with "always"', async () => {
    await repo.commit('docs', { 'README.md': '# Root\n' });
    expect(await checkRequirement(inputs({ require: 'always' }), noContext)).toMatchObject({
      required: true,
      satisfied: false,
      reason: 'always',
      packages: [],
    });
  });

  it('exempts a pull request, but still names the changed packages', async () => {
    await repo.commit('change a', { 'packages/a/src/index.ts': 'export const a = 1;\n' });
    const context = { defaultBase: '', author: 'someone', actor: 'someone', labels: ['no-release'] };
    expect(await checkRequirement(inputs({ require: 'always' }), context)).toMatchObject({
      required: false,
      satisfied: true,
      reason: 'exempt-label',
      packages: [{ name: 'a' }],
    });
  });

  it('compares with the default base of the event', async () => {
    await repo.git(['branch', 'base', base]);
    await repo.commit('change a', { 'packages/a/src/index.ts': 'export const a = 1;\n' });
    const context = { ...noContext, defaultBase: 'base' };
    expect(await checkRequirement(inputs({ base: '' }), context)).toMatchObject({ reason: 'changed-packages' });
  });

  it('does not read the changesets if none is required', async () => {
    await repo.commit('add broken changeset', { '.changeset/broken.md': '' });
    expect(await checkRequirement(inputs(), noContext)).toMatchObject({
      required: false,
      invalidFiles: [],
      addedFiles: [],
    });
  });

  it('fails without a base outside pull requests', async () => {
    await expect(checkRequirement(inputs({ base: '' }), noContext)).rejects.toThrow('Input "base" is required');
  });
});

describe('findExemption', () => {
  const exemptions = { exemptAuthors: ['dependabot[bot]'], exemptLabels: ['no-release'] };

  it('exempts an author only if the actor is exempt too', () => {
    const bot = { defaultBase: 'a', author: 'dependabot[bot]', actor: 'dependabot[bot]', labels: [] };
    expect(findExemption(exemptions, bot)).toBe('exempt-author');
    expect(findExemption(exemptions, { ...bot, actor: 'someone' })).toBeUndefined();
    expect(findExemption(exemptions, { ...bot, author: 'someone' })).toBeUndefined();
  });

  it('exempts by author only in pull requests', () => {
    expect(findExemption(exemptions, { ...noContext, actor: 'dependabot[bot]' })).toBeUndefined();
  });

  it('exempts by label', () => {
    expect(findExemption(exemptions, { ...noContext, labels: ['bug', 'no-release'] })).toBe('exempt-label');
    expect(
      findExemption({ ...exemptions, exemptLabels: [] }, { ...noContext, labels: ['no-release'] }),
    ).toBeUndefined();
  });
});
