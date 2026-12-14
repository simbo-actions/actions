import { info, setOutput } from '@actions/core';
import type { ChangesetStatus } from '@simbo/changesets-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';
import type { ParsedActionInputs, PolicyResult } from './changesets-policy.types.js';
import { checkPolicy } from './check-policy.js';
import { main } from './main.js';
import { readPullRequestContext } from './pull-request-context.js';
import { annotateViolations, writeSummary } from './report.js';

vi.mock('@actions/core', () => ({ info: vi.fn(), setOutput: vi.fn() }));
vi.mock('./action-inputs.js', () => ({ parseActionInputs: vi.fn() }));
vi.mock('./check-policy.js', () => ({ checkPolicy: vi.fn() }));
vi.mock('./pull-request-context.js', () => ({ readPullRequestContext: vi.fn() }));
vi.mock('./report.js', async importOriginal => ({
  ...(await importOriginal<typeof import('./report.js')>()),
  annotateViolations: vi.fn(),
  writeSummary: vi.fn(),
}));

const inputs: ParsedActionInputs = {
  workingDirectory: '.',
  base: '',
  require: 'changed-packages',
  exemptAuthors: ['dependabot[bot]'],
  exemptLabels: [],
  allowEmpty: false,
  allowChanged: false,
  forbidConsumed: true,
  consumedMatch: 'contents',
  releasedBranches: ['main'],
  failOnViolations: true,
};

const context = { defaultBase: 'origin/main', baseBranch: 'main', author: 'someone', actor: 'someone', labels: [] };

const status: ChangesetStatus = {
  rootDir: '/repo',
  files: ['.changeset/fix.md', '.changeset/old.md'],
  added: ['.changeset/fix.md'],
  changed: ['.changeset/old.md'],
  problems: [],
  releases: [
    {
      name: 'a',
      dir: 'packages/a',
      type: 'patch',
      oldVersion: '1.0.0',
      newVersion: '1.0.1',
      private: false,
      changesets: [],
    },
  ],
  releasing: true,
  pending: ['.changeset/fix.md', '.changeset/old.md'],
  allPending: ['.changeset/fix.md', '.changeset/old.md'],
};

const passed: PolicyResult = {
  base: 'origin/main',
  status,
  requirement: {
    required: true,
    satisfied: true,
    reason: 'changed-packages',
    packages: [{ name: 'a', files: ['packages/a/index.ts'] }],
    countingFiles: ['.changeset/fix.md'],
    releasing: true,
  },
  consumedChecked: true,
  consumedFiles: [],
  unreleasedBaseFiles: [],
  droppedBaseFiles: [],
  baseProblems: 0,
  releasedBranch: 'main',
  violations: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(parseActionInputs).mockReturnValue(inputs);
  vi.mocked(readPullRequestContext).mockResolvedValue(context);
});

describe('main', () => {
  it('sets all outputs', async () => {
    vi.mocked(checkPolicy).mockResolvedValue(passed);
    await main();
    expect(checkPolicy).toHaveBeenCalledWith(inputs, context);
    expect(vi.mocked(setOutput).mock.calls).toEqual([
      ['passed', 'true'],
      ['violations', '[]'],
      ['valid', 'true'],
      ['required', 'true'],
      ['satisfied', 'true'],
      ['reason', 'changed-packages'],
      ['packages', '["a"]'],
      ['added-files', '[".changeset/fix.md"]'],
      ['changed-files', '[".changeset/old.md"]'],
      ['consumed-checked', 'true'],
      ['consumed-files', '[]'],
      ['releases', '[{"name":"a","type":"patch","oldVersion":"1.0.0","newVersion":"1.0.1"}]'],
      ['unreleased-base-files', '[]'],
      ['dropped-base-files', '[]'],
      ['pending', '[".changeset/fix.md",".changeset/old.md"]'],
    ]);
    expect(info).toHaveBeenCalled();
    expect(annotateViolations).toHaveBeenCalledWith(passed, expect.objectContaining({ failing: true }));
    expect(writeSummary).toHaveBeenCalledWith(passed, true);
  });

  it('fails on violations', async () => {
    vi.mocked(checkPolicy).mockResolvedValue({
      ...passed,
      consumedFiles: ['.changeset/fix.md'],
      violations: [{ rule: 'consumed', message: 'Consumed.', file: '.changeset/fix.md' }],
    });
    await expect(main()).rejects.toThrow('Found 1 violation of the changesets policy.');
    expect(setOutput).toHaveBeenCalledWith('passed', 'false');
    expect(setOutput).toHaveBeenCalledWith('consumed-files', '[".changeset/fix.md"]');
  });

  it('only reports violations if they do not fail the action', async () => {
    vi.mocked(parseActionInputs).mockReturnValue({ ...inputs, failOnViolations: false });
    vi.mocked(checkPolicy).mockResolvedValue({
      ...passed,
      violations: [{ rule: 'unreleased-base', message: 'Unreleased.' }],
    });
    await main();
    expect(annotateViolations).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ failing: false }));
    expect(writeSummary).toHaveBeenCalledWith(expect.anything(), false);
  });
});
