import type { ChangesetStatus } from '@simbo/changesets-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PolicyResult } from './changesets-policy.types.js';
import { annotateViolations, describeResult, writeSummary } from './report.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), addTable: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw, fake.addTable]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

const annotate = vi.hoisted(() => vi.fn<(annotations: unknown[], options: { title: string }) => void>());

vi.mock('@actions/core', () => ({ summary }));
vi.mock('@simbo/github-actions-report', async importOriginal => ({
  ...(await importOriginal<typeof import('@simbo/github-actions-report')>()),
  annotate,
}));

const status: ChangesetStatus = {
  rootDir: '/repo',
  files: ['.changeset/fix.md'],
  added: ['.changeset/fix.md'],
  changed: [],
  problems: [],
  releases: [],
  releasing: true,
  pending: ['.changeset/fix.md'],
  allPending: ['.changeset/fix.md'],
};

const passed: PolicyResult = {
  base: 'origin/main',
  status,
  requirement: {
    required: true,
    satisfied: true,
    reason: 'changed-packages',
    packages: [{ name: '<a>', files: ['a/<1>.ts', 'a/2.ts'] }],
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

const violated: PolicyResult = {
  ...passed,
  status: { ...status, added: ['.changeset/old.md'], changed: ['.changeset/<x>.md'] },
  requirement: { ...passed.requirement, satisfied: false, countingFiles: [], releasing: false },
  consumedFiles: ['.changeset/old.md'],
  unreleasedBaseFiles: ['.changeset/previous.md'],
  droppedBaseFiles: ['.changeset/dropped.md'],
  violations: [
    { rule: 'invalid', message: 'Broken <yaml>.', file: '.changeset/<x>.md' },
    { rule: 'invalid', message: 'Invalid config.' },
    { rule: 'consumed', message: 'Consumed.', file: '.changeset/old.md' },
    { rule: 'missing', message: 'Missing.\nSecond line.' },
    { rule: 'unreleased-base', message: 'Unreleased.' },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('describeResult', () => {
  it('describes a required changeset', () => {
    expect(describeResult(passed)).toBe(
      '1 changeset since "origin/main", changeset required (packages changed), 0 violations.',
    );
  });

  it('describes a check without a base', () => {
    const result: PolicyResult = {
      ...passed,
      base: '',
      requirement: { ...passed.requirement, required: false, reason: 'no-base' },
    };
    expect(describeResult(result)).toBe(
      '1 changeset, no changeset required (there is no base to compare with), 0 violations.',
    );
  });
});

describe('annotateViolations', () => {
  it('annotates the violations per rule', () => {
    annotateViolations(violated, { workspace: '/repo', failing: true });
    expect(annotate.mock.calls.map(([annotations, options]) => [annotations, options.title])).toEqual([
      [[{ message: 'Broken <yaml>.', file: '.changeset/<x>.md' }, { message: 'Invalid config.' }], 'Invalid Changeset'],
      [[{ message: 'Missing.\nSecond line.' }], 'Missing Changeset'],
      [[{ message: 'Consumed.', file: '.changeset/old.md' }], 'Consumed Changeset'],
      [[{ message: 'Unreleased.' }], 'Unreleased Base'],
    ]);
    expect(annotate).toHaveBeenCalledWith(expect.anything(), {
      workspace: '/repo',
      rootDir: '/repo',
      failing: true,
      title: 'Invalid Changeset',
    });
  });

  it('annotates nothing without violations', () => {
    annotateViolations(passed, { workspace: '/repo', failing: true });
    expect(annotate).not.toHaveBeenCalled();
  });
});

describe('writeSummary', () => {
  it('reports a passed policy with the changed packages', async () => {
    await writeSummary(passed, true);
    expect(summary.addHeading).toHaveBeenCalledWith('🛡️ Changesets Policy', 2);
    expect(summary.addRaw).toHaveBeenCalledWith(expect.stringContaining('The changesets follow the policy.'), true);
    const [rules, packages] = summary.addTable.mock.calls.map(([rows]) => rows as unknown[][]);
    expect(rules.slice(1).map(row => row[1])).toEqual([
      'All changesets are valid.',
      'Required (packages changed); added.',
      'No changeset was released before.',
      '<code>main</code> has no unreleased changesets.',
    ]);
    expect(packages[1]).toEqual(['<code>&lt;a&gt;</code>', 'a/&lt;1&gt;.ts<br>a/2.ts']);
    expect(summary.addRaw).toHaveBeenCalledWith('<sub>Added changesets: .changeset/fix.md</sub>', true);
    expect(summary.write).toHaveBeenCalled();
  });

  it('reports every violation', async () => {
    await writeSummary(violated, true);
    expect(summary.addRaw).toHaveBeenCalledWith(expect.stringContaining('5 violations of the policy.'), true);
    const [rules, , violations] = summary.addTable.mock.calls.map(([rows]) => rows as unknown[][]);
    expect(rules.slice(1).map(row => row[1])).toEqual([
      '2 problems.',
      'Required (packages changed); missing.',
      'Released before: <code>.changeset/old.md</code>.',
      '<code>main</code> has 1 unreleased changeset and would lose 1 unreleased changeset.',
    ]);
    expect(violations[1]).toEqual([
      'Invalid Changeset',
      '<code>.changeset/&lt;x&gt;.md</code>',
      'Broken &lt;yaml&gt;.',
    ]);
    expect(violations[4]).toEqual(['Missing Changeset', '–', 'Missing.<br>Second line.']);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '<sub>Added changesets: .changeset/old.md · Changed changesets: .changeset/&lt;x&gt;.md</sub>',
      true,
    );
  });

  it('only warns if violations do not fail the action', async () => {
    await writeSummary(violated, false);
    expect(summary.addRaw).toHaveBeenCalledWith(expect.stringMatching(/^⚠️/), true);
  });

  it('reports rules that are not checked', async () => {
    await writeSummary(
      {
        ...passed,
        requirement: { ...passed.requirement, required: false, reason: 'no-base', packages: [] },
        releasedBranch: '',
        status: { ...status, added: [] },
      },
      true,
    );
    const [rules] = summary.addTable.mock.calls.map(([rows]) => rows as unknown[][]);
    expect(rules.slice(1).map(row => row[1])).toEqual([
      'All changesets are valid.',
      'Not required: there is no base to compare with.',
      'No changeset was released before.',
      'Not checked for this base.',
    ]);
    expect(summary.addTable).toHaveBeenCalledTimes(1);
  });

  it('reports consumed changesets and the base as not checked when they cannot be', async () => {
    await writeSummary({ ...passed, consumedChecked: false, baseProblems: 2 }, true);
    const [rules] = summary.addTable.mock.calls.map(([rows]) => rows as unknown[][]);
    expect(rules.slice(3)).toEqual([
      ['ℹ️ Not consumed', 'Not checked: "forbid-consumed" is off.'],
      ['ℹ️ Released base', 'Not checked: the changesets have 2 problems.'],
    ]);
  });
});
