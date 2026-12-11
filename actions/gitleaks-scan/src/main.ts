import { readFile, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { arch, cwd, env, platform } from 'node:process';

import { info, setOutput, warning } from '@actions/core';
import { isReadableFile } from '@simbo/accessible';
import { isShallowRepository } from '@simbo/git-repository';
import { readEventPayload } from '@simbo/github-actions-utils';

import { parseActionInputs } from './action-inputs.js';
import { GITLEAKS_VERSION } from './gitleaks-scan-constants.js';
import { installGitleaks } from './install-gitleaks.js';
import { annotateFindings, parseSarifReport, potentialSecrets, writeSummary } from './report.js';
import { runGitleaks } from './run-gitleaks.js';
import { resolveScanTarget, toRepositoryError } from './scan-target.js';

/**
 * Checks that a file given as input is a readable file.
 *
 * @param input - The input name, for the message.
 * @param workingDirectory - The directory the path is relative to.
 * @param path - The path, or an empty string if the input is not set.
 * @throws {Error} if the input is set and the path is not a readable file.
 */
async function assertFileInput(input: string, workingDirectory: string, path: string): Promise<void> {
  if (path && !(await isReadableFile(join(workingDirectory, path)))) {
    throw new Error(`Invalid input "${input}": "${path}" is not a readable file in "${workingDirectory}".`);
  }
}

/**
 * Checks whether the repository to scan is a shallow clone.
 *
 * @param directory - The repository.
 * @returns `true` if the repository is shallow.
 * @throws {Error} if the directory is not a Git repository.
 */
async function isShallowClone(directory: string): Promise<boolean> {
  try {
    return await isShallowRepository({ cwd: directory });
  } catch (error) {
    throw toRepositoryError(error, directory);
  }
}

/**
 * Main entry point for the gitleaks-scan action.
 *
 * Determines what to scan, installs the pinned Gitleaks binary, runs the
 * scan, and reports every finding as annotation and in the job summary.
 *
 * @throws {Error} if Gitleaks finds potential secrets (unless "fail-on-findings" is false), cannot be installed, or fails.
 */
export async function main(): Promise<void> {
  const inputs = parseActionInputs();
  await assertFileInput('config', inputs.workingDirectory, inputs.config);
  await assertFileInput('baseline-path', inputs.workingDirectory, inputs.baselinePath);

  const event = { name: env.GITHUB_EVENT_NAME ?? '', payload: await readEventPayload(env) };
  const target = await resolveScanTarget(inputs, event);
  const shallow =
    target.mode === 'git' &&
    (target.shallow ?? (target.logOpts === '' && (await isShallowClone(inputs.workingDirectory))));
  if (shallow) {
    warning('The repository is a shallow clone; only its commits are scanned. Check it out with "fetch-depth: 0".');
  }
  setOutput('scanned', target.description);

  const binary = await installGitleaks(platform, arch);
  info(`Scanning ${target.description} with Gitleaks ${GITLEAKS_VERSION}.`);
  const reportPath = join(env.RUNNER_TEMP ?? tmpdir(), 'gitleaks.sarif');
  const leaks = await runGitleaks(binary, target, { ...inputs, reportPath });

  const findings = parseSarifReport(await readFile(reportPath, 'utf8'));
  const failing = inputs.failOnFindings;
  annotateFindings(findings, {
    workingDirectory: await realpath(inputs.workingDirectory),
    workspace: await realpath(env.GITHUB_WORKSPACE ?? cwd()),
    failing,
  });
  await writeSummary(findings, { scanned: target.description, version: GITLEAKS_VERSION, failing });
  setOutput('findings', String(findings.length));
  setOutput('sarif-file', reportPath);

  if (!leaks && findings.length === 0) {
    info('✅ No potential secrets found.');
  } else if (failing) {
    throw new Error(
      `Gitleaks found ${potentialSecrets(findings.length)}. Revoke real secrets first, then remove them; add false positives to .gitleaksignore.`,
    );
  } else {
    warning(`Gitleaks found ${potentialSecrets(findings.length)}; not failing, because "fail-on-findings" is false.`);
  }
}
