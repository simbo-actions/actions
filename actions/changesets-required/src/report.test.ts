import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Requirement } from './changesets-required.types.js';
import { describeRequirement, unsatisfiedMessage, writeSummary } from './report.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), addTable: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw, fake.addTable]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ summary }));

const notRequired: Requirement = {
  required: false,
  satisfied: true,
  reason: 'no-changed-packages',
  packages: [],
  addedFiles: [],
  invalidFiles: [],
  releasing: false,
};

const missing: Requirement = {
  required: true,
  satisfied: false,
  reason: 'changed-packages',
  packages: [
    { name: '<a>', files: ['a/1.ts', 'a/2.ts', 'a/3.ts', 'a/4.ts', 'a/5.ts', 'a/6.ts', 'a/<7>.ts'] },
    { name: 'b', files: ['b/index.ts'] },
  ],
  addedFiles: [],
  invalidFiles: [],
  releasing: false,
};

const added: Requirement = { ...missing, satisfied: true, addedFiles: ['.changeset/fix.md'], releasing: true };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('describeRequirement', () => {
  it('describes each case in one line', () => {
    expect(describeRequirement(notRequired)).toBe('No changeset required: no package changed.');
    expect(describeRequirement(missing)).toBe(
      'Changeset required (packages changed); 0 changesets added, releasing nothing.',
    );
    expect(describeRequirement(added)).toBe('Changeset required (packages changed); 1 changeset added, releasing.');
  });
});

describe('unsatisfiedMessage', () => {
  it('names the changed packages with at most five files each', () => {
    expect(unsatisfiedMessage(missing)).toBe(
      [
        'A changeset is required, but none was added. Changed packages:',
        '- <a>: a/1.ts, a/2.ts, a/3.ts, a/4.ts, a/5.ts, and 2 more',
        '- b: b/index.ts',
      ].join('\n'),
    );
  });

  it('explains why added changesets do not count', () => {
    const message = unsatisfiedMessage({
      ...missing,
      reason: 'always',
      addedFiles: ['.changeset/empty.md'],
      invalidFiles: ['.changeset/broken.md'],
    });
    expect(message).toBe(
      [
        'A changeset is required for every change, but none that releases a package was added.',
        'The added changesets release no package: .changeset/empty.md. Name a package with a version type other than "none", or allow empty changesets.',
        'Invalid changesets do not count: .changeset/broken.md.',
      ].join('\n'),
    );
  });
});

describe('writeSummary', () => {
  it('reports that no changeset is required', async () => {
    await writeSummary({ ...notRequired, reason: 'exempt-author' }, true);
    expect(summary.addHeading).toHaveBeenCalledWith('📝 Changesets Required', 2);
    expect(summary.addRaw).toHaveBeenCalledWith('✅ No changeset required: the author is exempt.', true);
    expect(summary.addTable).not.toHaveBeenCalled();
    expect(summary.write).toHaveBeenCalled();
  });

  it('lists the changed packages and the added changesets', async () => {
    await writeSummary(added, true);
    expect(summary.addRaw).toHaveBeenCalledWith('✅ Changeset required (packages changed) and added.', true);
    expect(summary.addTable).toHaveBeenCalledWith([
      expect.any(Array),
      ['<code>&lt;a&gt;</code>', 'a/1.ts<br>a/2.ts<br>a/3.ts<br>a/4.ts<br>a/5.ts<br>a/6.ts<br>a/&lt;7&gt;.ts'],
      ['<code>b</code>', 'b/index.ts'],
    ]);
    expect(summary.addRaw).toHaveBeenCalledWith('<sub>Added changesets: .changeset/fix.md</sub>', true);
  });

  it('reports a missing changeset as error or warning', async () => {
    await writeSummary({ ...missing, invalidFiles: ['.changeset/broken.md'] }, true);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '❌ <strong>Changeset required (packages changed), but missing.</strong>',
      true,
    );
    expect(summary.addRaw).toHaveBeenCalledWith('<sub>Invalid changesets: .changeset/broken.md</sub>', true);
    vi.clearAllMocks();
    await writeSummary({ ...missing, reason: 'always', packages: [] }, false);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '⚠️ <strong>Changeset required (every change needs a changeset), but missing.</strong>',
      true,
    );
  });
});
