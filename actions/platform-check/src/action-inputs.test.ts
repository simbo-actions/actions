import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseActionInputs } from './action-inputs.js';

/**
 * Sets an action input as environment variable, like the runner does.
 *
 * @param name - The input name.
 * @param value - The input value.
 */
function setInput(name: string, value: string): void {
  vi.stubEnv(`INPUT_${name.toUpperCase()}`, value);
}

describe('parseActionInputs', () => {
  beforeEach(() => {
    setInput('token', 'token');
    vi.stubEnv('GITHUB_REPOSITORY', 'owner/repo');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('applies defaults', () => {
    expect(parseActionInputs()).toEqual({
      workingDirectory: '.',
      config: '',
      token: 'token',
      owner: 'owner',
      repo: 'repo',
      issue: true,
      issueTitle: 'Platform check findings',
      issueAuthor: 'github-actions[bot]',
      issueLabel: '',
      issueNote: '',
      failOnFindings: false,
    });
  });

  it('reads all inputs', () => {
    setInput('working-directory', 'packages/app');
    setInput('config', ' checks/platform.yml ');
    setInput('issue-title', ' Platform targets ');
    setInput('issue-author', 'my-app[bot]');
    setInput('issue-label', ' maintenance ');
    setInput('issue-note', ' See the runbook. ');
    setInput('fail-on-findings', 'TRUE');

    expect(parseActionInputs()).toEqual({
      workingDirectory: 'packages/app',
      config: 'checks/platform.yml',
      token: 'token',
      owner: 'owner',
      repo: 'repo',
      issue: true,
      issueTitle: 'Platform targets',
      issueAuthor: 'my-app[bot]',
      issueLabel: 'maintenance',
      issueNote: 'See the runbook.',
      failOnFindings: true,
    });
  });

  it('needs neither token nor repository without an issue', () => {
    setInput('issue', 'false');
    setInput('token', '');
    vi.stubEnv('GITHUB_REPOSITORY', '');

    expect(parseActionInputs()).toMatchObject({ issue: false, token: '', owner: '', repo: '', issueTitle: '' });
  });

  it('rejects an invalid boolean', () => {
    setInput('issue', 'yes');

    expect(() => parseActionInputs()).toThrow('Invalid input "issue": "yes"');
  });

  it('requires a token for the issue', () => {
    setInput('token', '');

    expect(() => parseActionInputs()).toThrow('Input required and not supplied: token');
  });

  it('rejects an invalid repository', () => {
    vi.stubEnv('GITHUB_REPOSITORY', 'repo');

    expect(() => parseActionInputs()).toThrow('Invalid GITHUB_REPOSITORY "repo"');
  });

  it('uses the default title for a title of only whitespace', () => {
    setInput('issue-title', ' '.repeat(3));

    expect(parseActionInputs().issueTitle).toBe('Platform check findings');
  });

  it('rejects an invalid author', () => {
    setInput('issue-author', 'not a login');

    expect(() => parseActionInputs()).toThrow('Invalid input "issue-author": "not a login"');
  });

  it('rejects a label with a comma', () => {
    setInput('issue-label', 'deps, platform');

    expect(() => parseActionInputs()).toThrow('Invalid input "issue-label": "deps, platform"');
  });

  it('rejects a note that leaves too little room for the report', () => {
    setInput('issue-note', 'x'.repeat(10_001));

    expect(() => parseActionInputs()).toThrow('Invalid input "issue-note": 10001 characters (at most 10000');
  });
});
