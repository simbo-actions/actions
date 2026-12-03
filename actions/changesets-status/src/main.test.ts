import { error, setOutput } from '@actions/core';
import { createGitFixture, type GitFixture } from '@simbo/git-fixture';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';
import { main } from './main.js';
import { writeSummary } from './report.js';

vi.mock('@actions/core', () => ({ error: vi.fn(), info: vi.fn(), setOutput: vi.fn(), warning: vi.fn() }));
vi.mock('./action-inputs.js', () => ({ parseActionInputs: vi.fn() }));
vi.mock('./report.js', async importOriginal => ({
  ...(await importOriginal<typeof import('./report.js')>()),
  writeSummary: vi.fn(),
}));

const CONFIG = JSON.stringify({
  changelog: false,
  commit: false,
  access: 'restricted',
  baseBranch: 'main',
  updateInternalDependencies: 'patch',
  ignore: [],
});

let repo: GitFixture;

/**
 * Returns the outputs of the last run, by name.
 *
 * @returns The outputs.
 */
function outputs(): Record<string, string> {
  return Object.fromEntries(vi.mocked(setOutput).mock.calls.map(([name, value]) => [name, String(value)]));
}

beforeEach(async () => {
  vi.clearAllMocks();
  repo = await createGitFixture({
    files: {
      'package.json': JSON.stringify({ name: 'pkg', version: '1.0.0' }),
      '.changeset/config.json': CONFIG,
      '.changeset/README.md': '# Changesets\n',
    },
  });
  for (const [name, value] of Object.entries(repo.env)) {
    vi.stubEnv(name, value);
  }
  vi.stubEnv('GITHUB_WORKSPACE', repo.dir);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await repo.cleanup();
});

describe('main', () => {
  it('reports no changesets; a README is none', async () => {
    vi.mocked(parseActionInputs).mockReturnValue({
      workingDirectory: repo.dir,
      since: undefined,
      failOnProblems: true,
    });
    await main();
    expect(outputs()).toEqual({
      present: 'false',
      valid: 'true',
      releasing: 'false',
      files: '[]',
      problems: '[]',
      releases: '[]',
      pending: '[]',
    });
    expect(writeSummary).toHaveBeenCalled();
  });

  it('reports a releasing changeset', async () => {
    await repo.write('.changeset/brave-cats.md', "---\n'pkg': minor\n---\n\nAdd a feature.\n");
    vi.mocked(parseActionInputs).mockReturnValue({
      workingDirectory: repo.dir,
      since: undefined,
      failOnProblems: true,
    });
    await main();
    expect(outputs()).toMatchObject({
      present: 'true',
      valid: 'true',
      releasing: 'true',
      files: '[".changeset/brave-cats.md"]',
      releases: '[{"name":"pkg","type":"minor","oldVersion":"1.0.0","newVersion":"1.1.0"}]',
      pending: '[".changeset/brave-cats.md"]',
    });
  });

  it('counts only changesets added since a ref', async () => {
    await repo.commit('add old changeset', { '.changeset/old-cats.md': "---\n'pkg': patch\n---\n\nFix.\n" });
    const base = await repo.git(['rev-parse', 'HEAD']);
    await repo.commit('add new changeset', { '.changeset/new-cats.md': '---\n---\n\nNothing to release.\n' });
    vi.mocked(parseActionInputs).mockReturnValue({ workingDirectory: repo.dir, since: base, failOnProblems: true });
    await main();
    expect(outputs()).toMatchObject({
      present: 'true',
      releasing: 'false',
      files: '[".changeset/new-cats.md"]',
      pending: '[".changeset/new-cats.md"]',
    });
  });

  it('fails and annotates invalid changesets', async () => {
    await repo.write('.changeset/broken.md', "---\n'unknown': patch\n---\n\nFix.\n");
    vi.mocked(parseActionInputs).mockReturnValue({
      workingDirectory: repo.dir,
      since: undefined,
      failOnProblems: true,
    });
    await expect(main()).rejects.toThrow('Found 1 problem with the changesets');
    expect(outputs()).toMatchObject({ present: 'true', valid: 'false', releasing: 'false' });
    expect(error).toHaveBeenCalledWith(expect.stringContaining('unknown'), {
      title: 'Changeset Problem',
      file: '.changeset/broken.md',
    });
  });

  it('annotates relative to the workspace from a directory inside the repository', async () => {
    await repo.write('.changeset/broken.md', '');
    await repo.write('src/index.ts', 'export {};\n');
    vi.mocked(parseActionInputs).mockReturnValue({
      workingDirectory: repo.path('src'),
      since: undefined,
      failOnProblems: true,
    });
    await expect(main()).rejects.toThrow();
    expect(error).toHaveBeenCalledWith(expect.any(String), {
      title: 'Changeset Problem',
      file: '.changeset/broken.md',
    });
  });

  it('only reports invalid changesets if they do not fail the action', async () => {
    await repo.write('.changeset/broken.md', '');
    vi.mocked(parseActionInputs).mockReturnValue({
      workingDirectory: repo.dir,
      since: undefined,
      failOnProblems: false,
    });
    await main();
    expect(outputs()).toMatchObject({ valid: 'false' });
  });

  it('fails for an unknown ref', async () => {
    vi.mocked(parseActionInputs).mockReturnValue({
      workingDirectory: repo.dir,
      since: 'unknown',
      failOnProblems: true,
    });
    await expect(main()).rejects.toThrow();
    expect(setOutput).not.toHaveBeenCalled();
  });
});
