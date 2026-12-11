import { beforeEach, describe, expect, it, vi } from 'vitest';

import { writeSummary } from './summary.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ summary }));

const commitOid = '0123456789abcdef0123456789abcdef01234567';
const params = {
  repository: 'owner/repo',
  branch: 'main',
  head: { oid: 'f'.repeat(40) },
  message: { headline: 'feat: <new> & shiny' },
  commitUrl: `https://github.com/owner/repo/commit/${commitOid}`,
  tags: [],
  tagType: 'annotated' as const,
  fileChanges: { additions: [{ path: 'a.txt', contents: '' }], deletions: [{ path: 'b.txt' }] },
};

describe('writeSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('escapes the commit link', async () => {
    await writeSummary({ ...params, commitOid, commitUrl: 'https://github.com/"x"' });
    expect(summary.addRaw).toHaveBeenCalledWith(
      expect.stringContaining('<a href="https://github.com/&quot;x&quot;">'),
      true,
    );
  });

  it('links the commit and lists headline, tags, and files', async () => {
    await writeSummary({
      ...params,
      commitOid,
      tags: [
        { name: 'v1.0.0', created: true },
        { name: 'v1', created: false },
      ],
    });
    expect(summary.addHeading).toHaveBeenCalledWith('✍️ Signed Commit', 2);
    expect(summary.addRaw).toHaveBeenCalledWith(
      `✅ Verified commit <a href="${params.commitUrl}"><code>0123456</code></a> on <code>owner/repo@main</code>`,
      true,
    );
    expect(summary.addRaw).toHaveBeenCalledWith('<blockquote>feat: &lt;new&gt; &amp; shiny</blockquote>', true);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '🏷️ Annotated tags: <code>v1.0.0</code>, <code>v1</code> (existed)',
      true,
    );
    expect(summary.addRaw).toHaveBeenCalledWith(
      '<details><summary>Files: 1 added or changed, 1 deleted</summary><pre>+ a.txt\n- b.txt</pre></details>',
      true,
    );
    expect(summary.write).toHaveBeenCalled();
  });

  it('names lightweight tags', async () => {
    await writeSummary({ ...params, commitOid, tagType: 'lightweight', tags: [{ name: 'v1.0.0', created: true }] });
    expect(summary.addRaw).toHaveBeenCalledWith('🏷️ Lightweight tags: <code>v1.0.0</code>', true);
  });

  it('names the base of a new branch', async () => {
    await writeSummary({ ...params, commitOid, head: { oid: 'f'.repeat(40), createdFrom: 'main' }, branch: 'feature' });
    expect(summary.addRaw).toHaveBeenCalledWith(
      expect.stringContaining('on <code>owner/repo@feature</code> (new branch from <code>main</code>)'),
      true,
    );
  });

  it('shortens long file lists', async () => {
    const additions = Array.from({ length: 52 }, (_, index) => ({ path: `f${index}`, contents: '' }));
    await writeSummary({ ...params, commitOid, fileChanges: { additions, deletions: [] } });
    expect(summary.addRaw).toHaveBeenCalledWith(expect.stringContaining('+ f49\n… and 2 more</pre>'), true);
  });

  it('reports that there was nothing to commit', async () => {
    await writeSummary(params);
    expect(summary.addRaw).toHaveBeenCalledWith(
      'ℹ️ Nothing to commit on <code>owner/repo@main</code> at <code>fffffff</code>.',
      true,
    );
    expect(summary.addRaw).toHaveBeenCalledTimes(1);
  });
});
