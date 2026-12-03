import { info, setOutput, warning } from '@actions/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';
import type { ParsedActionInputs, Requirement } from './changesets-required.types.js';
import { checkRequirement } from './check-requirement.js';
import { main } from './main.js';
import { readPullRequestContext } from './pull-request-context.js';
import { writeSummary } from './report.js';

vi.mock('@actions/core', () => ({ info: vi.fn(), setOutput: vi.fn(), warning: vi.fn() }));
vi.mock('./action-inputs.js', () => ({ parseActionInputs: vi.fn() }));
vi.mock('./check-requirement.js', () => ({ checkRequirement: vi.fn() }));
vi.mock('./pull-request-context.js', () => ({ readPullRequestContext: vi.fn() }));
vi.mock('./report.js', async importOriginal => ({
  ...(await importOriginal<typeof import('./report.js')>()),
  writeSummary: vi.fn(),
}));

const inputs: ParsedActionInputs = {
  workingDirectory: '.',
  base: '',
  require: 'changed-packages',
  exemptAuthors: ['dependabot[bot]'],
  exemptLabels: [],
  allowEmpty: false,
  failOnUnsatisfied: true,
};

const context = { defaultBase: 'abc', author: 'someone', actor: 'someone', labels: [] };

const missing: Requirement = {
  required: true,
  satisfied: false,
  reason: 'changed-packages',
  packages: [{ name: 'a', files: ['packages/a/index.ts'] }],
  addedFiles: [],
  invalidFiles: [],
  releasing: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(parseActionInputs).mockReturnValue(inputs);
  vi.mocked(readPullRequestContext).mockResolvedValue(context);
});

describe('main', () => {
  it('sets all outputs', async () => {
    vi.mocked(checkRequirement).mockResolvedValue({
      ...missing,
      satisfied: true,
      addedFiles: ['.changeset/fix.md'],
      releasing: true,
    });
    await main();
    expect(checkRequirement).toHaveBeenCalledWith(inputs, context);
    expect(vi.mocked(setOutput).mock.calls).toEqual([
      ['required', 'true'],
      ['satisfied', 'true'],
      ['reason', 'changed-packages'],
      ['packages', '["a"]'],
      ['triggering-files', '{"a":["packages/a/index.ts"]}'],
      ['added-files', '[".changeset/fix.md"]'],
    ]);
    expect(info).toHaveBeenCalled();
    expect(writeSummary).toHaveBeenCalledWith(expect.objectContaining({ satisfied: true }), true);
    expect(warning).not.toHaveBeenCalled();
  });

  it('fails if a changeset is missing', async () => {
    vi.mocked(checkRequirement).mockResolvedValue(missing);
    await expect(main()).rejects.toThrow('A changeset is required, but none was added.');
    expect(setOutput).toHaveBeenCalledWith('satisfied', 'false');
  });

  it('only warns if a missing changeset does not fail the action', async () => {
    vi.mocked(parseActionInputs).mockReturnValue({ ...inputs, failOnUnsatisfied: false });
    vi.mocked(checkRequirement).mockResolvedValue(missing);
    await main();
    expect(warning).toHaveBeenCalledWith(expect.stringContaining('- a: packages/a/index.ts'), {
      title: 'Missing Changeset',
    });
  });
});
