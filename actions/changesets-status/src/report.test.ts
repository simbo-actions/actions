import { error, warning } from '@actions/core';
import type { ChangesetStatus } from '@simbo/changesets-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { annotateProblems, annotationPath, writeSummary } from './report.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), addTable: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw, fake.addTable]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ error: vi.fn(), summary, warning: vi.fn() }));

const empty: ChangesetStatus = {
  rootDir: '/work',
  files: [],
  problems: [],
  releases: [],
  releasing: false,
  pending: [],
};

const releasing: ChangesetStatus = {
  rootDir: '/work',
  files: ['.changeset/brave-cats.md'],
  problems: [],
  releases: [
    {
      name: '<pkg>',
      dir: '.',
      type: 'minor',
      oldVersion: '1.0.0',
      newVersion: '1.1.0',
      private: false,
      changesets: ['.changeset/brave-cats.md'],
    },
  ],
  releasing: true,
  pending: ['.changeset/brave-cats.md'],
};

const broken: ChangesetStatus = {
  ...empty,
  files: ['.changeset/broken.md'],
  problems: [
    { file: '.changeset/broken.md', message: 'Invalid <front matter>' },
    { message: 'Something without a file' },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('annotateProblems', () => {
  it('annotates problems as errors on their files, relative to the workspace', () => {
    annotateProblems({ ...broken, rootDir: '/work/repo' }, { workspace: '/work', failing: true });
    expect(vi.mocked(error).mock.calls).toEqual([
      ['Invalid <front matter>', { title: 'Changeset Problem', file: 'repo/.changeset/broken.md' }],
      ['Something without a file', { title: 'Changeset Problem' }],
    ]);
    expect(warning).not.toHaveBeenCalled();
  });

  it('annotates problems as warnings if they do not fail the action', () => {
    annotateProblems(broken, { workspace: '/work', failing: false });
    expect(vi.mocked(warning).mock.calls[0]).toEqual([
      'Invalid <front matter>',
      { title: 'Changeset Problem', file: '.changeset/broken.md' },
    ]);
    expect(error).not.toHaveBeenCalled();
  });
});

describe('annotationPath', () => {
  it('returns the path relative to the workspace', () => {
    expect(annotationPath('/work', '/work/repo', '.changeset/a.md')).toBe('repo/.changeset/a.md');
  });

  it('returns the path in a directory whose name starts with two dots', () => {
    expect(annotationPath('/work', '/work/..config', 'a.md')).toBe('..config/a.md');
  });

  it('returns no path for files outside of the workspace', () => {
    expect(annotationPath('/work', '/elsewhere', '.changeset/a.md')).toBeUndefined();
    expect(annotationPath('/work', '/work', '../a.md')).toBeUndefined();
  });
});

describe('annotateProblems outside of the workspace', () => {
  it('annotates without a file', () => {
    annotateProblems({ ...broken, rootDir: '/elsewhere' }, { workspace: '/work', failing: true });
    expect(vi.mocked(error).mock.calls[0]).toEqual(['Invalid <front matter>', { title: 'Changeset Problem' }]);
  });
});

describe('writeSummary', () => {
  it('reports no changesets', async () => {
    await writeSummary(empty, { since: undefined, failing: true });
    expect(summary.addHeading).toHaveBeenCalledWith('🦋 Changesets Status', 2);
    expect(summary.addRaw).toHaveBeenCalledWith('ℹ️ No changesets.', true);
    expect(summary.addTable).not.toHaveBeenCalled();
    expect(summary.write).toHaveBeenCalled();
  });

  it('names the ref the changesets are compared with', async () => {
    await writeSummary(empty, { since: '<ref>', failing: true });
    expect(summary.addRaw).toHaveBeenCalledWith(
      'ℹ️ No changesets added or changed since <code>&lt;ref&gt;</code>.',
      true,
    );
  });

  it('lists the releases and the changesets', async () => {
    await writeSummary(releasing, { since: undefined, failing: true });
    expect(summary.addRaw).toHaveBeenCalledWith('✅ 1 changeset, releasing 1 package.', true);
    expect(summary.addTable).toHaveBeenCalledWith([
      expect.any(Array),
      ['<code>&lt;pkg&gt;</code>', 'minor', '1.0.0 → 1.1.0'],
    ]);
    expect(summary.addRaw).toHaveBeenCalledWith('<sub>Changesets: .changeset/brave-cats.md</sub>', true);
  });

  it('lists the problems', async () => {
    await writeSummary(broken, { since: undefined, failing: true });
    expect(summary.addRaw).toHaveBeenCalledWith('ℹ️ 1 changeset, releasing no package.', true);
    expect(summary.addRaw).toHaveBeenCalledWith('❌ <strong>2 problems found.</strong>', true);
    expect(summary.addTable).toHaveBeenCalledWith([
      expect.any(Array),
      ['<code>.changeset/broken.md</code>', 'Invalid &lt;front matter&gt;'],
      ['–', 'Something without a file'],
    ]);
  });

  it('marks problems as warnings if they do not fail the action', async () => {
    await writeSummary(broken, { since: undefined, failing: false });
    expect(summary.addRaw).toHaveBeenCalledWith('⚠️ <strong>2 problems found.</strong>', true);
  });
});
