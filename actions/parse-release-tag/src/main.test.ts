import { info, setOutput } from '@actions/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { main } from './main.js';
import { writeSummary } from './summary.js';

vi.mock('@actions/core', async importOriginal => ({
  ...(await importOriginal<typeof import('@actions/core')>()),
  info: vi.fn(),
  setOutput: vi.fn(),
}));
vi.mock('./summary.js', () => ({ writeSummary: vi.fn() }));

/**
 * Sets the inputs of the action.
 *
 * @param inputs - The inputs, by name.
 */
function stubInputs(inputs: Record<string, string>): void {
  for (const [name, value] of Object.entries(inputs)) {
    vi.stubEnv(`INPUT_${name.toUpperCase()}`, value);
  }
}

/**
 * Gets the outputs that were set.
 *
 * @returns The outputs, by name.
 */
function outputs(): Record<string, unknown> {
  return Object.fromEntries(vi.mocked(setOutput).mock.calls);
}

describe('main', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('GITHUB_REF_TYPE', 'tag');
    vi.stubEnv('GITHUB_REF_NAME', 'v1.2.3');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('parses the default format and sets every output', async () => {
    stubInputs({ tag: 'v1.2.3' });
    await main();
    expect(outputs()).toEqual({
      tag: 'v1.2.3',
      version: '1.2.3',
      major: '1',
      minor: '2',
      patch: '3',
      prerelease: '',
      'prerelease-id': '',
      'is-prerelease': 'false',
      build: '',
      name: '',
      slug: '',
      dir: '',
    });
    expect(info).toHaveBeenCalledWith('Parsed "v1.2.3" by "v{version}": version 1.2.3.');
    expect(writeSummary).toHaveBeenCalledWith(expect.objectContaining({ tag: 'v1.2.3' }));
  });

  it.each([
    ['{name}/v{version}', '@scope/name/v1.2.3', { name: '@scope/name', slug: 'name', dir: '' }],
    ['{name}/v{version}', 'name/v1.2.3', { name: 'name', slug: 'name', dir: '' }],
    ['{name}/v{version}', '@my.scope/my_name.js/v1.2.3', { name: '@my.scope/my_name.js', slug: 'my_name.js' }],
    ['{name}/v{version}', '@scope/vue/v1.2.3', { name: '@scope/vue', slug: 'vue' }],
    ['{dir}/v{version}', 'my-pkg/v1.2.3', { name: '', slug: '', dir: 'my-pkg' }],
    ['{slug}/v{version}', 'name/v1.2.3', { name: '', slug: 'name', dir: '' }],
    ['{name}@{version}', '@scope/name@1.2.3', { name: '@scope/name', slug: 'name' }],
  ])('parses "%s" from "%s"', async (format, tag, expected) => {
    stubInputs({ tag, 'tag-format': format });
    await main();
    expect(outputs()).toMatchObject({ tag, version: '1.2.3', ...expected });
  });

  it('removes "refs/tags/"', async () => {
    stubInputs({ tag: 'refs/tags/v1.2.3' });
    await main();
    expect(outputs()).toMatchObject({ tag: 'v1.2.3' });
  });

  it('refuses a prerelease by default', async () => {
    stubInputs({ tag: 'v1.2.3-beta.1' });
    await expect(main()).rejects.toThrow('Set "allow-prerelease: true" to accept it.');
    expect(setOutput).not.toHaveBeenCalled();
    expect(writeSummary).not.toHaveBeenCalled();
  });

  it('accepts a prerelease if allowed', async () => {
    stubInputs({ tag: 'v1.2.3-beta.1', 'allow-prerelease': 'true' });
    await main();
    expect(outputs()).toMatchObject({ prerelease: 'beta.1', 'prerelease-id': 'beta', 'is-prerelease': 'true' });
  });

  it('hints at the input "tag" when the workflow runs for a branch', async () => {
    vi.stubEnv('GITHUB_REF_TYPE', 'branch');
    vi.stubEnv('GITHUB_REF_NAME', 'main');
    stubInputs({ tag: 'main' });
    await expect(main()).rejects.toThrow('The workflow runs for the branch "main", not a tag');
  });

  it('works without the variables of the ref', async () => {
    vi.stubEnv('GITHUB_REF_TYPE', undefined);
    vi.stubEnv('GITHUB_REF_NAME', undefined);
    stubInputs({ tag: 'main' });
    await expect(main()).rejects.toThrow(/^Invalid input "tag": "main" does not match the format "v\{version\}"/);
  });

  it('names "tag-format" for an invalid template', async () => {
    stubInputs({ tag: 'v1.2.3', 'tag-format': 'v{major}' });
    await expect(main()).rejects.toThrow(/^Invalid input "tag-format": /);
  });

  it('rejects an invalid "allow-prerelease"', async () => {
    stubInputs({ tag: 'v1.2.3', 'allow-prerelease': 'maybe' });
    await expect(main()).rejects.toThrow('allow-prerelease');
  });
});
