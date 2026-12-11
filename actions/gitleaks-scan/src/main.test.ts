import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { info, setOutput, warning } from '@actions/core';
import { GitRepositoryError, isShallowRepository } from '@simbo/git-repository';
import { readEventPayload } from '@simbo/github-actions-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';
import type { ParsedActionInputs, ScanTarget } from './gitleaks-scan.types.js';
import { installGitleaks } from './install-gitleaks.js';
import { main } from './main.js';
import { annotateFindings, parseSarifReport, writeSummary } from './report.js';
import { runGitleaks } from './run-gitleaks.js';
import { resolveScanTarget } from './scan-target.js';

vi.mock('node:fs/promises', async importOriginal => ({
  ...(await importOriginal<typeof import('node:fs/promises')>()),
  readFile: vi.fn(),
  realpath: vi.fn(),
}));
vi.mock('@actions/core', () => ({ info: vi.fn(), setOutput: vi.fn(), warning: vi.fn() }));
vi.mock('./action-inputs.js', () => ({ parseActionInputs: vi.fn() }));
vi.mock('@simbo/git-repository', async importOriginal => ({
  ...(await importOriginal<typeof import('@simbo/git-repository')>()),
  isShallowRepository: vi.fn(),
}));
vi.mock('@simbo/github-actions-utils', async importOriginal => ({
  ...(await importOriginal<typeof import('@simbo/github-actions-utils')>()),
  readEventPayload: vi.fn(),
}));
vi.mock('./install-gitleaks.js', () => ({ installGitleaks: vi.fn() }));
vi.mock('./report.js', async importOriginal => ({
  ...(await importOriginal<typeof import('./report.js')>()),
  annotateFindings: vi.fn(),
  parseSarifReport: vi.fn(),
  writeSummary: vi.fn(),
}));
vi.mock('./run-gitleaks.js', () => ({ runGitleaks: vi.fn() }));
vi.mock('./scan-target.js', async importOriginal => ({
  ...(await importOriginal<typeof import('./scan-target.js')>()),
  resolveScanTarget: vi.fn(),
}));

const inputs: ParsedActionInputs = {
  workingDirectory: '.',
  scope: 'auto',
  logOpts: '',
  config: '',
  baselinePath: '',
  failOnFindings: true,
};
const changes: ScanTarget = { mode: 'git', logOpts: 'a..b', description: 'changes a..b (1 commit)' };
const history: ScanTarget = { mode: 'git', logOpts: '', description: 'history' };
const finding = { rule: 'github-pat', file: 'a.ts', line: 1, commit: 'abc' };

describe('main', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('RUNNER_TEMP', '/runner/temp');
    vi.stubEnv('GITHUB_WORKSPACE', '/workspace');
    vi.mocked(parseActionInputs).mockReturnValue(inputs);
    vi.stubEnv('GITHUB_EVENT_NAME', 'push');
    vi.mocked(readEventPayload).mockResolvedValue({ after: 'b' });
    vi.mocked(resolveScanTarget).mockResolvedValue(changes);
    vi.mocked(installGitleaks).mockResolvedValue('/bin/gitleaks');
    vi.mocked(isShallowRepository).mockResolvedValue(false);
    vi.mocked(runGitleaks).mockResolvedValue(false);
    vi.mocked(readFile).mockResolvedValue('{}');
    vi.mocked(realpath).mockImplementation(async path => join('/real', String(path)));
    vi.mocked(parseSarifReport).mockReturnValue([]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('scans and reports a clean result', async () => {
    await main();
    expect(resolveScanTarget).toHaveBeenCalledWith(inputs, { name: 'push', payload: { after: 'b' } });
    expect(runGitleaks).toHaveBeenCalledWith('/bin/gitleaks', changes, {
      ...inputs,
      reportPath: '/runner/temp/gitleaks.sarif',
    });
    expect(info).toHaveBeenCalledWith('Scanning changes a..b (1 commit) with Gitleaks 8.30.1.');
    expect(readFile).toHaveBeenCalledWith('/runner/temp/gitleaks.sarif', 'utf8');
    expect(annotateFindings).toHaveBeenCalledWith([], {
      workingDirectory: '/real',
      workspace: '/real/workspace',
      failing: true,
    });
    expect(writeSummary).toHaveBeenCalledWith([], {
      scanned: 'changes a..b (1 commit)',
      version: '8.30.1',
      failing: true,
    });
    expect(vi.mocked(setOutput).mock.calls).toEqual([
      ['scanned', 'changes a..b (1 commit)'],
      ['findings', '0'],
      ['sarif-file', '/runner/temp/gitleaks.sarif'],
    ]);
    expect(isShallowRepository).not.toHaveBeenCalled();
    expect(warning).not.toHaveBeenCalled();
  });

  it('fails with findings after reporting them', async () => {
    vi.mocked(runGitleaks).mockResolvedValue(true);
    vi.mocked(parseSarifReport).mockReturnValue([finding]);
    await expect(main()).rejects.toThrow('Gitleaks found 1 potential secret. Revoke real secrets first');
    expect(annotateFindings).toHaveBeenCalledWith([finding], expect.objectContaining({ failing: true }));
    expect(setOutput).toHaveBeenCalledWith('findings', '1');
  });

  it('only warns about findings if "fail-on-findings" is false', async () => {
    vi.mocked(parseActionInputs).mockReturnValue({ ...inputs, failOnFindings: false });
    vi.mocked(runGitleaks).mockResolvedValue(true);
    vi.mocked(parseSarifReport).mockReturnValue([finding, finding]);
    await main();
    expect(annotateFindings).toHaveBeenCalledWith([finding, finding], expect.objectContaining({ failing: false }));
    expect(warning).toHaveBeenCalledWith(
      'Gitleaks found 2 potential secrets; not failing, because "fail-on-findings" is false.',
    );
  });

  it('fails if Gitleaks reports leaks without results', async () => {
    vi.mocked(runGitleaks).mockResolvedValue(true);
    await expect(main()).rejects.toThrow('Gitleaks found 0 potential secrets.');
  });

  it('warns about a shallow clone when scanning the history', async () => {
    vi.mocked(resolveScanTarget).mockResolvedValue(history);
    vi.mocked(isShallowRepository).mockResolvedValue(true);
    await main();
    expect(warning).toHaveBeenCalledWith(expect.stringContaining('shallow clone'));
  });

  it('fails for a shallow check outside of a Git repository', async () => {
    vi.mocked(resolveScanTarget).mockResolvedValue(history);
    vi.mocked(isShallowRepository).mockRejectedValue(
      new GitRepositoryError('no repository', 'no-repository', undefined),
    );
    await expect(main()).rejects.toThrow('"." is not a Git repository. Check it out first, or use the scope "files".');
  });

  it('warns about a shallow clone from the commits of the event', async () => {
    vi.mocked(resolveScanTarget).mockResolvedValue({ ...changes, shallow: true });
    await main();
    expect(warning).toHaveBeenCalledWith(expect.stringContaining('shallow clone'));
    expect(isShallowRepository).not.toHaveBeenCalled();
  });

  it('does not check the repository again for the commits of the event', async () => {
    vi.mocked(resolveScanTarget).mockResolvedValue({ ...history, shallow: false });
    await main();
    expect(warning).not.toHaveBeenCalled();
    expect(isShallowRepository).not.toHaveBeenCalled();
  });

  it('does not check the repository when scanning files', async () => {
    vi.mocked(resolveScanTarget).mockResolvedValue({ mode: 'dir', logOpts: '', description: 'files' });
    await main();
    expect(isShallowRepository).not.toHaveBeenCalled();
  });

  describe('file inputs', () => {
    let directory: string;

    beforeEach(async () => {
      directory = await mkdtemp(join(tmpdir(), 'gitleaks-scan-'));
      await writeFile(join(directory, 'gitleaks.toml'), '');
      await writeFile(join(directory, 'baseline.json'), '[]');
      await mkdir(join(directory, 'config'));
    });

    afterEach(async () => {
      await rm(directory, { recursive: true, force: true });
    });

    it('accepts a readable configuration and baseline', async () => {
      vi.mocked(parseActionInputs).mockReturnValue({
        ...inputs,
        workingDirectory: directory,
        config: 'gitleaks.toml',
        baselinePath: 'baseline.json',
      });
      await main();
      expect(installGitleaks).toHaveBeenCalled();
    });

    it('fails for a missing baseline before installing Gitleaks', async () => {
      vi.mocked(parseActionInputs).mockReturnValue({
        ...inputs,
        workingDirectory: directory,
        baselinePath: 'missing.json',
      });
      await expect(main()).rejects.toThrow(
        `Invalid input "baseline-path": "missing.json" is not a readable file in "${directory}".`,
      );
      expect(installGitleaks).not.toHaveBeenCalled();
    });

    it('fails for a directory as configuration before installing Gitleaks', async () => {
      vi.mocked(parseActionInputs).mockReturnValue({ ...inputs, workingDirectory: directory, config: 'config' });
      await expect(main()).rejects.toThrow(
        `Invalid input "config": "config" is not a readable file in "${directory}".`,
      );
      expect(installGitleaks).not.toHaveBeenCalled();
    });
  });

  it('falls back to the temporary directory and the current directory', async () => {
    vi.stubEnv('RUNNER_TEMP', undefined);
    vi.stubEnv('GITHUB_WORKSPACE', undefined);
    vi.stubEnv('GITHUB_EVENT_NAME', undefined);
    await main();
    expect(vi.mocked(resolveScanTarget).mock.calls[0][1].name).toBe('');
    expect(vi.mocked(runGitleaks).mock.calls[0][2].reportPath).toMatch(/gitleaks\.sarif$/);
    expect(vi.mocked(annotateFindings).mock.calls[0][1].workspace).toBe(join('/real', cwd()));
  });
});
