import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { info, setOutput, warning } from '@actions/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { main } from './main.js';
import { writeFailureSummary, writeSummary } from './summary.js';

vi.mock('@actions/core', async importOriginal => ({
  ...(await importOriginal<typeof import('@actions/core')>()),
  info: vi.fn(),
  setOutput: vi.fn(),
  warning: vi.fn(),
}));
vi.mock('./summary.js', () => ({ writeSummary: vi.fn(), writeFailureSummary: vi.fn() }));

const CHANGELOG = [
  '# my-package',
  '',
  '## 1.2.3',
  '',
  '### Patch Changes',
  '',
  '- Fix a bug.  ',
  '  More details.',
  '',
  '## 1.2.2',
  '',
  '- Older.',
  '',
].join('\r\n');

/**
 * Returns the outputs the action set.
 *
 * @returns The outputs by name.
 */
function outputs(): Record<string, string> {
  return Object.fromEntries(vi.mocked(setOutput).mock.calls);
}

describe('main', () => {
  let directory: string;
  let file: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    directory = await mkdtemp(join(tmpdir(), 'changelog-section-main-'));
    file = join(directory, 'CHANGELOG.md');
    await writeFile(file, CHANGELOG);
    vi.stubEnv('RUNNER_TEMP', directory);
    vi.stubEnv('INPUT_FILE', file);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  });

  it('sets the outputs and writes the body file', async () => {
    vi.stubEnv('INPUT_VERSION', 'v1.2.3');
    await main();

    const body = '### Patch Changes\n\n- Fix a bug.  \n  More details.';
    const { 'body-file': bodyFile, ...rest } = outputs();
    expect(rest).toEqual({ body, heading: '1.2.3', version: '1.2.3' });
    expect(dirname(dirname(bodyFile))).toBe(directory);
    await expect(readFile(bodyFile, 'utf8')).resolves.toBe(`${body}\n`);
    expect(info).toHaveBeenCalledWith(expect.stringContaining('Found the section of 1.2.3'));
    expect(writeSummary).toHaveBeenCalledWith(expect.objectContaining({ version: '1.2.3', line: 3 }), file);
    expect(writeFailureSummary).not.toHaveBeenCalled();
  });

  it('writes a new body file for every run', async () => {
    vi.stubEnv('INPUT_VERSION', '1.2.2');
    await main();
    await main();
    const paths = vi
      .mocked(setOutput)
      .mock.calls.filter(([name]) => name === 'body-file')
      .map(([, value]) => value as string);
    expect(paths).toHaveLength(2);
    expect(paths[0]).not.toBe(paths[1]);
  });

  it('passes the heading level', async () => {
    vi.stubEnv('INPUT_VERSION', '1.2.3');
    vi.stubEnv('INPUT_HEADING-LEVEL', '3');
    await expect(main()).rejects.toThrow(`${file} has no section for version 1.2.3 at heading level 3.`);
  });

  it('fails without outputs if the section is missing, and reports it', async () => {
    vi.stubEnv('INPUT_VERSION', '2.0.0');
    await expect(main()).rejects.toThrow(
      `${file} has no section for version 2.0.0. Add a heading like "## 2.0.0" with the release notes.`,
    );
    expect(setOutput).not.toHaveBeenCalled();
    expect(writeSummary).not.toHaveBeenCalled();
    expect(writeFailureSummary).toHaveBeenCalledWith(
      `${file} has no section for version 2.0.0. Add a heading like "## 2.0.0" with the release notes.`,
    );
  });

  it('fails without outputs if the changelog cannot be read', async () => {
    vi.stubEnv('INPUT_VERSION', '1.2.3');
    vi.stubEnv('INPUT_FILE', join(directory, 'missing.md'));
    await expect(main()).rejects.toThrow('does not exist or is not a file.');
    expect(setOutput).not.toHaveBeenCalled();
    expect(writeFailureSummary).toHaveBeenCalled();
  });

  it('keeps the original error if the failure summary cannot be written', async () => {
    vi.stubEnv('INPUT_VERSION', '2.0.0');
    vi.mocked(writeFailureSummary).mockRejectedValueOnce(new Error('Unable to access summary file'));
    await expect(main()).rejects.toThrow(`${file} has no section for version 2.0.0.`);
    expect(warning).toHaveBeenCalledWith('Cannot write the job summary: Unable to access summary file');
  });

  it('warns with any value the failure summary rejects with', async () => {
    vi.stubEnv('INPUT_VERSION', '2.0.0');
    vi.mocked(writeFailureSummary).mockRejectedValueOnce('denied');
    await expect(main()).rejects.toThrow(`${file} has no section for version 2.0.0.`);
    expect(warning).toHaveBeenCalledWith('Cannot write the job summary: denied');
  });

  it('fails without outputs, and reports it, if the body file cannot be written', async () => {
    vi.stubEnv('INPUT_VERSION', '1.2.3');
    vi.stubEnv('RUNNER_TEMP', join(directory, 'missing'));
    await expect(main()).rejects.toThrow('ENOENT');
    expect(setOutput).not.toHaveBeenCalled();
    expect(writeFailureSummary).toHaveBeenCalledWith(expect.stringContaining('ENOENT'));
  });

  it('writes an invalid input to the job summary', async () => {
    vi.stubEnv('INPUT_VERSION', '1.2.3');
    vi.stubEnv('INPUT_HEADING-LEVEL', '9');
    await expect(main()).rejects.toThrow('Invalid input "heading-level"');
    expect(setOutput).not.toHaveBeenCalled();
    expect(writeFailureSummary).toHaveBeenCalledWith(expect.stringContaining('Invalid input "heading-level"'));
  });
});
