import { beforeEach, describe, expect, it, vi } from 'vitest';

import { writeFailureSummary, writeSummary } from './summary.js';
import type { VersionBump } from './version-bumps.types.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), addTable: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw, fake.addTable]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ summary }));

const SHA = '0123456789abcdef0123456789abcdef01234567';

const HEADER = [
  { data: 'Package', header: true },
  { data: 'Path', header: true },
  { data: 'Version', header: true },
  { data: 'Tag', header: true },
];

/**
 * Builds a bump.
 *
 * @param fields - Fields to override.
 * @returns The bump.
 */
function bump(fields: Partial<VersionBump> = {}): VersionBump {
  return {
    name: '@scope/a',
    path: 'packages/a',
    dir: 'a',
    previousVersion: '1.0.0',
    version: '1.1.0',
    prerelease: false,
    prereleaseId: null,
    private: false,
    tag: '@scope/a/v1.1.0',
    ...fields,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('writeSummary', () => {
  it('lists the bumps', async () => {
    await writeSummary(
      {
        bumps: [
          bump(),
          bump({
            name: 'b',
            path: 'packages/b',
            previousVersion: null,
            version: '0.1.0',
            private: true,
            tag: 'b/v0.1.0',
          }),
        ],
        excludedPrivate: [],
      },
      { base: 'HEAD', sha: SHA, failOnNone: true },
    );
    expect(summary.addHeading).toHaveBeenCalledWith('🔖 Version Bumps', 2);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '✅ 2 packages bumped since <code>HEAD</code> (<code>0123456</code>).',
      true,
    );
    expect(summary.addTable).toHaveBeenCalledWith([
      HEADER,
      ['<code>@scope/a</code>', '<code>packages/a</code>', '1.0.0 → 1.1.0', '<code>@scope/a/v1.1.0</code>'],
      ['<code>b</code> (private)', '<code>packages/b</code>', 'new → 0.1.0', '<code>b/v0.1.0</code>'],
    ]);
    expect(summary.write).toHaveBeenCalled();
  });

  it('reports no bumps as failure or as information', async () => {
    await writeSummary({ bumps: [], excludedPrivate: [] }, { base: 'HEAD~1', sha: SHA, failOnNone: true });
    expect(summary.addRaw).toHaveBeenCalledWith(
      '❌ No package bumped since <code>HEAD~1</code> (<code>0123456</code>).',
      true,
    );
    await writeSummary({ bumps: [], excludedPrivate: [] }, { base: 'HEAD~1', sha: SHA, failOnNone: false });
    expect(summary.addRaw).toHaveBeenLastCalledWith(
      'ℹ️ No package bumped since <code>HEAD~1</code> (<code>0123456</code>).',
      true,
    );
    expect(summary.addTable).not.toHaveBeenCalled();
  });

  it('names the private packages left out', async () => {
    await writeSummary({ bumps: [], excludedPrivate: ['a', 'b'] }, { base: 'HEAD', sha: SHA, failOnNone: false });
    expect(summary.addRaw).toHaveBeenLastCalledWith(
      '<sub>Not counted (private): <code>a</code>, <code>b</code></sub>',
      true,
    );
  });

  it('escapes HTML', async () => {
    await writeSummary(
      { bumps: [bump({ name: '<a>' })], excludedPrivate: ['<b>'] },
      { base: '<base>', sha: SHA, failOnNone: true },
    );
    expect(summary.addRaw).toHaveBeenCalledWith(
      '✅ 1 package bumped since <code>&lt;base&gt;</code> (<code>0123456</code>).',
      true,
    );
    expect(summary.addTable).toHaveBeenCalledWith([HEADER, expect.arrayContaining(['<code>&lt;a&gt;</code>'])]);
    expect(summary.addRaw).toHaveBeenLastCalledWith('<sub>Not counted (private): <code>&lt;b&gt;</code></sub>', true);
  });
});

describe('writeFailureSummary', () => {
  it('shows the escaped error', async () => {
    await writeFailureSummary('The base "<x>" is not a commit in this repository.');
    expect(summary.addHeading).toHaveBeenCalledWith('🔖 Version Bumps', 2);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '❌ The base &quot;&lt;x&gt;&quot; is not a commit in this repository.',
      true,
    );
    expect(summary.write).toHaveBeenCalled();
  });
});
