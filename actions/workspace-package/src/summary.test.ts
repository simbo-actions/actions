import { join } from 'node:path';
import { cwd } from 'node:process';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { writeFailureSummary, writeSummary } from './summary.js';
import type { SelectedPackage } from './workspace-package.types.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), addTable: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw, fake.addTable]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ summary }));

const HEADER = [
  { data: 'Field', header: true },
  { data: 'Value', header: true },
];

/**
 * Builds a selected package.
 *
 * @param fields - Fields to override.
 * @returns The package.
 */
function pkg(fields: Partial<SelectedPackage> = {}): SelectedPackage {
  return {
    name: '@scope/<a>',
    version: '1.2.3',
    private: false,
    relativePath: 'packages/a',
    absolutePath: join(cwd(), 'packages/a'),
    folderName: 'a',
    isRoot: false,
    packageJson: { name: '@scope/<a>' },
    changelog: join(cwd(), 'packages/a/CHANGELOG.md'),
    hasChangelog: true,
    ...fields,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('writeSummary', () => {
  it('writes the package with escaped values', async () => {
    await writeSummary(pkg(), '1.2.3');
    expect(summary.addHeading).toHaveBeenCalledWith('📦 Workspace Package', 2);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '✅ <code>@scope/&lt;a&gt;</code> 1.2.3 in <code>packages/a</code>.',
      true,
    );
    expect(summary.addTable).toHaveBeenCalledWith([
      HEADER,
      ['Name', '<code>@scope/&lt;a&gt;</code>'],
      ['Path', '<code>packages/a</code>'],
      ['Version', '1.2.3 (as expected)'],
      ['Private', 'false'],
      ['Changelog', '<code>packages/a/CHANGELOG.md</code>'],
    ]);
    expect(summary.write).toHaveBeenCalled();
  });

  it('writes a root package without version and changelog', async () => {
    await writeSummary(
      pkg({ version: undefined, relativePath: '', isRoot: true, private: true, hasChangelog: false }),
      undefined,
    );
    expect(summary.addRaw).toHaveBeenCalledWith('✅ <code>@scope/&lt;a&gt;</code> no version in <code>.</code>.', true);
    expect(summary.addTable).toHaveBeenCalledWith([
      HEADER,
      ['Name', '<code>@scope/&lt;a&gt;</code>'],
      ['Path', '<code>.</code>'],
      ['Version', 'no version'],
      ['Private', 'true'],
      ['Changelog', 'none'],
    ]);
  });
});

describe('writeFailureSummary', () => {
  it('writes the escaped message', async () => {
    await writeFailureSummary('No package matches name "<x>".');
    expect(summary.addHeading).toHaveBeenCalledWith('📦 Workspace Package', 2);
    expect(summary.addRaw).toHaveBeenCalledWith('❌ No package matches name &quot;&lt;x&gt;&quot;.', true);
    expect(summary.write).toHaveBeenCalled();
  });
});
