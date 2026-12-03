import { beforeEach, describe, expect, it, vi } from 'vitest';

import { writeFailureSummary, writeSummary } from './summary.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), addTable: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw, fake.addTable]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ summary }));

describe('writeSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the status, the heading, the size, and the release notes', async () => {
    await writeSummary(
      { heading: '[1.2.3] - 2026-01-01', level: 2, version: '1.2.3', body: '### Fixed\n\n- Fix a bug.', line: 5 },
      'CHANGELOG.md',
    );
    expect(summary.addHeading).toHaveBeenCalledWith('📝 Changelog Section', 2);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '✅ Found the section of <code>1.2.3</code> in <code>CHANGELOG.md</code> (line 5).',
      true,
    );
    expect(summary.addTable).toHaveBeenCalledWith([
      [
        { data: 'Heading', header: true },
        { data: 'Lines', header: true },
      ],
      ['<code>[1.2.3] - 2026-01-01</code>', '3'],
    ]);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '<details><summary>Release notes</summary>\n\n### Fixed\n\n- Fix a bug.\n\n</details>',
      true,
    );
    expect(summary.write).toHaveBeenCalled();
  });

  it('escapes the file and the heading', async () => {
    await writeSummary(
      { heading: '1.2.3 <script>', level: 2, version: '1.2.3', body: '- One.', line: 1 },
      'docs/<a>&b.md',
    );
    expect(summary.addRaw).toHaveBeenCalledWith(
      '✅ Found the section of <code>1.2.3</code> in <code>docs/&lt;a&gt;&amp;b.md</code> (line 1).',
      true,
    );
    expect(summary.addTable).toHaveBeenCalledWith([expect.anything(), ['<code>1.2.3 &lt;script&gt;</code>', '1']]);
  });
});

describe('writeFailureSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the escaped message', async () => {
    await writeFailureSummary('CHANGELOG.md has no section for version <1>.');
    expect(summary.addHeading).toHaveBeenCalledWith('📝 Changelog Section', 2);
    expect(summary.addRaw).toHaveBeenCalledWith('❌ CHANGELOG.md has no section for version &lt;1&gt;.', true);
    expect(summary.write).toHaveBeenCalled();
  });
});
