import { describe, expect, it, vi } from 'vitest';

import { writeSummary } from './summary.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), addTable: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw, fake.addTable]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ summary }));

const digest = 'a'.repeat(64);
const HEADER = [
  { data: 'Archive', header: true },
  { data: 'SHA-256', header: true },
];

describe('writeSummary', () => {
  it('shows the package, the archive, and the digest', async () => {
    await writeSummary({
      archive: '/work/release/scope-name-1.2.3.tgz',
      digest,
      private: 'false',
      name: '@scope/name',
      version: '1.2.3',
    });
    expect(summary.addHeading).toHaveBeenCalledWith('📦 Verify Package Archive', 2);
    expect(summary.addRaw).toHaveBeenCalledWith('✅ Verified <code>@scope/name</code> 1.2.3', true);
    expect(summary.addTable).toHaveBeenCalledWith([HEADER, ['scope-name-1.2.3.tgz', `<code>${digest}</code>`]]);
    expect(summary.write).toHaveBeenCalled();
  });

  it('marks a private package and escapes HTML', async () => {
    await writeSummary({ archive: '/work/a<b>.tgz', digest, private: 'true', name: 'name', version: '1.0.0' });
    expect(summary.addRaw).toHaveBeenCalledWith('✅ Verified <code>name</code> 1.0.0 · private', true);
    expect(summary.addTable).toHaveBeenCalledWith([HEADER, ['a&lt;b&gt;.tgz', `<code>${digest}</code>`]]);
  });
});
