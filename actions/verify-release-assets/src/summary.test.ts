import { beforeEach, describe, expect, it, vi } from 'vitest';

import { writeSummary } from './summary.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), addTable: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw, fake.addTable]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ summary }));

const sha256 = 'f7f4f2e0c6572e24315c757ea72c39d349b20f18513e9aef09f0e9b477d10b22';

describe('writeSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('writes the release, its labels, and the files', async () => {
    await writeSummary({
      name: 'Release <1>',
      tag: 'v1.0.0',
      repository: 'owner/repo',
      url: 'https://release/"x"',
      labels: ['immutable', 'checksums from SHA256SUMS'],
      files: [{ name: 'a<b>.tgz', path: '/tmp/a', size: 3584, sha256 }],
    });

    expect(summary.addHeading).toHaveBeenCalledWith('📥 Verify Release Assets', 2);
    const [[status]] = summary.addRaw.mock.calls as [[string]];
    expect(status).toContain('Verified 1 asset of <a href="https://release/&quot;x&quot;">Release &lt;1&gt;</a>');
    expect(status).toContain('in owner/repo · immutable · checksums from SHA256SUMS');
    expect(summary.addTable).toHaveBeenCalledWith([
      expect.any(Array),
      ['a&lt;b&gt;.tgz', '3.5 KiB', expect.stringContaining('f7f4f2e0c657…')],
    ]);
    expect(summary.write).toHaveBeenCalled();
  });

  it('counts several files without labels', async () => {
    const file = { name: 'a', path: '/a', size: 1, sha256 };
    await writeSummary({ name: 'v1', tag: 'v1', repository: 'o/r', url: 'u', labels: [], files: [file, file] });
    const [[status]] = summary.addRaw.mock.calls as [[string]];
    expect(status).toContain('Verified 2 assets of');
    expect(status).not.toContain(' · ');
  });
});
