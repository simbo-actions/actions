import { createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ParsedActionInputs, PullRequestContext, Rule, Violation } from './changesets-policy.types.js';
import { checkPolicy } from './check-policy.js';
import { findExemption } from './check-requirement.js';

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
const INVALID = "---\n'unknown': patch\n---\n\nFix.\n";
const CHANGE_A = { 'packages/a/src/index.ts': 'export const a = 1;\n' };
const A_RELEASED = JSON.stringify({ name: 'a', version: '1.0.1' });

const noContext: PullRequestContext = { defaultBase: '', baseBranch: '', author: '', actor: '', labels: [] };

// A version pull request changes package versions without a changeset, so it
// needs an exemption, as a bot author would have.
const releaseContext: PullRequestContext = { ...noContext, baseBranch: 'main', labels: ['no-release'] };

/**
 * Expects exactly one violation of the rule, with a message that contains the text.
 *
 * @param violations - The violations of the result.
 * @param rule - The expected rule.
 * @param text - Text the message contains.
 */
function expectViolation(violations: Violation[], rule: Rule, text: string): void {
  expect(violations.map(violation => violation.rule)).toEqual([rule]);
  expect(violations[0]?.message).toContain(text);
}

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
    allowChanged: false,
    forbidConsumed: true,
    consumedMatch: 'contents',
    releasedBranches: ['main'],
    failOnViolations: true,
    ...overrides,
  };
}

/**
 * Releases the changesets as `changeset version` does: deletes them in a commit.
 *
 * @param files - The changeset files to delete.
 */
async function release(...files: string[]): Promise<void> {
  await repo.git(['rm', '--quiet', ...files]);
  await repo.git(['commit', '--quiet', '-m', 'release']);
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

describe('checkPolicy', () => {
  it('passes without changes', async () => {
    const result = await checkPolicy(inputs(), noContext);
    expect(result.violations).toEqual([]);
    expect(result.requirement).toEqual({
      required: false,
      satisfied: true,
      reason: 'no-changed-packages',
      packages: [],
      countingFiles: [],
      releasing: false,
    });
  });

  it('passes with an added changeset that releases the changed package', async () => {
    await repo.commit('change a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });
    const result = await checkPolicy(inputs(), noContext);
    expect(result.violations).toEqual([]);
    expect(result.requirement).toMatchObject({
      required: true,
      satisfied: true,
      reason: 'changed-packages',
      countingFiles: ['.changeset/fix-a.md'],
      releasing: true,
    });
  });

  it('reports a missing changeset with the changed packages', async () => {
    await repo.commit('change a', CHANGE_A);
    const { violations } = await checkPolicy(inputs(), noContext);
    expect(violations).toEqual([
      {
        rule: 'missing',
        message: 'A changeset is required, but none was added. Changed packages:\n- a: packages/a/src/index.ts',
      },
    ]);
  });

  it('does not count a changeset of the base that is only changed, unless allowed', async () => {
    await repo.commit('add changeset', { '.changeset/fix-a.md': RELEASING });
    base = await repo.git(['rev-parse', 'HEAD']);
    await repo.commit('change a', { ...CHANGE_A, '.changeset/fix-a.md': `${RELEASING}More.\n` });

    const strict = await checkPolicy(inputs(), noContext);
    expect(strict.status.changed).toEqual(['.changeset/fix-a.md']);
    expectViolation(strict.violations, 'missing', 'only changed do not count');

    expect((await checkPolicy(inputs({ allowChanged: true }), noContext)).violations).toEqual([]);
  });

  it('counts an empty changeset only with "allow-empty"', async () => {
    await repo.commit('change a', { ...CHANGE_A, '.changeset/empty.md': EMPTY });
    expectViolation((await checkPolicy(inputs(), noContext)).violations, 'missing', 'release no package');
    expect((await checkPolicy(inputs({ allowEmpty: true }), noContext)).violations).toEqual([]);
  });

  it('reports invalid changesets, also on the base, and does not count them', async () => {
    await repo.commit('change a', { ...CHANGE_A, '.changeset/broken.md': INVALID });
    const { violations } = await checkPolicy(inputs({ allowEmpty: true }), noContext);
    expect(violations.map(({ rule, file }) => [rule, file])).toEqual([
      ['invalid', '.changeset/broken.md'],
      ['missing', undefined],
    ]);
    expect(violations[1]?.message).toContain('Invalid or consumed changesets do not count: .changeset/broken.md.');
  });

  it('reports a changeset that a release consumed already', async () => {
    await repo.commit('feature a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });
    await repo.git(['branch', 'stacked']);
    await release('.changeset/fix-a.md');
    await repo.git(['branch', 'released']);
    await repo.git(['checkout', '--quiet', 'stacked']);
    await repo.commit('feature b', { 'packages/a/src/b.ts': 'export {};\n' });
    await repo.git(['merge', '--quiet', '--no-edit', 'released']);
    await repo.commit('reintroduce', { '.changeset/fix-a.md': RELEASING });

    const result = await checkPolicy(inputs({ base: 'released' }), noContext);
    expect(result.consumedFiles).toEqual(['.changeset/fix-a.md']);
    expect(result.violations.map(({ rule, file }) => [rule, file])).toEqual([
      ['consumed', '.changeset/fix-a.md'],
      ['missing', undefined],
    ]);

    expect((await checkPolicy(inputs({ base: 'released', forbidConsumed: false }), noContext)).violations).toEqual([]);
  });

  it('reports a consumed changeset of a stacked branch rebased onto the release', async () => {
    await repo.commit('feature a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });
    await release('.changeset/fix-a.md');
    base = await repo.git(['rev-parse', 'HEAD']);
    await repo.commit('feature b, replayed with a', { '.changeset/fix-a.md': RELEASING, 'packages/a/src/b.ts': '' });

    expect((await checkPolicy(inputs(), noContext)).consumedFiles).toEqual(['.changeset/fix-a.md']);
  });

  it('does not report a new changeset that reuses the name of a released one', async () => {
    await repo.commit('feature a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });
    await release('.changeset/fix-a.md');
    base = await repo.git(['rev-parse', 'HEAD']);
    await repo.commit('feature b', { 'packages/a/src/b.ts': '', '.changeset/fix-a.md': `${RELEASING}Another fix.\n` });

    expect((await checkPolicy(inputs(), noContext)).consumedFiles).toEqual([]);
    expect((await checkPolicy(inputs({ consumedMatch: 'path' }), noContext)).consumedFiles).toEqual([
      '.changeset/fix-a.md',
    ]);
  });

  it('does not report a changeset that only the branch itself deleted and added again', async () => {
    await repo.commit('feature a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });
    await repo.git(['rm', '--quiet', '.changeset/fix-a.md']);
    await repo.git(['commit', '--quiet', '-m', 'drop changeset']);
    await repo.commit('add it again', { '.changeset/fix-a.md': RELEASING });

    const result = await checkPolicy(inputs(), noContext);
    expect(result.consumedFiles).toEqual([]);
    expect(result.violations).toEqual([]);
  });

  it('matches consumed changesets by path alone without a base, with "consumed-match: path"', async () => {
    await repo.commit('feature a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });
    await release('.changeset/fix-a.md');
    await repo.commit('reuse the name', { '.changeset/fix-a.md': `${RELEASING}Another fix.\n` });

    expect((await checkPolicy(inputs({ base: '' }), noContext)).consumedFiles).toEqual([]);
    expect((await checkPolicy(inputs({ base: '', consumedMatch: 'path' }), noContext)).consumedFiles).toEqual([
      '.changeset/fix-a.md',
    ]);
  });

  it('checks only validity and consumed changesets without a base', async () => {
    await repo.commit('feature a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });
    await release('.changeset/fix-a.md');
    await repo.commit('reintroduce', { '.changeset/fix-a.md': RELEASING, '.changeset/broken.md': INVALID });

    const result = await checkPolicy(inputs({ base: '' }), noContext);
    expect(result.requirement).toMatchObject({ required: false, reason: 'no-base' });
    expect(result.releasedBranch).toBe('');
    expect(result.violations.map(({ rule, file }) => [rule, file])).toEqual([
      ['invalid', '.changeset/broken.md'],
      ['consumed', '.changeset/fix-a.md'],
    ]);
  });

  it('reports unreleased changesets of a released base branch', async () => {
    await repo.commit('merged before', { '.changeset/previous.md': RELEASING });
    base = await repo.git(['rev-parse', 'HEAD']);
    await repo.commit('change a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });
    const context = { ...noContext, baseBranch: 'main' };

    const result = await checkPolicy(inputs(), context);
    expect(result.releasedBranch).toBe('main');
    expect(result.unreleasedBaseFiles).toEqual(['.changeset/previous.md']);
    expectViolation(result.violations, 'unreleased-base', '"main"');

    expect((await checkPolicy(inputs(), { ...context, baseBranch: 'feat/x' })).violations).toEqual([]);
    expect((await checkPolicy(inputs({ releasedBranches: [] }), context)).violations).toEqual([]);
  });

  it('lets a pull request fix invalid changesets of a released base', async () => {
    await repo.commit('merged before', { '.changeset/broken.md': INVALID });
    base = await repo.git(['rev-parse', 'HEAD']);
    await release('.changeset/broken.md');
    await repo.commit('change a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });

    const result = await checkPolicy(inputs(), { ...noContext, baseBranch: 'main' });
    expect(result.unreleasedBaseFiles).toEqual([]);
    expect(result.baseProblems).toBe(1);
    expect(result.violations).toEqual([]);
  });

  it('lets a pull request release the unreleased changesets of the base', async () => {
    await repo.commit('merged before', { ...CHANGE_A, '.changeset/previous.md': RELEASING });
    base = await repo.git(['rev-parse', 'HEAD']);
    await repo.commit('bump a', { 'packages/a/package.json': A_RELEASED });
    await release('.changeset/previous.md');

    const result = await checkPolicy(inputs(), releaseContext);
    expect(result.unreleasedBaseFiles).toEqual([]);
    expect(result.droppedBaseFiles).toEqual([]);
    expect(result.violations).toEqual([]);
  });

  it('lets a pull request release the unreleased changesets of the base in pre mode', async () => {
    await repo.commit('merged before', { ...CHANGE_A, '.changeset/previous.md': RELEASING });
    base = await repo.git(['rev-parse', 'HEAD']);
    await repo.commit('version in pre mode', {
      'packages/a/package.json': JSON.stringify({ name: 'a', version: '1.0.1-next.0' }),
      '.changeset/pre.json': JSON.stringify({
        mode: 'pre',
        tag: 'next',
        initialVersions: { a: '1.0.0', ignored: '1.0.0' },
        changesets: ['previous'],
      }),
    });

    const result = await checkPolicy(inputs(), releaseContext);
    expect(result.baseProblems).toBe(0);
    expect(result.unreleasedBaseFiles).toEqual([]);
    expect(result.droppedBaseFiles).toEqual([]);
    expect(result.violations).toEqual([]);
  });

  it('reports unreleased changesets of the base that a pull request removes without a release', async () => {
    await repo.commit('merged before', { ...CHANGE_A, '.changeset/previous.md': RELEASING });
    base = await repo.git(['rev-parse', 'HEAD']);
    await release('.changeset/previous.md');

    const result = await checkPolicy(inputs(), { ...noContext, baseBranch: 'main' });
    expect(result.unreleasedBaseFiles).toEqual([]);
    expect(result.droppedBaseFiles).toEqual(['.changeset/previous.md']);
    expectViolation(result.violations, 'unreleased-base', 'removes unreleased changesets');
    expect(result.violations[0]?.file).toBeUndefined();
  });

  it('does not report unreleased changesets of the base whose package the pull request removes', async () => {
    await repo.commit('merged before', { ...CHANGE_A, '.changeset/previous.md': RELEASING });
    base = await repo.git(['rev-parse', 'HEAD']);
    await repo.git(['rm', '--quiet', '-r', 'packages/a', '.changeset/previous.md']);
    await repo.git(['commit', '--quiet', '-m', 'remove a']);

    const result = await checkPolicy(inputs(), releaseContext);
    expect(result.droppedBaseFiles).toEqual([]);
    expect(result.violations).toEqual([]);
  });

  it('takes the base branch from the input "base" if it names one', async () => {
    await repo.commit('merged before', { '.changeset/previous.md': RELEASING });
    await repo.git(['update-ref', 'refs/remotes/origin/release', 'HEAD']);
    await repo.commit('change a', { ...CHANGE_A, '.changeset/fix-a.md': RELEASING });

    const remote = await checkPolicy(inputs({ base: 'refs/remotes/origin/release' }), {
      ...noContext,
      baseBranch: 'main',
    });
    expect(remote.releasedBranch).toBe('');
    const released = await checkPolicy(inputs({ base: 'refs/remotes/origin/release', releasedBranches: ['release'] }), {
      ...noContext,
      baseBranch: 'main',
    });
    expect(released.releasedBranch).toBe('release');
    expect(released.unreleasedBaseFiles).toEqual(['.changeset/previous.md']);

    const push = await checkPolicy(
      inputs({ base: 'refs/remotes/origin/release', releasedBranches: ['release'] }),
      noContext,
    );
    expect(push.releasedBranch).toBe('');
  });

  it('fails instead of passing if a package of a removed changeset of the base has an invalid package.json', async () => {
    await repo.commit('merged before', { ...CHANGE_A, '.changeset/previous.md': RELEASING });
    base = await repo.git(['rev-parse', 'HEAD']);
    await repo.commit('break a', { 'packages/a/package.json': '{' });
    await release('.changeset/previous.md');

    await expect(checkPolicy(inputs(), releaseContext)).rejects.toThrow();
  });

  it('compares with the default base of the event', async () => {
    await repo.git(['branch', 'base', base]);
    await repo.commit('change a', CHANGE_A);
    const result = await checkPolicy(inputs({ base: '' }), { ...noContext, defaultBase: 'base' });
    expect(result.base).toBe('base');
    expect(result.requirement.reason).toBe('changed-packages');
  });

  it('requires a changeset for every change with "always"', async () => {
    await repo.commit('docs', { 'README.md': '# Root\n' });
    expect((await checkPolicy(inputs({ require: 'always' }), noContext)).requirement).toMatchObject({
      required: true,
      satisfied: false,
      reason: 'always',
    });
  });

  it('requires no changeset with "never" or an exemption, without reading the changed packages', async () => {
    await repo.commit('change a', CHANGE_A);
    expect((await checkPolicy(inputs({ require: 'never' }), noContext)).requirement).toMatchObject({
      required: false,
      reason: 'never',
      packages: [],
    });
    const labeled = { ...noContext, labels: ['no-release'] };
    expect((await checkPolicy(inputs({ require: 'always' }), labeled)).requirement).toMatchObject({
      required: false,
      reason: 'exempt-label',
      packages: [],
    });
  });
});

describe('findExemption', () => {
  const exemptions = { exemptAuthors: ['dependabot[bot]'], exemptLabels: ['no-release'] };

  it('exempts an author only if the actor is exempt too', () => {
    const bot = { ...noContext, author: 'dependabot[bot]', actor: 'dependabot[bot]' };
    expect(findExemption(exemptions, bot)).toBe('exempt-author');
    expect(findExemption(exemptions, { ...bot, actor: 'someone' })).toBeUndefined();
    expect(findExemption(exemptions, { ...bot, author: 'someone' })).toBeUndefined();
  });

  it('exempts by author only in pull requests', () => {
    expect(findExemption(exemptions, { ...noContext, actor: 'dependabot[bot]' })).toBeUndefined();
  });

  it('exempts by label', () => {
    expect(findExemption(exemptions, { ...noContext, labels: ['bug', 'no-release'] })).toBe('exempt-label');
  });
});
