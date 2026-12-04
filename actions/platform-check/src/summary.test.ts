import { beforeEach, describe, expect, it, vi } from 'vitest';

import { escapeHtml, writeSummary } from './summary.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ summary }));

const none = { action: 'none' as const, url: '' };

describe('escapeHtml', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml(`<a href="x">it's & more</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;it&#39;s &amp; more&lt;/a&gt;');
  });
});

describe('writeSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reports a current repository with the configuration and a closed issue', async () => {
    await writeSummary({
      status: 'current',
      findings: 0,
      configPath: './platform-check.config.yml',
      issue: { action: 'closed', url: 'https://issue/7' },
      report: 'Report',
    });

    expect(summary.addHeading).toHaveBeenCalledWith('🧭 Platform Check', 2);
    expect(summary.addRaw.mock.calls).toEqual([
      [
        '✅ Everything is current · <code>./platform-check.config.yml</code> · <a href="https://issue/7">issue</a> closed',
        true,
      ],
      ['\nReport\n', true],
    ]);
    expect(summary.write).toHaveBeenCalled();
  });

  it('reports findings with the default configuration and without an issue', async () => {
    await writeSummary({ status: 'findings', findings: 3, configPath: undefined, issue: none, report: 'Report' });

    expect(summary.addRaw).toHaveBeenNthCalledWith(1, '⚠️ 3 findings · default configuration', true);
  });

  it('reports an issue that could not be updated', async () => {
    await writeSummary({
      status: 'findings',
      findings: 2,
      configPath: undefined,
      issue: { action: 'failed', url: '' },
      report: 'Report',
    });

    expect(summary.addRaw).toHaveBeenNthCalledWith(
      1,
      '⚠️ 2 findings · default configuration · ❌ the issue could not be updated',
      true,
    );
  });

  it('counts a single finding', async () => {
    await writeSummary({ status: 'findings', findings: 1, configPath: undefined, issue: none, report: 'Report' });

    expect(summary.addRaw).toHaveBeenNthCalledWith(1, '⚠️ 1 finding · default configuration', true);
  });

  it('reports an error with its message', async () => {
    await writeSummary({ status: 'error', findings: 0, configPath: undefined, issue: none, report: 'Failed <fetch>' });

    expect(summary.addRaw.mock.calls).toEqual([
      ['❌ The check failed; the issue is unchanged.', true],
      ['<pre>Failed &lt;fetch&gt;</pre>', true],
    ]);
    expect(summary.write).toHaveBeenCalled();
  });
});
